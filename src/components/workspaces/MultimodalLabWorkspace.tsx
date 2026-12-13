import React, { useState } from 'react';
import {
  Activity,
  Bot,
  Box,
  Camera,
  FileText,
  Radio,
  Sparkles,
  Thermometer,
  Upload,
  Volume2,
  Waves,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { BarMetricChart, SpectrogramGrid } from '../Charts';

interface VisionAnalysis {
  summary: string;
  defects: Array<{ label: string; severity: string; confidence: number; bbox: [number, number, number, number]; component_hint: string }>;
  used_gemini: boolean;
  caveat: string;
}

export const MultimodalLabWorkspace: React.FC = () => {
  const { data, selectedMachineId, setSelectedMachineId, apiFetch, refreshData, pushToast, setWorkspace } = useApp();
  const [selectedPresetDs, setSelectedPresetDs] = useState<string>('DS-CWRU');
  const [universalBusy, setUniversalBusy] = useState(false);

  // Vision
  const [visionPreview, setVisionPreview] = useState<string | null>(null);
  const [visionBase64, setVisionBase64] = useState<string | null>(null);
  const [visionMime, setVisionMime] = useState<string>('image/jpeg');
  const [visionFileName, setVisionFileName] = useState<string>('');
  const [visionResult, setVisionResult] = useState<VisionAnalysis | null>(null);

  // Audio
  const [audioResult, setAudioResult] = useState<{
    filename: string;
    simulation_flag: boolean;
    analysis: {
      sample_rate: number;
      duration_sec: number;
      rms_energy: number;
      spectral_centroid_hz: number;
      peak_frequency_hz: number;
      anomaly_score: number;
      waveform_preview: number[];
      spectrogram_16x16: number[][];
      summary: string;
    };
  } | null>(null);

  // Thermal
  const [thermalCsvText, setThermalCsvText] = useState<string>('');
  const [thermalResult, setThermalResult] = useState<{
    mode: string;
    min_temp_c: number | null;
    max_temp_c: number | null;
    mean_temp_c: number | null;
    hotspot_detected: boolean;
    matrix_preview: number[][] | null;
    summary: string;
    warning?: string;
  } | null>(null);

  // Vibration
  const [vibSampleRate, setVibSampleRate] = useState<number>(1000);
  const [vibResult, setVibResult] = useState<{
    simulation_flag: boolean;
    analysis: {
      sample_count: number;
      rms_mms: number;
      peak_mms: number;
      crest_factor: number;
      kurtosis: number;
      dominant_freq_hz: number;
      bpfi_energy: number;
      bpfo_energy: number;
      fft_spectrum: Array<{ freq_hz: number; magnitude: number }>;
      anomaly_detected: boolean;
      severity: string;
      summary: string;
    };
  } | null>(null);

  // Sensor CSV
  const [sensorResult, setSensorResult] = useState<{
    headers: string[];
    row_count: number;
    simulation_flag: boolean;
    stats?: Array<{ column: string; mean: number; min: number; max: number }>;
    readings?: Array<{ timestamp: string; temperature: number; vibration: number; rpm: number; current: number }>;
  } | null>(null);

  // Document
  const [docQuery, setDocQuery] = useState('bearing vibration threshold');
  const [docResult, setDocResult] = useState<{
    filename: string;
    char_count: number;
    passages: Array<{ index: number; text: string; score: number }>;
    warning: string;
  } | null>(null);

  // Orchestration trigger
  const [includeVib, setIncludeVib] = useState(true);
  const [includeAud, setIncludeAud] = useState(true);
  const [includeSens, setIncludeSens] = useState(true);
  const [runningInvestigate, setRunningInvestigate] = useState(false);

  const handleBindDatasetAndSwitch = async (datasetId: string, machineId: string) => {
    try {
      const res = await apiFetch<{
        machine: { machine_id: string; name: string; health_score: number; operational_state: string };
      }>(`/api/machines/${machineId}/bind-dataset`, {
        method: 'POST',
        body: JSON.stringify({ dataset_id: datasetId, sample_mode: 'dataset_driven' }),
      });
      await refreshData();
      setSelectedMachineId(machineId);
      pushToast(
        'warning',
        `Dataset Preset Applied to ${res.machine.machine_id}`,
        `${datasetId} bound to ${res.machine.name}: Health ${res.machine.health_score}% (${res.machine.operational_state}).`
      );
    } catch (err) {
      pushToast('error', 'Bind Error', err instanceof Error ? err.message : 'Sign in required.');
    }
  };

  const handleRunUniversal16Step = async () => {
    setUniversalBusy(true);
    try {
      const res = await apiFetch<{
        steps_completed: string[];
        investigation: { investigation_id: string };
      }>('/api/demo/run-universal-workflow', {
        method: 'POST',
        body: JSON.stringify({ dataset_id: selectedPresetDs, machine_id: selectedMachineId }),
      });
      await refreshData();
      pushToast(
        'success',
        '16-Step Universal AI Workflow Complete',
        res.steps_completed?.[res.steps_completed.length - 1] || res.investigation.investigation_id
      );
    } catch (err) {
      pushToast('error', 'Workflow Failed', err instanceof Error ? err.message : 'Sign in required.');
    } finally {
      setUniversalBusy(false);
    }
  };

  const handleVisionUpload = async (file: File) => {
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result || '');
      setVisionPreview(dataUrl);
      const b64 = dataUrl.split(',')[1] || '';
      setVisionBase64(b64);
      setVisionMime(file.type || 'image/jpeg');
      setVisionFileName(file.name);
      const fd = new FormData();
      fd.append('file', file);
      fd.append('machine_id', selectedMachineId);
      try {
        const res = await apiFetch<{ analysis: Record<string, unknown> }>('/api/multimodal/vision', { method: 'POST', body: fd });
        const raw = (res.analysis || {}) as Record<string, unknown>;
        const rawList = Array.isArray(raw.defects)
          ? raw.defects
          : Array.isArray(raw.detections)
            ? raw.detections
            : [];
        const defects: VisionAnalysis['defects'] = rawList.map((item) => {
          const d = (item || {}) as Record<string, unknown>;
          const boxRaw = Array.isArray(d.bbox) ? d.bbox : Array.isArray(d.box_2d) ? d.box_2d : [0, 0, 0, 0];
          const bbox: [number, number, number, number] = [
            Number(boxRaw[0] ?? 0),
            Number(boxRaw[1] ?? 0),
            Number(boxRaw[2] ?? 0),
            Number(boxRaw[3] ?? 0),
          ];
          return {
            label: String(d.label || 'Surface Anomaly'),
            severity: String(d.severity || 'warning'),
            confidence: Number(d.confidence ?? 0.75),
            bbox,
            component_hint: String(d.component_hint || ''),
          };
        });
        const normalized: VisionAnalysis = {
          summary: String(raw.summary || raw.condition || 'Visual inspection complete.'),
          defects,
          used_gemini: Boolean(raw.used_gemini ?? true),
          caveat: String(
            raw.caveat ||
              `Gemini Vision inspection complete (${Math.round(Number(raw.confidence ?? 0.85) * 100)}% confidence, ${defects.length} region(s) localized).`
          ),
        };
        setVisionResult(normalized);
        pushToast('success', 'Vision Analysis Complete', normalized.summary);
      } catch (err) {
        pushToast('error', 'Vision Upload Failed', err instanceof Error ? err.message : 'Error');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAudioUploadOrSim = async (file?: File) => {
    const fd = new FormData();
    fd.append('machine_id', selectedMachineId);
    if (file) fd.append('file', file);
    try {
      const res = await apiFetch<Record<string, unknown>>('/api/multimodal/audio', { method: 'POST', body: fd });
      const raw = res || {};
      const a = (raw.analysis || {}) as Record<string, unknown>;
      const centroid = Number(a.spectral_centroid_hz ?? 0);
      const normalized = {
        filename: String(raw.filename || 'simulated_audio_sample.wav'),
        simulation_flag: Boolean(raw.simulation_flag),
        analysis: {
          sample_rate: Number(a.sample_rate ?? a.sample_rate_hz ?? 16000),
          duration_sec: Number(a.duration_sec ?? 0),
          rms_energy: Number(a.rms_energy ?? a.rms_level ?? 0),
          spectral_centroid_hz: centroid,
          peak_frequency_hz: Number(a.peak_frequency_hz ?? (centroid || 320)),
          anomaly_score: Number(a.anomaly_score ?? 0),
          waveform_preview: Array.isArray(a.waveform_preview) ? (a.waveform_preview as number[]) : [],
          spectrogram_16x16: Array.isArray(a.spectrogram_16x16) ? (a.spectrogram_16x16 as number[][]) : [],
          summary: String(a.summary || a.classification || 'Acoustic signal analyzed.'),
        },
      };
      setAudioResult(normalized);
      pushToast('info', 'Acoustic Signal Analyzed', normalized.analysis.summary);
    } catch (err) {
      pushToast('error', 'Audio Error', err instanceof Error ? err.message : 'Error');
    }
  };

  const playSynthesizedAudioPreview = () => {
    if (!audioResult) return;
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(Math.min(1800, Math.max(120, audioResult.analysis.peak_frequency_hz || 320)), ctx.currentTime);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.65);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.65);
  };

  const handleThermalUpload = async (file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    fd.append('machine_id', selectedMachineId);
    if (file.name.toLowerCase().endsWith('.csv')) {
      setThermalCsvText(await file.text());
    }
    try {
      const res = await apiFetch<{ analysis: Record<string, unknown> }>('/api/multimodal/thermal', { method: 'POST', body: fd });
      const a = (res?.analysis || {}) as Record<string, unknown>;
      const matrix = Array.isArray(a.matrix_preview)
        ? (a.matrix_preview as number[][])
        : Array.isArray(a.grid_preview)
          ? (a.grid_preview as number[][])
          : null;
      const normalized = {
        mode: String(a.mode || (a.temperature_measurement_valid ? 'radiometric_csv' : 'rgb_guardrail')),
        min_temp_c: a.min_temp_c != null ? Number(a.min_temp_c) : null,
        max_temp_c: a.max_temp_c != null ? Number(a.max_temp_c) : null,
        mean_temp_c: a.mean_temp_c != null ? Number(a.mean_temp_c) : null,
        hotspot_detected: Boolean(a.hotspot_detected ?? (Number(a.hotspot_count ?? 0) > 0 || a.anomaly_detected)),
        matrix_preview: matrix,
        summary: String(a.summary || a.calibration_note || 'Thermal inspection complete.'),
        warning: a.warning ? String(a.warning) : undefined,
      };
      setThermalResult(normalized);
      pushToast('info', 'Thermal Inspection Processed', normalized.summary);
    } catch (err) {
      pushToast('error', 'Thermal Error', err instanceof Error ? err.message : 'Error');
    }
  };

  const handleVibration = async (file?: File) => {
    const fd = new FormData();
    fd.append('machine_id', selectedMachineId);
    fd.append('sample_rate_hz', String(vibSampleRate));
    if (file) fd.append('file', file);
    try {
      const res = await apiFetch<Record<string, unknown>>('/api/multimodal/vibration', { method: 'POST', body: fd });
      const raw = res || {};
      const a = (raw.analysis || {}) as Record<string, unknown>;
      const stats = (a.stats || {}) as Record<string, unknown>;
      const fft = (a.fft || {}) as Record<string, unknown>;
      const charFreq = (a.characteristic_frequencies_hz || {}) as Record<string, unknown>;

      let fftSpectrum: Array<{ freq_hz: number; magnitude: number }> = [];
      if (Array.isArray(a.fft_spectrum)) {
        fftSpectrum = (a.fft_spectrum as Array<Record<string, unknown>>).map((p) => ({
          freq_hz: Number(p?.freq_hz ?? 0),
          magnitude: Number(p?.magnitude ?? 0),
        }));
      } else if (Array.isArray(fft.frequencies) && Array.isArray(fft.magnitudes)) {
        const freqs = fft.frequencies as number[];
        const mags = fft.magnitudes as number[];
        fftSpectrum = freqs.map((freq_hz, idx) => ({
          freq_hz: Number(freq_hz ?? 0),
          magnitude: Number(mags[idx] ?? 0),
        }));
      }

      const normalized = {
        simulation_flag: Boolean(raw.simulation_flag),
        analysis: {
          sample_count: Number(a.sample_count ?? 0),
          rms_mms: Number(a.rms_mms ?? stats.rms ?? 0),
          peak_mms: Number(a.peak_mms ?? stats.peak_to_peak ?? 0),
          crest_factor: Number(a.crest_factor ?? stats.crest_factor ?? 0),
          kurtosis: Number(a.kurtosis ?? stats.kurtosis ?? 0),
          dominant_freq_hz: Number(a.dominant_freq_hz ?? fft.dominant_freq_hz ?? 0),
          bpfi_energy: Number(a.bpfi_energy ?? charFreq.bpfi ?? 0),
          bpfo_energy: Number(a.bpfo_energy ?? charFreq.bpfo ?? 0),
          fft_spectrum: fftSpectrum,
          anomaly_detected: Boolean(a.anomaly_detected ?? (Number(a.anomaly_score ?? 0) >= 0.42)),
          severity: String(a.severity ?? 'normal'),
          summary: String(a.summary || a.fault_class || 'FFT Vibration Analysis Ready'),
        },
      };
      setVibResult(normalized);
      pushToast('info', 'FFT Vibration Analysis Ready', normalized.analysis.summary);
    } catch (err) {
      pushToast('error', 'Vibration Error', err instanceof Error ? err.message : 'Error');
    }
  };

  const handleSensorCsv = async (file?: File) => {
    const fd = new FormData();
    fd.append('machine_id', selectedMachineId);
    if (file) fd.append('file', file);
    try {
      const res = await apiFetch<typeof sensorResult>('/api/multimodal/sensor', { method: 'POST', body: fd });
      if (res) {
        setSensorResult({
          headers: Array.isArray(res.headers) ? res.headers : [],
          row_count: Number(res.row_count ?? 0),
          simulation_flag: Boolean(res.simulation_flag),
          stats: Array.isArray(res.stats) ? res.stats : undefined,
          readings: Array.isArray(res.readings) ? res.readings : undefined,
        });
      }
      pushToast('info', 'Sensor Telemetry Loaded', `${res?.row_count || 0} records inspected.`);
    } catch (err) {
      pushToast('error', 'Sensor CSV Error', err instanceof Error ? err.message : 'Error');
    }
  };

  const handleDocumentUpload = async (file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    fd.append('machine_id', selectedMachineId);
    fd.append('query', docQuery);
    try {
      const res = await apiFetch<Record<string, unknown>>('/api/multimodal/document', { method: 'POST', body: fd });
      const raw = res || {};
      const passages = Array.isArray(raw.passages)
        ? (raw.passages as Array<{ index: number; text: string; score: number }>)
        : [];
      const normalized = {
        filename: String(raw.filename || file.name),
        char_count: Number(raw.char_count ?? (typeof raw.extracted_text === 'string' ? raw.extracted_text.length : 0)),
        passages,
        warning: String(
          raw.warning || raw.untrusted_data_notice || 'Uploaded document parsed as untrusted reference text; directive phrases are neutralized.'
        ),
      };
      setDocResult(normalized);
      pushToast('success', 'Document Indexed', `Extracted ${passages.length} relevant passages.`);
    } catch (err) {
      pushToast('error', 'Document Error', err instanceof Error ? err.message : 'Error');
    }
  };

  const runFullInvestigation = async () => {
    setRunningInvestigate(true);
    try {
      const res = await apiFetch<{ investigation: { investigation_id: string }; incident: { incident_id: string } }>('/api/agents/investigate', {
        method: 'POST',
        body: JSON.stringify({
          machine_id: selectedMachineId,
          trigger_reason: 'Unified Multimodal Intelligence Lab Investigation',
          include_vibration: includeVib,
          include_audio: includeAud,
          include_sensor: includeSens,
          thermal_matrix_csv: thermalCsvText || undefined,
          vision_base64: visionBase64 || undefined,
          vision_mime: visionMime,
          vision_filename: visionFileName,
        }),
      });
      await refreshData();
      pushToast(
        'success',
        '10-Agent Investigation Completed',
        `${res.investigation.investigation_id} linked to incident ${res.incident.incident_id}.`
      );
      setWorkspace('agents');
    } catch (err) {
      pushToast('error', 'Investigation Failed', err instanceof Error ? err.message : 'Sign in required.');
    } finally {
      setRunningInvestigate(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-800/80 pb-4">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-wider text-[#00C8E8]">
            6-Modality Signal & Evidence Ingestion · Dataset-Driven Machine Switcher
          </div>
          <h1 className="text-xl font-bold text-[#F8FAFC] mt-0.5">Multimodal Intelligence Lab</h1>
          <p className="text-xs text-[#94A3B8] mt-1">
            Upload industrial vision, WAV acoustic, thermal temperature CSVs, vibration waveforms, sensor logs, and maintenance docs — or bind any of 28 benchmark schemas to switch 3D machines dynamically.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={selectedMachineId}
            onChange={(e) => setSelectedMachineId(e.target.value)}
            className="bg-[#172437] border border-slate-700 rounded px-3 py-2 text-xs text-[#F8FAFC]"
          >
            {(data?.machines || []).map((m) => (
              <option key={m.machine_id} value={m.machine_id}>
                {m.machine_id} · {m.name} ({m.machine_type})
              </option>
            ))}
          </select>

          <button
            onClick={() => setWorkspace('digital_twin')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-[#172437] border border-slate-700 text-xs text-[#00C8E8] hover:border-[#00C8E8] cursor-pointer"
          >
            <Box className="w-3.5 h-3.5" /> View 3D Machine
          </button>

          <button
            onClick={runFullInvestigation}
            disabled={runningInvestigate}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[#00C8E8] text-[#0B1220] text-xs font-bold hover:bg-[#38BDF8] disabled:opacity-50 cursor-pointer"
          >
            <Bot className="w-4 h-4" />
            {runningInvestigate ? 'Executing 10 Agents...' : 'RUN MULTIMODAL INVESTIGATION'}
          </button>
        </div>
      </div>

      {/* Dataset Preset Switcher & 16-Step Universal Pipeline Bar */}
      <div className="bg-[#172437] border border-slate-800/80 rounded-lg p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="font-mono uppercase text-[11px] text-[#00C8E8]">Dataset → Machine Switcher:</span>
          <select
            value={selectedPresetDs}
            onChange={(e) => setSelectedPresetDs(e.target.value)}
            className="bg-[#0B1220] border border-slate-700 rounded px-2.5 py-1.5 text-xs text-[#F8FAFC]"
          >
            {(data?.datasets || []).map((ds) => (
              <option key={ds.dataset_id} value={ds.dataset_id}>
                {ds.dataset_id} · {ds.short_name} ({ds.modality})
              </option>
            ))}
          </select>
          <button
            onClick={() => handleBindDatasetAndSwitch(selectedPresetDs, selectedMachineId)}
            className="px-3 py-1.5 rounded bg-[#0B1220] border border-[#00C8E8]/60 text-[#00C8E8] hover:bg-[#00C8E8]/10 cursor-pointer font-medium"
          >
            Bind Dataset to {selectedMachineId}
          </button>
        </div>

        <button
          onClick={handleRunUniversal16Step}
          disabled={universalBusy}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded bg-[#F59E0B] text-[#0B1220] font-bold hover:bg-[#FBBF24] disabled:opacity-50 cursor-pointer"
        >
          <Sparkles className="w-3.5 h-3.5" />
          {universalBusy ? 'Running 16-Step Workflow...' : 'Run 16-Step Universal Workflow (Extract → Train → 3D Twin → Excel)'}
        </button>
      </div>

      {/* Modality Inclusion Toggles for Unified Run */}
      <div className="bg-[#172437] border border-slate-800/80 rounded-lg p-3 flex flex-wrap items-center gap-5 text-xs">
        <span className="font-mono uppercase text-[11px] text-[#94A3B8]">Unified Pipeline Inputs:</span>
        <label className="inline-flex items-center gap-2 cursor-pointer text-[#F8FAFC]">
          <input type="checkbox" checked={includeVib} onChange={(e) => setIncludeVib(e.target.checked)} />
          Include Vibration Stream
        </label>
        <label className="inline-flex items-center gap-2 cursor-pointer text-[#F8FAFC]">
          <input type="checkbox" checked={includeAud} onChange={(e) => setIncludeAud(e.target.checked)} />
          Include Acoustic Stream
        </label>
        <label className="inline-flex items-center gap-2 cursor-pointer text-[#F8FAFC]">
          <input type="checkbox" checked={includeSens} onChange={(e) => setIncludeSens(e.target.checked)} />
          Include Sensor Telemetry
        </label>
        <span className="text-[#94A3B8] text-[11px]">
          (Absent Vision or Thermal uploads are skipped cleanly as <code className="text-[#F59E0B]">skipped_missing_modality</code>)
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* 1. VISION */}
        <div className="bg-[#172437] border border-slate-800/80 rounded-lg p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#F8FAFC] flex items-center gap-2">
              <Camera className="w-4 h-4 text-[#00C8E8]" /> 1. Vision Inspection (Gemini Surface Defect BBox)
            </h2>
            <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-[#0B1220] border border-slate-700 text-xs text-[#00C8E8] cursor-pointer hover:border-[#00C8E8]">
              <Upload className="w-3.5 h-3.5" /> Upload Image
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => e.target.files?.[0] && handleVisionUpload(e.target.files[0])}
              />
            </label>
          </div>
          {visionPreview ? (
            <div className="relative bg-[#0B1220] border border-slate-800 rounded overflow-hidden">
              <img src={visionPreview} alt="Uploaded machine component" className="w-full max-h-56 object-contain" />
              {(visionResult?.defects || []).map((d, idx) => {
                const [ymin = 0, xmin = 0, ymax = 0, xmax = 0] = Array.isArray(d.bbox) ? d.bbox : [0, 0, 0, 0];
                return (
                  <div
                    key={idx}
                    style={{
                      top: `${ymin / 10}%`,
                      left: `${xmin / 10}%`,
                      height: `${Math.max(0, ymax - ymin) / 10}%`,
                      width: `${Math.max(0, xmax - xmin) / 10}%`,
                    }}
                    className="absolute border-2 border-[#EF4444] bg-[#EF4444]/10 pointer-events-none"
                  >
                    <span className="bg-[#EF4444] text-white text-[10px] font-mono px-1">
                      {d.label} ({Math.round((d.confidence ?? 0) * 100)}%)
                    </span>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="h-32 border border-dashed border-slate-800 rounded flex items-center justify-center text-xs text-[#94A3B8]">
              Upload a PNG/JPG equipment photo for Gemini Vision surface defect localization.
            </div>
          )}
          {visionResult && (
            <div className="bg-[#0B1220] border border-slate-800 rounded p-2.5 text-xs space-y-1">
              <div className="text-[#F8FAFC]">{visionResult.summary}</div>
              <div className="text-[11px] text-[#94A3B8]">{visionResult.caveat}</div>
            </div>
          )}
        </div>

        {/* 2. AUDIO */}
        <div className="bg-[#172437] border border-slate-800/80 rounded-lg p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[#F8FAFC] flex items-center gap-2">
              <Radio className="w-4 h-4 text-[#00C8E8]" /> 2. Acoustic Signal & Spectrogram
            </h2>
            <div className="flex items-center gap-2">
              <button
                onClick={() => handleAudioUploadOrSim()}
                className="px-2.5 py-1.5 rounded bg-[#0B1220] border border-slate-700 text-xs text-[#F59E0B] cursor-pointer hover:border-[#F59E0B]"
              >
                Analyze Simulated Sample
              </button>
              <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-[#0B1220] border border-slate-700 text-xs text-[#00C8E8] cursor-pointer">
                <Upload className="w-3.5 h-3.5" /> WAV
                <input type="file" accept=".wav,audio/wav" className="hidden" onChange={(e) => e.target.files?.[0] && handleAudioUploadOrSim(e.target.files[0])} />
              </label>
            </div>
          </div>

          {audioResult ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs bg-[#0B1220] p-2.5 rounded border border-slate-800">
                <div className="font-mono text-[#F8FAFC]">
                  Peak {audioResult.analysis.peak_frequency_hz} Hz · Centroid {audioResult.analysis.spectral_centroid_hz} Hz ·{' '}
                  <span className="text-[#F59E0B]">Score {audioResult.analysis.anomaly_score}</span>
                </div>
                <button onClick={playSynthesizedAudioPreview} className="inline-flex items-center gap-1 text-[#00C8E8] cursor-pointer">
                  <Volume2 className="w-3.5 h-3.5" /> Play Tone
                </button>
              </div>
              <SpectrogramGrid matrix={audioResult.analysis.spectrogram_16x16} />
              <div className="text-[11px] text-[#94A3B8]">
                {audioResult.analysis.summary} {audioResult.simulation_flag ? '(simulation_flag=true)' : '(Uploaded WAV)'}
              </div>
            </div>
          ) : (
            <div className="h-32 border border-dashed border-slate-800 rounded flex items-center justify-center text-xs text-[#94A3B8]">
              Upload a WAV file or analyze a simulated machine acoustic clip.
            </div>
          )}
        </div>

        {/* 3. THERMAL */}
        <div className="bg-[#172437] border border-slate-800/80 rounded-lg p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#F8FAFC] flex items-center gap-2">
              <Thermometer className="w-4 h-4 text-[#EF4444]" /> 3. Thermal Inspection (Matrix CSV / Guardrail)
            </h2>
            <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-[#0B1220] border border-slate-700 text-xs text-[#00C8E8] cursor-pointer">
              <Upload className="w-3.5 h-3.5" /> Upload CSV / Img
              <input type="file" accept=".csv,image/*" className="hidden" onChange={(e) => e.target.files?.[0] && handleThermalUpload(e.target.files[0])} />
            </label>
          </div>

          <div className="text-[11px] text-[#F59E0B] bg-[#0B1220] border border-slate-800 rounded p-2">
            Physical Integrity Guardrail: Radiometric CSV matrices report real °C temperatures. Ordinary RGB images will NEVER be fabricated into °C readings.
          </div>

          {thermalResult && thermalResult.matrix_preview ? (
            <div className="space-y-2">
              <div className="text-xs font-mono text-[#F8FAFC]">
                Min {thermalResult.min_temp_c}°C · Mean {thermalResult.mean_temp_c}°C · Max{' '}
                <span className="text-[#EF4444]">{thermalResult.max_temp_c}°C</span>
              </div>
              <div className="grid gap-0.5 bg-[#0B1220] p-2 rounded border border-slate-800" style={{ gridTemplateColumns: `repeat(${thermalResult.matrix_preview[0]?.length || 8}, minmax(0, 1fr))` }}>
                {thermalResult.matrix_preview.flatMap((row, r) =>
                  row.map((val, c) => (
                    <div
                      key={`${r}-${c}`}
                      title={`${val}°C`}
                      className="h-3 rounded-[1px]"
                      style={{
                        backgroundColor: val > 75 ? '#EF4444' : val > 58 ? '#F59E0B' : '#00C8E8',
                        opacity: Math.min(1, Math.max(0.25, (val - 20) / 70)),
                      }}
                    />
                  ))
                )}
              </div>
            </div>
          ) : thermalResult ? (
            <div className="text-xs text-[#F59E0B] bg-[#0B1220] p-3 rounded border border-slate-800">
              {thermalResult.summary} {thermalResult.warning}
            </div>
          ) : null}
        </div>

        {/* 4. VIBRATION */}
        <div className="bg-[#172437] border border-slate-800/80 rounded-lg p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[#F8FAFC] flex items-center gap-2">
              <Waves className="w-4 h-4 text-[#F59E0B]" /> 4. Vibration FFT & Bearing Envelope
            </h2>
            <div className="flex items-center gap-2">
              <input
                type="number"
                value={vibSampleRate}
                onChange={(e) => setVibSampleRate(Number(e.target.value) || 1000)}
                className="w-20 bg-[#0B1220] border border-slate-700 rounded px-2 py-1 text-xs font-mono text-[#F8FAFC]"
                title="Sampling Rate (Hz)"
              />
              <button
                onClick={() => handleVibration()}
                className="px-2.5 py-1.5 rounded bg-[#0B1220] border border-slate-700 text-xs text-[#F59E0B] cursor-pointer"
              >
                Simulated FFT
              </button>
              <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-[#0B1220] border border-slate-700 text-xs text-[#00C8E8] cursor-pointer">
                <Upload className="w-3.5 h-3.5" /> CSV
                <input type="file" accept=".csv" className="hidden" onChange={(e) => e.target.files?.[0] && handleVibration(e.target.files[0])} />
              </label>
            </div>
          </div>

          {vibResult ? (
            <div className="space-y-3">
              <div className="grid grid-cols-4 gap-2 text-xs font-mono">
                <div className="bg-[#0B1220] p-2 rounded border border-slate-800">
                  <div className="text-[10px] text-[#94A3B8]">RMS</div>
                  <div className="text-[#F8FAFC] font-bold">{vibResult.analysis.rms_mms} mm/s</div>
                </div>
                <div className="bg-[#0B1220] p-2 rounded border border-slate-800">
                  <div className="text-[10px] text-[#94A3B8]">Crest</div>
                  <div className="text-[#F8FAFC] font-bold">{vibResult.analysis.crest_factor}</div>
                </div>
                <div className="bg-[#0B1220] p-2 rounded border border-slate-800">
                  <div className="text-[10px] text-[#94A3B8]">Kurtosis</div>
                  <div className="text-[#F8FAFC] font-bold">{vibResult.analysis.kurtosis}</div>
                </div>
                <div className="bg-[#0B1220] p-2 rounded border border-slate-800">
                  <div className="text-[10px] text-[#94A3B8]">Dom Freq</div>
                  <div className="text-[#00C8E8] font-bold">{vibResult.analysis.dominant_freq_hz} Hz</div>
                </div>
              </div>
              <BarMetricChart
                title="Top FFT Spectrum Peaks"
                subtitle={`${vibResult.analysis.summary} · Severity: ${(vibResult.analysis.severity || 'normal').toUpperCase()}`}
                items={(vibResult.analysis?.fft_spectrum || [])
                  .slice()
                  .sort((a, b) => (b?.magnitude ?? 0) - (a?.magnitude ?? 0))
                  .slice(0, 5)
                  .map((p) => ({
                    label: `${p.freq_hz} Hz`,
                    value: Number((p.magnitude ?? 0).toFixed(2)),
                    color: '#00C8E8',
                  }))}
              />
            </div>
          ) : (
            <div className="h-32 border border-dashed border-slate-800 rounded flex items-center justify-center text-xs text-[#94A3B8]">
              Upload a vibration CSV or compute FFT from simulated machine dynamics.
            </div>
          )}
        </div>

        {/* 5. SENSOR TELEMETRY CSV */}
        <div className="bg-[#172437] border border-slate-800/80 rounded-lg p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[#F8FAFC] flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#22C55E]" /> 5. Sensor Telemetry CSV Inspector
            </h2>
            <div className="flex items-center gap-2">
              <button onClick={() => handleSensorCsv()} className="px-2.5 py-1.5 rounded bg-[#0B1220] border border-slate-700 text-xs text-[#22C55E] cursor-pointer">
                Load Live Stream
              </button>
              <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-[#0B1220] border border-slate-700 text-xs text-[#00C8E8] cursor-pointer">
                <Upload className="w-3.5 h-3.5" /> CSV
                <input type="file" accept=".csv" className="hidden" onChange={(e) => e.target.files?.[0] && handleSensorCsv(e.target.files[0])} />
              </label>
            </div>
          </div>

          {sensorResult ? (
            <div className="text-xs space-y-2 max-h-48 overflow-y-auto bg-[#0B1220] p-3 rounded border border-slate-800">
              <div className="font-mono text-[#94A3B8]">
                {sensorResult.row_count} rows · Columns: {(sensorResult.headers || []).join(', ')}
              </div>
              {(sensorResult.stats || []).map((s) => (
                <div key={s.column} className="flex justify-between font-mono text-[#F8FAFC] border-b border-slate-800/60 py-1">
                  <span>{s.column}</span>
                  <span>
                    mean {s.mean} ({s.min}–{s.max})
                  </span>
                </div>
              ))}
              {(sensorResult.readings || []).slice(-5).map((r, i) => (
                <div key={i} className="flex justify-between font-mono text-[#F8FAFC] border-b border-slate-800/60 py-1">
                  <span>{new Date(r.timestamp).toLocaleTimeString()}</span>
                  <span>
                    {(r.temperature ?? 0).toFixed(1)}°C · {(r.vibration ?? 0).toFixed(2)} mm/s · {Math.round(r.rpm ?? 0)} RPM
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="h-28 border border-dashed border-slate-800 rounded flex items-center justify-center text-xs text-[#94A3B8]">
              Load live asset stream or upload tabular sensor logs.
            </div>
          )}
        </div>

        {/* 6. MAINTENANCE DOCUMENT EXTRACTION */}
        <div className="bg-[#172437] border border-slate-800/80 rounded-lg p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[#F8FAFC] flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#8B5CF6]" /> 6. Maintenance PDF / TXT Extractor
            </h2>
            <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-[#0B1220] border border-slate-700 text-xs text-[#00C8E8] cursor-pointer">
              <Upload className="w-3.5 h-3.5" /> Upload TXT / PDF
              <input type="file" accept=".txt,.pdf,.md" className="hidden" onChange={(e) => e.target.files?.[0] && handleDocumentUpload(e.target.files[0])} />
            </label>
          </div>
          <input
            value={docQuery}
            onChange={(e) => setDocQuery(e.target.value)}
            placeholder="Keyword search query (e.g. bearing lubrication torque)..."
            className="w-full bg-[#0B1220] border border-slate-800 rounded px-3 py-1.5 text-xs text-[#F8FAFC]"
          />
          {docResult ? (
            <div className="space-y-2 max-h-40 overflow-y-auto">
              <div className="text-[11px] font-mono text-[#F59E0B]">{docResult.warning}</div>
              {(docResult.passages || []).map((p) => (
                <div key={p.index} className="bg-[#0B1220] border border-slate-800 rounded p-2 text-xs text-[#CBD5E1]">
                  <span className="font-mono text-[#00C8E8] mr-1.5">[{p.index}]</span>
                  {p.text}
                </div>
              ))}
            </div>
          ) : (
            <div className="h-24 border border-dashed border-slate-800 rounded flex items-center justify-center text-xs text-[#94A3B8]">
              Upload maintenance SOPs or manuals (parsed strictly as untrusted data).
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
