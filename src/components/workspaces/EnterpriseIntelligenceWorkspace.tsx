import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bot,
  Box,
  CheckCircle2,
  ChevronRight,
  Clock,
  Cpu,
  FlaskConical,
  Lock,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  TrendingDown,
  Wrench,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { BarMetricChart, TimeSeriesChart } from '../Charts';
import { OilPressureFault3D, PumpPartKey } from '../visuals/OilPressureFault3D';

type EnterpriseTab = 'e2e' | 'intel' | 'rul' | 'sim' | 'rca' | 'bench';
type Provenance = 'LIVE' | 'SIMULATED' | 'FORECAST' | 'DEMO' | 'UNAVAILABLE';

interface WorkflowState {
  workflow_id: string;
  machine_id: string;
  machine_name: string;
  factory_id: string;
  current_stage: string;
  completed_stages: string[];
  provenance: Provenance;
  baseline_metrics: { oil_pressure_bar: number; bearing_temp_c: number; vibration_mms: number; flow_lpm: number };
  current_metrics: { oil_pressure_bar: number; bearing_temp_c: number; vibration_mms: number; flow_lpm: number };
  anomaly_summary: string | null;
  agent_steps: Array<{
    agent_id: string;
    agent_name: string;
    role: string;
    status: string;
    summary: string;
    evidence_citations: string[];
    confidence: number;
    provenance: Provenance;
  }>;
  root_causes: Array<{
    id: string;
    title: string;
    affected_part_key: PumpPartKey;
    affected_part_label: string;
    probability: number;
    confidence_level: string;
    mechanism: string;
    supporting_evidence: Array<{ signal: string; observed: string; baseline: string; weight: number }>;
    counterfactual: string;
    provenance: Provenance;
  }>;
  active_3d_part_key: PumpPartKey;
  simulation_series: Array<{
    time_label: string;
    oil_pressure_bar: number;
    bearing_temp_c: number;
    vibration_mms: number;
    flow_lpm: number;
    health_index: number;
  }>;
  forecast: {
    forecast_id: string;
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
  } | null;
  recommendation: {
    work_order_id: string;
    title: string;
    priority: string;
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
    delta_summary: string | null;
  };
  timeline_log: Array<{
    event_id: string;
    stage: string;
    timestamp: string;
    actor: string;
    detail: string;
    provenance: Provenance;
  }>;
}

interface EnterpriseOverview {
  generated_at: string;
  workflow: WorkflowState;
  fault_profiles: Array<{ id: string; name: string; description: string; affected_part_key: PumpPartKey }>;
  recent_simulations: Array<{
    sim_id: string;
    machine_id: string;
    fault_name: string;
    severity: number;
    load_factor: number;
    peak_temp_c: number;
    min_pressure_bar: number;
    peak_vibration_mms: number;
    affected_part_key: PumpPartKey;
    summary: string;
    series: Array<{ time_label: string; oil_pressure_bar: number; bearing_temp_c: number; vibration_mms: number; health_index: number }>;
  }>;
  recent_forecasts: Array<{
    forecast_id: string;
    machine_id: string;
    machine_name: string;
    fault_profile: string;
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
  }>;
  global_intel: {
    provenance_summary: Record<Provenance, number>;
    honesty_notice: string;
    total_machines: number;
    total_sensors: number;
    avg_health_score: number;
    machines: Array<{
      machine_id: string;
      name: string;
      factory_id: string;
      machine_type: string;
      state: string;
      health_score: number;
      open_incidents: number;
      sensor_count: number;
      temp_c: number | null;
      vibration_mms: number | null;
      pressure_bar: number | null;
      provenance: Provenance;
    }>;
  };
  benchmarks: {
    methodology: string;
    fleet_totals: {
      factories: number;
      machines: number;
      incidents: number;
      work_orders: number;
      simulations_executed: number;
      forecasts_generated: number;
    };
    factory_benchmarks: Array<{
      factory_id: string;
      factory_name: string;
      location: string;
      machines_count: number;
      incidents_count: number;
      avg_health: number;
      availability_pct: number;
      mtbf_hours: number;
      mttr_hours: number;
      quartile: string;
      provenance: Provenance;
    }>;
  };
}

const E2E_STAGES = [
  { id: 'detect', label: '1. Detect' },
  { id: 'investigate', label: '2. Agents' },
  { id: 'root_cause', label: '3. Root Cause' },
  { id: 'visualize_3d', label: '4. 3D View' },
  { id: 'simulate', label: '5. Simulate' },
  { id: 'forecast', label: '6. Forecast' },
  { id: 'recommend', label: '7. Recommend' },
  { id: 'approve', label: '8. Approval' },
  { id: 'repair', label: '9. Repair' },
  { id: 'verify', label: '10. Verify' },
];

const PROV_STYLE: Record<Provenance, string> = {
  LIVE: 'text-[#22C55E] border-[#22C55E]/40 bg-[#22C55E]/10',
  SIMULATED: 'text-[#00C8E8] border-[#00C8E8]/40 bg-[#00C8E8]/10',
  FORECAST: 'text-[#F59E0B] border-[#F59E0B]/40 bg-[#F59E0B]/10',
  DEMO: 'text-[#A78BFA] border-[#A78BFA]/40 bg-[#A78BFA]/10',
  UNAVAILABLE: 'text-[#94A3B8] border-slate-700 bg-slate-800/60',
};

const ProvTag: React.FC<{ value: Provenance }> = ({ value }) => (
  <span className={`inline-flex items-center px-1.5 py-0.5 rounded border text-[10px] font-mono tracking-wide ${PROV_STYLE[value]}`}>
    {value}
  </span>
);

export const EnterpriseIntelligenceWorkspace: React.FC = () => {
  const { apiFetch, authStatus, setAuthModalOpen, pushToast } = useApp();
  const authUser = authStatus?.user || null;
  const [tab, setTab] = useState<EnterpriseTab>('e2e');
  const [overview, setOverview] = useState<EnterpriseOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Interactive 3D selected part
  const [partKey, setPartKey] = useState<PumpPartKey>('pressure_ports');

  // Approval / Repair form state
  const [approvalNote, setApprovalNote] = useState('Approved under standard LOTO hydraulic isolation.');
  const [repairNote, setRepairNote] = useState('Replaced 10-micron suction cartridge & calibrated relief spring to 4.6 bar.');
  const [lotoChecked, setLotoChecked] = useState(false);

  // Lab Sim & RUL state
  const [simFaultId, setSimFaultId] = useState('oil_pressure_drop');
  const [simSeverity, setSimSeverity] = useState(8);
  const [simLoad, setSimLoad] = useState(1.1);
  const [simAmbient, setSimAmbient] = useState(32);
  const [intelFilter, setIntelFilter] = useState('');

  const loadOverview = useCallback(async () => {
    setError(null);
    try {
      const res = await apiFetch<EnterpriseOverview>('/api/enterprise/overview');
      setOverview(res);
      setPartKey(res.workflow.active_3d_part_key || 'pressure_ports');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load enterprise intelligence state.');
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const requireSignedIn = (): boolean => {
    if (!authUser) {
      pushToast('info', 'Sign-In Required', 'Please sign in to execute persisted workflow actions and approvals.');
      setAuthModalOpen(true);
      return false;
    }
    return true;
  };

  const advanceStage = async (stage: string) => {
    if (!requireSignedIn()) return;
    setBusy(true);
    try {
      await apiFetch('/api/enterprise/workflow/oil-pressure/advance', {
        method: 'POST',
        body: JSON.stringify({ stage }),
      });
      await loadOverview();
      pushToast('success', 'Stage Persisted', `Oil-pressure workflow advanced to ${stage.replace('_', ' ')}.`);
    } catch (err) {
      pushToast('error', 'Action Failed', err instanceof Error ? err.message : 'Could not advance stage.');
    } finally {
      setBusy(false);
    }
  };

  const submitApproval = async (decision: 'approved' | 'rejected') => {
    if (!requireSignedIn()) return;
    setBusy(true);
    try {
      await apiFetch('/api/enterprise/workflow/oil-pressure/approve', {
        method: 'POST',
        body: JSON.stringify({ decision, note: approvalNote }),
      });
      await loadOverview();
      pushToast('success', `Work Order ${decision.toUpperCase()}`, `Decision signed by ${authUser?.email}.`);
    } catch (err) {
      pushToast('error', 'Approval Rejected', err instanceof Error ? err.message : 'Approval requires engineer/admin/operator role.');
    } finally {
      setBusy(false);
    }
  };

  const submitRepair = async () => {
    if (!requireSignedIn()) return;
    setBusy(true);
    try {
      await apiFetch('/api/enterprise/workflow/oil-pressure/repair', {
        method: 'POST',
        body: JSON.stringify({ loto_cleared: lotoChecked, notes: repairNote }),
      });
      await loadOverview();
      pushToast('success', 'Repair Recorded', 'Maintenance completion saved with LOTO verification.');
    } catch (err) {
      pushToast('error', 'Repair Error', err instanceof Error ? err.message : 'Could not record repair.');
    } finally {
      setBusy(false);
    }
  };

  const submitVerify = async () => {
    if (!requireSignedIn()) return;
    setBusy(true);
    try {
      await apiFetch('/api/enterprise/workflow/oil-pressure/verify', { method: 'POST' });
      await loadOverview();
      pushToast('success', 'Recovery Verified', 'Simulated baseline confirms oil pressure, temp & vibration recovered.');
    } catch (err) {
      pushToast('error', 'Verification Error', err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleReset = async () => {
    if (!requireSignedIn()) return;
    setBusy(true);
    try {
      await apiFetch('/api/enterprise/workflow/oil-pressure/reset', { method: 'POST' });
      setLotoChecked(false);
      await loadOverview();
      pushToast('info', 'Workflow Reset', 'Ready to replay the end-to-end oil-pressure fault loop.');
    } catch (err) {
      pushToast('error', 'Reset Failed', err instanceof Error ? err.message : 'Reset requires authorised role.');
    } finally {
      setBusy(false);
    }
  };

  const handleRunLabSim = async () => {
    if (!requireSignedIn()) return;
    setBusy(true);
    try {
      await apiFetch('/api/enterprise/simulations/run', {
        method: 'POST',
        body: JSON.stringify({
          machine_id: overview?.workflow.machine_id || 'M001',
          fault_id: simFaultId,
          severity: simSeverity,
          load_factor: simLoad,
          ambient_temp_c: simAmbient,
        }),
      });
      await loadOverview();
      pushToast('success', 'Simulation Saved', 'SIMULATED fault progression persisted to disk.');
    } catch (err) {
      pushToast('error', 'Simulation Error', err instanceof Error ? err.message : 'Unable to run simulation.');
    } finally {
      setBusy(false);
    }
  };

  const handleRunForecast = async () => {
    if (!requireSignedIn()) return;
    setBusy(true);
    try {
      await apiFetch('/api/enterprise/forecast/run', {
        method: 'POST',
        body: JSON.stringify({
          machine_id: overview?.workflow.machine_id || 'M001',
          fault_id: simFaultId,
          severity: simSeverity,
          load_factor: simLoad,
        }),
      });
      await loadOverview();
      pushToast('success', 'RUL Forecast Saved', 'FORECAST curve and P10/P50/P90 bounds persisted.');
    } catch (err) {
      pushToast('error', 'Forecast Error', err instanceof Error ? err.message : 'Unable to run forecast.');
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[55vh] flex items-center justify-center text-xs font-mono text-[#00C8E8]">
        Loading Enterprise Intelligence Engine & Persistent Workflow State...
      </div>
    );
  }

  if (error || !overview) {
    return (
      <div className="rounded-xl border border-[#EF4444]/40 bg-[#0F192B] p-6 space-y-3">
        <div className="text-sm font-semibold text-[#EF4444]">Unable to load Enterprise Intelligence</div>
        <p className="text-xs text-[#94A3B8]">{error || 'No payload returned.'}</p>
        <button
          type="button"
          onClick={() => void loadOverview()}
          className="px-3.5 py-1.5 rounded bg-[#00A3FF] text-[#04070D] text-xs font-semibold cursor-pointer"
        >
          Retry
        </button>
      </div>
    );
  }

  const wf = overview.workflow;
  const isRecovered = wf.verification.verified || wf.current_stage === 'verified_recovered';
  const isFaultActive = wf.completed_stages.includes('detect') && !isRecovered;
  const health3D = isRecovered ? 'recovered' : isFaultActive ? 'fault' : 'nominal';

  const latestSim = overview.recent_simulations[0];
  const latestFc = overview.recent_forecasts[0] || wf.forecast;
  const filteredIntel = overview.global_intel.machines.filter((m) =>
    `${m.machine_id} ${m.name} ${m.factory_id} ${m.machine_type}`.toLowerCase().includes(intelFilter.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800/80 pb-5">
        <div className="space-y-1.5 max-w-3xl">
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[#00C8E8]">
            <span>Enterprise Autonomous Intelligence</span>
            <ProvTag value="DEMO" />
            <ProvTag value="SIMULATED" />
            <ProvTag value="FORECAST" />
          </div>
          <h1 className="text-2xl font-bold text-[#F8FAFC] tracking-tight">
            Closed-Loop Oil-Pressure Fault & Predictive Intelligence
          </h1>
          <p className="text-sm text-[#94A3B8]">
            Integrates Global Machine Intelligence, Weibull RUL Forecasting, Universal Fault Simulation, Explainable Root Cause Evidence, and Fleet Benchmarking with real role-gated persistence.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadOverview()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-700 bg-[#0F192B] text-xs text-[#CBD5E1] hover:border-[#00C8E8] cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleReset()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-700 bg-[#0F192B] text-xs text-[#F59E0B] hover:border-[#F59E0B] disabled:opacity-50 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset Loop
          </button>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-[#0B1220] border border-slate-800">
        {[
          { id: 'e2e', label: 'Oil-Pressure E2E Loop', icon: ShieldCheck },
          { id: 'intel', label: 'Global Machine Intel (E2)', icon: Cpu },
          { id: 'rul', label: 'Predictive RUL (E3)', icon: TrendingDown },
          { id: 'sim', label: 'Fault Sim Lab (E4)', icon: FlaskConical },
          { id: 'rca', label: 'Explainable RCA (E5)', icon: Bot },
          { id: 'bench', label: 'Benchmarking (E7)', icon: BarChart3 },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as EnterpriseTab)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition cursor-pointer ${
                active
                  ? 'bg-[#00A3FF] text-[#04070D] font-semibold'
                  : 'text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#0F192B]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* ================================================================= */}
      {/* TAB 1: END-TO-END OIL-PRESSURE FAULT LOOP                         */}
      {/* ================================================================= */}
      {tab === 'e2e' && (
        <div className="space-y-5">
          {/* 10-Stage Stepper */}
          <div className="rounded-xl border border-slate-800 bg-[#0B1220] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-mono text-[#CBD5E1]">
                Asset: <strong className="text-[#F8FAFC]">{wf.machine_name} ({wf.machine_id})</strong> · Workflow <span className="text-[#00C8E8]">{wf.workflow_id}</span>
              </div>
              <div className="flex items-center gap-2">
                <ProvTag value={wf.provenance} />
                {isRecovered && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-mono text-[#22C55E]">
                    <CheckCircle2 className="w-3.5 h-3.5" /> VERIFIED RECOVERED
                  </span>
                )}
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 xl:grid-cols-10 gap-1.5">
              {E2E_STAGES.map((st) => {
                const done = wf.completed_stages.includes(st.id) || (st.id === 'verify' && isRecovered);
                const clickable = ['detect', 'investigate', 'root_cause', 'visualize_3d', 'simulate', 'forecast', 'recommend'].includes(st.id);
                return (
                  <button
                    key={st.id}
                    type="button"
                    disabled={busy || !clickable}
                    onClick={() => clickable && void advanceStage(st.id)}
                    className={`px-2 py-2 rounded-lg border text-[10px] font-mono text-left transition ${
                      done
                        ? 'border-[#22C55E]/50 bg-[#22C55E]/10 text-[#22C55E]'
                        : clickable
                          ? 'border-slate-800 bg-[#0F192B] text-[#CBD5E1] hover:border-[#00C8E8] cursor-pointer'
                          : 'border-slate-800/70 bg-[#070D18] text-[#64748B]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="truncate">{st.label}</span>
                      {done && <CheckCircle2 className="w-3 h-3 shrink-0" />}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Live / Simulated Telemetry KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              { label: 'Oil Discharge Pressure', value: `${wf.current_metrics.oil_pressure_bar.toFixed(2)} bar`, base: `Base ${wf.baseline_metrics.oil_pressure_bar.toFixed(2)} bar`, warn: wf.current_metrics.oil_pressure_bar < 3.0 },
              { label: 'Bearing / Case Temp', value: `${wf.current_metrics.bearing_temp_c.toFixed(1)} °C`, base: `Base ${wf.baseline_metrics.bearing_temp_c.toFixed(1)} °C`, warn: wf.current_metrics.bearing_temp_c > 70 },
              { label: 'Pump Vibration RMS', value: `${wf.current_metrics.vibration_mms.toFixed(2)} mm/s`, base: `Base ${wf.baseline_metrics.vibration_mms.toFixed(2)} mm/s`, warn: wf.current_metrics.vibration_mms > 4.0 },
              { label: 'Outlet Hydraulic Flow', value: `${wf.current_metrics.flow_lpm.toFixed(1)} L/min`, base: `Base ${wf.baseline_metrics.flow_lpm.toFixed(1)} L/min`, warn: wf.current_metrics.flow_lpm < 48 },
            ].map((kpi) => (
              <div key={kpi.label} className={`rounded-xl border p-3.5 bg-[#0F192B] ${kpi.warn ? 'border-[#EF4444]/50' : 'border-slate-800'}`}>
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] text-[#94A3B8]">{kpi.label}</span>
                  <ProvTag value={isFaultActive || isRecovered ? 'SIMULATED' : 'DEMO'} />
                </div>
                <div className={`text-xl font-bold font-mono tabular-nums mt-1 ${kpi.warn ? 'text-[#EF4444]' : 'text-[#F8FAFC]'}`}>
                  {kpi.value}
                </div>
                <div className="text-[10px] font-mono text-[#64748B] mt-0.5">{kpi.base}</div>
              </div>
            ))}
          </div>

          {/* Primary Action Bar */}
          <div className="flex flex-wrap items-center gap-2">
            {!wf.completed_stages.includes('detect') && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void advanceStage('detect')}
                className="px-4 py-2 rounded-lg bg-[#EF4444] hover:bg-[#f87171] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <AlertTriangle className="w-4 h-4" /> Trigger Oil-Pressure Fault (DEMO)
              </button>
            )}
            {wf.completed_stages.includes('detect') && !wf.completed_stages.includes('recommend') && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void advanceStage('recommend')}
                className="px-4 py-2 rounded-lg bg-[#00A3FF] hover:bg-[#00C8E8] text-[#04070D] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                Run Full Investigation → Recommendation <ChevronRight className="w-4 h-4" />
              </button>
            )}
            {!authUser && (
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="px-3 py-2 rounded-lg border border-[#F59E0B]/50 text-[#F59E0B] text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" /> Sign in to execute & approve
              </button>
            )}
          </div>

          {/* Main Grid: 3D Cutaway + Investigation / Progression */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            <div className="xl:col-span-6 space-y-4">
              <OilPressureFault3D
                activePartKey={partKey}
                healthState={health3D}
                oilPressureBar={wf.current_metrics.oil_pressure_bar}
                bearingTempC={wf.current_metrics.bearing_temp_c}
                onSelectPart={setPartKey}
              />

              {wf.simulation_series.length > 0 && (
                <div className="space-y-2">
                  <div className="flex justify-end"><ProvTag value="SIMULATED" /></div>
                  <TimeSeriesChart
                    title="Oil-Pressure Progression (T+0m → T+180m)"
                    subtitle="Simulated hydraulic discharge pressure vs overall asset health index"
                    labels={wf.simulation_series.map((p) => p.time_label)}
                    series={[
                      { name: 'Pressure (bar)', color: '#EF4444', values: wf.simulation_series.map((p) => p.oil_pressure_bar) },
                      { name: 'Health (%)', color: '#00C8E8', values: wf.simulation_series.map((p) => p.health_index) },
                    ]}
                    height={190}
                  />
                </div>
              )}
            </div>

            <div className="xl:col-span-6 space-y-4">
              {/* Anomaly / Agent Steps */}
              <div className="rounded-xl border border-slate-800 bg-[#0F192B] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-[#F8FAFC] flex items-center gap-1.5">
                    <Bot className="w-4 h-4 text-[#00C8E8]" /> Multi-Agent Investigation Trace
                  </h2>
                  <ProvTag value="SIMULATED" />
                </div>
                {wf.anomaly_summary && (
                  <p className="text-xs text-[#FCA5A5] bg-[#EF4444]/10 border border-[#EF4444]/30 rounded-lg p-2.5">
                    {wf.anomaly_summary}
                  </p>
                )}
                {wf.agent_steps.length === 0 ? (
                  <p className="text-xs text-[#64748B]">Click "Trigger Oil-Pressure Fault" or Step 2 to run the 4-agent diagnostic chain.</p>
                ) : (
                  <div className="space-y-2">
                    {wf.agent_steps.map((step) => (
                      <div key={step.agent_id} className="rounded-lg border border-slate-800 bg-[#0B1220] p-3 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[#F8FAFC]">{step.agent_name}</span>
                          <span className="text-[10px] font-mono text-[#00C8E8]">conf {Math.round(step.confidence * 100)}%</span>
                        </div>
                        <p className="text-xs text-[#94A3B8]">{step.summary}</p>
                        <div className="text-[10px] font-mono text-[#64748B]">{step.evidence_citations.join(' · ')}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Recommendation + Human Approval + Repair + Verify */}
              {wf.recommendation && (
                <div className="rounded-xl border border-[#F59E0B]/40 bg-[#0F192B] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-sm font-semibold text-[#F8FAFC] flex items-center gap-1.5">
                      <Wrench className="w-4 h-4 text-[#F59E0B]" /> {wf.recommendation.work_order_id}
                    </div>
                    <span className="text-[10px] font-mono text-[#F59E0B]">{wf.recommendation.priority}</span>
                  </div>
                  <div className="text-xs text-[#CBD5E1] font-medium">{wf.recommendation.title}</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11px]">
                    <div className="rounded bg-[#0B1220] p-2.5 border border-slate-800 space-y-1">
                      <div className="font-mono text-[#94A3B8]">Required Spares (${wf.recommendation.estimated_spare_cost_usd})</div>
                      {wf.recommendation.required_spares.map((s) => (
                        <div key={s} className="text-[#CBD5E1]">• {s}</div>
                      ))}
                    </div>
                    <div className="rounded bg-[#0B1220] p-2.5 border border-slate-800 space-y-1">
                      <div className="font-mono text-[#94A3B8]">LOTO Checklist</div>
                      {wf.recommendation.loto_steps.map((s, i) => (
                        <div key={i} className="text-[#CBD5E1]">{i + 1}. {s}</div>
                      ))}
                    </div>
                  </div>

                  {/* Step 8: Human Approval Gate */}
                  <div className="pt-2 border-t border-slate-800 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono text-[#CBD5E1]">Step 8 · Human Approval Gate</span>
                      <span className={`font-mono text-[11px] ${wf.approval.decision === 'approved' ? 'text-[#22C55E]' : wf.approval.decision === 'rejected' ? 'text-[#EF4444]' : 'text-[#F59E0B]'}`}>
                        {wf.approval.decision.toUpperCase()}
                      </span>
                    </div>
                    {wf.approval.decision === 'pending' ? (
                      <>
                        <input
                          type="text"
                          value={approvalNote}
                          onChange={(e) => setApprovalNote(e.target.value)}
                          placeholder="Approval / rejection note"
                          className="w-full rounded border border-slate-700 bg-[#0B1220] px-2.5 py-1.5 text-xs text-[#F8FAFC]"
                        />
                        <div className="flex gap-2">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void submitApproval('approved')}
                            className="flex-1 py-1.5 rounded bg-[#22C55E] hover:bg-[#4ade80] text-[#04070D] text-xs font-semibold cursor-pointer"
                          >
                            Approve LOTO Work Order
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void submitApproval('rejected')}
                            className="px-4 py-1.5 rounded border border-[#EF4444]/50 text-[#EF4444] text-xs hover:bg-[#EF4444]/10 cursor-pointer"
                          >
                            Reject
                          </button>
                        </div>
                      </>
                    ) : (
                      <div className="text-[11px] font-mono text-[#94A3B8]">
                        Signed by {wf.approval.decided_by} ({wf.approval.decided_role}) · {wf.approval.note}
                      </div>
                    )}
                  </div>

                  {/* Step 9: Repair Recording */}
                  {wf.approval.decision === 'approved' && (
                    <div className="pt-2 border-t border-slate-800 space-y-2">
                      <div className="text-xs font-mono text-[#CBD5E1]">Step 9 · Record Repair Completion</div>
                      {!wf.repair.completed ? (
                        <>
                          <input
                            type="text"
                            value={repairNote}
                            onChange={(e) => setRepairNote(e.target.value)}
                            className="w-full rounded border border-slate-700 bg-[#0B1220] px-2.5 py-1.5 text-xs text-[#F8FAFC]"
                          />
                          <label className="flex items-center gap-2 text-xs text-[#CBD5E1] cursor-pointer">
                            <input type="checkbox" checked={lotoChecked} onChange={(e) => setLotoChecked(e.target.checked)} className="accent-[#00C8E8]" />
                            Confirm Lockout/Tagout verified zero-energy & cleared safely
                          </label>
                          <button
                            type="button"
                            disabled={busy || !lotoChecked}
                            onClick={() => void submitRepair()}
                            className="w-full py-1.5 rounded bg-[#00A3FF] hover:bg-[#00C8E8] disabled:opacity-40 text-[#04070D] text-xs font-semibold cursor-pointer"
                          >
                            Record Completed Repair
                          </button>
                        </>
                      ) : (
                        <div className="text-[11px] font-mono text-[#22C55E]">
                          Repair completed by {wf.repair.technician_email} · LOTO cleared
                        </div>
                      )}
                    </div>
                  )}

                  {/* Step 10: Verify Recovery */}
                  {wf.repair.completed && (
                    <div className="pt-2 border-t border-slate-800 space-y-2">
                      <div className="text-xs font-mono text-[#CBD5E1]">Step 10 · Verify Post-Repair Recovery</div>
                      {!wf.verification.verified ? (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void submitVerify()}
                          className="w-full py-2 rounded bg-[#22C55E] hover:bg-[#4ade80] text-[#04070D] text-xs font-semibold cursor-pointer"
                        >
                          Verify Recovery Telemetry (SIMULATED)
                        </button>
                      ) : (
                        <div className="rounded bg-[#22C55E]/10 border border-[#22C55E]/40 p-2.5 text-xs text-[#22C55E]">
                          {wf.verification.delta_summary}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Persistent Audit Timeline */}
              {wf.timeline_log.length > 0 && (
                <div className="rounded-xl border border-slate-800 bg-[#0B1220] p-4 space-y-2">
                  <div className="text-xs font-mono text-[#94A3B8] flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" /> Persisted Audit Trail ({wf.timeline_log.length} events)
                  </div>
                  <div className="max-h-44 overflow-y-auto space-y-1.5 pr-1">
                    {wf.timeline_log.slice(0, 10).map((evt) => (
                      <div key={evt.event_id} className="text-[11px] border-b border-slate-800/60 pb-1.5 flex items-start justify-between gap-2">
                        <div className="space-y-0.5">
                          <span className="font-mono text-[#00C8E8] mr-1.5">[{evt.stage}]</span>
                          <span className="text-[#CBD5E1]">{evt.detail}</span>
                          <div className="text-[10px] font-mono text-[#64748B]">{evt.actor}</div>
                        </div>
                        <ProvTag value={evt.provenance} />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 2: GLOBAL REAL-TIME MACHINE INTELLIGENCE (E2)                 */}
      {/* ================================================================= */}
      {tab === 'intel' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-800 bg-[#0B1220] p-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-[#CBD5E1] max-w-2xl">{overview.global_intel.honesty_notice}</p>
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono tabular-nums">
              {(['LIVE', 'SIMULATED', 'UNAVAILABLE', 'FORECAST', 'DEMO'] as Provenance[]).map((k) => (
                <span key={k} className="inline-flex items-center gap-1 text-[#94A3B8]">
                  <ProvTag value={k} /> {overview.global_intel.provenance_summary[k] ?? 0}
                </span>
              ))}
            </div>
          </div>

          <input
            type="text"
            value={intelFilter}
            onChange={(e) => setIntelFilter(e.target.value)}
            placeholder="Filter registered machines by ID, name, facility, or type..."
            className="w-full max-w-md rounded-lg border border-slate-800 bg-[#0F192B] px-3 py-2 text-xs text-[#F8FAFC]"
          />

          <div className="rounded-xl border border-slate-800 bg-[#0F192B] overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 text-[10px] font-mono uppercase text-[#94A3B8] bg-[#0B1220]">
                <tr>
                  <th className="px-3 py-2.5">Machine</th>
                  <th className="px-3 py-2.5">Facility</th>
                  <th className="px-3 py-2.5">Health</th>
                  <th className="px-3 py-2.5">Temp / Vib / Press</th>
                  <th className="px-3 py-2.5">Incidents</th>
                  <th className="px-3 py-2.5">Data Source</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {filteredIntel.map((m) => (
                  <tr key={m.machine_id} className="hover:bg-[#132036]">
                    <td className="px-3 py-2.5">
                      <div className="font-semibold text-[#F8FAFC]">{m.name}</div>
                      <div className="text-[10px] font-mono text-[#64748B]">{m.machine_id} · {m.machine_type}</div>
                    </td>
                    <td className="px-3 py-2.5 font-mono text-[#94A3B8]">{m.factory_id}</td>
                    <td className={`px-3 py-2.5 font-mono font-semibold tabular-nums ${m.health_score < 70 ? 'text-[#EF4444]' : m.health_score < 85 ? 'text-[#F59E0B]' : 'text-[#22C55E]'}`}>
                      {m.health_score}%
                    </td>
                    <td className="px-3 py-2.5 font-mono tabular-nums text-[#CBD5E1]">
                      {m.temp_c ?? '—'} °C / {m.vibration_mms ?? '—'} mm/s / {m.pressure_bar ?? '—'} bar
                    </td>
                    <td className="px-3 py-2.5 font-mono tabular-nums text-[#CBD5E1]">{m.open_incidents}</td>
                    <td className="px-3 py-2.5"><ProvTag value={m.provenance} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 3: PREDICTIVE RUL ENGINE (E3)                                 */}
      {/* ================================================================= */}
      {tab === 'rul' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <div className="xl:col-span-4 rounded-xl border border-slate-800 bg-[#0F192B] p-4 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#F8FAFC]">Weibull RUL Config</h2>
              <ProvTag value="FORECAST" />
            </div>
            <label className="block space-y-1 text-xs">
              <span className="text-[#94A3B8]">Fault Mechanism</span>
              <select value={simFaultId} onChange={(e) => setSimFaultId(e.target.value)} className="w-full rounded border border-slate-700 bg-[#0B1220] px-2.5 py-2 text-xs text-[#F8FAFC]">
                {overview.fault_profiles.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
              </select>
            </label>
            <label className="block space-y-1 text-xs">
              <span className="text-[#94A3B8] font-mono">Severity: {simSeverity}/10</span>
              <input type="range" min={1} max={10} value={simSeverity} onChange={(e) => setSimSeverity(Number(e.target.value))} className="w-full accent-[#F59E0B]" />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="text-[#94A3B8] font-mono">Load Factor: {simLoad.toFixed(2)}×</span>
              <input type="range" min={0.5} max={1.5} step={0.05} value={simLoad} onChange={(e) => setSimLoad(Number(e.target.value))} className="w-full accent-[#00C8E8]" />
            </label>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleRunForecast()}
              className="w-full py-2 rounded-lg bg-[#F59E0B] hover:bg-[#fbbf24] text-[#04070D] text-xs font-bold cursor-pointer"
            >
              Compute & Persist RUL Forecast
            </button>
          </div>

          <div className="xl:col-span-8 space-y-4">
            {latestFc ? (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[
                    { k: 'P10 (Early)', v: `${latestFc.p10_hours} h` },
                    { k: 'P50 (Median RUL)', v: `${latestFc.p50_hours} h` },
                    { k: '30d Failure Prob', v: `${latestFc.failure_prob_30d_pct}%` },
                    { k: 'Est. Impact Cost', v: `$${latestFc.estimated_cost_usd.toLocaleString()}` },
                  ].map((x) => (
                    <div key={x.k} className="rounded-xl border border-slate-800 bg-[#0F192B] p-3">
                      <div className="text-[10px] font-mono text-[#94A3B8]">{x.k}</div>
                      <div className="text-xl font-bold font-mono tabular-nums text-[#F8FAFC] mt-1">{x.v}</div>
                    </div>
                  ))}
                </div>
                <div className="space-y-2">
                  <div className="flex justify-end"><ProvTag value="FORECAST" /></div>
                  <TimeSeriesChart
                    title="720-Hour Health Decay & Failure Probability"
                    subtitle="Physics-informed Weibull wear-out curve"
                    labels={latestFc.trajectory.map((pt) => `${pt.hour}h`)}
                    series={[
                      { name: 'Health %', color: '#22C55E', values: latestFc.trajectory.map((pt) => pt.health_pct) },
                      { name: 'Failure Prob %', color: '#EF4444', values: latestFc.trajectory.map((pt) => pt.failure_prob_pct), dashed: true },
                    ]}
                    unit="%"
                    height={210}
                  />
                  <ul className="rounded-xl border border-slate-800 bg-[#0F192B] p-3 text-[11px] text-[#94A3B8] space-y-0.5">
                    {latestFc.model_assumptions.map((a, i) => <li key={i}>• {a}</li>)}
                  </ul>
                </div>
              </>
            ) : (
              <div className="rounded-xl border border-slate-800 bg-[#0F192B] p-8 text-center text-xs text-[#94A3B8]">
                Click "Compute & Persist RUL Forecast" to generate Weibull P10/P50/P90 curves.
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 4: UNIVERSAL FAULT SIMULATION LAB (E4)                        */}
      {/* ================================================================= */}
      {tab === 'sim' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <div className="xl:col-span-4 rounded-xl border border-slate-800 bg-[#0F192B] p-4 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#F8FAFC]">Fault Injection Parameters</h2>
              <ProvTag value="SIMULATED" />
            </div>
            <select value={simFaultId} onChange={(e) => setSimFaultId(e.target.value)} className="w-full rounded border border-slate-700 bg-[#0B1220] px-2.5 py-2 text-xs text-[#F8FAFC]">
              {overview.fault_profiles.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
            </select>
            <label className="block space-y-1 text-xs">
              <span className="text-[#94A3B8] font-mono">Severity: {simSeverity}/10</span>
              <input type="range" min={1} max={10} value={simSeverity} onChange={(e) => setSimSeverity(Number(e.target.value))} className="w-full accent-[#EF4444]" />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="text-[#94A3B8] font-mono">Load: {simLoad.toFixed(2)}×</span>
              <input type="range" min={0.5} max={1.5} step={0.05} value={simLoad} onChange={(e) => setSimLoad(Number(e.target.value))} className="w-full accent-[#00C8E8]" />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="text-[#94A3B8] font-mono">Ambient Temp: {simAmbient} °C</span>
              <input type="range" min={10} max={55} value={simAmbient} onChange={(e) => setSimAmbient(Number(e.target.value))} className="w-full accent-[#F59E0B]" />
            </label>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleRunLabSim()}
              className="w-full py-2 rounded-lg bg-[#00A3FF] hover:bg-[#00C8E8] text-[#04070D] text-xs font-bold cursor-pointer"
            >
              Run & Persist Simulation
            </button>
          </div>

          <div className="xl:col-span-8 space-y-4">
            {latestSim ? (
              <div className="rounded-xl border border-slate-800 bg-[#0F192B] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-semibold text-[#F8FAFC]">{latestSim.fault_name}</div>
                    <div className="text-[11px] font-mono text-[#94A3B8]">{latestSim.sim_id} · Min P {latestSim.min_pressure_bar} bar · Peak T {latestSim.peak_temp_c} °C · Peak Vib {latestSim.peak_vibration_mms} mm/s</div>
                  </div>
                  <ProvTag value="SIMULATED" />
                </div>
                <TimeSeriesChart
                  title={latestSim.fault_name}
                  subtitle={`${latestSim.sim_id} · Min P ${latestSim.min_pressure_bar} bar · Peak T ${latestSim.peak_temp_c} °C · Peak Vib ${latestSim.peak_vibration_mms} mm/s`}
                  labels={latestSim.series.map((p) => p.time_label)}
                  series={[
                    { name: 'Pressure (bar)', color: '#00C8E8', values: latestSim.series.map((p) => p.oil_pressure_bar) },
                    { name: 'Temp (°C)', color: '#F59E0B', values: latestSim.series.map((p) => p.bearing_temp_c) },
                    { name: 'Vibration (mm/s)', color: '#EF4444', values: latestSim.series.map((p) => p.vibration_mms) },
                  ]}
                  height={220}
                />
                <p className="text-xs text-[#CBD5E1]">{latestSim.summary}</p>
              </div>
            ) : (
              <div className="rounded-xl border border-slate-800 bg-[#0F192B] p-8 text-center text-xs text-[#94A3B8]">
                Run a fault simulation to generate multi-sensor progression telemetry curves.
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 5: EXPLAINABLE EVIDENCE & ROOT CAUSE ENGINE (E5)              */}
      {/* ================================================================= */}
      {tab === 'rca' && (
        <div className="space-y-4">
          {wf.root_causes.length === 0 ? (
            <div className="rounded-xl border border-slate-800 bg-[#0F192B] p-6 space-y-3">
              <p className="text-xs text-[#CBD5E1]">Trigger the oil-pressure investigation to populate ranked evidence-backed root cause hypotheses.</p>
              <button
                type="button"
                disabled={busy}
                onClick={() => void advanceStage('root_cause')}
                className="px-4 py-2 rounded-lg bg-[#00A3FF] text-[#04070D] text-xs font-semibold cursor-pointer"
              >
                Generate Root Cause Evidence Matrix
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {wf.root_causes.map((rc) => (
                <div key={rc.id} className="rounded-xl border border-slate-800 bg-[#0F192B] p-4 flex flex-col justify-between gap-3">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-mono text-[#00C8E8]">{rc.id} · {Math.round(rc.probability * 100)}% prob</span>
                      <ProvTag value={rc.provenance} />
                    </div>
                    <h3 className="text-sm font-semibold text-[#F8FAFC]">{rc.title}</h3>
                    <p className="text-xs text-[#94A3B8]">{rc.mechanism}</p>
                    <div className="space-y-1.5 pt-1">
                      {rc.supporting_evidence.map((ev) => (
                        <div key={ev.signal} className="text-[11px] bg-[#0B1220] border border-slate-800 rounded p-2">
                          <div className="flex justify-between font-mono text-[#CBD5E1]">
                            <span>{ev.signal}</span>
                            <span className="text-[#00C8E8]">w={Math.round(ev.weight * 100)}%</span>
                          </div>
                          <div className="text-[10px] text-[#94A3B8]">{ev.observed} (base {ev.baseline})</div>
                        </div>
                      ))}
                    </div>
                    <div className="text-[11px] text-[#F59E0B] bg-[#F59E0B]/10 border border-[#F59E0B]/30 rounded p-2">
                      Counterfactual: {rc.counterfactual}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setPartKey(rc.affected_part_key);
                      setTab('e2e');
                    }}
                    className="w-full py-1.5 rounded border border-[#00C8E8]/50 text-[#00C8E8] text-xs inline-flex items-center justify-center gap-1 hover:bg-[#00C8E8]/10 cursor-pointer"
                  >
                    <Box className="w-3.5 h-3.5" /> Highlight {rc.affected_part_key.replace('_', ' ')} in 3D
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 6: BENCHMARKING & PERFORMANCE ANALYTICS (E7)                  */}
      {/* ================================================================= */}
      {tab === 'bench' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-800 bg-[#0B1220] p-4 flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-[#CBD5E1] max-w-2xl">{overview.benchmarks.methodology}</p>
            <ProvTag value="SIMULATED" />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              { k: 'Factories', v: overview.benchmarks.fleet_totals.factories },
              { k: 'Machines', v: overview.benchmarks.fleet_totals.machines },
              { k: 'Incidents', v: overview.benchmarks.fleet_totals.incidents },
              { k: 'Work Orders', v: overview.benchmarks.fleet_totals.work_orders },
              { k: 'Simulations', v: overview.benchmarks.fleet_totals.simulations_executed },
              { k: 'Forecasts', v: overview.benchmarks.fleet_totals.forecasts_generated },
            ].map((s) => (
              <div key={s.k} className="rounded-xl border border-slate-800 bg-[#0F192B] p-3">
                <div className="text-[10px] font-mono text-[#94A3B8]">{s.k}</div>
                <div className="text-xl font-bold font-mono tabular-nums text-[#F8FAFC] mt-0.5">{s.v}</div>
              </div>
            ))}
          </div>

          {overview.benchmarks.factory_benchmarks.length > 0 && (
            <BarMetricChart
              title="Facility Availability Benchmark (%)"
              subtitle="Derived deterministically from registered asset health & incident records"
              items={overview.benchmarks.factory_benchmarks.map((f) => ({
                label: f.factory_id,
                value: f.availability_pct,
                color: f.availability_pct >= 90 ? '#22C55E' : f.availability_pct >= 80 ? '#00C8E8' : '#F59E0B',
                unit: '%',
              }))}
            />
          )}

          <div className="rounded-xl border border-slate-800 bg-[#0F192B] overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 text-[10px] font-mono uppercase text-[#94A3B8] bg-[#0B1220]">
                <tr>
                  <th className="px-3 py-2.5">Facility</th>
                  <th className="px-3 py-2.5">Assets</th>
                  <th className="px-3 py-2.5">Availability</th>
                  <th className="px-3 py-2.5">MTBF</th>
                  <th className="px-3 py-2.5">MTTR</th>
                  <th className="px-3 py-2.5">Quartile</th>
                  <th className="px-3 py-2.5">Provenance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {overview.benchmarks.factory_benchmarks.map((b) => (
                  <tr key={b.factory_id} className="hover:bg-[#132036]">
                    <td className="px-3 py-2.5">
                      <div className="font-semibold text-[#F8FAFC]">{b.factory_name}</div>
                      <div className="text-[10px] text-[#64748B]">{b.factory_id} · {b.location}</div>
                    </td>
                    <td className="px-3 py-2.5 font-mono tabular-nums">{b.machines_count}</td>
                    <td className="px-3 py-2.5 font-mono tabular-nums text-[#22C55E]">{b.availability_pct}%</td>
                    <td className="px-3 py-2.5 font-mono tabular-nums">{b.mtbf_hours} h</td>
                    <td className="px-3 py-2.5 font-mono tabular-nums">{b.mttr_hours} h</td>
                    <td className="px-3 py-2.5 font-mono text-[#00C8E8]">{b.quartile}</td>
                    <td className="px-3 py-2.5"><ProvTag value={b.provenance} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
