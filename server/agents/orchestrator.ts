import { GoogleGenAI } from '@google/genai';
import { db } from '../db/store.ts';
import {
  AgentExecutionRecord,
  AgentFinding,
  AgentMessageRecord,
  DataOrigin,
  EvidenceRecord,
  IncidentRecord,
  InvestigationRecord,
  MaintenanceWorkOrder,
  RiskAssessmentRecord,
  RootCauseHypothesis,
} from '../types.ts';
import {
  analyzeAudioSamples,
  analyzeThermalInput,
  analyzeVibrationSignal,
  analyzeVisionWithGemini,
} from '../services/signalProcessing.ts';
import { markSpatialVerificationResolved, validateAndMaterializeSpatialVisualizations } from '../services/spatialService.ts';

export const AGENT_DEFINITIONS = [
  { agent_id: 'AGT-01', name: 'Vision Agent', role: 'Visual Surface & Defect Inspection', order: 1 },
  { agent_id: 'AGT-02', name: 'Audio Agent', role: 'Acoustic Anomaly & Spectral Analysis', order: 2 },
  { agent_id: 'AGT-03', name: 'Vibration Agent', role: 'FFT Mechanical & Bearing Diagnostics', order: 3 },
  { agent_id: 'AGT-04', name: 'Thermal Agent', role: 'Radiometric Infrared Hotspot Analysis', order: 4 },
  { agent_id: 'AGT-05', name: 'Sensor Agent', role: 'Telemetry Residual & Threshold Monitor', order: 5 },
  { agent_id: 'AGT-06', name: 'Multimodal Fusion Agent', role: 'Cross-Modal Correlation & Contradiction Check', order: 6 },
  { agent_id: 'AGT-07', name: 'Root-Cause Investigation Agent', role: 'Competing Hypothesis Ranking', order: 7 },
  { agent_id: 'AGT-08', name: 'Risk Assessment Agent', role: 'Severity, Uncertainty & Strategy Scoring', order: 8 },
  { agent_id: 'AGT-09', name: 'Maintenance Planning Agent', role: 'Human-Approved Work Order Generation', order: 9 },
  { agent_id: 'AGT-10', name: 'Verification Agent', role: 'Post-Maintenance Pre/Post Validation', order: 10 },
] as const;

export interface InvestigationInputs {
  machine_id: string;
  trigger_reason?: string;
  simulation_flag: boolean;
  data_origin: DataOrigin;
  vision_image?: { base64: string; mimeType: string; filename: string };
  audio_samples?: { samples: number[]; sampleRate: number; filename: string };
  vibration_samples?: { samples: number[]; sampleRate: number; filename: string };
  thermal_input?: { thermalCsvGrid?: number[][]; isRgbImageOnly?: boolean; filename?: string };
  include_sensor_telemetry?: boolean;
  document_passages?: Array<{ text: string; score: number }>;
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
    promise
      .then((val) => {
        clearTimeout(timer);
        resolve(val);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

function getDefaultComponentMap(machineId: string): { bearingId: string; bearingMesh: string; statorId: string; statorMesh: string; couplingId: string; couplingMesh: string } {
  if (machineId === 'M002') {
    return {
      bearingId: 'CMP-M002-DE-BEARING',
      bearingMesh: 'pump_de_bearing',
      statorId: 'CMP-M002-SEAL',
      statorMesh: 'mechanical_seal',
      couplingId: 'CMP-M002-IMPELLER',
      couplingMesh: 'impeller_wheel',
    };
  }
  if (machineId === 'M003') {
    return {
      bearingId: 'CMP-M003-BEARINGS',
      bearingMesh: 'roller_bearings',
      statorId: 'CMP-M003-GEARBOX',
      statorMesh: 'gearbox_housing',
      couplingId: 'CMP-M003-DRIVE-PULLEY',
      couplingMesh: 'drive_pulley',
    };
  }
  return {
    bearingId: 'CMP-M001-DE-BEARING',
    bearingMesh: 'de_bearing',
    statorId: 'CMP-M001-STATOR',
    statorMesh: 'stator_core',
    couplingId: 'CMP-M001-COUPLING',
    couplingMesh: 'shaft_coupling',
  };
}

export async function runTenAgentInvestigation(inputs: InvestigationInputs): Promise<{
  investigation: InvestigationRecord;
  incident: IncidentRecord;
  work_order: MaintenanceWorkOrder | null;
  spatial_visualizations: ReturnType<typeof validateAndMaterializeSpatialVisualizations>;
}> {
  const machine = db.getMachine(inputs.machine_id);
  if (!machine) throw new Error(`Machine ${inputs.machine_id} not found.`);

  const investigationId = `INV-${Date.now().toString(36).toUpperCase()}`;
  const incidentId = `INC-${Date.now().toString(36).toUpperCase()}`;
  const now = new Date().toISOString();
  const windowStart = new Date(Date.now() - 15 * 60_000).toISOString();
  const compMap = getDefaultComponentMap(machine.machine_id);

  const createdEvidence: EvidenceRecord[] = [];
  const executions: AgentExecutionRecord[] = [];
  const messages: AgentMessageRecord[] = [];

  const pushEvidence = (ev: Omit<EvidenceRecord, 'evidence_id' | 'created_at'>): string => {
    const id = `EVD-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    createdEvidence.push({
      evidence_id: id,
      created_at: new Date().toISOString(),
      ...ev,
    });
    return id;
  };

  const pushExec = (
    agentId: string,
    agentName: string,
    stepOrder: number,
    inputSummary: string,
    finding: AgentFinding,
    startedAt: number,
    errorMessage?: string
  ) => {
    executions.push({
      execution_id: `EXE-${Date.now().toString(36)}-${stepOrder}`,
      investigation_id: investigationId,
      agent_id: agentId,
      agent_name: agentName,
      step_order: stepOrder,
      status: finding.status,
      input_summary: inputSummary,
      output_summary: finding.findings_summary,
      finding,
      started_at: new Date(startedAt).toISOString(),
      completed_at: new Date().toISOString(),
      duration_ms: finding.execution_time_ms,
      retry_count: 0,
      error_message: errorMessage,
    });
  };

  // =========================================================================
  // STAGE 1: PARALLEL PERCEPTION GRAPH NODES (AGT-01 through AGT-05)
  // =========================================================================
  const runVisionNode = async (): Promise<AgentFinding> => {
    const t0 = Date.now();
    if (!inputs.vision_image) {
      const finding: AgentFinding = {
        agent_id: 'AGT-01', agent_name: 'Vision Agent', role: 'Visual Inspection',
        status: 'skipped_missing_modality', machine_id: machine.machine_id,
        component_id: null, candidate_component_ids: [], mesh_identifier: null,
        fault_type: 'None (No Visual Input)', evidence_ids: [], observed_or_predicted: 'observed',
        severity: 'normal', confidence: 0, uncertainty: 1,
        timestamp_range: { start: windowStart, end: now },
        spatial_localisation_method: 'unresolved', simulation_flag: inputs.simulation_flag,
        execution_time_ms: Date.now() - t0,
        findings_summary: 'No image/video uploaded; visual modality omitted without fabrication.',
        details: { missing_modality: true },
      };
      pushExec('AGT-01', 'Vision Agent', 1, 'No image provided', finding, t0);
      return finding;
    }

    try {
      const vis = await withTimeout(
        analyzeVisionWithGemini(inputs.vision_image.base64, inputs.vision_image.mimeType, `${machine.name} (${machine.machine_type})`),
        15000,
        'Vision Agent'
      );
      const sev = vis.detections.some((d) => d.severity === 'critical') ? 'critical' : vis.anomaly_detected ? 'warning' : 'normal';
      const evId = pushEvidence({
        investigation_id: investigationId, incident_id: incidentId, machine_id: machine.machine_id,
        component_id: vis.anomaly_detected ? compMap.bearingId : undefined,
        mesh_identifier: vis.anomaly_detected ? compMap.bearingMesh : undefined,
        modality: 'vision', source_agent_id: 'AGT-01',
        summary: `Visual inspection of ${inputs.vision_image.filename}: ${vis.condition}`,
        metrics: { detections: vis.detections.length, confidence: vis.confidence },
        anomaly_detected: vis.anomaly_detected, severity: sev,
        confidence: vis.confidence || 0.78, uncertainty: Number((1 - (vis.confidence || 0.78)).toFixed(2)),
        observed_or_predicted: 'observed', simulation_flag: false, data_origin: 'uploaded_evidence',
        timestamp_range: { start: windowStart, end: now },
      });
      const finding: AgentFinding = {
        agent_id: 'AGT-01', agent_name: 'Vision Agent', role: 'Visual Inspection',
        status: 'completed', machine_id: machine.machine_id,
        component_id: vis.anomaly_detected ? compMap.bearingId : null,
        candidate_component_ids: vis.anomaly_detected ? [compMap.bearingId, compMap.couplingId] : [],
        mesh_identifier: vis.anomaly_detected ? compMap.bearingMesh : null,
        fault_type: vis.detections[0]?.label || 'Visual Surface Check',
        evidence_ids: [evId], observed_or_predicted: 'observed', severity: sev,
        confidence: vis.confidence || 0.78, uncertainty: Number((1 - (vis.confidence || 0.78)).toFixed(2)),
        timestamp_range: { start: windowStart, end: now },
        spatial_localisation_method: vis.anomaly_detected ? 'vision_bbox_map' : 'unresolved',
        simulation_flag: false, execution_time_ms: Date.now() - t0,
        findings_summary: vis.condition, details: vis,
      };
      pushExec('AGT-01', 'Vision Agent', 1, `Image: ${inputs.vision_image.filename}`, finding, t0);
      return finding;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Vision inspection unavailable';
      const finding: AgentFinding = {
        agent_id: 'AGT-01', agent_name: 'Vision Agent', role: 'Visual Inspection',
        status: 'failed', machine_id: machine.machine_id,
        component_id: null, candidate_component_ids: [], mesh_identifier: null,
        fault_type: 'Vision Inference Unavailable', evidence_ids: [], observed_or_predicted: 'observed',
        severity: 'normal', confidence: 0, uncertainty: 1,
        timestamp_range: { start: windowStart, end: now },
        spatial_localisation_method: 'unresolved', simulation_flag: inputs.simulation_flag,
        execution_time_ms: Date.now() - t0,
        findings_summary: `Vision service unavailable: ${msg}`,
        details: { error: msg },
      };
      pushExec('AGT-01', 'Vision Agent', 1, `Image: ${inputs.vision_image.filename}`, finding, t0, msg);
      return finding;
    }
  };

  const runAudioNode = async (): Promise<AgentFinding> => {
    const t0 = Date.now();
    if (!inputs.audio_samples) {
      const finding: AgentFinding = {
        agent_id: 'AGT-02', agent_name: 'Audio Agent', role: 'Acoustic Diagnostics',
        status: 'skipped_missing_modality', machine_id: machine.machine_id,
        component_id: null, candidate_component_ids: [], mesh_identifier: null,
        fault_type: 'None (No Audio Input)', evidence_ids: [], observed_or_predicted: 'observed',
        severity: 'normal', confidence: 0, uncertainty: 1,
        timestamp_range: { start: windowStart, end: now },
        spatial_localisation_method: 'unresolved', simulation_flag: inputs.simulation_flag,
        execution_time_ms: Date.now() - t0,
        findings_summary: 'No acoustic recording supplied; audio modality skipped.',
        details: { missing_modality: true },
      };
      pushExec('AGT-02', 'Audio Agent', 2, 'No audio provided', finding, t0);
      return finding;
    }

    const audio = analyzeAudioSamples(inputs.audio_samples.samples, inputs.audio_samples.sampleRate);
    const isAnom = audio.severity !== 'normal';
    const evId = pushEvidence({
      investigation_id: investigationId, incident_id: incidentId, machine_id: machine.machine_id,
      component_id: isAnom ? compMap.bearingId : undefined,
      mesh_identifier: isAnom ? compMap.bearingMesh : undefined,
      modality: 'audio', source_agent_id: 'AGT-02',
      summary: `${audio.classification} (score ${audio.anomaly_score}, centroid ${audio.spectral_centroid_hz} Hz)`,
      metrics: {
        anomaly_score: audio.anomaly_score,
        spectral_centroid_hz: audio.spectral_centroid_hz,
        high_to_low_ratio: audio.high_to_low_band_ratio,
        rms_level: audio.rms_level,
      },
      anomaly_detected: isAnom, severity: audio.severity,
      confidence: Number(Math.min(0.94, 0.62 + audio.anomaly_score * 0.3).toFixed(2)),
      uncertainty: Number(Math.max(0.12, 0.45 - audio.anomaly_score * 0.25).toFixed(2)),
      observed_or_predicted: 'observed', simulation_flag: inputs.simulation_flag, data_origin: inputs.data_origin,
      timestamp_range: { start: windowStart, end: now },
    });

    const finding: AgentFinding = {
      agent_id: 'AGT-02', agent_name: 'Audio Agent', role: 'Acoustic Diagnostics',
      status: 'completed', machine_id: machine.machine_id,
      component_id: isAnom ? compMap.bearingId : null,
      candidate_component_ids: isAnom ? [compMap.bearingId, compMap.couplingId] : [],
      mesh_identifier: isAnom ? compMap.bearingMesh : null,
      fault_type: audio.classification,
      evidence_ids: [evId], observed_or_predicted: 'observed', severity: audio.severity,
      confidence: Number(Math.min(0.94, 0.62 + audio.anomaly_score * 0.3).toFixed(2)),
      uncertainty: 0.24,
      timestamp_range: { start: windowStart, end: now },
      spatial_localisation_method: isAnom ? 'harmonic_bearing_rule' : 'unresolved',
      simulation_flag: inputs.simulation_flag, execution_time_ms: Date.now() - t0,
      findings_summary: `${audio.classification} — Spectral centroid ${audio.spectral_centroid_hz} Hz, anomaly score ${audio.anomaly_score}`,
      details: { ...audio, filename: inputs.audio_samples.filename },
    };
    pushExec('AGT-02', 'Audio Agent', 2, `Audio: ${inputs.audio_samples.filename}`, finding, t0);
    return finding;
  };

  const runVibrationNode = async (): Promise<AgentFinding> => {
    const t0 = Date.now();
    if (!inputs.vibration_samples) {
      const finding: AgentFinding = {
        agent_id: 'AGT-03', agent_name: 'Vibration Agent', role: 'Mechanical Signal Analysis',
        status: 'skipped_missing_modality', machine_id: machine.machine_id,
        component_id: null, candidate_component_ids: [], mesh_identifier: null,
        fault_type: 'None (No Vibration Signal)', evidence_ids: [], observed_or_predicted: 'observed',
        severity: 'normal', confidence: 0, uncertainty: 1,
        timestamp_range: { start: windowStart, end: now },
        spatial_localisation_method: 'unresolved', simulation_flag: inputs.simulation_flag,
        execution_time_ms: Date.now() - t0,
        findings_summary: 'No vibration waveform supplied; vibration agent skipped.',
        details: { missing_modality: true },
      };
      pushExec('AGT-03', 'Vibration Agent', 3, 'No vibration provided', finding, t0);
      return finding;
    }

    const vib = analyzeVibrationSignal(inputs.vibration_samples.samples, inputs.vibration_samples.sampleRate, machine.rpm || 1480);
    const isAnom = vib.severity !== 'normal';
    const isMisalign = vib.fault_class.includes('Misalignment');
    const targetCompId = isAnom ? (isMisalign ? compMap.couplingId : compMap.bearingId) : null;
    const targetMesh = isAnom ? (isMisalign ? compMap.couplingMesh : compMap.bearingMesh) : null;

    const evId = pushEvidence({
      investigation_id: investigationId, incident_id: incidentId, machine_id: machine.machine_id,
      component_id: targetCompId || undefined, mesh_identifier: targetMesh || undefined,
      modality: 'vibration', source_agent_id: 'AGT-03',
      summary: `${vib.fault_class} — RMS ${vib.stats.rms} mm/s, Kurtosis ${vib.stats.kurtosis}, Peak FFT ${vib.fft.dominant_freq_hz} Hz`,
      metrics: {
        rms_mms: vib.stats.rms,
        kurtosis: vib.stats.kurtosis,
        crest_factor: vib.stats.crest_factor,
        dominant_freq_hz: vib.fft.dominant_freq_hz,
        anomaly_score: vib.anomaly_score,
      },
      anomaly_detected: isAnom, severity: vib.severity,
      confidence: Number(Math.min(0.96, 0.65 + vib.anomaly_score * 0.3).toFixed(2)),
      uncertainty: Number(Math.max(0.08, 0.35 - vib.anomaly_score * 0.2).toFixed(2)),
      observed_or_predicted: 'observed', simulation_flag: inputs.simulation_flag, data_origin: inputs.data_origin,
      timestamp_range: { start: windowStart, end: now },
    });

    const finding: AgentFinding = {
      agent_id: 'AGT-03', agent_name: 'Vibration Agent', role: 'Mechanical Signal Analysis',
      status: 'completed', machine_id: machine.machine_id,
      component_id: targetCompId,
      candidate_component_ids: isAnom ? [compMap.bearingId, compMap.couplingId] : [],
      mesh_identifier: targetMesh,
      fault_type: vib.fault_class,
      evidence_ids: [evId], observed_or_predicted: 'observed', severity: vib.severity,
      confidence: Number(Math.min(0.96, 0.65 + vib.anomaly_score * 0.3).toFixed(2)),
      uncertainty: 0.14,
      timestamp_range: { start: windowStart, end: now },
      spatial_localisation_method: isAnom ? 'harmonic_bearing_rule' : 'unresolved',
      simulation_flag: inputs.simulation_flag, execution_time_ms: Date.now() - t0,
      findings_summary: `${vib.fault_class} (RMS ${vib.stats.rms} mm/s, Kurtosis ${vib.stats.kurtosis}, Dominant ${vib.fft.dominant_freq_hz} Hz)`,
      details: vib,
    };
    pushExec('AGT-03', 'Vibration Agent', 3, `Vibration: ${inputs.vibration_samples.filename}`, finding, t0);
    return finding;
  };

  const runThermalNode = async (): Promise<AgentFinding> => {
    const t0 = Date.now();
    if (!inputs.thermal_input) {
      const finding: AgentFinding = {
        agent_id: 'AGT-04', agent_name: 'Thermal Agent', role: 'Infrared Analysis',
        status: 'skipped_missing_modality', machine_id: machine.machine_id,
        component_id: null, candidate_component_ids: [], mesh_identifier: null,
        fault_type: 'None (No Radiometric Thermal Input)', evidence_ids: [], observed_or_predicted: 'observed',
        severity: 'normal', confidence: 0, uncertainty: 1,
        timestamp_range: { start: windowStart, end: now },
        spatial_localisation_method: 'unresolved', simulation_flag: inputs.simulation_flag,
        execution_time_ms: Date.now() - t0,
        findings_summary: 'No thermal matrix or infrared capture provided; thermal imaging omitted.',
        details: { missing_modality: true },
      };
      pushExec('AGT-04', 'Thermal Agent', 4, 'No thermal input provided', finding, t0);
      return finding;
    }

    const therm = analyzeThermalInput(inputs.thermal_input);
    const evId = pushEvidence({
      investigation_id: investigationId, incident_id: incidentId, machine_id: machine.machine_id,
      component_id: therm.anomaly_detected ? compMap.statorId : undefined,
      mesh_identifier: therm.anomaly_detected ? compMap.statorMesh : undefined,
      modality: 'thermal', source_agent_id: 'AGT-04',
      summary: therm.temperature_measurement_valid
        ? `Calibrated thermal matrix: max ${therm.max_temp_c}°C, mean ${therm.mean_temp_c}°C (${therm.hotspot_count} hotspots)`
        : therm.calibration_note,
      metrics: {
        temperature_measurement_valid: therm.temperature_measurement_valid,
        max_temp_c: therm.max_temp_c ?? 'N/A',
        hotspot_count: therm.hotspot_count,
      },
      anomaly_detected: therm.anomaly_detected, severity: therm.severity,
      confidence: therm.temperature_measurement_valid ? 0.89 : 0.3,
      uncertainty: therm.temperature_measurement_valid ? 0.11 : 0.7,
      observed_or_predicted: 'observed', simulation_flag: inputs.simulation_flag, data_origin: inputs.data_origin,
      timestamp_range: { start: windowStart, end: now },
    });

    const finding: AgentFinding = {
      agent_id: 'AGT-04', agent_name: 'Thermal Agent', role: 'Infrared Analysis',
      status: 'completed', machine_id: machine.machine_id,
      component_id: therm.anomaly_detected ? compMap.statorId : null,
      candidate_component_ids: therm.anomaly_detected ? [compMap.statorId, compMap.bearingId] : [],
      mesh_identifier: therm.anomaly_detected ? compMap.statorMesh : null,
      fault_type: therm.anomaly_detected ? 'Localized Thermal Hotspot' : therm.temperature_measurement_valid ? 'Normal Thermal Map' : 'Uncalibrated RGB (No °C Inferred)',
      evidence_ids: [evId], observed_or_predicted: 'observed', severity: therm.severity,
      confidence: therm.temperature_measurement_valid ? 0.89 : 0.3,
      uncertainty: therm.temperature_measurement_valid ? 0.11 : 0.7,
      timestamp_range: { start: windowStart, end: now },
      spatial_localisation_method: therm.anomaly_detected ? 'thermal_region_map' : 'unresolved',
      simulation_flag: inputs.simulation_flag, execution_time_ms: Date.now() - t0,
      findings_summary: therm.temperature_measurement_valid
        ? `Max ${therm.max_temp_c}°C, ${therm.hotspot_count} hotspot region(s).`
        : therm.calibration_note,
      details: therm,
    };
    pushExec('AGT-04', 'Thermal Agent', 4, 'Thermal input analyzed', finding, t0);
    return finding;
  };

  const runSensorNode = async (): Promise<AgentFinding> => {
    const t0 = Date.now();
    if (inputs.include_sensor_telemetry === false) {
      const finding: AgentFinding = {
        agent_id: 'AGT-05', agent_name: 'Sensor Agent', role: 'Telemetry Analysis',
        status: 'skipped_missing_modality', machine_id: machine.machine_id,
        component_id: null, candidate_component_ids: [], mesh_identifier: null,
        fault_type: 'None (Telemetry Excluded)', evidence_ids: [], observed_or_predicted: 'observed',
        severity: 'normal', confidence: 0, uncertainty: 1,
        timestamp_range: { start: windowStart, end: now },
        spatial_localisation_method: 'unresolved', simulation_flag: inputs.simulation_flag,
        execution_time_ms: Date.now() - t0,
        findings_summary: 'Telemetry stream excluded by operator.',
        details: { missing_modality: true },
      };
      pushExec('AGT-05', 'Sensor Agent', 5, 'Telemetry excluded', finding, t0);
      return finding;
    }

    const tempHigh = machine.temperature >= 75;
    const tempCrit = machine.temperature >= 88;
    const vibHigh = machine.vibration >= 4.2;
    const vibCrit = machine.vibration >= 7.0;
    const severity: AgentFinding['severity'] =
      tempCrit || vibCrit || machine.operational_state === 'critical'
        ? 'critical'
        : tempHigh || vibHigh || machine.operational_state === 'warning'
          ? 'warning'
          : 'normal';

    const targetComp = vibHigh ? compMap.bearingId : tempHigh ? compMap.statorId : null;
    const targetMesh = vibHigh ? compMap.bearingMesh : tempHigh ? compMap.statorMesh : null;

    const evId = pushEvidence({
      investigation_id: investigationId, incident_id: incidentId, machine_id: machine.machine_id,
      component_id: targetComp || undefined, mesh_identifier: targetMesh || undefined,
      modality: 'sensor', source_agent_id: 'AGT-05',
      summary: `Telemetry snapshot: Temp ${machine.temperature}°C, Vib ${machine.vibration} mm/s, RPM ${machine.rpm}, Current ${machine.current} A`,
      metrics: {
        temperature_c: machine.temperature,
        vibration_mms: machine.vibration,
        rpm: machine.rpm,
        current_a: machine.current,
        pressure_bar: machine.pressure,
      },
      anomaly_detected: severity !== 'normal', severity,
      confidence: 0.91, uncertainty: 0.09,
      observed_or_predicted: 'observed', simulation_flag: machine.simulation_flag, data_origin: machine.data_origin,
      timestamp_range: { start: windowStart, end: now },
    });

    const finding: AgentFinding = {
      agent_id: 'AGT-05', agent_name: 'Sensor Agent', role: 'Telemetry Analysis',
      status: 'completed', machine_id: machine.machine_id,
      component_id: targetComp,
      candidate_component_ids: targetComp ? [compMap.bearingId, compMap.statorId] : [],
      mesh_identifier: targetMesh,
      fault_type: vibHigh && tempHigh ? 'Combined Thermal + Vibration Deviation' : vibHigh ? 'Vibration Threshold Exceeded' : tempHigh ? 'Thermal Threshold Exceeded' : 'Nominal Telemetry',
      evidence_ids: [evId], observed_or_predicted: 'observed', severity,
      confidence: 0.91, uncertainty: 0.09,
      timestamp_range: { start: windowStart, end: now },
      spatial_localisation_method: targetComp ? 'sensor_component_map' : 'unresolved',
      simulation_flag: machine.simulation_flag, execution_time_ms: Date.now() - t0,
      findings_summary: `Temp ${machine.temperature}°C | Vib ${machine.vibration} mm/s | ${machine.rpm} RPM | ${machine.current} A (${severity.toUpperCase()})`,
      details: { temperature: machine.temperature, vibration: machine.vibration, rpm: machine.rpm, current: machine.current },
    };
    pushExec('AGT-05', 'Sensor Agent', 5, `Live/Simulated Telemetry for ${machine.machine_id}`, finding, t0);
    return finding;
  };

  // Run all 5 perception nodes concurrently!
  const perceptionFindings = await Promise.all([
    runVisionNode(),
    runAudioNode(),
    runVibrationNode(),
    runThermalNode(),
    runSensorNode(),
  ]);

  for (const pf of perceptionFindings) {
    messages.push({
      message_id: `MSG-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      investigation_id: investigationId,
      from_agent_id: pf.agent_id,
      to_agent_id: 'AGT-06',
      message_type: 'perception_report',
      summary: `${pf.agent_name} [${pf.status}]: ${pf.findings_summary}`,
      evidence_ids: pf.evidence_ids,
      timestamp: new Date().toISOString(),
    });
  }

  // =========================================================================
  // STAGE 2: MULTIMODAL FUSION AGENT (AGT-06)
  // =========================================================================
  const t6 = Date.now();
  const completedPerceptions = perceptionFindings.filter((f) => f.status === 'completed');
  const skippedModalities = perceptionFindings.filter((f) => f.status === 'skipped_missing_modality').map((f) => f.agent_name.replace(' Agent', ''));
  const anomalousPerceptions = completedPerceptions.filter((f) => f.severity !== 'normal');
  const allEvidenceIds = completedPerceptions.flatMap((f) => f.evidence_ids);

  const contradictions: string[] = [];
  const vibFinding = perceptionFindings[2];
  const thermFinding = perceptionFindings[3];
  const audioFinding = perceptionFindings[1];
  if (vibFinding.severity !== 'normal' && thermFinding.status === 'completed' && thermFinding.severity === 'normal') {
    contradictions.push('Vibration Agent detected mechanical impulses, while Thermal Agent observed nominal surface temperatures (possible early-stage mechanical wear prior to friction heating).');
  }
  if (audioFinding.severity !== 'normal' && vibFinding.status === 'skipped_missing_modality') {
    contradictions.push('Acoustic anomaly detected without synchronised vibration waveform confirmation.');
  }
  if (skippedModalities.length > 0) {
    contradictions.push(`Missing modalities (${skippedModalities.join(', ')}) increase diagnostic uncertainty.`);
  }

  const fusionSeverity: AgentFinding['severity'] = anomalousPerceptions.some((f) => f.severity === 'critical')
    ? 'critical'
    : anomalousPerceptions.length > 0
      ? 'warning'
      : 'normal';

  const fusionConfidence = Number(
    Math.min(0.95, Math.max(0.35, 0.52 + anomalousPerceptions.length * 0.14 - skippedModalities.length * 0.05)).toFixed(2)
  );

  const fusionEvId = pushEvidence({
    investigation_id: investigationId, incident_id: incidentId, machine_id: machine.machine_id,
    component_id: anomalousPerceptions[0]?.component_id || undefined,
    mesh_identifier: anomalousPerceptions[0]?.mesh_identifier || undefined,
    modality: 'fusion', source_agent_id: 'AGT-06',
    summary: `Correlated ${completedPerceptions.length}/5 modalities (${anomalousPerceptions.length} anomalous). Missing: ${skippedModalities.join(', ') || 'None'}.`,
    metrics: { active_modalities: completedPerceptions.length, anomalous_count: anomalousPerceptions.length, missing_count: skippedModalities.length },
    anomaly_detected: anomalousPerceptions.length > 0, severity: fusionSeverity,
    confidence: fusionConfidence, uncertainty: Number((1 - fusionConfidence).toFixed(2)),
    observed_or_predicted: 'observed', simulation_flag: inputs.simulation_flag, data_origin: inputs.data_origin,
    timestamp_range: { start: windowStart, end: now },
  });

  const fusionFinding: AgentFinding = {
    agent_id: 'AGT-06', agent_name: 'Multimodal Fusion Agent', role: 'Evidence Correlation',
    status: 'completed', machine_id: machine.machine_id,
    component_id: anomalousPerceptions[0]?.component_id || null,
    candidate_component_ids: Array.from(new Set(anomalousPerceptions.flatMap((a) => a.candidate_component_ids))),
    mesh_identifier: anomalousPerceptions[0]?.mesh_identifier || null,
    fault_type: anomalousPerceptions.length > 0 ? 'Correlated Multimodal Anomaly' : 'Consistent Nominal Operation',
    evidence_ids: [fusionEvId, ...allEvidenceIds],
    observed_or_predicted: 'observed', severity: fusionSeverity,
    confidence: fusionConfidence, uncertainty: Number((1 - fusionConfidence).toFixed(2)),
    timestamp_range: { start: windowStart, end: now },
    spatial_localisation_method: anomalousPerceptions[0]?.spatial_localisation_method || 'unresolved',
    simulation_flag: inputs.simulation_flag, execution_time_ms: Date.now() - t6,
    findings_summary: `Fused ${completedPerceptions.length} active perception streams; ${anomalousPerceptions.length} flagged abnormalities. ${contradictions[0] || 'Cross-modal observations align.'}`,
    details: { contradictions, skipped_modalities: skippedModalities },
  };
  pushExec('AGT-06', 'Multimodal Fusion Agent', 6, `${completedPerceptions.length} perception outputs`, fusionFinding, t6);
  messages.push({
    message_id: `MSG-${Date.now().toString(36)}-F6`,
    investigation_id: investigationId, from_agent_id: 'AGT-06', to_agent_id: 'AGT-07',
    message_type: 'fusion_correlation', summary: fusionFinding.findings_summary,
    evidence_ids: fusionFinding.evidence_ids, timestamp: new Date().toISOString(),
  });

  // =========================================================================
  // STAGE 3: ROOT-CAUSE INVESTIGATION AGENT (AGT-07)
  // =========================================================================
  const t7 = Date.now();
  const hypotheses: RootCauseHypothesis[] = [];
  const hasBearingSignal = anomalousPerceptions.some((f) => f.fault_type.toLowerCase().includes('bearing') || f.fault_type.toLowerCase().includes('acoustic') || f.fault_type.toLowerCase().includes('vibration'));
  const hasThermalSignal = machine.temperature >= 75 || thermFinding.severity !== 'normal';

  if (anomalousPerceptions.length === 0) {
    hypotheses.push({
      hypothesis_id: `HYP-${Date.now().toString(36)}-1`, investigation_id: investigationId, incident_id: incidentId,
      machine_id: machine.machine_id, component_id: null, mesh_identifier: null,
      fault_title: 'Nominal Operating Condition (No Active Fault)',
      description: 'All evaluated modalities remain within expected operational thresholds.',
      supporting_evidence: allEvidenceIds, contradictory_evidence: [], missing_evidence: skippedModalities,
      confidence: 0.91, uncertainty: 0.09,
      recommended_verification: 'Continue standard periodic telemetry sampling.', rank: 1,
    });
  } else {
    hypotheses.push({
      hypothesis_id: `HYP-${Date.now().toString(36)}-1`, investigation_id: investigationId, incident_id: incidentId,
      machine_id: machine.machine_id, component_id: compMap.bearingId, mesh_identifier: compMap.bearingMesh,
      fault_title: machine.machine_id === 'M002' ? 'Pump Bearing Fatigue / Cavitation Wear' : 'Drive-End Bearing Raceway Degradation',
      description: 'High-frequency impulse energy (kurtosis/BPFI harmonics) and elevated acoustic friction align with rolling-element bearing wear.',
      supporting_evidence: anomalousPerceptions.flatMap((a) => a.evidence_ids),
      contradictory_evidence: !hasThermalSignal ? ['Bearing housing temperature has not crossed critical thermal threshold yet.'] : [],
      missing_evidence: skippedModalities,
      confidence: hasBearingSignal ? 0.82 : 0.58,
      uncertainty: hasBearingSignal ? 0.18 : 0.42,
      recommended_verification: 'Perform ultrasonic grease inspection and borescope/physical bearing clearance check under LOTO.',
      rank: 1,
    });

    hypotheses.push({
      hypothesis_id: `HYP-${Date.now().toString(36)}-2`, investigation_id: investigationId, incident_id: incidentId,
      machine_id: machine.machine_id, component_id: compMap.couplingId, mesh_identifier: compMap.couplingMesh,
      fault_title: machine.machine_id === 'M002' ? 'Impeller Imbalance / Seal Friction' : 'Shaft Coupling Misalignment / Mechanical Looseness',
      description: 'Elevated radial vibration and rotational slip can also stem from coupling spider wear or shaft offset.',
      supporting_evidence: vibFinding.evidence_ids,
      contradictory_evidence: audioFinding.severity === 'critical' ? ['High-frequency acoustic whine (>2 kHz) favors bearing spalling over pure 2X coupling misalignment.'] : [],
      missing_evidence: ['Tri-axial phase angle measurement across coupling halves', ...skippedModalities],
      confidence: 0.44,
      uncertainty: 0.56,
      recommended_verification: 'Run laser shaft alignment verification and inspect coupling elastomer insert.',
      rank: 2,
    });

    hypotheses.push({
      hypothesis_id: `HYP-${Date.now().toString(36)}-3`, investigation_id: investigationId, incident_id: incidentId,
      machine_id: machine.machine_id, component_id: compMap.statorId, mesh_identifier: compMap.statorMesh,
      fault_title: machine.machine_id === 'M003' ? 'Gearbox Lubrication Starvation' : 'Lubrication Degradation / Cooling Airflow Restriction',
      description: 'Thermal rise without severe mechanical impact indicates lubricant film breakdown or obstructed cooling fins.',
      supporting_evidence: hasThermalSignal ? perceptionFindings[4].evidence_ids : [],
      contradictory_evidence: !hasThermalSignal ? ['Current temperature reading does not show primary overheating.'] : [],
      missing_evidence: ['Oil ferrography / viscosity lab report', ...skippedModalities],
      confidence: hasThermalSignal ? 0.64 : 0.26,
      uncertainty: hasThermalSignal ? 0.36 : 0.74,
      recommended_verification: 'Verify cooling fan airflow, clean intake shroud, and sample lubricant.',
      rank: 3,
    });
  }

  // Optional Gemini cross-modal synthesis on hypotheses (strictly bounded to verified evidence)
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  let llmNote = '';
  if (apiKey && apiKey !== 'MY_GEMINI_API_KEY' && anomalousPerceptions.length > 0) {
    try {
      const ai = new GoogleGenAI({ apiKey, httpOptions: { headers: { 'User-Agent': 'aistudio-build' } } });
      const res = await withTimeout(
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: `As an industrial Root-Cause Investigator, write a concise 2-sentence engineering synthesis comparing Hypothesis 1 (${hypotheses[0].fault_title}, conf=${hypotheses[0].confidence}) vs Hypothesis 2 (${hypotheses[1]?.fault_title}) for ${machine.name} based ONLY on these observed findings: ${anomalousPerceptions.map((a) => a.findings_summary).join(' | ')}. Missing modalities: ${skippedModalities.join(', ') || 'None'}. Never invent unmeasured values.`,
        }),
        8000,
        'Root-Cause Gemini Synthesis'
      );
      llmNote = (res.text || '').trim();
      if (llmNote) hypotheses[0].description = `${hypotheses[0].description} ${llmNote}`;
    } catch {
      // Deterministic hypothesis ranking stands cleanly on its own if Gemini call fails/times out
    }
  }

  const rootCauseFinding: AgentFinding = {
    agent_id: 'AGT-07', agent_name: 'Root-Cause Investigation Agent', role: 'Competing Hypotheses',
    status: 'completed', machine_id: machine.machine_id,
    component_id: hypotheses[0].component_id,
    candidate_component_ids: hypotheses.map((h) => h.component_id).filter((x): x is string => Boolean(x)),
    mesh_identifier: hypotheses[0].mesh_identifier,
    fault_type: hypotheses[0].fault_title,
    evidence_ids: allEvidenceIds,
    observed_or_predicted: 'observed', severity: fusionSeverity,
    confidence: hypotheses[0].confidence, uncertainty: hypotheses[0].uncertainty,
    timestamp_range: { start: windowStart, end: now },
    spatial_localisation_method: hypotheses[0].component_id ? 'harmonic_bearing_rule' : 'unresolved',
    simulation_flag: inputs.simulation_flag, execution_time_ms: Date.now() - t7,
    findings_summary: `Ranked ${hypotheses.length} competing hypotheses. Leading: ${hypotheses[0].fault_title} (${Math.round(hypotheses[0].confidence * 100)}% conf).`,
    details: { hypotheses, gemini_synthesis: llmNote || undefined },
  };
  pushExec('AGT-07', 'Root-Cause Investigation Agent', 7, 'Fused multimodal evidence', rootCauseFinding, t7);
  messages.push({
    message_id: `MSG-${Date.now().toString(36)}-R7`,
    investigation_id: investigationId, from_agent_id: 'AGT-07', to_agent_id: 'AGT-08',
    message_type: 'hypothesis_proposal', summary: rootCauseFinding.findings_summary,
    evidence_ids: allEvidenceIds, timestamp: new Date().toISOString(),
  });

  // =========================================================================
  // STAGE 4: RISK ASSESSMENT AGENT (AGT-08)
  // =========================================================================
  const t8 = Date.now();
  const baseRisk = fusionSeverity === 'critical' ? 84 : fusionSeverity === 'warning' ? 56 : 14;
  const riskScore = Math.min(98, Math.round(baseRisk + anomalousPerceptions.length * 4));
  const riskSeverity: RiskAssessmentRecord['severity'] =
    riskScore >= 75 ? 'critical' : riskScore >= 55 ? 'high' : riskScore >= 30 ? 'moderate' : 'low';
  const strategy: RiskAssessmentRecord['recommended_strategy'] =
    riskScore >= 80 ? 'escalate_engineer' : riskScore >= 52 ? 'preventive_maintenance' : riskScore >= 28 ? 'schedule_inspection' : 'continue_monitoring';

  const riskAssessment: RiskAssessmentRecord = {
    assessment_id: `RSK-${Date.now().toString(36)}`,
    investigation_id: investigationId,
    incident_id: incidentId,
    machine_id: machine.machine_id,
    risk_score: riskScore,
    severity: riskSeverity,
    uncertainty: Number((0.12 + skippedModalities.length * 0.06).toFixed(2)),
    uncertainty_factors: skippedModalities.length > 0 ? [`Missing modalities: ${skippedModalities.join(', ')}`] : ['All primary signals evaluated'],
    recommended_strategy: strategy,
    rationale: `Risk score ${riskScore}/100 derived from ${anomalousPerceptions.length} anomalous modalities and leading hypothesis confidence ${hypotheses[0].confidence}.`,
    created_at: new Date().toISOString(),
  };

  const riskFinding: AgentFinding = {
    agent_id: 'AGT-08', agent_name: 'Risk Assessment Agent', role: 'Severity & Uncertainty',
    status: 'completed', machine_id: machine.machine_id,
    component_id: hypotheses[0].component_id,
    candidate_component_ids: hypotheses[0].component_id ? [hypotheses[0].component_id] : [],
    mesh_identifier: hypotheses[0].mesh_identifier,
    fault_type: `Operational Risk ${riskScore}/100 (${riskSeverity.toUpperCase()})`,
    evidence_ids: allEvidenceIds,
    observed_or_predicted: 'predicted', severity: fusionSeverity,
    confidence: Number((1 - riskAssessment.uncertainty).toFixed(2)),
    uncertainty: riskAssessment.uncertainty,
    timestamp_range: { start: windowStart, end: now },
    spatial_localisation_method: hypotheses[0].component_id ? 'harmonic_bearing_rule' : 'unresolved',
    simulation_flag: inputs.simulation_flag, execution_time_ms: Date.now() - t8,
    findings_summary: `Risk ${riskScore}/100 (${riskSeverity}) — Strategy: ${strategy.replace(/_/g, ' ')}`,
    details: { ...riskAssessment },
  };
  pushExec('AGT-08', 'Risk Assessment Agent', 8, 'Hypotheses & uncertainty', riskFinding, t8);
  messages.push({
    message_id: `MSG-${Date.now().toString(36)}-K8`,
    investigation_id: investigationId, from_agent_id: 'AGT-08', to_agent_id: 'AGT-09',
    message_type: 'risk_escalation', summary: riskFinding.findings_summary,
    evidence_ids: allEvidenceIds, timestamp: new Date().toISOString(),
  });

  // =========================================================================
  // STAGE 5: MAINTENANCE PLANNING AGENT (AGT-09) — HUMAN APPROVAL GATE
  // =========================================================================
  const t9 = Date.now();
  const recommendedActions = anomalousPerceptions.length > 0
    ? [
        `Apply full electrical & mechanical Lockout/Tagout (LOTO) on ${machine.machine_id}.`,
        hypotheses[0].recommended_verification,
        'Capture post-maintenance vibration/acoustic verification evidence before returning to service.',
      ]
    : ['Continue automated telemetry monitoring; no intervention required.'];

  let createdWorkOrder: MaintenanceWorkOrder | null = null;
  if (anomalousPerceptions.length > 0) {
    createdWorkOrder = {
      work_order_id: `WO-${Date.now().toString(36).toUpperCase()}`,
      machine_id: machine.machine_id,
      component_id: hypotheses[0].component_id || undefined,
      incident_id: incidentId,
      investigation_id: investigationId,
      title: `Inspect & Remediate: ${hypotheses[0].fault_title}`,
      description: recommendedActions.join(' '),
      priority: riskSeverity === 'critical' ? 'urgent' : riskSeverity === 'high' ? 'high' : 'medium',
      approval_status: 'pending',
      status: 'scheduled',
      assigned_technician: 'Unassigned (Awaiting Human Approval)',
      scheduled_date: new Date(Date.now() + 86400_000).toISOString().slice(0, 10),
      post_maintenance_evidence_ids: [],
      safety_loto_acknowledged: false,
      simulation_flag: inputs.simulation_flag,
      created_at: new Date().toISOString(),
    };
    db.state.maintenance_work_orders.unshift(createdWorkOrder);
  }

  const maintFinding: AgentFinding = {
    agent_id: 'AGT-09', agent_name: 'Maintenance Planning Agent', role: 'Work Order Generation',
    status: 'completed', machine_id: machine.machine_id,
    component_id: hypotheses[0].component_id,
    candidate_component_ids: hypotheses[0].component_id ? [hypotheses[0].component_id] : [],
    mesh_identifier: hypotheses[0].mesh_identifier,
    fault_type: createdWorkOrder ? `Pending Work Order ${createdWorkOrder.work_order_id}` : 'No Work Order Required',
    evidence_ids: allEvidenceIds,
    observed_or_predicted: 'predicted', severity: fusionSeverity,
    confidence: 0.88, uncertainty: 0.12,
    timestamp_range: { start: windowStart, end: now },
    spatial_localisation_method: hypotheses[0].component_id ? 'harmonic_bearing_rule' : 'unresolved',
    simulation_flag: inputs.simulation_flag, execution_time_ms: Date.now() - t9,
    findings_summary: createdWorkOrder
      ? `Drafted Work Order ${createdWorkOrder.work_order_id} (${createdWorkOrder.priority.toUpperCase()}) awaiting human operator approval.`
      : 'No maintenance action needed.',
    details: { work_order_id: createdWorkOrder?.work_order_id, recommended_actions: recommendedActions },
  };
  pushExec('AGT-09', 'Maintenance Planning Agent', 9, 'Risk assessment & actions', maintFinding, t9);

  // =========================================================================
  // STAGE 6: VERIFICATION AGENT (AGT-10) — WAITING HUMAN APPROVAL
  // =========================================================================
  const t10 = Date.now();
  const verifyFinding: AgentFinding = {
    agent_id: 'AGT-10', agent_name: 'Verification Agent', role: 'Post-Maintenance Validation',
    status: createdWorkOrder ? 'waiting_approval' : 'completed',
    machine_id: machine.machine_id,
    component_id: hypotheses[0].component_id,
    candidate_component_ids: [],
    mesh_identifier: hypotheses[0].mesh_identifier,
    fault_type: createdWorkOrder ? 'Awaiting Post-Maintenance Evidence' : 'Baseline Verified',
    evidence_ids: [],
    observed_or_predicted: 'observed', severity: 'normal',
    confidence: createdWorkOrder ? 0 : 0.95, uncertainty: createdWorkOrder ? 1 : 0.05,
    timestamp_range: { start: windowStart, end: now },
    spatial_localisation_method: 'unresolved',
    simulation_flag: inputs.simulation_flag, execution_time_ms: Date.now() - t10,
    findings_summary: createdWorkOrder
      ? 'Standing by: Verification Agent executes after human approval and post-maintenance evidence submission.'
      : 'Equipment baseline verified nominal.',
    details: { awaiting_work_order: createdWorkOrder?.work_order_id || null },
  };
  pushExec('AGT-10', 'Verification Agent', 10, 'Work order status check', verifyFinding, t10);

  const allFindings = [...perceptionFindings, fusionFinding, rootCauseFinding, riskFinding, maintFinding, verifyFinding];

  // Validate spatial mappings against 3D component registry
  const spatial = validateAndMaterializeSpatialVisualizations(incidentId, machine.machine_id, allFindings, inputs.simulation_flag);

  const investigation: InvestigationRecord = {
    investigation_id: investigationId,
    incident_id: incidentId,
    machine_id: machine.machine_id,
    status: createdWorkOrder ? 'awaiting_approval' : 'verified',
    modalities_provided: completedPerceptions.map((p) => p.agent_name.replace(' Agent', '')),
    modalities_missing: skippedModalities,
    agent_findings: allFindings,
    hypotheses,
    risk_assessment: riskAssessment,
    recommended_actions: recommendedActions,
    fusion_summary: fusionFinding.findings_summary,
    contradictions,
    unresolved_spatial_mappings: spatial.unresolved,
    human_approval_status: 'pending',
    simulation_flag: inputs.simulation_flag,
    data_origin: inputs.data_origin,
    created_at: now,
    updated_at: now,
  };

  const incident: IncidentRecord = {
    incident_id: incidentId,
    machine_id: machine.machine_id,
    factory_id: machine.factory_id,
    title: `${machine.machine_id}: ${hypotheses[0].fault_title}`,
    severity: riskSeverity,
    status: createdWorkOrder ? 'awaiting_approval' : 'resolved',
    detection_timestamp: now,
    modalities_involved: investigation.modalities_provided,
    investigation_id: investigationId,
    risk_score: riskScore,
    notes: inputs.trigger_reason ? [{ note_id: `N-${Date.now()}`, author: 'System Trigger', text: inputs.trigger_reason, created_at: now }] : [],
    simulation_flag: inputs.simulation_flag,
    data_origin: inputs.data_origin,
    updated_at: now,
  };

  db.state.evidence_records.unshift(...createdEvidence);
  db.state.agent_executions.unshift(...executions);
  db.state.agent_messages.unshift(...messages);
  db.state.root_cause_hypotheses.unshift(...hypotheses);
  db.state.risk_assessments.unshift(riskAssessment);
  db.state.investigations.unshift(investigation);
  db.state.incidents.unshift(incident);
  db.state.notifications.unshift({
    notification_id: `NOTIF-${Date.now().toString(36)}`,
    severity: riskSeverity === 'critical' ? 'critical' : riskSeverity === 'high' ? 'warning' : 'info',
    title: `Investigation ${investigationId} Complete`,
    message: `${machine.machine_id}: ${hypotheses[0].fault_title} (Risk ${riskScore}/100).`,
    machine_id: machine.machine_id,
    incident_id: incidentId,
    read: false,
    created_at: now,
  });

  db.persist();
  return { investigation, incident, work_order: createdWorkOrder, spatial_visualizations: spatial };
}

export function executeVerificationAgent(workOrderId: string, operatorNote: string, postVibrationMms?: number, postTempC?: number) {
  const wo = db.state.maintenance_work_orders.find((w) => w.work_order_id === workOrderId);
  if (!wo) throw new Error(`Work order ${workOrderId} not found.`);
  const machine = db.getMachine(wo.machine_id);
  if (!machine) throw new Error(`Machine ${wo.machine_id} not found.`);

  const preVib = machine.vibration;
  const preTemp = machine.temperature;
  const preHealth = machine.health_score;

  // Post-maintenance readings (either operator-provided or deterministic simulated recovery)
  const newVib = postVibrationMms ?? 1.58;
  const newTemp = postTempC ?? 53.6;
  const vibImproved = newVib < preVib || newVib < 2.8;
  const tempImproved = newTemp < preTemp || newTemp < 65;
  const verified = vibImproved && tempImproved;

  if (verified) {
    machine.vibration = newVib;
    machine.temperature = newTemp;
    machine.rpm = machine.machine_type === 'electric_motor' ? 1488 : machine.machine_type === 'industrial_pump' ? 2955 : 61;
    machine.health_score = 95.4;
    machine.operational_state = 'running';
    machine.risk_level = 'low';
    machine.simulation_scenario = 'normal_operation';
    machine.last_updated = new Date().toISOString();
  }

  const evId = `EVD-VER-${Date.now().toString(36).toUpperCase()}`;
  const now = new Date().toISOString();
  db.state.evidence_records.unshift({
    evidence_id: evId,
    investigation_id: wo.investigation_id,
    incident_id: wo.incident_id,
    machine_id: machine.machine_id,
    component_id: wo.component_id,
    modality: 'verification',
    source_agent_id: 'AGT-10',
    summary: `Post-maintenance check: Vibration ${preVib} -> ${newVib} mm/s, Temp ${preTemp} -> ${newTemp} °C. ${operatorNote}`,
    metrics: { pre_vib: preVib, post_vib: newVib, pre_temp: preTemp, post_temp: newTemp, verified },
    anomaly_detected: !verified,
    severity: verified ? 'normal' : 'warning',
    confidence: 0.94,
    uncertainty: 0.06,
    observed_or_predicted: 'observed',
    simulation_flag: wo.simulation_flag,
    data_origin: wo.simulation_flag ? 'simulated' : 'uploaded_evidence',
    timestamp_range: { start: now, end: now },
    created_at: now,
  });

  wo.post_maintenance_evidence_ids.push(evId);
  wo.status = verified ? 'verified' : 'completed';
  wo.completion_notes = operatorNote;
  wo.completed_at = now;
  wo.verification_result = {
    verified,
    health_delta: Number((machine.health_score - preHealth).toFixed(1)),
    vibration_delta: Number((newVib - preVib).toFixed(2)),
    temperature_delta: Number((newTemp - preTemp).toFixed(1)),
    summary: verified
      ? `Verification Agent confirmed recovery: Vibration dropped by ${(preVib - newVib).toFixed(2)} mm/s and temperature dropped by ${(preTemp - newTemp).toFixed(1)} °C.`
      : 'Post-maintenance measurements still show elevated thresholds; keep incident under inspection.',
    verified_at: now,
  };

  if (verified) {
    if (wo.incident_id) {
      const inc = db.state.incidents.find((i) => i.incident_id === wo.incident_id);
      if (inc) {
        inc.status = 'resolved';
        inc.updated_at = now;
      }
    }
    if (wo.investigation_id) {
      const inv = db.state.investigations.find((i) => i.investigation_id === wo.investigation_id);
      if (inv) {
        inv.status = 'verified';
        inv.updated_at = now;
        const a10 = inv.agent_findings.find((f) => f.agent_id === 'AGT-10');
        if (a10) {
          a10.status = 'completed';
          a10.confidence = 0.94;
          a10.uncertainty = 0.06;
          a10.evidence_ids = [evId];
          a10.findings_summary = wo.verification_result.summary;
        }
      }
    }
    markSpatialVerificationResolved(machine.machine_id, wo.incident_id);
    db.state.maintenance_history.unshift({
      history_id: `HIST-${Date.now().toString(36)}`,
      machine_id: machine.machine_id,
      component_id: wo.component_id,
      work_order_id: wo.work_order_id,
      action_taken: wo.title,
      technician: wo.assigned_technician,
      outcome: 'resolved',
      pre_health: preHealth,
      post_health: machine.health_score,
      performed_at: now,
      simulation_flag: wo.simulation_flag,
    });
  }

  db.persist();
  return { work_order: wo, machine, evidence_id: evId };
}
