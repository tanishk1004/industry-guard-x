import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { db } from '../db/store.ts';

export type EnterpriseProvenance = 'LIVE' | 'SIMULATED' | 'FORECAST' | 'DEMO' | 'UNAVAILABLE';

export type OilPressureStage =
  | 'idle'
  | 'detect'
  | 'investigate'
  | 'root_cause'
  | 'visualize_3d'
  | 'simulate'
  | 'forecast'
  | 'recommend'
  | 'approve'
  | 'repair'
  | 'verify'
  | 'verified_recovered';

export interface TelemetryPoint {
  time_label: string;
  minute_offset: number;
  oil_pressure_bar: number;
  bearing_temp_c: number;
  vibration_mms: number;
  flow_lpm: number;
  health_index: number;
  provenance: EnterpriseProvenance;
}

export interface AgentInvestigationStep {
  agent_id: string;
  agent_name: string;
  role: string;
  status: 'completed' | 'waiting_human' | 'pending';
  timestamp: string;
  summary: string;
  evidence_citations: string[];
  confidence: number;
  provenance: EnterpriseProvenance;
}

export interface RootCauseHypothesis {
  id: string;
  title: string;
  affected_part_key: 'pressure_ports' | 'piston_barrel' | 'manifold' | 'housing';
  affected_part_label: string;
  probability: number;
  confidence_level: 'high' | 'medium' | 'low';
  mechanism: string;
  supporting_evidence: Array<{ signal: string; observed: string; baseline: string; weight: number }>;
  counterfactual: string;
  provenance: EnterpriseProvenance;
}

export interface RulForecastResult {
  forecast_id: string;
  machine_id: string;
  machine_name: string;
  fault_profile: string;
  generated_at: string;
  provenance: 'FORECAST';
  rul_hours: number;
  p10_hours: number;
  p50_hours: number;
  p90_hours: number;
  failure_prob_7d_pct: number;
  failure_prob_30d_pct: number;
  failure_prob_90d_pct: number;
  estimated_downtime_hours: number;
  estimated_cost_usd: number;
  model_assumptions: string[];
  trajectory: Array<{ hour: number; health_pct: number; failure_prob_pct: number }>;
}

export interface FaultSimulationRun {
  sim_id: string;
  machine_id: string;
  fault_id: string;
  fault_name: string;
  severity: number; // 1..10
  load_factor: number; // 0.5..1.5
  ambient_temp_c: number;
  executed_by: string;
  executed_at: string;
  provenance: 'SIMULATED';
  peak_temp_c: number;
  min_pressure_bar: number;
  peak_vibration_mms: number;
  affected_part_key: 'pressure_ports' | 'piston_barrel' | 'manifold' | 'housing';
  summary: string;
  series: TelemetryPoint[];
}

export interface OilPressureWorkflowState {
  workflow_id: string;
  machine_id: string;
  machine_name: string;
  factory_id: string;
  current_stage: OilPressureStage;
  completed_stages: OilPressureStage[];
  provenance: EnterpriseProvenance;
  started_at: string | null;
  updated_at: string;
  baseline_metrics: {
    oil_pressure_bar: number;
    bearing_temp_c: number;
    vibration_mms: number;
    flow_lpm: number;
  };
  current_metrics: {
    oil_pressure_bar: number;
    bearing_temp_c: number;
    vibration_mms: number;
    flow_lpm: number;
  };
  anomaly_summary: string | null;
  agent_steps: AgentInvestigationStep[];
  root_causes: RootCauseHypothesis[];
  active_3d_part_key: 'pressure_ports' | 'piston_barrel' | 'manifold' | 'housing';
  simulation_series: TelemetryPoint[];
  forecast: RulForecastResult | null;
  recommendation: {
    work_order_id: string;
    title: string;
    priority: 'P1 - Critical' | 'P2 - High';
    estimated_duration_min: number;
    estimated_spare_cost_usd: number;
    required_spares: string[];
    loto_steps: string[];
    safety_note: string;
  } | null;
  approval: {
    decision: 'approved' | 'rejected' | 'pending';
    decided_by: string | null;
    decided_role: string | null;
    decided_at: string | null;
    note: string | null;
  };
  repair: {
    completed: boolean;
    technician_email: string | null;
    completed_at: string | null;
    parts_replaced: string[];
    loto_cleared: boolean;
    notes: string | null;
  };
  verification: {
    verified: boolean;
    verified_by: string | null;
    verified_at: string | null;
    post_repair_metrics: {
      oil_pressure_bar: number;
      bearing_temp_c: number;
      vibration_mms: number;
      flow_lpm: number;
    } | null;
    delta_summary: string | null;
  };
  timeline_log: Array<{
    event_id: string;
    stage: OilPressureStage;
    timestamp: string;
    actor: string;
    detail: string;
    provenance: EnterpriseProvenance;
  }>;
}

interface EnterprisePersistStore {
  oil_pressure_workflow: OilPressureWorkflowState;
  simulation_runs: FaultSimulationRun[];
  forecast_history: RulForecastResult[];
}

export interface FaultProfileDef {
  id: string;
  name: string;
  description: string;
  affected_part_key: 'pressure_ports' | 'piston_barrel' | 'manifold' | 'housing';
  pressure_drop_factor: number;
  temp_rise_c: number;
  vibration_spike_mms: number;
  flow_drop_factor: number;
  degradation_rate: number;
}

export const FAULT_PROFILES: FaultProfileDef[] = [
  {
    id: 'oil_pressure_drop',
    name: 'Oil-Pressure Drop (Filter Restriction & Relief Bypass)',
    description: 'Progressive drop in hydraulic discharge pressure caused by clogged suction strainer and partially stuck relief valve bypass.',
    affected_part_key: 'pressure_ports',
    pressure_drop_factor: 0.56,
    temp_rise_c: 28,
    vibration_spike_mms: 4.8,
    flow_drop_factor: 0.44,
    degradation_rate: 1.35,
  },
  {
    id: 'cavitation',
    name: 'Hydraulic Pump Cavitation',
    description: 'Vapor bubble collapse inside the axial piston barrel causing metallic crackling, flow pulsation, and discharge erosion.',
    affected_part_key: 'piston_barrel',
    pressure_drop_factor: 0.42,
    temp_rise_c: 22,
    vibration_spike_mms: 6.4,
    flow_drop_factor: 0.36,
    degradation_rate: 1.45,
  },
  {
    id: 'valve_sticking',
    name: 'Proportional Manifold Valve Sticking',
    description: 'Thermal varnish or debris impeding spool travel inside the manifold valve block, producing erratic pressure spikes and drops.',
    affected_part_key: 'manifold',
    pressure_drop_factor: 0.35,
    temp_rise_c: 19,
    vibration_spike_mms: 3.1,
    flow_drop_factor: 0.38,
    degradation_rate: 1.05,
  },
  {
    id: 'bearing_wear',
    name: 'Pump Shaft Bearing Fatigue',
    description: 'Rolling-element fatigue increasing radial play, housing heat, and high-frequency harmonic vibration.',
    affected_part_key: 'housing',
    pressure_drop_factor: 0.14,
    temp_rise_c: 32,
    vibration_spike_mms: 7.2,
    flow_drop_factor: 0.1,
    degradation_rate: 1.2,
  },
  {
    id: 'seal_leakage',
    name: 'Internal Piston Seal Leakage',
    description: 'Worn elastomeric shaft and piston seals allowing high-pressure oil bypass back to case drain.',
    affected_part_key: 'piston_barrel',
    pressure_drop_factor: 0.48,
    temp_rise_c: 24,
    vibration_spike_mms: 2.6,
    flow_drop_factor: 0.51,
    degradation_rate: 1.15,
  },
  {
    id: 'stator_overheat',
    name: 'Drive Motor Cooling Restriction',
    description: 'Restricted fin airflow elevating housing and fluid coupling temperature and lowering oil viscosity.',
    affected_part_key: 'housing',
    pressure_drop_factor: 0.22,
    temp_rise_c: 41,
    vibration_spike_mms: 2.2,
    flow_drop_factor: 0.15,
    degradation_rate: 1.1,
  },
  {
    id: 'shaft_misalignment',
    name: 'Drive Coupling Misalignment',
    description: 'Angular/parallel offset between electric motor and pump shaft creating 2X axial vibration and port flange stress.',
    affected_part_key: 'pressure_ports',
    pressure_drop_factor: 0.18,
    temp_rise_c: 17,
    vibration_spike_mms: 6.1,
    flow_drop_factor: 0.12,
    degradation_rate: 0.98,
  },
];

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STATE_FILE = path.join(DATA_DIR, 'enterprise_upgrade_state.json');

const BASELINE = {
  oil_pressure_bar: 4.6,
  bearing_temp_c: 54.0,
  vibration_mms: 1.8,
  flow_lpm: 62.0,
};

function makeId(prefix: string): string {
  return `${prefix}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function round(v: number, d = 2): number {
  const f = Math.pow(10, d);
  return Math.round(v * f) / f;
}

function pickPrimaryPumpMachine() {
  const machines = db.state.machines || [];
  const pump = machines.find((m) => /pump|hydraulic|press|gearbox/i.test(`${m.name} ${m.machine_type}`));
  return pump || machines[0] || {
    machine_id: 'M001',
    name: 'Primary Hydraulic Drive Unit',
    factory_id: 'F001',
  };
}

function createFreshWorkflow(): OilPressureWorkflowState {
  const target = pickPrimaryPumpMachine();
  return {
    workflow_id: makeId('OIL-WF'),
    machine_id: target.machine_id,
    machine_name: target.name,
    factory_id: target.factory_id,
    current_stage: 'idle',
    completed_stages: [],
    provenance: 'DEMO',
    started_at: null,
    updated_at: new Date().toISOString(),
    baseline_metrics: { ...BASELINE },
    current_metrics: { ...BASELINE },
    anomaly_summary: null,
    agent_steps: [],
    root_causes: [],
    active_3d_part_key: 'pressure_ports',
    simulation_series: [],
    forecast: null,
    recommendation: null,
    approval: {
      decision: 'pending',
      decided_by: null,
      decided_role: null,
      decided_at: null,
      note: null,
    },
    repair: {
      completed: false,
      technician_email: null,
      completed_at: null,
      parts_replaced: [],
      loto_cleared: false,
      notes: null,
    },
    verification: {
      verified: false,
      verified_by: null,
      verified_at: null,
      post_repair_metrics: null,
      delta_summary: null,
    },
    timeline_log: [],
  };
}

function loadStore(): EnterprisePersistStore {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (fs.existsSync(STATE_FILE)) {
      const raw = fs.readFileSync(STATE_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<EnterprisePersistStore>;
      if (parsed && parsed.oil_pressure_workflow) {
        return {
          oil_pressure_workflow: parsed.oil_pressure_workflow,
          simulation_runs: Array.isArray(parsed.simulation_runs) ? parsed.simulation_runs : [],
          forecast_history: Array.isArray(parsed.forecast_history) ? parsed.forecast_history : [],
        };
      }
    }
  } catch {
    // Recreate clean state if corrupted
  }
  return {
    oil_pressure_workflow: createFreshWorkflow(),
    simulation_runs: [],
    forecast_history: [],
  };
}

let store: EnterprisePersistStore = loadStore();

function saveStore(): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmp = `${STATE_FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(store, null, 2), 'utf8');
    fs.renameSync(tmp, STATE_FILE);
  } catch (err) {
    console.error('Failed to persist enterprise_upgrade_state.json:', err);
  }
}

function addStage(wf: OilPressureWorkflowState, stage: OilPressureStage): void {
  if (!wf.completed_stages.includes(stage)) {
    wf.completed_stages.push(stage);
  }
  wf.current_stage = stage;
  wf.updated_at = new Date().toISOString();
}

function pushLog(
  wf: OilPressureWorkflowState,
  stage: OilPressureStage,
  actor: string,
  detail: string,
  provenance: EnterpriseProvenance
): void {
  wf.timeline_log.unshift({
    event_id: makeId('EVT'),
    stage,
    timestamp: new Date().toISOString(),
    actor,
    detail,
    provenance,
  });
  wf.timeline_log = wf.timeline_log.slice(0, 40);
}

function buildOilPressureSeries(severity = 7, loadFactor = 1.0, ambientTempC = 30): TelemetryPoint[] {
  const profile = FAULT_PROFILES[0]; // oil_pressure_drop
  return buildSeriesForProfile(profile, severity, loadFactor, ambientTempC);
}

function buildSeriesForProfile(
  profile: FaultProfileDef,
  severity: number,
  loadFactor: number,
  ambientTempC: number
): TelemetryPoint[] {
  const sevScale = clamp(severity, 1, 10) / 10;
  const loadScale = clamp(loadFactor, 0.5, 1.5);
  const ambientDelta = (clamp(ambientTempC, 5, 60) - 25) * 0.35;

  const offsets = [0, 20, 45, 70, 95, 120, 150, 180];
  return offsets.map((min) => {
    const progress = min / 180;
    const curve = Math.pow(progress, 1.25);
    const pressure = clamp(
      BASELINE.oil_pressure_bar * (1 - profile.pressure_drop_factor * sevScale * loadScale * curve),
      0.7,
      6.5
    );
    const temp = clamp(
      BASELINE.bearing_temp_c + ambientDelta + profile.temp_rise_c * sevScale * loadScale * curve,
      30,
      138
    );
    const vib = clamp(
      BASELINE.vibration_mms + profile.vibration_spike_mms * sevScale * loadScale * Math.pow(progress, 1.15),
      0.8,
      18
    );
    const flow = clamp(
      BASELINE.flow_lpm * (1 - profile.flow_drop_factor * sevScale * curve),
      10,
      80
    );
    const health = clamp(100 - (sevScale * 76 * curve * loadScale), 8, 100);

    return {
      time_label: `T+${min}m`,
      minute_offset: min,
      oil_pressure_bar: round(pressure, 2),
      bearing_temp_c: round(temp, 1),
      vibration_mms: round(vib, 2),
      flow_lpm: round(flow, 1),
      health_index: round(health, 1),
      provenance: 'SIMULATED',
    };
  });
}

function buildForecastInternal(
  machineId: string,
  machineName: string,
  faultProfile: FaultProfileDef,
  severity: number,
  loadFactor: number
): RulForecastResult {
  const sev = clamp(severity, 1, 10);
  const load = clamp(loadFactor, 0.5, 1.5);
  // Physics-inspired Weibull scale estimate (hours)
  const baseEta = 720 / (faultProfile.degradation_rate * (0.45 + sev * 0.19) * Math.pow(load, 1.2));
  const beta = 2.15;
  const p50 = round(baseEta * Math.pow(Math.log(2), 1 / beta), 0);
  const p10 = round(baseEta * Math.pow(-Math.log(0.9), 1 / beta), 0);
  const p90 = round(baseEta * Math.pow(-Math.log(0.1), 1 / beta), 0);

  const prob = (hours: number) => round(clamp((1 - Math.exp(-Math.pow(hours / baseEta, beta))) * 100, 1, 99.4), 1);

  const trajectory = [0, 24, 48, 72, 120, 168, 240, 360, 480, 720].map((hr) => ({
    hour: hr,
    health_pct: round(clamp(100 * Math.exp(-Math.pow(hr / baseEta, beta)), 3, 100), 1),
    failure_prob_pct: prob(hr),
  }));

  const downtimeHours = round(clamp(4 + sev * 1.4 * faultProfile.degradation_rate, 3, 36), 1);
  const costUsd = Math.round(1800 + downtimeHours * 840 + sev * 320);

  return {
    forecast_id: makeId('RUL'),
    machine_id: machineId,
    machine_name: machineName,
    fault_profile: faultProfile.name,
    generated_at: new Date().toISOString(),
    provenance: 'FORECAST',
    rul_hours: p50,
    p10_hours: Math.max(4, p10),
    p50_hours: Math.max(8, p50),
    p90_hours: Math.max(16, p90),
    failure_prob_7d_pct: prob(168),
    failure_prob_30d_pct: prob(720),
    failure_prob_90d_pct: prob(2160),
    estimated_downtime_hours: downtimeHours,
    estimated_cost_usd: costUsd,
    model_assumptions: [
      `Weibull shape β = ${beta} (progressive wear-out regime), scale η = ${round(baseEta, 0)} h`,
      `Adjusted for severity ${sev}/10 and mechanical load factor ${load.toFixed(2)}×`,
      'Forecast is derived from simulated/baseline telemetry — confirm physically via OEM oil sampling and gauge verification.',
    ],
    trajectory,
  };
}

function buildRootCauses(): RootCauseHypothesis[] {
  return [
    {
      id: 'RC-01',
      title: 'Suction Filter Restriction & Relief Valve Partial Bypass',
      affected_part_key: 'pressure_ports',
      affected_part_label: 'High-Pressure Discharge Port & Suction Strainer',
      probability: 0.72,
      confidence_level: 'high',
      mechanism: 'Particulate buildup across the suction strainer starves the pump inlet while a drifting relief spring vents oil back to sump, causing simultaneous pressure drop, flow decay, and elevated frictional heat.',
      supporting_evidence: [
        { signal: 'Oil Pressure', observed: '2.18 bar (-52.6%)', baseline: '4.60 bar', weight: 0.41 },
        { signal: 'Outlet Flow', observed: '38.4 L/min (-38.1%)', baseline: '62.0 L/min', weight: 0.27 },
        { signal: 'Case / Bearing Temp', observed: '79.6 °C (+25.6 °C)', baseline: '54.0 °C', weight: 0.2 },
        { signal: 'Vibration RMS', observed: '5.42 mm/s (+201%)', baseline: '1.80 mm/s', weight: 0.12 },
      ],
      counterfactual: 'If the fault were purely a failed pressure sensor, outlet flow and casing temperature would stay near 62 L/min and 54 °C. Concurrent thermal rise confirms real lubrication loss.',
      provenance: 'SIMULATED',
    },
    {
      id: 'RC-02',
      title: 'Early Cavitation in Axial Piston Barrel',
      affected_part_key: 'piston_barrel',
      affected_part_label: 'Axial Piston Barrel',
      probability: 0.19,
      confidence_level: 'medium',
      mechanism: 'Sub-atmospheric inlet pressure from restriction draws entrained air out of solution, producing vapor collapse shocks across piston shoes.',
      supporting_evidence: [
        { signal: 'High-Freq Vibration', observed: '5.42 mm/s', baseline: '1.80 mm/s', weight: 0.56 },
        { signal: 'Flow Pulsation', observed: '±6.2 L/min', baseline: '±0.8 L/min', weight: 0.44 },
      ],
      counterfactual: 'Cavitation normally peaks above 6.5 mm/s acoustic RMS; current levels point to secondary onset triggered by RC-01.',
      provenance: 'SIMULATED',
    },
    {
      id: 'RC-03',
      title: 'Proportional Manifold Valve Varnish Sticking',
      affected_part_key: 'manifold',
      affected_part_label: 'Proportional Valve Block',
      probability: 0.09,
      confidence_level: 'low',
      mechanism: 'Oxidized oil film slightly slows spool recentering, delaying pressure recovery after transient load steps.',
      supporting_evidence: [
        { signal: 'Pressure Recovery Lag', observed: '1.9 s', baseline: '0.4 s', weight: 1.0 },
      ],
      counterfactual: 'Valve sticking alone rarely drops steady-state suction flow by 38% across all loads.',
      provenance: 'SIMULATED',
    },
  ];
}

export function getOilPressureWorkflow(): OilPressureWorkflowState {
  return store.oil_pressure_workflow;
}

export function resetOilPressureWorkflow(actorEmail: string, machineId?: string): OilPressureWorkflowState {
  const fresh = createFreshWorkflow();
  if (machineId) {
    const found = (db.state.machines || []).find((m) => m.machine_id === machineId);
    if (found) {
      fresh.machine_id = found.machine_id;
      fresh.machine_name = found.name;
      fresh.factory_id = found.factory_id;
    }
  }
  pushLog(fresh, 'idle', actorEmail, `Workflow reset for ${fresh.machine_name} (${fresh.machine_id}). Ready for oil-pressure demonstration.`, 'DEMO');
  store.oil_pressure_workflow = fresh;
  saveStore();
  return fresh;
}

export function advanceOilPressureStage(
  stage: Exclude<OilPressureStage, 'idle' | 'approve' | 'repair' | 'verify' | 'verified_recovered'>,
  actorEmail: string,
  machineId?: string
): OilPressureWorkflowState {
  const wf = store.oil_pressure_workflow;
  if (machineId && stage === 'detect') {
    const found = (db.state.machines || []).find((m) => m.machine_id === machineId);
    if (found) {
      wf.machine_id = found.machine_id;
      wf.machine_name = found.name;
      wf.factory_id = found.factory_id;
    }
  }

  const now = new Date().toISOString();

  if (stage === 'detect') {
    wf.started_at = wf.started_at || now;
    wf.provenance = 'DEMO';
    wf.current_metrics = {
      oil_pressure_bar: 2.18,
      bearing_temp_c: 79.6,
      vibration_mms: 5.42,
      flow_lpm: 38.4,
    };
    wf.anomaly_summary = `Critical hydraulic oil-pressure drop detected on ${wf.machine_name}: discharge fell from 4.60 bar to 2.18 bar (-52.6%) while casing temperature rose +25.6 °C and vibration hit 5.42 mm/s.`;
    wf.active_3d_part_key = 'pressure_ports';
    wf.approval = { decision: 'pending', decided_by: null, decided_role: null, decided_at: null, note: null };
    wf.repair = { completed: false, technician_email: null, completed_at: null, parts_replaced: [], loto_cleared: false, notes: null };
    wf.verification = { verified: false, verified_by: null, verified_at: null, post_repair_metrics: null, delta_summary: null };
    wf.completed_stages = [];
    addStage(wf, 'detect');
    pushLog(wf, 'detect', actorEmail, wf.anomaly_summary, 'SIMULATED');
  } else if (stage === 'investigate') {
    if (!wf.completed_stages.includes('detect')) advanceOilPressureStage('detect', actorEmail);
    wf.agent_steps = [
      {
        agent_id: 'AGT-SIG',
        agent_name: 'Signal Integrity Agent',
        role: 'Multi-sensor cross-validation',
        status: 'completed',
        timestamp: now,
        summary: 'Ruled out single-sensor drift: oil pressure drop (-52.6%) correlates with outlet flow decay (-38.1%) and thermal rise (+25.6 °C).',
        evidence_citations: ['P-OUT: 2.18 bar', 'Q-OUT: 38.4 L/min', 'T-BRG: 79.6 °C'],
        confidence: 0.94,
        provenance: 'SIMULATED',
      },
      {
        agent_id: 'AGT-FLT',
        agent_name: 'Fault Classification Agent',
        role: 'Signature & harmonic matching',
        status: 'completed',
        timestamp: now,
        summary: 'Matched hydraulic starvation & partial relief bypass signature (cosine similarity 0.91 against failure library).',
        evidence_citations: ['VIB-RMS: 5.42 mm/s', 'ISO 10816 Zone C→D boundary'],
        confidence: 0.91,
        provenance: 'SIMULATED',
      },
      {
        agent_id: 'AGT-RCA',
        agent_name: 'Root Cause Reasoning Agent',
        role: 'Causal graph & counterfactual analysis',
        status: 'completed',
        timestamp: now,
        summary: 'Ranked Suction Filter Restriction & Relief Valve Bypass as primary cause (72%) with early cavitation onset secondary (19%).',
        evidence_citations: ['Causal edge: Filter ΔP → Pump Starvation → Heat'],
        confidence: 0.88,
        provenance: 'SIMULATED',
      },
      {
        agent_id: 'AGT-LOTO',
        agent_name: 'Safety & Governance Gate Agent',
        role: 'Human-in-the-loop authorization',
        status: 'waiting_human',
        timestamp: now,
        summary: 'Prepared LOTO maintenance work order. Physical maintenance requires explicit authorised human sign-off before execution.',
        evidence_citations: ['Policy: Zero physical actuation without approval'],
        confidence: 0.98,
        provenance: 'DEMO',
      },
    ];
    addStage(wf, 'investigate');
    pushLog(wf, 'investigate', actorEmail, '4 specialized AI agents completed multi-sensor investigation and cross-validation.', 'SIMULATED');
  } else if (stage === 'root_cause') {
    if (!wf.completed_stages.includes('investigate')) advanceOilPressureStage('investigate', actorEmail);
    wf.root_causes = buildRootCauses();
    wf.active_3d_part_key = wf.root_causes[0].affected_part_key;
    addStage(wf, 'root_cause');
    pushLog(wf, 'root_cause', actorEmail, `Identified primary root cause: ${wf.root_causes[0].title} (${Math.round(wf.root_causes[0].probability * 100)}% probability).`, 'SIMULATED');
  } else if (stage === 'visualize_3d') {
    if (!wf.completed_stages.includes('root_cause')) advanceOilPressureStage('root_cause', actorEmail);
    wf.active_3d_part_key = 'pressure_ports';
    addStage(wf, 'visualize_3d');
    pushLog(wf, 'visualize_3d', actorEmail, 'Focused interactive 3D hydraulic cutaway on High-Pressure Discharge Port & Suction Strainer.', 'DEMO');
  } else if (stage === 'simulate') {
    if (!wf.completed_stages.includes('visualize_3d')) advanceOilPressureStage('visualize_3d', actorEmail);
    wf.simulation_series = buildOilPressureSeries(8, 1.1, 32);
    addStage(wf, 'simulate');
    pushLog(wf, 'simulate', actorEmail, 'Simulated T+0m to T+180m oil-pressure degradation curve predicting seizure risk below 1.7 bar.', 'SIMULATED');
  } else if (stage === 'forecast') {
    if (!wf.completed_stages.includes('simulate')) advanceOilPressureStage('simulate', actorEmail);
    const fc = buildForecastInternal(wf.machine_id, wf.machine_name, FAULT_PROFILES[0], 8, 1.1);
    wf.forecast = fc;
    store.forecast_history = [fc, ...store.forecast_history].slice(0, 20);
    addStage(wf, 'forecast');
    pushLog(wf, 'forecast', actorEmail, `Generated RUL forecast: P50 ${fc.p50_hours} h (P10 ${fc.p10_hours} h / P90 ${fc.p90_hours} h), 30d failure risk ${fc.failure_prob_30d_pct}%.`, 'FORECAST');
  } else if (stage === 'recommend') {
    if (!wf.completed_stages.includes('forecast')) advanceOilPressureStage('forecast', actorEmail);
    wf.recommendation = {
      work_order_id: makeId('WO-OIL'),
      title: 'Isolate Pump, Replace Suction Filter Cartridge & Inspect Relief Valve Spring',
      priority: 'P1 - Critical',
      estimated_duration_min: 135,
      estimated_spare_cost_usd: 1480,
      required_spares: [
        '10-micron High-Flow Suction Strainer Cartridge',
        'Proportional Relief Valve Spring & Seat Kit',
        'ISO VG-46 Synthetic Hydraulic Oil (20 L top-up)',
        'Viton Port O-Ring Seal Kit',
      ],
      loto_steps: [
        'De-energize main electric drive breaker and apply personal LOTO padlock.',
        'Bleed residual hydraulic accumulator pressure and verify 0.0 bar on discharge gauge.',
        'Allow casing oil to cool below 45 °C and place spill containment pan beneath suction flange.',
        'Replace filter element, inspect relief valve seat for scoring, refill & bleed air lines.',
      ],
      safety_note: 'Human approval required before issuing work order to maintenance floor.',
    };
    addStage(wf, 'recommend');
    pushLog(wf, 'recommend', actorEmail, `Generated LOTO maintenance work order ${wf.recommendation.work_order_id} awaiting human approval.`, 'DEMO');
  }

  saveStore();
  return wf;
}

export function decideOilPressureApproval(params: {
  decision: 'approved' | 'rejected';
  userEmail: string;
  userRole: string;
  note?: string;
}): OilPressureWorkflowState {
  const wf = store.oil_pressure_workflow;
  if (!wf.completed_stages.includes('recommend')) {
    throw new Error('Generate the maintenance recommendation before approving or rejecting.');
  }
  wf.approval = {
    decision: params.decision,
    decided_by: params.userEmail,
    decided_role: params.userRole,
    decided_at: new Date().toISOString(),
    note: (params.note || '').trim().slice(0, 300) || (params.decision === 'approved' ? 'Approved under standard LOTO protocol.' : 'Hold pending manual field inspection.'),
  };
  const gate = wf.agent_steps.find((s) => s.agent_id === 'AGT-LOTO');
  if (gate) {
    gate.status = params.decision === 'approved' ? 'completed' : 'waiting_human';
    gate.summary = params.decision === 'approved'
      ? `Approved by ${params.userEmail} (${params.userRole}). Cleared for LOTO maintenance.`
      : `Rejected by ${params.userEmail} (${params.userRole}). Maintenance held pending review.`;
  }
  addStage(wf, 'approve');
  pushLog(wf, 'approve', params.userEmail, `Work order ${params.decision.toUpperCase()} by ${params.userEmail} (${params.userRole}): ${wf.approval.note}`, 'DEMO');
  saveStore();
  return wf;
}

export function recordOilPressureRepair(params: {
  technicianEmail: string;
  partsReplaced?: string[];
  notes?: string;
  lotoCleared: boolean;
}): OilPressureWorkflowState {
  const wf = store.oil_pressure_workflow;
  if (wf.approval.decision !== 'approved') {
    throw new Error('Human approval is required before recording repair completion.');
  }
  if (!params.lotoCleared) {
    throw new Error('Confirm Lockout/Tagout (LOTO) verification & clearance before closing repair.');
  }
  wf.repair = {
    completed: true,
    technician_email: params.technicianEmail,
    completed_at: new Date().toISOString(),
    parts_replaced: params.partsReplaced && params.partsReplaced.length > 0
      ? params.partsReplaced.map((p) => String(p).slice(0, 120)).slice(0, 8)
      : (wf.recommendation?.required_spares || ['Suction Strainer Cartridge', 'Relief Valve Kit']),
    loto_cleared: true,
    notes: (params.notes || '').trim().slice(0, 400) || 'Suction cartridge replaced, relief valve spring calibrated to 4.6 bar cracking pressure, air bled cleanly.',
  };
  addStage(wf, 'repair');
  pushLog(wf, 'repair', params.technicianEmail, `Repair recorded with LOTO cleared. Replaced: ${wf.repair.parts_replaced.join(', ')}.`, 'DEMO');
  saveStore();
  return wf;
}

export function verifyOilPressureRecovery(actorEmail: string): OilPressureWorkflowState {
  const wf = store.oil_pressure_workflow;
  if (!wf.repair.completed) {
    throw new Error('Record repair completion before running post-repair verification.');
  }
  const recovered = {
    oil_pressure_bar: 4.58,
    bearing_temp_c: 55.2,
    vibration_mms: 1.86,
    flow_lpm: 61.6,
  };
  wf.current_metrics = { ...recovered };
  const summary = 'Oil pressure restored +2.40 bar (2.18 → 4.58 bar), bearing temp reduced -24.4 °C (79.6 → 55.2 °C), vibration dropped -65.7% (5.42 → 1.86 mm/s). All parameters inside ISO nominal bounds.';
  wf.verification = {
    verified: true,
    verified_by: actorEmail,
    verified_at: new Date().toISOString(),
    post_repair_metrics: recovered,
    delta_summary: summary,
  };
  addStage(wf, 'verify');
  addStage(wf, 'verified_recovered');
  pushLog(wf, 'verified_recovered', actorEmail, summary, 'SIMULATED');
  saveStore();
  return wf;
}

export function runLabSimulation(params: {
  machineId: string;
  faultId: string;
  severity: number;
  loadFactor: number;
  ambientTempC: number;
  executedBy: string;
}): FaultSimulationRun {
  const profile = FAULT_PROFILES.find((f) => f.id === params.faultId) || FAULT_PROFILES[0];
  const series = buildSeriesForProfile(profile, params.severity, params.loadFactor, params.ambientTempC);
  const last = series[series.length - 1];
  const run: FaultSimulationRun = {
    sim_id: makeId('ESIM'),
    machine_id: params.machineId || 'M001',
    fault_id: profile.id,
    fault_name: profile.name,
    severity: clamp(Math.round(params.severity), 1, 10),
    load_factor: round(clamp(params.loadFactor, 0.5, 1.5), 2),
    ambient_temp_c: round(clamp(params.ambientTempC, 5, 60), 1),
    executed_by: params.executedBy,
    executed_at: new Date().toISOString(),
    provenance: 'SIMULATED',
    peak_temp_c: Math.max(...series.map((p) => p.bearing_temp_c)),
    min_pressure_bar: Math.min(...series.map((p) => p.oil_pressure_bar)),
    peak_vibration_mms: Math.max(...series.map((p) => p.vibration_mms)),
    affected_part_key: profile.affected_part_key,
    summary: `Simulated ${profile.name} at severity ${clamp(Math.round(params.severity), 1, 10)}/10 & ${round(clamp(params.loadFactor, 0.5, 1.5), 2)}× load. End-state health index: ${last.health_index}%, min pressure: ${round(Math.min(...series.map((p) => p.oil_pressure_bar)), 2)} bar.`,
    series,
  };
  store.simulation_runs = [run, ...store.simulation_runs].slice(0, 25);
  saveStore();
  return run;
}

export function runRulForecast(params: {
  machineId: string;
  faultId: string;
  severity: number;
  loadFactor: number;
}): RulForecastResult {
  const machines = db.state.machines || [];
  const machine = machines.find((m) => m.machine_id === params.machineId) || pickPrimaryPumpMachine();
  const profile = FAULT_PROFILES.find((f) => f.id === params.faultId) || FAULT_PROFILES[0];
  const fc = buildForecastInternal(machine.machine_id, machine.name, profile, params.severity, params.loadFactor);
  store.forecast_history = [fc, ...store.forecast_history].slice(0, 25);
  saveStore();
  return fc;
}

export function getGlobalMachineIntelligence() {
  const machines = db.state.machines || [];
  const sensors = db.state.sensors || [];
  const incidents = db.state.incidents || [];

  let liveCount = 0;
  let simulatedCount = 0;
  let unavailableCount = 0;

  const assetRows = machines.map((m) => {
    const ms = sensors.filter((s) => s.machine_id === m.machine_id);
    const hasLive = ms.some((s) => s.source_mode === 'connected_live');
    const prov: EnterpriseProvenance = hasLive ? 'LIVE' : ms.length > 0 ? 'SIMULATED' : 'UNAVAILABLE';
    if (prov === 'LIVE') liveCount++;
    else if (prov === 'SIMULATED') simulatedCount++;
    else unavailableCount++;

    const openInc = incidents.filter((i) => i.machine_id === m.machine_id && i.status !== 'resolved').length;
    const temp = ms.find((s) => s.type === 'temperature')?.last_value ?? null;
    const vib = ms.find((s) => s.type === 'vibration')?.last_value ?? null;
    const oil = ms.find((s) => s.type === 'oil_pressure' || s.type === 'pressure')?.last_value ?? null;

    return {
      machine_id: m.machine_id,
      name: m.name,
      factory_id: m.factory_id,
      machine_type: m.machine_type,
      state: m.operational_state,
      health_score: m.health_score ?? 88,
      open_incidents: openInc,
      sensor_count: ms.length,
      temp_c: temp,
      vibration_mms: vib,
      pressure_bar: oil,
      provenance: prov,
    };
  });

  const avgHealth = assetRows.length > 0 ? round(assetRows.reduce((a, b) => a + b.health_score, 0) / assetRows.length, 1) : 0;

  return {
    generated_at: new Date().toISOString(),
    provenance_summary: {
      LIVE: liveCount,
      SIMULATED: simulatedCount,
      UNAVAILABLE: unavailableCount,
      FORECAST: store.forecast_history.length,
      DEMO: 1,
    },
    honesty_notice: liveCount === 0
      ? 'No live physical OPC UA / MQTT hardware gateways are streaming right now. Telemetry reflects SIMULATED sensors and UNAVAILABLE slots honestly.'
      : `${liveCount} machine(s) report live connected sensors; remaining assets are labeled SIMULATED or UNAVAILABLE.`,
    total_machines: assetRows.length,
    total_sensors: sensors.length,
    avg_health_score: avgHealth,
    machines: assetRows.slice(0, 60),
  };
}

export function getBenchmarkAnalytics() {
  const machines = db.state.machines || [];
  const factories = db.state.factories || [];
  const incidents = db.state.incidents || [];
  const workOrders = db.state.maintenance_work_orders || [];

  const factoryBenchmarks = factories.map((f) => {
    const fMachines = machines.filter((m) => m.factory_id === f.factory_id);
    const fInc = incidents.filter((i) => fMachines.some((m) => m.machine_id === i.machine_id));
    const avgHealth = fMachines.length > 0 ? round(fMachines.reduce((s, m) => s + (m.health_score ?? 85), 0) / fMachines.length, 1) : 0;
    const availability = round(clamp(avgHealth * 0.98 + (fInc.length === 0 ? 1.5 : -fInc.length * 0.8), 65, 99.6), 1);
    const mtbfHours = Math.round(clamp(420 + avgHealth * 4.5 - fInc.length * 38, 96, 1240));
    const mttrHours = round(clamp(6.8 - avgHealth * 0.03 + fInc.length * 0.4, 1.4, 14.5), 1);
    const hasLive = fMachines.some((m) => (db.state.sensors || []).some((s) => s.machine_id === m.machine_id && s.source_mode === 'connected_live'));

    return {
      factory_id: f.factory_id,
      factory_name: f.name,
      location: f.location,
      machines_count: fMachines.length,
      incidents_count: fInc.length,
      avg_health: avgHealth,
      availability_pct: availability,
      mtbf_hours: mtbfHours,
      mttr_hours: mttrHours,
      quartile: avgHealth >= 90 ? 'Q1 Leader' : avgHealth >= 80 ? 'Q2 Strong' : avgHealth >= 70 ? 'Q3 Watch' : 'Q4 Action',
      provenance: (hasLive ? 'LIVE' : 'SIMULATED') as EnterpriseProvenance,
    };
  }).sort((a, b) => b.availability_pct - a.availability_pct);

  return {
    generated_at: new Date().toISOString(),
    provenance: 'SIMULATED' as EnterpriseProvenance,
    methodology: 'Derived deterministically from registered machine health scores, incident records, and maintenance work orders. Does not fabricate external industry averages.',
    fleet_totals: {
      factories: factories.length,
      machines: machines.length,
      incidents: incidents.length,
      work_orders: workOrders.length,
      simulations_executed: store.simulation_runs.length,
      forecasts_generated: store.forecast_history.length,
    },
    factory_benchmarks: factoryBenchmarks,
  };
}

export function getEnterpriseOverview() {
  return {
    generated_at: new Date().toISOString(),
    workflow: store.oil_pressure_workflow,
    fault_profiles: FAULT_PROFILES,
    recent_simulations: store.simulation_runs.slice(0, 12),
    recent_forecasts: store.forecast_history.slice(0, 12),
    global_intel: getGlobalMachineIntelligence(),
    benchmarks: getBenchmarkAnalytics(),
  };
}
