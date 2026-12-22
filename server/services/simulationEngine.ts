import { db } from '../db/store.ts';
import { FailureSimulation3DRecord, MachineRecord, SensorReadingRecord, SimulationRecord } from '../types.ts';

export type SimulationScenarioType =
  | 'normal_operation'
  | 'bearing_abnormality'
  | 'temperature_rise'
  | 'vibration_increase'
  | 'abnormal_acoustic'
  | 'rpm_reduction'
  | 'equipment_shutdown'
  | 'combined_fault';

let tickCounter = 0;

export function applyScenarioToMachine(machineId: string, scenario: SimulationScenarioType): MachineRecord {
  const m = db.getMachine(machineId);
  if (!m) throw new Error(`Machine ${machineId} not found.`);
  m.simulation_scenario = scenario;
  m.simulation_flag = true;
  m.data_origin = 'simulated';

  const baseRpm =
    m.machine_type === 'electric_motor'
      ? 1485
      : m.machine_type === 'industrial_pump' || m.machine_type === 'centrifugal_pump'
        ? 2952
        : m.machine_type === 'turbine'
          ? 3000
          : m.machine_type === 'cnc_machine'
            ? 8400
            : m.machine_type === 'compressor'
              ? 2420
              : m.machine_type === 'bearing_rig'
                ? 1796
                : m.machine_type === 'engine'
                  ? 1800
                  : m.machine_type === 'generator'
                    ? 1500
                    : m.machine_type === 'gearbox' || m.machine_type === 'industrial_fan'
                      ? 1180
                      : m.machine_type === 'robotic_arm'
                        ? 920
                        : m.machine_type === 'transformer' || m.machine_type === 'valve'
                          ? 0
                          : m.machine_type === 'crusher'
                            ? 245
                            : m.machine_type === 'mixer'
                              ? 420
                              : m.machine_type === 'packaging_machine'
                                ? 350
                                : m.machine_type === 'industrial_sewing_machine'
                                  ? 2600
                                  : m.machine_type === 'heat_press'
                                    ? 0
                                    : 1450;
  const baseCurr =
    m.machine_type === 'generator'
      ? 418
      : m.machine_type === 'transformer'
        ? 312
        : m.machine_type === 'electric_motor'
          ? 212
          : m.machine_type === 'crusher'
            ? 178
            : m.machine_type === 'turbine'
              ? 164
              : m.machine_type === 'compressor'
                ? 132
                : m.machine_type === 'engine'
                  ? 95
                  : m.machine_type === 'robotic_arm'
                    ? 14
                    : m.machine_type === 'valve'
                      ? 4.2
                      : m.machine_type === 'industrial_sewing_machine'
                        ? 2.2
                        : m.machine_type === 'heat_press'
                          ? 3.12
                          : 68;
  const basePressure =
    m.machine_type === 'industrial_pump' || m.machine_type === 'centrifugal_pump'
      ? 6.1
      : m.machine_type === 'compressor'
        ? 8.4
        : m.machine_type === 'hydraulic_system'
          ? 185.0
          : m.machine_type === 'valve' || m.machine_type === 'engine'
            ? 4.6
            : m.machine_type === 'cnc_machine' || m.machine_type === 'packaging_machine'
              ? 6.0
              : 0;

  switch (scenario) {
    case 'normal_operation':
      m.temperature = 55.2;
      m.vibration = 1.75;
      m.rpm = baseRpm;
      m.current = baseCurr;
      m.pressure = basePressure;
      m.health_score = 94.5;
      m.operational_state = 'running';
      m.risk_level = 'low';
      break;
    case 'bearing_abnormality':
      m.temperature = 79.4;
      m.vibration = 6.95;
      m.rpm = Math.round(baseRpm * 0.985);
      m.current = Number((baseCurr * 1.11).toFixed(1));
      m.pressure = basePressure > 0 ? Number((basePressure * 0.91).toFixed(1)) : 0;
      m.health_score = 54.2;
      m.operational_state = 'critical';
      m.risk_level = 'high';
      break;
    case 'temperature_rise':
      m.temperature = 91.2;
      m.vibration = 2.6;
      m.rpm = baseRpm;
      m.current = Number((baseCurr * 1.18).toFixed(1));
      m.health_score = 58.0;
      m.operational_state = 'critical';
      m.risk_level = 'high';
      break;
    case 'vibration_increase':
      m.temperature = 64.5;
      m.vibration = 7.45;
      m.rpm = Math.round(baseRpm * 0.99);
      m.current = Number((baseCurr * 1.06).toFixed(1));
      m.health_score = 61.5;
      m.operational_state = 'warning';
      m.risk_level = 'high';
      break;
    case 'abnormal_acoustic':
      m.temperature = 68.1;
      m.vibration = 4.65;
      m.rpm = Math.round(baseRpm * 0.992);
      m.current = Number((baseCurr * 1.07).toFixed(1));
      m.health_score = 69.8;
      m.operational_state = 'warning';
      m.risk_level = 'moderate';
      break;
    case 'rpm_reduction':
      m.temperature = 67.2;
      m.vibration = 3.8;
      m.rpm = Math.round(baseRpm * 0.78);
      m.current = Number((baseCurr * 1.24).toFixed(1));
      m.pressure = m.machine_type === 'industrial_pump' ? 4.1 : 0;
      m.health_score = 64.0;
      m.operational_state = 'warning';
      m.risk_level = 'moderate';
      break;
    case 'equipment_shutdown':
      m.temperature = 38.0;
      m.vibration = 0.05;
      m.rpm = 0;
      m.current = 0;
      m.pressure = 0;
      m.energy_kw = 0;
      m.health_score = 72.0;
      m.operational_state = 'offline';
      m.risk_level = 'low';
      break;
    case 'combined_fault':
      m.temperature = 94.8;
      m.vibration = 8.42;
      m.rpm = Math.round(baseRpm * 0.89);
      m.current = Number((baseCurr * 1.31).toFixed(1));
      m.pressure = m.machine_type === 'industrial_pump' ? 3.5 : 0;
      m.health_score = 34.6;
      m.operational_state = 'critical';
      m.risk_level = 'critical';
      break;
  }

  m.energy_kw = m.rpm === 0 ? 0 : Number(((m.current * 0.56)).toFixed(1));
  m.last_updated = new Date().toISOString();
  db.persist();
  return m;
}

export function stepSimulatedTelemetry(): SensorReadingRecord[] {
  tickCounter += 1;
  const now = new Date().toISOString();
  const emitted: SensorReadingRecord[] = [];

  for (const m of db.state.machines) {
    if (m.operational_state === 'offline' || m.operational_state === 'maintenance') continue;
    // Strictly preserve live connected hardware feeds — never overwrite with simulated ticks
    if (m.data_origin === 'live_telemetry' && !m.simulation_flag) continue;
    const phase = tickCounter * 0.5 + m.machine_id.split('').reduce((a, ch) => a + ch.charCodeAt(0), 0);
    const jitter = Math.sin(phase) * 0.25;

    const vibJitter = m.simulation_scenario === 'bearing_abnormality' || m.simulation_scenario === 'combined_fault'
      ? Math.abs(Math.sin(phase * 1.9)) * 0.36
      : jitter * 0.08;

    const currScale = m.current < 10 ? 0.06 : 0.8;
    const nextTemp = Number(Math.max(20, m.temperature + jitter * 0.25).toFixed(2));
    const nextVib = Number(Math.max(0.1, Math.min(18, m.vibration + vibJitter)).toFixed(2));
    const nextRpm = m.rpm > 0 ? Math.max(0, Math.round(m.rpm + jitter * 4)) : 0;
    const nextCurr = Number(Math.max(0.1, m.current + jitter * currScale).toFixed(2));
    const nextPres = m.pressure > 0 ? Number(Math.max(0.2, m.pressure + jitter * 0.04).toFixed(2)) : 0;
    const nextKw = m.machine_type === 'heat_press'
      ? Number(((nextCurr * (m.supply_voltage_v || 220)) / 1000).toFixed(2))
      : m.machine_type === 'industrial_sewing_machine'
        ? Number(((nextCurr * 220) / 1000).toFixed(2))
        : Number((nextCurr * 0.55).toFixed(2));

    m.temperature = nextTemp;
    m.vibration = nextVib;
    m.rpm = nextRpm;
    m.current = nextCurr;
    m.pressure = nextPres;
    m.energy_kw = nextKw;
    m.last_updated = now;

    // Keep linked sensor last_value synchronized so UI never shows stale simulated numbers
    for (const s of m.sensors || []) {
      if (s.source_mode === 'connected_live') continue;
      if (s.type === 'temperature') s.last_value = nextTemp;
      else if (s.type === 'vibration') s.last_value = nextVib;
      else if (s.type === 'rpm') s.last_value = nextRpm;
      else if (s.type === 'current') s.last_value = nextCurr;
      else if (s.type === 'pressure') s.last_value = nextPres;
      else if (s.type === 'oil_level' && typeof m.oil_level_pct === 'number') s.last_value = m.oil_level_pct;
      else if (s.type === 'oil_pressure' && typeof m.oil_pressure_bar === 'number') s.last_value = m.oil_pressure_bar;
      else if (s.type === 'voltage' && typeof m.voltage_v === 'number') s.last_value = m.voltage_v;
      s.last_updated = now;
    }

    const reading: SensorReadingRecord = {
      reading_id: `RD-${m.machine_id}-${Date.now().toString(36)}`,
      machine_id: m.machine_id,
      factory_id: m.factory_id,
      timestamp: now,
      temperature: nextTemp,
      vibration: nextVib,
      rpm: nextRpm,
      current: nextCurr,
      pressure: nextPres,
      energy_kw: nextKw,
      health_score: m.health_score,
      anomaly_score: Number(Math.min(0.98, Math.max(0.05, (nextVib - 1.5) / 7.0)).toFixed(3)),
      simulation_flag: true,
      data_origin: 'simulated',
      scenario_label: m.simulation_scenario,
    };

    db.state.sensor_readings.push(reading);
    if (db.state.sensor_readings.length > 1100) {
      db.state.sensor_readings.splice(0, db.state.sensor_readings.length - 1100);
    }
    emitted.push(reading);
  }

  db.persist();
  return emitted;
}

export function generateDeterministicVibrationSample(machine: MachineRecord, scenario: string): { samples: number[]; sampleRate: number } {
  const sampleRate = 1000;
  const n = 512;
  const shaftHz = Math.max(1, (machine.rpm || 1480) / 60);
  const bpfiHz = shaftHz * 5.42;
  const isBearingFault = scenario === 'bearing_abnormality' || scenario === 'combined_fault' || machine.vibration > 4.5;
  const isMisalign = scenario === 'vibration_increase';
  const amp = isBearingFault ? 7.2 : isMisalign ? 5.8 : 1.6;

  const samples: number[] = [];
  for (let i = 0; i < n; i++) {
    const t = i / sampleRate;
    let val = 0.8 * Math.sin(2 * Math.PI * shaftHz * t);
    if (isBearingFault) {
      val += amp * Math.sin(2 * Math.PI * bpfiHz * t);
      if (i % 42 === 0) val += amp * 1.45; // periodic raceway impulse spike
    } else if (isMisalign) {
      val += amp * Math.sin(2 * Math.PI * (shaftHz * 2) * t);
    } else {
      val += 0.35 * Math.sin(2 * Math.PI * shaftHz * 2 * t);
    }
    samples.push(Number(val.toFixed(4)));
  }
  return { samples, sampleRate };
}

export function generateDeterministicAudioSample(machine: MachineRecord, scenario: string): { samples: number[]; sampleRate: number } {
  const sampleRate = 8000;
  const n = 2048;
  const isFault = scenario === 'bearing_abnormality' || scenario === 'abnormal_acoustic' || scenario === 'combined_fault' || machine.vibration > 4.5;
  const samples: number[] = [];
  for (let i = 0; i < n; i++) {
    const t = i / sampleRate;
    let val = 0.14 * Math.sin(2 * Math.PI * 180 * t);
    if (isFault) {
      val += 0.38 * Math.sin(2 * Math.PI * 2450 * t) + 0.22 * Math.sin(2 * Math.PI * 3120 * t);
    } else {
      val += 0.04 * Math.sin(2 * Math.PI * 360 * t);
    }
    samples.push(Number(val.toFixed(4)));
  }
  return { samples, sampleRate };
}

export function runScenarioComparisonSimulation(machineId: string, scenarioType: string, customParams?: { severity_multiplier?: number }): SimulationRecord {
  const m = db.getMachine(machineId);
  if (!m) throw new Error(`Machine ${machineId} not found.`);
  const sev = customParams?.severity_multiplier ?? 1.4;

  const baseline = {
    temperature_c: 55.2,
    vibration_mms: 1.75,
    rpm: m.machine_type === 'electric_motor' ? 1485 : m.machine_type === 'industrial_pump' ? 2952 : 61,
    health_score: 94.5,
  };

  const abnormal = {
    temperature_c: Number((baseline.temperature_c + 18 * sev).toFixed(1)),
    vibration_mms: Number((baseline.vibration_mms + 3.6 * sev).toFixed(2)),
    rpm: Math.round(baseline.rpm * (1 - 0.04 * sev)),
    health_score: Number(Math.max(22, baseline.health_score - 28 * sev).toFixed(1)),
  };

  const record: SimulationRecord = {
    simulation_id: `SIM-${Date.now().toString(36).toUpperCase()}`,
    machine_id: m.machine_id,
    scenario_type: scenarioType,
    parameters: { severity_multiplier: sev, machine_type: m.machine_type },
    baseline_metrics: baseline,
    abnormal_metrics: abnormal,
    strategy_comparison: [
      {
        strategy: 'Continue Monitoring (No Intervention)',
        estimated_downtime_hrs: 24,
        estimated_cost_usd: 14500,
        failure_probability_30d: Number(Math.min(0.94, 0.45 * sev).toFixed(2)),
        projected_health_score: Number(Math.max(15, abnormal.health_score - 24).toFixed(1)),
        note: 'Simulated high risk of secondary shaft/stator damage if unaddressed.',
      },
      {
        strategy: 'Schedule Inspection Within 48h (LOTO)',
        estimated_downtime_hrs: 3.5,
        estimated_cost_usd: 1850,
        failure_probability_30d: Number(Math.min(0.35, 0.14 * sev).toFixed(2)),
        projected_health_score: 86.0,
        note: 'Simulated inspection confirms fault before unplanned breakdown.',
      },
      {
        strategy: 'Preventive Bearing/Seal Maintenance',
        estimated_downtime_hrs: 5.0,
        estimated_cost_usd: 3200,
        failure_probability_30d: 0.04,
        projected_health_score: 95.5,
        note: 'Simulated restoration of baseline mechanical tolerances.',
      },
      {
        strategy: 'Immediate Controlled Ramp-Down & Escalation',
        estimated_downtime_hrs: 6.5,
        estimated_cost_usd: 4100,
        failure_probability_30d: 0.02,
        projected_health_score: 96.0,
        note: 'Safest simulated strategy when multi-agent uncertainty or severity is critical.',
      },
    ],
    simulation_flag: true,
    created_at: new Date().toISOString(),
  };

  db.state.simulations.unshift(record);
  if (db.state.simulations.length > 50) db.state.simulations.length = 50;
  db.persist();
  return record;
}

export function run3DFailureProgressionSimulation(
  machineId: string,
  componentId: string,
  scenarioType: string,
  params: { severity_multiplier: number; rpm_factor: number; ambient_temp_c: number; load_percent: number }
): FailureSimulation3DRecord {
  const m = db.getMachine(machineId);
  if (!m) throw new Error(`Machine ${machineId} not found.`);
  const comps = db.getComponentsByMachine(machineId);
  const target = comps.find((c) => c.component_id === componentId) || comps[0];
  if (!target) throw new Error(`No registered 3D component found for ${machineId}.`);

  const secondaryComp = comps.find((c) => c.component_id !== target.component_id && c.component_type === 'rotating') || target;
  const housingComp = comps.find((c) => c.component_type === 'enclosure' || c.component_type === 'electromagnetic') || target;
  const mult = params.severity_multiplier;

  const sim: FailureSimulation3DRecord = {
    simulation_id: `SIM3D-${Date.now().toString(36).toUpperCase()}`,
    machine_id: machineId,
    component_id: target.component_id,
    scenario_type: scenarioType,
    parameters: params,
    simulation_results: {
      stages: [
        {
          stage_index: 0,
          stage_name: 'Stage 1: Baseline Nominal Operation',
          time_offset_hours: 0,
          status: 'observed',
          affected_components: [],
          vibration_mms: 1.7,
          temperature_c: 54.0,
          risk_score: 12,
          uncertainty: 0.08,
          summary: 'Operating within ISO 20816 Zone A mechanical and thermal tolerances.',
        },
        {
          stage_index: 1,
          stage_name: 'Stage 2: Early Micro-Spalling / Acoustic Shift',
          time_offset_hours: 24,
          status: 'observed',
          affected_components: [target.component_id],
          vibration_mms: Number((3.4 * mult).toFixed(2)),
          temperature_c: Number((62.5 + (params.ambient_temp_c - 24) * 0.5).toFixed(1)),
          risk_score: Math.min(95, Math.round(36 * mult)),
          uncertainty: 0.19,
          summary: `Early high-frequency acoustic & kurtosis rise localized around ${target.component_name}.`,
        },
        {
          stage_index: 2,
          stage_name: 'Stage 3: Developing Component Degradation',
          time_offset_hours: 72,
          status: 'predicted',
          affected_components: [target.component_id],
          vibration_mms: Number((5.8 * mult).toFixed(2)),
          temperature_c: Number((76.0 * Math.max(0.9, mult * 0.92)).toFixed(1)),
          risk_score: Math.min(97, Math.round(64 * mult)),
          uncertainty: 0.27,
          summary: `Predicted harmonic amplitude escalation on ${target.component_name} under ${params.load_percent}% load.`,
        },
        {
          stage_index: 3,
          stage_name: 'Stage 4: Secondary Shaft / Coupling Stress Propagation',
          time_offset_hours: 120,
          status: 'simulated_projection',
          affected_components: [target.component_id, secondaryComp.component_id],
          vibration_mms: Number((7.9 * mult).toFixed(2)),
          temperature_c: Number((86.5 * Math.max(0.9, mult * 0.94)).toFixed(1)),
          risk_score: Math.min(99, Math.round(81 * mult)),
          uncertainty: 0.36,
          summary: `Simulated mechanical load transfer to ${secondaryComp.component_name}; causal progression is probabilistic, not guaranteed.`,
        },
        {
          stage_index: 4,
          stage_name: 'Stage 5: Critical Thermal & Shutdown Threshold',
          time_offset_hours: 168,
          status: 'simulated_projection',
          affected_components: [target.component_id, secondaryComp.component_id, housingComp.component_id],
          vibration_mms: Number((10.4 * mult).toFixed(2)),
          temperature_c: Number((96.0 * Math.max(0.9, mult * 0.95)).toFixed(1)),
          risk_score: 96,
          uncertainty: 0.44,
          summary: `Simulated protective trip threshold affecting ${housingComp.component_name}. Preventive LOTO intervention advised prior to Stage 4.`,
        },
      ],
    },
    visualization_settings: {
      overlay_mode: 'failure_progression',
      illustrative_effects_enabled: true,
    },
    assumptions: [
      `Simulated projection (simulation_flag=true) — NOT physical sensor telemetry.`,
      `Assumes constant ${params.load_percent}% load and ${params.ambient_temp_c}°C ambient temperature.`,
      'Progression intervals carry ±25–44% epistemic uncertainty without oil analysis.',
    ],
    simulation_flag: true,
    created_at: new Date().toISOString(),
  };

  db.state.failure_simulations.unshift(sim);
  if (db.state.failure_simulations.length > 50) db.state.failure_simulations.length = 50;
  db.persist();
  return sim;
}
