import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Camera,
  CheckCircle2,
  Cpu,
  Download,
  FlaskConical,
  Globe,
  Leaf,
  Lock,
  MonitorUp,
  Plus,
  RefreshCw,
  Shield,
  ShieldAlert,
  Video,
  Zap,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { WorkspaceId } from '../../types/app';

export type Industry5ModuleId =
  | 'overview'
  | 'scada_plc'
  | 'dt_simulator'
  | 'cybersecurity'
  | 'control_tower'
  | 'ar_remote'
  | 'energy_carbon';

interface CommandSnapshot {
  generated_at: string;
  kpis: {
    global_machine_health_pct: number;
    connected_factories: number;
    critical_incidents: number;
    active_maintenance: number;
    scada_devices_total: number;
    scada_degraded_or_offline: number;
    cybersecurity_open_alerts: number;
    dt_simulations_saved: number;
    daily_energy_kwh: number;
    estimated_co2_kg_day: number;
    active_remote_expert_sessions: number;
    scada_events_logged: number;
  };
  cross_module_trace: Array<{ step: number; module: string; status: string }>;
}

interface ScadaDevice {
  device_id: string;
  factory_id: string;
  machine_id?: string;
  name: string;
  device_type: string;
  manufacturer: string;
  protocol: string;
  endpoint_label: string;
  status: string;
  mode: string;
  latency_ms: number;
  packet_loss_pct: number;
  firmware_version: string;
  last_heartbeat: string;
  registered_by: string;
}

interface ScadaEvent {
  event_id: string;
  device_id: string;
  factory_id: string;
  machine_id?: string;
  event_type: string;
  severity: string;
  message: string;
  correlated_incident_id?: string;
  timestamp: string;
}

interface DtScenario {
  id: string;
  label: string;
  tempDelta: number;
  vibDelta: number;
  currentDelta: number;
  pressureDelta: number;
  downtimeHrs: number;
  action: string;
}

interface DtSimRun {
  sim_id: string;
  machine_id: string;
  component_id: string;
  scenario_id: string;
  scenario_label: string;
  parameters: {
    severity_pct: number;
    load_pct: number;
    ambient_temp_c: number;
    duration_hours: number;
  };
  baseline_telemetry: {
    health_score: number;
    temperature_c: number;
    vibration_mms: number;
    current_a: number;
    pressure_bar: number;
    rpm: number;
  };
  predicted_telemetry: {
    health_score: number;
    temperature_c: number;
    vibration_mms: number;
    current_a: number;
    pressure_bar: number;
    rpm: number;
  };
  progression: Array<{
    step: number;
    hour: number;
    stage_label: string;
    health_pct: number;
    temp_c: number;
    vibration_mms: number;
    risk_score: number;
  }>;
  estimated_rul_hours: number | null;
  rul_note: string;
  predicted_downtime_hours: number;
  maintenance_recommendation: string;
  provenance: string;
  created_by: string;
  created_at: string;
}

interface OtSecurityIncident {
  sec_id: string;
  factory_id: string;
  device_id?: string;
  category: string;
  severity: string;
  status: 'detected' | 'investigating' | 'contained' | 'resolved';
  title: string;
  evidence: string;
  recommended_containment: string;
  operational_impact: string;
  investigated_by?: string;
  updated_at: string;
}

interface CybersecuritySnapshot {
  overall_security_score: number;
  connected_ot_devices: number;
  incidents: OtSecurityIncident[];
  auth_and_access_events: Array<{
    audit_id: string;
    user_email: string;
    action: string;
    resource_type: string;
    resource_id: string;
    details: string;
    timestamp: string;
  }>;
  posture: Array<{ label: string; status: string }>;
}

interface ControlTowerFactory {
  factory_id: string;
  name: string;
  company_name: string;
  location: string;
  sector: string;
  approval_status: string;
  lat: number;
  lon: number;
  country: string;
  state: string;
  city: string;
  facility_type: string;
  total_machines: number;
  online_machines: number;
  offline_machines: number;
  critical_faults: number;
  active_incidents: number;
  production_output_units: number;
  utilization_pct: number;
  efficiency_pct: number;
  avg_health_pct: number;
  downtime_hours: number;
  energy_consumption_kwh_day: number;
  maintenance_open: number;
}

interface ControlTowerSnapshot {
  generated_at: string;
  tenant_scoped: boolean;
  summary: {
    total_factories: number;
    total_machines: number;
    online_machines: number;
    offline_machines: number;
    critical_faults: number;
    active_incidents: number;
    total_energy_kwh_day: number;
    top_factory: string | null;
  };
  factories: ControlTowerFactory[];
  rankings: Array<{
    rank: number;
    factory_id: string;
    name: string;
    efficiency_pct: number;
    downtime_hours: number;
  }>;
}

interface RemoteExpertSession {
  session_id: string;
  factory_id: string;
  machine_id: string;
  incident_id?: string;
  title: string;
  status: string;
  recording_consent: boolean;
  participants: Array<{ email: string; name: string; role: string; joined_at: string }>;
  annotations: Array<{
    annotation_id: string;
    x_pct: number;
    y_pct: number;
    label: string;
    severity: 'info' | 'warning' | 'critical';
    author: string;
    created_at: string;
  }>;
  notes: Array<{ note_id: string; author: string; text: string; created_at: string }>;
  created_by: string;
  created_at: string;
}

interface EnergyCarbonSnapshot {
  config: {
    emission_factor_kg_per_kwh: number;
    region_label: string;
    renewable_share_pct: number;
    source_note: string;
    updated_by: string;
    updated_at: string;
  };
  presets: Array<{ id: string; label: string; factor: number; source: string }>;
  summary: {
    total_daily_kwh: number;
    peak_demand_kw: number;
    idle_kwh_day: number;
    compressed_air_kwh_est: number;
    hvac_cooling_kwh_est: number;
    water_m3_est: number;
    fuel_liters_est: number;
    renewable_kwh_day: number;
    estimated_co2_kg_day: number;
    estimated_co2_tons_year: number;
    potential_savings_kwh_day: number;
    potential_co2_saved_kg_year: number;
  };
  machines: Array<{
    machine_id: string;
    name: string;
    factory_id: string;
    machine_type: string;
    power_kw: number;
    daily_kwh: number;
    idle_kwh: number;
    operating_hours: number;
    kwh_per_unit: number;
    efficiency_pct: number;
    co2_kg_day: number;
    abnormal_usage: boolean;
    provenance: string;
  }>;
  recommendations: string[];
  methodology: string;
}

const MODULE_TABS: Array<{ id: Industry5ModuleId; label: string; icon: React.FC<{ className?: string }> }> = [
  { id: 'overview', label: 'Command Centre', icon: Activity },
  { id: 'scada_plc', label: 'SCADA / PLC / OT', icon: Cpu },
  { id: 'dt_simulator', label: 'DT Failure Simulator', icon: FlaskConical },
  { id: 'cybersecurity', label: 'OT Cybersecurity', icon: Shield },
  { id: 'control_tower', label: 'Global Control Tower', icon: Globe },
  { id: 'ar_remote', label: 'AR Remote Expert', icon: Video },
  { id: 'energy_carbon', label: 'Energy & Carbon', icon: Leaf },
];

const SEVERITY_BADGE: Record<string, string> = {
  critical: 'bg-[#EF4444]/15 text-[#EF4444] border-[#EF4444]/40',
  high: 'bg-[#EF4444]/15 text-[#EF4444] border-[#EF4444]/40',
  warning: 'bg-[#F59E0B]/15 text-[#F59E0B] border-[#F59E0B]/40',
  medium: 'bg-[#F59E0B]/15 text-[#F59E0B] border-[#F59E0B]/40',
  low: 'bg-[#00C8E8]/15 text-[#00C8E8] border-[#00C8E8]/40',
  info: 'bg-[#00C8E8]/15 text-[#00C8E8] border-[#00C8E8]/40',
};

const MODULE_TO_WORKSPACE: Record<Industry5ModuleId, WorkspaceId> = {
  overview: 'industry5_command',
  scada_plc: 'scada_plc',
  dt_simulator: 'dt_simulator',
  cybersecurity: 'cybersecurity',
  control_tower: 'control_tower',
  ar_remote: 'ar_remote',
  energy_carbon: 'energy_carbon',
};

export const Industry5CommandWorkspace: React.FC<{ initialModule?: Industry5ModuleId }> = ({
  initialModule = 'overview',
}) => {
  const { data, selectedFactoryId, authStatus, apiFetch, pushToast, setWorkspace } = useApp();

  const [moduleTab, setModuleTab] = useState<Industry5ModuleId>(initialModule);
  const [loading, setLoading] = useState(false);

  // Module snapshots
  const [command, setCommand] = useState<CommandSnapshot | null>(null);
  const [scadaDevices, setScadaDevices] = useState<ScadaDevice[]>([]);
  const [scadaEvents, setScadaEvents] = useState<ScadaEvent[]>([]);
  const [scadaPolicy, setScadaPolicy] = useState('read_only_default_with_safety_interlock');
  const [dtScenarios, setDtScenarios] = useState<DtScenario[]>([]);
  const [dtHistory, setDtHistory] = useState<DtSimRun[]>([]);
  const [dtActiveRun, setDtActiveRun] = useState<DtSimRun | null>(null);
  const [cyber, setCyber] = useState<CybersecuritySnapshot | null>(null);
  const [tower, setTower] = useState<ControlTowerSnapshot | null>(null);
  const [remoteSessions, setRemoteSessions] = useState<RemoteExpertSession[]>([]);
  const [energy, setEnergy] = useState<EnergyCarbonSnapshot | null>(null);

  // SCADA forms
  const [plcName, setPlcName] = useState('');
  const [plcMfg, setPlcMfg] = useState('Siemens');
  const [plcType, setPlcType] = useState('PLC');
  const [plcProto, setPlcProto] = useState('OPC_UA');
  const [plcFactory, setPlcFactory] = useState('FAC-01');
  const [plcMachine, setPlcMachine] = useState('');
  const [plcEndpoint, setPlcEndpoint] = useState('opc.tcp://[ot-vlan-gateway]:4840');
  const [ctrlDeviceId, setCtrlDeviceId] = useState('');
  const [ctrlCommand, setCtrlCommand] = useState('Inspect bearing vibration alarm register');
  const [ctrlInterlock, setCtrlInterlock] = useState(false);

  // DT Simulator form
  const [simMachineId, setSimMachineId] = useState('M001');
  const [simComponentId, setSimComponentId] = useState('GENERAL-ASSEMBLY');
  const [simScenarioId, setSimScenarioId] = useState('bearing_degradation');
  const [simSeverity, setSimSeverity] = useState(65);
  const [simLoad, setSimLoad] = useState(85);
  const [simAmbient, setSimAmbient] = useState(32);
  const [simDuration, setSimDuration] = useState(48);

  // Control tower filters & selection
  const [towerCountry, setTowerCountry] = useState('ALL');
  const [towerState, setTowerState] = useState('ALL');
  const [towerCity, setTowerCity] = useState('ALL');
  const [towerSector, setTowerSector] = useState('ALL');
  const [selectedTowerFactoryId, setSelectedTowerFactoryId] = useState<string | null>(null);

  // AR Remote Expert state
  const [rexMachineId, setRexMachineId] = useState('M001');
  const [rexIncidentId, setRexIncidentId] = useState('');
  const [rexTitle, setRexTitle] = useState('');
  const [rexConsent, setRexConsent] = useState(false);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [annLabel, setAnnLabel] = useState('Check seal alignment');
  const [annSeverity, setAnnSeverity] = useState<'info' | 'warning' | 'critical'>('warning');
  const [rexNote, setRexNote] = useState('');
  const [mediaMode, setMediaMode] = useState<'none' | 'camera' | 'screen'>('none');
  const [mediaNotice, setMediaNotice] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Energy config form
  const [engRegion, setEngRegion] = useState('');
  const [engFactor, setEngFactor] = useState('0.71');
  const [engRenew, setEngRenew] = useState('18');

  useEffect(() => {
    setModuleTab(initialModule);
  }, [initialModule]);

  const stopMedia = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setMediaMode('none');
  }, []);

  useEffect(() => () => stopMedia(), [stopMedia]);

  const loadModule = useCallback(
    async (mod: Industry5ModuleId) => {
      setLoading(true);
      try {
        if (mod === 'overview') {
          const snap = await apiFetch<CommandSnapshot>('/api/industry5/command');
          setCommand(snap);
        } else if (mod === 'scada_plc') {
          const res = await apiFetch<{ devices: ScadaDevice[]; events: ScadaEvent[]; security_policy: string }>(
            '/api/industry5/scada'
          );
          setScadaDevices(res.devices);
          setScadaEvents(res.events);
          setScadaPolicy(res.security_policy);
          if (!ctrlDeviceId && res.devices[0]) setCtrlDeviceId(res.devices[0].device_id);
        } else if (mod === 'dt_simulator') {
          const res = await apiFetch<{ scenarios: DtScenario[]; history: DtSimRun[] }>('/api/industry5/dt-simulator');
          setDtScenarios(res.scenarios);
          setDtHistory(res.history);
          if (!dtActiveRun && res.history[0]) setDtActiveRun(res.history[0]);
        } else if (mod === 'cybersecurity') {
          const res = await apiFetch<CybersecuritySnapshot>('/api/industry5/cybersecurity');
          setCyber(res);
        } else if (mod === 'control_tower') {
          const res = await apiFetch<ControlTowerSnapshot>('/api/industry5/control-tower');
          setTower(res);
          if (!selectedTowerFactoryId && res.factories[0]) setSelectedTowerFactoryId(res.factories[0].factory_id);
        } else if (mod === 'ar_remote') {
          const res = await apiFetch<{ sessions: RemoteExpertSession[] }>('/api/industry5/remote-expert');
          setRemoteSessions(res.sessions);
          if (!activeSessionId && res.sessions[0]) setActiveSessionId(res.sessions[0].session_id);
        } else if (mod === 'energy_carbon') {
          const q = selectedFactoryId && selectedFactoryId !== 'ALL' ? `?factory_id=${encodeURIComponent(selectedFactoryId)}` : '';
          const res = await apiFetch<EnergyCarbonSnapshot>(`/api/industry5/energy${q}`);
          setEnergy(res);
          setEngRegion(res.config.region_label);
          setEngFactor(String(res.config.emission_factor_kg_per_kwh));
          setEngRenew(String(res.config.renewable_share_pct));
        }
      } catch (err) {
        pushToast('error', 'Load Error', err instanceof Error ? err.message : 'Unable to load module data.');
      } finally {
        setLoading(false);
      }
    },
    [apiFetch, activeSessionId, ctrlDeviceId, dtActiveRun, pushToast, selectedFactoryId, selectedTowerFactoryId]
  );

  useEffect(() => {
    void loadModule(moduleTab);
  }, [moduleTab, selectedFactoryId]);

  const switchModule = (next: Industry5ModuleId) => {
    setModuleTab(next);
    setWorkspace(MODULE_TO_WORKSPACE[next]);
  };

  // Handlers: SCADA
  const handleRegisterPlc = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/industry5/scada/devices', {
        method: 'POST',
        body: JSON.stringify({
          name: plcName,
          manufacturer: plcMfg,
          device_type: plcType,
          protocol: plcProto,
          factory_id: plcFactory,
          machine_id: plcMachine || undefined,
          endpoint_label: plcEndpoint,
        }),
      });
      setPlcName('');
      pushToast('success', 'OT Device Registered', 'Added in safe read-only monitoring mode.');
      void loadModule('scada_plc');
    } catch (err) {
      pushToast('error', 'Registration Failed', err instanceof Error ? err.message : 'Error registering device.');
    }
  };

  const handleControlRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/industry5/scada/control-request', {
        method: 'POST',
        body: JSON.stringify({
          device_id: ctrlDeviceId,
          command: ctrlCommand,
          interlock_confirmed: ctrlInterlock,
        }),
      });
      setCtrlInterlock(false);
      pushToast('warning', 'Control Request Logged', 'Recorded in audit trail only — NOT executed on live PLC hardware.');
      void loadModule('scada_plc');
    } catch (err) {
      pushToast('error', 'Interlock Blocked', err instanceof Error ? err.message : 'Safety interlock required.');
    }
  };

  // Handlers: DT Failure Simulator
  const handleRunDtSim = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ run: DtSimRun }>('/api/industry5/dt-simulator/run', {
        method: 'POST',
        body: JSON.stringify({
          machine_id: simMachineId,
          component_id: simComponentId,
          scenario_id: simScenarioId,
          severity_pct: simSeverity,
          load_pct: simLoad,
          ambient_temp_c: simAmbient,
          duration_hours: simDuration,
        }),
      });
      setDtActiveRun(res.run);
      setDtHistory((prev) => [res.run, ...prev].slice(0, 30));
      pushToast('success', 'Simulation Complete', `${res.run.scenario_label} modelled for ${res.run.machine_id}.`);
    } catch (err) {
      pushToast('error', 'Simulation Failed', err instanceof Error ? err.message : 'Unable to execute simulation.');
    }
  };

  // Handlers: OT Cybersecurity
  const handleSecStatus = async (secId: string, status: OtSecurityIncident['status']) => {
    try {
      await apiFetch(`/api/industry5/cybersecurity/incidents/${encodeURIComponent(secId)}/status`, {
        method: 'POST',
        body: JSON.stringify({ status }),
      });
      pushToast('success', 'Status Updated', `${secId} marked as ${status}.`);
      void loadModule('cybersecurity');
    } catch (err) {
      pushToast('error', 'Update Failed', err instanceof Error ? err.message : 'Engineer or Admin access required.');
    }
  };

  // Handlers: AR Remote Expert
  const startCamera = async () => {
    stopMedia();
    setMediaNotice(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setMediaNotice('Camera API unavailable in this browser context. You can still pin AR annotations on the inspection canvas.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      streamRef.current = stream;
      if (videoRef.current) videoRef.current.srcObject = stream;
      setMediaMode('camera');
    } catch {
      setMediaNotice('Camera permission denied or no camera detected. Using simulated inspection canvas — annotations still sync live.');
    }
  };

  const startScreenShare = async () => {
    stopMedia();
    setMediaNotice(null);
    if (!navigator.mediaDevices?.getDisplayMedia) {
      setMediaNotice('Screen sharing is not supported in this iframe/browser. Use the inspection canvas to pin annotations.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      streamRef.current = stream;
      if (videoRef.current) videoRef.current.srcObject = stream;
      setMediaMode('screen');
    } catch {
      setMediaNotice('Screen share cancelled or restricted. Using inspection canvas.');
    }
  };

  const handleCreateSession = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ session: RemoteExpertSession }>('/api/industry5/remote-expert/sessions', {
        method: 'POST',
        body: JSON.stringify({
          machine_id: rexMachineId,
          incident_id: rexIncidentId || undefined,
          title: rexTitle || `Remote Expert Inspection · ${rexMachineId}`,
          recording_consent: rexConsent,
        }),
      });
      setRemoteSessions((prev) => [res.session, ...prev]);
      setActiveSessionId(res.session.session_id);
      setRexTitle('');
      pushToast('success', 'Session Started', `${res.session.session_id} ready for AR annotations.`);
    } catch (err) {
      pushToast('error', 'Session Error', err instanceof Error ? err.message : 'Sign in to start a remote session.');
    }
  };

  const activeSession = remoteSessions.find((s) => s.session_id === activeSessionId) || remoteSessions[0] || null;

  const handleCanvasClick = async (e: React.MouseEvent<HTMLDivElement>) => {
    if (!activeSession) {
      pushToast('info', 'No Active Session', 'Create or select a collaborative session first.');
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const xPct = Number((((e.clientX - rect.left) / rect.width) * 100).toFixed(1));
    const yPct = Number((((e.clientY - rect.top) / rect.height) * 100).toFixed(1));
    try {
      const res = await apiFetch<{ session: RemoteExpertSession }>(
        `/api/industry5/remote-expert/sessions/${encodeURIComponent(activeSession.session_id)}/annotate`,
        {
          method: 'POST',
          body: JSON.stringify({ x_pct: xPct, y_pct: yPct, label: annLabel, severity: annSeverity }),
        }
      );
      setRemoteSessions((prev) => prev.map((s) => (s.session_id === res.session.session_id ? res.session : s)));
      pushToast('success', 'Annotation Pinned', `${annLabel} (${xPct}%, ${yPct}%)`);
    } catch (err) {
      pushToast('error', 'Annotation Failed', err instanceof Error ? err.message : 'Sign in to pin annotations.');
    }
  };

  const handleAddRexNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSession || !rexNote.trim()) return;
    try {
      const res = await apiFetch<{ session: RemoteExpertSession }>(
        `/api/industry5/remote-expert/sessions/${encodeURIComponent(activeSession.session_id)}/note`,
        { method: 'POST', body: JSON.stringify({ text: rexNote.trim() }) }
      );
      setRemoteSessions((prev) => prev.map((s) => (s.session_id === res.session.session_id ? res.session : s)));
      setRexNote('');
    } catch (err) {
      pushToast('error', 'Note Failed', err instanceof Error ? err.message : 'Sign in to add notes.');
    }
  };

  // Handlers: Energy & Carbon
  const handleSaveEnergyConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<EnergyCarbonSnapshot>('/api/industry5/energy/config', {
        method: 'POST',
        body: JSON.stringify({
          region_label: engRegion,
          emission_factor_kg_per_kwh: Number(engFactor),
          renewable_share_pct: Number(engRenew),
        }),
      });
      setEnergy(res);
      pushToast('success', 'Emission Factor Updated', `${res.config.region_label} (${res.config.emission_factor_kg_per_kwh} kg CO₂/kWh)`);
    } catch (err) {
      pushToast('error', 'Update Failed', err instanceof Error ? err.message : 'Engineer or Admin access required.');
    }
  };

  // Derived Control Tower filters
  const towerFactories = tower?.factories || [];
  const countries = Array.from(new Set(towerFactories.map((f) => f.country)));
  const states = Array.from(new Set(towerFactories.map((f) => f.state)));
  const cities = Array.from(new Set(towerFactories.map((f) => f.city)));
  const sectors = Array.from(new Set(towerFactories.map((f) => f.sector)));
  const filteredTower = towerFactories.filter(
    (f) =>
      (towerCountry === 'ALL' || f.country === towerCountry) &&
      (towerState === 'ALL' || f.state === towerState) &&
      (towerCity === 'ALL' || f.city === towerCity) &&
      (towerSector === 'ALL' || f.sector === towerSector)
  );
  const selectedTowerFactory =
    filteredTower.find((f) => f.factory_id === selectedTowerFactoryId) || filteredTower[0] || null;

  const canManageOt = authStatus?.authenticated && (authStatus.user?.role === 'admin' || authStatus.user?.role === 'engineer');
  const exportUrl =
    selectedFactoryId && selectedFactoryId !== 'ALL'
      ? `/api/export/energy-carbon-excel?factory_id=${encodeURIComponent(selectedFactoryId)}`
      : '/api/export/energy-carbon-excel';

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-wider text-[#00C8E8]">
            Industry 5.0 Global Intelligence Expansion
          </div>
          <h1 className="text-xl font-bold text-[#F8FAFC] mt-0.5">
            {MODULE_TABS.find((t) => t.id === moduleTab)?.label || 'Global Industrial Command Centre'}
          </h1>
          <p className="text-xs text-[#94A3B8] mt-0.5">
            Additive industrial modules integrated with existing assets, 10 AI agents, Digital Twin, Incidents, and Excel reporting.
          </p>
        </div>
        <button
          onClick={() => void loadModule(moduleTab)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#172437] border border-slate-700 text-xs text-[#F8FAFC] hover:border-[#00C8E8] cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#00C8E8]' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Sub-navigation bar */}
      <div className="flex flex-wrap gap-1.5">
        {MODULE_TABS.map((t) => {
          const Icon = t.icon;
          const active = moduleTab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => switchModule(t.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium border cursor-pointer transition ${
                active
                  ? 'bg-[#00C8E8]/15 border-[#00C8E8]/60 text-[#00C8E8]'
                  : 'bg-[#0F192B] border-slate-800 text-[#94A3B8] hover:text-[#F8FAFC] hover:border-slate-600'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* ================================================================= */}
      {/* OVERVIEW: GLOBAL INDUSTRIAL INTELLIGENCE COMMAND CENTRE           */}
      {/* ================================================================= */}
      {moduleTab === 'overview' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-6 gap-3">
            {[
              { label: 'Global Health', value: `${command?.kpis.global_machine_health_pct ?? '—'}%`, color: 'text-[#22C55E]' },
              { label: 'Factories Mapped', value: command?.kpis.connected_factories ?? '—', color: 'text-[#00C8E8]' },
              { label: 'Critical Faults', value: command?.kpis.critical_incidents ?? '—', color: 'text-[#EF4444]' },
              { label: 'SCADA / PLC Nodes', value: command?.kpis.scada_devices_total ?? '—', color: 'text-[#00C8E8]' },
              { label: 'OT Security Alerts', value: command?.kpis.cybersecurity_open_alerts ?? '—', color: 'text-[#F59E0B]' },
              { label: 'Est. CO₂ / Day', value: `${command?.kpis.estimated_co2_kg_day ?? '—'} kg`, color: 'text-[#22C55E]' },
            ].map((k) => (
              <div key={k.label} className="bg-[#0F192B] border border-slate-800 rounded-lg p-3">
                <div className="text-[10px] font-mono uppercase text-[#64748B]">{k.label}</div>
                <div className={`text-xl font-bold font-mono mt-1 tabular-nums ${k.color}`}>{k.value}</div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {[
              {
                id: 'scada_plc' as Industry5ModuleId,
                title: '1. SCADA, PLC & OT Integration',
                desc: 'Register Siemens, Rockwell, OPC UA, MQTT, Modbus TCP, REST & IIoT gateways in safe read-only mode with interlock-gated control requests.',
                stat: `${command?.kpis.scada_devices_total ?? 0} nodes · ${command?.kpis.scada_degraded_or_offline ?? 0} degraded`,
                icon: Cpu,
              },
              {
                id: 'dt_simulator' as Industry5ModuleId,
                title: '2. DT Failure Simulator',
                desc: 'Run 15 industrial fault scenarios against live asset baselines with 5-stage progression, modelled RUL disclosure, and downtime estimates.',
                stat: `${command?.kpis.dt_simulations_saved ?? 0} saved runs`,
                icon: FlaskConical,
              },
              {
                id: 'cybersecurity' as Industry5ModuleId,
                title: '3. OT Cybersecurity Intelligence',
                desc: 'Monitor OT communication anomalies, RBAC posture, immutable auth audit events, and containment workflows.',
                stat: `${command?.kpis.cybersecurity_open_alerts ?? 0} open alerts`,
                icon: Shield,
              },
              {
                id: 'control_tower' as Industry5ModuleId,
                title: '4. Global Factory Control Tower',
                desc: 'Interactive world map, country/state/city/sector filtering, comparative rankings, and tenant-scoped facility visibility.',
                stat: `${command?.kpis.connected_factories ?? 0} mapped facilities`,
                icon: Globe,
              },
              {
                id: 'ar_remote' as Industry5ModuleId,
                title: '5. AR Remote Expert Assistance',
                desc: 'Collaborative remote sessions with live camera or screen share, consent tracking, click-to-pin AR annotations, and inspection notes.',
                stat: `${command?.kpis.active_remote_expert_sessions ?? 0} active sessions`,
                icon: Video,
              },
              {
                id: 'energy_carbon' as Industry5ModuleId,
                title: '6. Energy & Carbon Optimisation',
                desc: 'Electricity, idle waste, utility estimates, configurable regional CO₂ factors, AI savings recommendations, and Excel export.',
                stat: `${command?.kpis.daily_energy_kwh ?? 0} kWh/day (est)`,
                icon: Leaf,
              },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <button
                  key={card.id}
                  onClick={() => switchModule(card.id)}
                  className="text-left bg-[#0F192B] border border-slate-800 hover:border-[#00C8E8]/60 rounded-lg p-4 transition flex flex-col justify-between gap-3 cursor-pointer"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <Icon className="w-5 h-5 text-[#00C8E8]" />
                      <ArrowRight className="w-4 h-4 text-[#64748B]" />
                    </div>
                    <h3 className="text-sm font-bold text-[#F8FAFC] mt-3">{card.title}</h3>
                    <p className="text-xs text-[#94A3B8] mt-1 leading-relaxed">{card.desc}</p>
                  </div>
                  <div className="text-[11px] font-mono text-[#00C8E8] pt-2 border-t border-slate-800/80">{card.stat}</div>
                </button>
              );
            })}
          </div>

          {/* Final Four Modules + Global Air/Water/Road 3D AR/VR Entries */}
          <div className="space-y-2.5">
            <div className="text-[11px] font-mono uppercase tracking-wider text-[#22C55E]">
              Zero-Manual Automation & Final Four Expansion Modules
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-3">
              {[
                {
                  ws: 'zero_manual' as WorkspaceId,
                  title: '10. Zero-Manual Intelligence',
                  desc: 'Detect → Investigate → Explain (EN/KN/HI) → Notify → Assign → Repair → Verify with policy levels 1–5.',
                  badge: 'FLAGSHIP',
                },
                {
                  ws: 'spare_parts' as WorkspaceId,
                  title: '7. Spare Parts & Supply',
                  desc: 'Universal spares for machines, cars, bikes, buses, tempos, trucks, boats & flights with approval-gated PRs.',
                  badge: 'MODULE 7',
                },
                {
                  ws: 'production_opt' as WorkspaceId,
                  title: '8. Production Optimisation',
                  desc: 'Planned vs actual output, bottlenecks, idle machines, and safety-validated smart schedules.',
                  badge: 'MODULE 8',
                },
                {
                  ws: 'compliance_safety' as WorkspaceId,
                  title: '9. Compliance & Safety',
                  desc: 'Inspections, expiring certificates, SOPs, AI classification, and audit-ready Excel exports.',
                  badge: 'MODULE 9',
                },
                {
                  ws: 'global_xr_catalog' as WorkspaceId,
                  title: '3D AR/VR Transport & Parts',
                  desc: 'Interactive 3D, X-Ray, exploded view & AR camera overlay for Air, Water & Road vehicles + spares.',
                  badge: 'AR / VR',
                },
              ].map((card) => (
                <button
                  key={card.ws}
                  onClick={() => setWorkspace(card.ws)}
                  className="text-left bg-[#0F192B] border border-slate-800 hover:border-[#22C55E]/60 rounded-lg p-3.5 transition flex flex-col justify-between gap-2 cursor-pointer"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-[9px] font-mono text-[#22C55E] border border-[#22C55E]/40 bg-[#22C55E]/10 px-1.5 py-0.5 rounded">
                        {card.badge}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5 text-[#64748B]" />
                    </div>
                    <h3 className="text-xs font-bold text-[#F8FAFC] mt-2">{card.title}</h3>
                    <p className="text-[11px] text-[#94A3B8] mt-1 leading-relaxed">{card.desc}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Advanced Seven Modules (M11–M17) */}
          <div className="space-y-2.5">
            <div className="text-[11px] font-mono uppercase tracking-wider text-[#00C8E8]">
              Global Industry 5.0 Advanced Intelligence (Modules 11–17)
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
              {[
                {
                  ws: 'supply_chain_risk' as WorkspaceId,
                  title: '11. Supply Chain Risk',
                  desc: 'Global SVG supplier risk map, single-source alerts, shortage forecast & resilience actions.',
                  badge: 'MODULE 11',
                },
                {
                  ws: 'human_safety' as WorkspaceId,
                  title: '12. Human Safety & Workforce',
                  desc: 'Certifications, PPE checks, consent-gated fatigue flags & officer-approved safety logs.',
                  badge: 'MODULE 12',
                },
                {
                  ws: 'factory_twin_3d' as WorkspaceId,
                  title: '13. 3D Factory Twin',
                  desc: 'Interactive Three.js floor plan with live machine health, AGV lane, utility pipes & layouts.',
                  badge: 'MODULE 13',
                },
                {
                  ws: 'materials_lifecycle' as WorkspaceId,
                  title: '14. Materials & Lifecycle',
                  desc: 'Alloy specs, temperature/corrosion ratings & modelled wear/RUL lifecycle estimates.',
                  badge: 'MODULE 14',
                },
                {
                  ws: 'disaster_sim' as WorkspaceId,
                  title: '15. Disaster Simulator',
                  desc: '8 strictly SIMULATED drills calculating hazard radius, evacuation ETA & recovery playbooks.',
                  badge: 'MODULE 15',
                },
                {
                  ws: 'financial_intel' as WorkspaceId,
                  title: '16. Financial Intelligence',
                  desc: 'Budget vs spend, downtime loss, repair-vs-replace matrix & formula-safe Excel export.',
                  badge: 'MODULE 16',
                },
                {
                  ws: 'knowledge_graph_uni' as WorkspaceId,
                  title: '17. Universal Knowledge Graph',
                  desc: 'Interactive cross-module entity graph with natural-language reasoning query engine.',
                  badge: 'MODULE 17',
                },
              ].map((card) => (
                <button
                  key={card.ws}
                  onClick={() => setWorkspace(card.ws)}
                  className="text-left bg-[#0F192B] border border-slate-800 hover:border-[#00C8E8]/60 rounded-lg p-3.5 transition flex flex-col justify-between gap-2 cursor-pointer"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-[9px] font-mono text-[#00C8E8] border border-[#00C8E8]/40 bg-[#00C8E8]/10 px-1.5 py-0.5 rounded">
                        {card.badge}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5 text-[#64748B]" />
                    </div>
                    <h3 className="text-xs font-bold text-[#F8FAFC] mt-2">{card.title}</h3>
                    <p className="text-[11px] text-[#94A3B8] mt-1 leading-relaxed">{card.desc}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Universal Manufacturing, Parts 3D, India Factory & Transport Ecosystem */}
          <div className="space-y-2.5">
            <div className="text-[11px] font-mono uppercase tracking-wider text-[#22C55E]">
              Universal Manufacturing, 10-Layer Parts, India Factory & Transport Ecosystem
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
              {[
                { ws: 'universal_industries' as WorkspaceId, title: '17 Industry Sectors (Silk & Soap)', desc: 'Searchable global manufacturing database covering Textile/Silk, Soap/Chemical, Food, Auto, Steel, Pharma & more.', badge: 'INDUSTRY DB' },
                { ws: 'universal_parts_3d' as WorkspaceId, title: '10-Layer 3D Machine Parts AR', desc: 'Exploded 10-layer inspection, wear/fault highlight, camera AR overlay & searchable spare-parts catalog.', badge: '10-LAYER 3D' },
                { ws: 'india_factory_3d' as WorkspaceId, title: 'India 3D Factory Simulator', desc: 'All 28 States & 8 UTs interactive map, 16 factory categories & animated 3D conveyor/robotic floor simulator.', badge: 'INDIA 36' },
                { ws: 'universal_transport_3d' as WorkspaceId, title: 'Universal Transport 3D Twin', desc: 'Road, Railway, Aviation, Water & Industrial vehicles with 9 system layers, AR fallback & spare parts.', badge: '5 MODES' },
                { ws: 'sensor_fault_sim' as WorkspaceId, title: 'Sensor Fault Simulation Studio', desc: '14 sensor types, 16 fault signatures, SVG curves, 8-stage workflow & post-repair verification.', badge: 'SIMULATED' },
                { ws: 'universal_search' as WorkspaceId, title: 'Global Universal Search', desc: 'Cross-ecosystem search across industries, India factories, 3D parts, vehicles, sensors & faults.', badge: 'DISCOVERY' },
              ].map((card) => (
                <button
                  key={card.ws}
                  onClick={() => setWorkspace(card.ws)}
                  className="text-left bg-[#0F192B] border border-slate-800 hover:border-[#22C55E]/60 rounded-lg p-3.5 transition flex flex-col justify-between gap-2 cursor-pointer"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-[9px] font-mono text-[#22C55E] border border-[#22C55E]/40 bg-[#22C55E]/10 px-1.5 py-0.5 rounded">
                        {card.badge}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5 text-[#64748B]" />
                    </div>
                    <h3 className="text-xs font-bold text-[#F8FAFC] mt-2">{card.title}</h3>
                    <p className="text-[11px] text-[#94A3B8] mt-1 leading-relaxed">{card.desc}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="bg-[#0F192B] border border-slate-800 rounded-lg p-4">
            <h2 className="text-sm font-bold text-[#F8FAFC] mb-3">Cross-Module Integration Trace</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {(command?.cross_module_trace || []).map((step) => (
                <div key={step.step} className="bg-[#0B1220] border border-slate-800 rounded p-2.5 text-xs">
                  <div className="text-[10px] font-mono text-[#64748B]">STAGE {step.step}</div>
                  <div className="font-semibold text-[#F8FAFC] mt-0.5">{step.module}</div>
                  <div className="text-[11px] text-[#00C8E8] mt-1">{step.status}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* MODULE 1: SCADA, PLC & OT INTEGRATION INTELLIGENCE                */}
      {/* ================================================================= */}
      {moduleTab === 'scada_plc' && (
        <div className="space-y-5">
          <div className="bg-[#172437] border border-[#00C8E8]/30 rounded-lg p-3 flex items-start gap-2.5 text-xs text-[#CBD5E1]">
            <Lock className="w-4 h-4 text-[#00C8E8] shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold text-[#F8FAFC]">Safety Policy: {scadaPolicy.replace(/_/g, ' ')}.</span>{' '}
              Devices default to read-only simulated telemetry until authorised OT gateways are provisioned. Control requests are audit-logged only and are never executed directly on live PLC hardware.
            </div>
          </div>

          <div className="bg-[#0F192B] border border-slate-800 rounded-lg overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#0B1220] text-[#64748B] font-mono text-[10px] uppercase">
                <tr>
                  <th className="text-left px-3 py-2.5">Device ID</th>
                  <th className="text-left px-3 py-2.5">Name / Manufacturer</th>
                  <th className="text-left px-3 py-2.5">Type & Protocol</th>
                  <th className="text-left px-3 py-2.5">Factory / Asset</th>
                  <th className="text-left px-3 py-2.5">Endpoint</th>
                  <th className="text-left px-3 py-2.5">Latency / Loss</th>
                  <th className="text-left px-3 py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {scadaDevices.map((d) => (
                  <tr key={d.device_id} className="hover:bg-[#172437]/40">
                    <td className="px-3 py-2.5 font-mono text-[#00C8E8]">{d.device_id}</td>
                    <td className="px-3 py-2.5">
                      <div className="font-semibold text-[#F8FAFC]">{d.name}</div>
                      <div className="text-[11px] text-[#94A3B8]">{d.manufacturer} · FW {d.firmware_version}</div>
                    </td>
                    <td className="px-3 py-2.5 font-mono text-[11px]">
                      <div className="text-[#CBD5E1]">{d.device_type}</div>
                      <div className="text-[#00C8E8]">{d.protocol}</div>
                    </td>
                    <td className="px-3 py-2.5 font-mono text-[11px] text-[#CBD5E1]">
                      {d.factory_id} {d.machine_id ? `· ${d.machine_id}` : ''}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-[11px] text-[#94A3B8]">{d.endpoint_label}</td>
                    <td className="px-3 py-2.5 font-mono text-[11px] tabular-nums">
                      {d.latency_ms} ms · {d.packet_loss_pct}%
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`inline-block px-2 py-0.5 rounded border text-[10px] font-mono uppercase ${
                          d.status === 'degraded' || d.status === 'offline'
                            ? 'bg-[#F59E0B]/15 text-[#F59E0B] border-[#F59E0B]/40'
                            : 'bg-[#22C55E]/15 text-[#22C55E] border-[#22C55E]/40'
                        }`}
                      >
                        {d.status} ({d.mode})
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Register OT Device */}
            <form onSubmit={handleRegisterPlc} className="bg-[#0F192B] border border-slate-800 rounded-lg p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#F8FAFC] flex items-center gap-1.5">
                  <Plus className="w-4 h-4 text-[#00C8E8]" /> Register SCADA / PLC / OT Gateway
                </h3>
                {!canManageOt && <span className="text-[10px] font-mono text-[#F59E0B]">Engineer/Admin role required</span>}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                <input
                  required
                  value={plcName}
                  onChange={(e) => setPlcName(e.target.value)}
                  placeholder="Device name (e.g. Line 3 Packaging PLC)"
                  className="bg-[#0B1220] border border-slate-800 rounded px-2.5 py-2 text-[#F8FAFC]"
                />
                <input
                  required
                  value={plcMfg}
                  onChange={(e) => setPlcMfg(e.target.value)}
                  placeholder="Manufacturer"
                  className="bg-[#0B1220] border border-slate-800 rounded px-2.5 py-2 text-[#F8FAFC]"
                />
                <select value={plcType} onChange={(e) => setPlcType(e.target.value)} className="bg-[#0B1220] border border-slate-800 rounded px-2.5 py-2 text-[#F8FAFC]">
                  {['PLC', 'SCADA_SERVER', 'OPC_UA_SERVER', 'MQTT_BROKER', 'MODBUS_GATEWAY', 'IIOT_GATEWAY'].map((v) => (
                    <option key={v} value={v}>{v}</option>
                  ))}
                </select>
                <select value={plcProto} onChange={(e) => setPlcProto(e.target.value)} className="bg-[#0B1220] border border-slate-800 rounded px-2.5 py-2 text-[#F8FAFC]">
                  {['OPC_UA', 'MQTT', 'MODBUS_TCP', 'REST_API', 'WEBSOCKET', 'MANUFACTURER_API'].map((v) => (
                    <option key={v} value={v}>{v}</option>
                  ))}
                </select>
                <select value={plcFactory} onChange={(e) => setPlcFactory(e.target.value)} className="bg-[#0B1220] border border-slate-800 rounded px-2.5 py-2 text-[#F8FAFC]">
                  {(data?.factories || []).map((f) => (
                    <option key={f.factory_id} value={f.factory_id}>{f.factory_id} · {f.name}</option>
                  ))}
                </select>
                <select value={plcMachine} onChange={(e) => setPlcMachine(e.target.value)} className="bg-[#0B1220] border border-slate-800 rounded px-2.5 py-2 text-[#F8FAFC]">
                  <option value="">Optional Machine Link</option>
                  {(data?.machines || []).map((m) => (
                    <option key={m.machine_id} value={m.machine_id}>{m.machine_id} · {m.name}</option>
                  ))}
                </select>
              </div>
              <input
                value={plcEndpoint}
                onChange={(e) => setPlcEndpoint(e.target.value)}
                placeholder="Authorised endpoint label (no passwords)"
                className="w-full bg-[#0B1220] border border-slate-800 rounded px-2.5 py-2 text-xs font-mono text-[#F8FAFC]"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded bg-[#00C8E8] text-[#0B1220] text-xs font-bold hover:opacity-90 cursor-pointer"
              >
                Register in Read-Only Mode
              </button>
            </form>

            {/* Interlock-gated control request */}
            <form onSubmit={handleControlRequest} className="bg-[#0F192B] border border-slate-800 rounded-lg p-4 space-y-3">
              <h3 className="text-sm font-bold text-[#F8FAFC] flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-[#F59E0B]" /> Interlock-Gated Control Request (Audit Only)
              </h3>
              <select
                value={ctrlDeviceId}
                onChange={(e) => setCtrlDeviceId(e.target.value)}
                className="w-full bg-[#0B1220] border border-slate-800 rounded px-2.5 py-2 text-xs text-[#F8FAFC]"
              >
                {scadaDevices.map((d) => (
                  <option key={d.device_id} value={d.device_id}>{d.device_id} · {d.name}</option>
                ))}
              </select>
              <input
                value={ctrlCommand}
                onChange={(e) => setCtrlCommand(e.target.value)}
                placeholder="Control / diagnostic request description"
                className="w-full bg-[#0B1220] border border-slate-800 rounded px-2.5 py-2 text-xs text-[#F8FAFC]"
              />
              <label className="flex items-start gap-2 text-xs text-[#CBD5E1] cursor-pointer">
                <input
                  type="checkbox"
                  checked={ctrlInterlock}
                  onChange={(e) => setCtrlInterlock(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  I confirm safety interlock checks are verified. I understand this request is logged for engineering review only and will <strong>NOT</strong> actuate live PLC hardware.
                </span>
              </label>
              <button
                type="submit"
                disabled={!ctrlInterlock}
                className="px-4 py-2 rounded bg-[#F59E0B] text-[#0B1220] text-xs font-bold disabled:opacity-40 cursor-pointer"
              >
                Log Control Request
              </button>
            </form>
          </div>

          {/* SCADA Events */}
          <div className="bg-[#0F192B] border border-slate-800 rounded-lg p-4 space-y-2">
            <h3 className="text-sm font-bold text-[#F8FAFC]">SCADA Event & Alarm Correlation Log</h3>
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {scadaEvents.map((ev) => (
                <div key={ev.event_id} className="bg-[#0B1220] border border-slate-800 rounded p-2.5 text-xs flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className={`px-1.5 py-0.5 rounded border text-[10px] font-mono uppercase mr-2 ${SEVERITY_BADGE[ev.severity] || SEVERITY_BADGE.info}`}>
                      {ev.severity}
                    </span>
                    <span className="font-mono text-[#00C8E8] mr-2">{ev.device_id}</span>
                    <span className="text-[#F8FAFC]">{ev.message}</span>
                  </div>
                  <div className="text-[10px] font-mono text-[#64748B]">
                    {ev.correlated_incident_id ? `INC: ${ev.correlated_incident_id} · ` : ''}
                    {new Date(ev.timestamp).toLocaleString()}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* MODULE 2: AI-POWERED MACHINE FAILURE DIGITAL TWIN SIMULATOR       */}
      {/* ================================================================= */}
      {moduleTab === 'dt_simulator' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <form onSubmit={handleRunDtSim} className="bg-[#0F192B] border border-slate-800 rounded-lg p-4 space-y-3 text-xs">
              <h3 className="text-sm font-bold text-[#F8FAFC]">Configure Failure Simulation (15 Scenarios)</h3>
              <div>
                <label className="block text-[10px] font-mono uppercase text-[#64748B] mb-1">Target Machine</label>
                <select value={simMachineId} onChange={(e) => setSimMachineId(e.target.value)} className="w-full bg-[#0B1220] border border-slate-800 rounded px-2.5 py-2 text-[#F8FAFC]">
                  {(data?.machines || []).map((m) => (
                    <option key={m.machine_id} value={m.machine_id}>{m.machine_id} · {m.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-mono uppercase text-[#64748B] mb-1">Failure Scenario</label>
                <select value={simScenarioId} onChange={(e) => setSimScenarioId(e.target.value)} className="w-full bg-[#0B1220] border border-slate-800 rounded px-2.5 py-2 text-[#F8FAFC]">
                  {dtScenarios.map((s) => (
                    <option key={s.id} value={s.id}>{s.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-mono uppercase text-[#64748B] mb-1">Component Focus</label>
                <input
                  value={simComponentId}
                  onChange={(e) => setSimComponentId(e.target.value)}
                  className="w-full bg-[#0B1220] border border-slate-800 rounded px-2.5 py-2 text-[#F8FAFC] font-mono"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <label className="block">
                  <span className="text-[10px] font-mono text-[#64748B]">SEVERITY ({simSeverity}%)</span>
                  <input type="range" min={10} max={100} value={simSeverity} onChange={(e) => setSimSeverity(Number(e.target.value))} className="w-full mt-1" />
                </label>
                <label className="block">
                  <span className="text-[10px] font-mono text-[#64748B]">LOAD ({simLoad}%)</span>
                  <input type="range" min={30} max={130} value={simLoad} onChange={(e) => setSimLoad(Number(e.target.value))} className="w-full mt-1" />
                </label>
                <label className="block">
                  <span className="text-[10px] font-mono text-[#64748B]">AMBIENT (°C)</span>
                  <input type="number" value={simAmbient} onChange={(e) => setSimAmbient(Number(e.target.value))} className="w-full bg-[#0B1220] border border-slate-800 rounded px-2 py-1.5 mt-1 text-[#F8FAFC]" />
                </label>
                <label className="block">
                  <span className="text-[10px] font-mono text-[#64748B]">HORIZON (HRS)</span>
                  <input type="number" min={1} max={168} value={simDuration} onChange={(e) => setSimDuration(Number(e.target.value))} className="w-full bg-[#0B1220] border border-slate-800 rounded px-2 py-1.5 mt-1 text-[#F8FAFC]" />
                </label>
              </div>
              <button type="submit" className="w-full py-2 rounded bg-[#00C8E8] text-[#0B1220] font-bold cursor-pointer">
                Run Digital Twin Simulation
              </button>
              <div className="text-[10px] text-[#94A3B8]">
                Modelled heuristic simulation — clearly separated from physical telemetry.
              </div>
            </form>

            <div className="lg:col-span-2 bg-[#0F192B] border border-slate-800 rounded-lg p-4 space-y-4">
              {dtActiveRun ? (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
                    <div>
                      <span className="text-[10px] font-mono text-[#F59E0B] uppercase">{dtActiveRun.provenance}</span>
                      <h3 className="text-base font-bold text-[#F8FAFC]">
                        {dtActiveRun.scenario_label} · {dtActiveRun.machine_id}
                      </h3>
                      <div className="text-xs text-[#94A3B8]">
                        {dtActiveRun.sim_id} · Severity {dtActiveRun.parameters.severity_pct}% · Load {dtActiveRun.parameters.load_pct}% · {dtActiveRun.parameters.duration_hours}h horizon
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-[10px] font-mono text-[#64748B]">EST. DOWNTIME</div>
                      <div className="text-lg font-bold font-mono text-[#F59E0B]">{dtActiveRun.predicted_downtime_hours} hrs</div>
                    </div>
                  </div>

                  {/* Baseline vs Predicted */}
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs">
                    {[
                      { k: 'Health', b: `${dtActiveRun.baseline_telemetry.health_score}%`, p: `${dtActiveRun.predicted_telemetry.health_score}%` },
                      { k: 'Temp', b: `${dtActiveRun.baseline_telemetry.temperature_c}°C`, p: `${dtActiveRun.predicted_telemetry.temperature_c}°C` },
                      { k: 'Vibration', b: `${dtActiveRun.baseline_telemetry.vibration_mms}`, p: `${dtActiveRun.predicted_telemetry.vibration_mms}` },
                      { k: 'Current', b: `${dtActiveRun.baseline_telemetry.current_a} A`, p: `${dtActiveRun.predicted_telemetry.current_a} A` },
                      { k: 'Pressure', b: `${dtActiveRun.baseline_telemetry.pressure_bar} bar`, p: `${dtActiveRun.predicted_telemetry.pressure_bar} bar` },
                    ].map((row) => (
                      <div key={row.k} className="bg-[#0B1220] border border-slate-800 rounded p-2.5">
                        <div className="text-[10px] font-mono text-[#64748B]">{row.k}</div>
                        <div className="text-[11px] text-[#94A3B8] mt-1">Base: {row.b}</div>
                        <div className="font-bold font-mono text-[#EF4444]">Pred: {row.p}</div>
                      </div>
                    ))}
                  </div>

                  {/* 5-Stage Progression */}
                  <div>
                    <div className="text-xs font-bold text-[#F8FAFC] mb-2">5-Stage Degradation Progression</div>
                    <div className="space-y-2">
                      {dtActiveRun.progression.map((st) => (
                        <div key={st.step} className="bg-[#0B1220] border border-slate-800 rounded p-2.5 text-xs">
                          <div className="flex items-center justify-between mb-1">
                            <span className="font-semibold text-[#F8FAFC]">
                              {st.step}. {st.stage_label} <span className="text-[#64748B] font-mono">(@ {st.hour}h)</span>
                            </span>
                            <span className="font-mono text-[#F59E0B]">
                              Health {st.health_pct}% · Risk {st.risk_score}% · {st.temp_c}°C · Vib {st.vibration_mms}
                            </span>
                          </div>
                          <div className="h-1.5 bg-slate-800 rounded overflow-hidden">
                            <div
                              className="h-full transition-all"
                              style={{
                                width: `${st.risk_score}%`,
                                backgroundColor: st.risk_score > 75 ? '#EF4444' : st.risk_score > 50 ? '#F59E0B' : '#00C8E8',
                              }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    <div className="bg-[#0B1220] border border-slate-800 rounded p-3">
                      <div className="text-[10px] font-mono text-[#64748B] uppercase">Estimated RUL (Modelled)</div>
                      <div className="text-lg font-bold font-mono text-[#00C8E8] mt-1">
                        {dtActiveRun.estimated_rul_hours !== null ? `~${dtActiveRun.estimated_rul_hours} hours` : 'Not Applicable'}
                      </div>
                      <div className="text-[11px] text-[#94A3B8] mt-1">{dtActiveRun.rul_note}</div>
                    </div>
                    <div className="bg-[#0B1220] border border-slate-800 rounded p-3">
                      <div className="text-[10px] font-mono text-[#22C55E] uppercase">Recommended Maintenance Action</div>
                      <div className="text-[#F8FAFC] mt-1 leading-relaxed">{dtActiveRun.maintenance_recommendation}</div>
                    </div>
                  </div>
                </>
              ) : (
                <div className="text-xs text-[#94A3B8] py-16 text-center">
                  Select a machine and scenario on the left to run a Digital Twin failure simulation.
                </div>
              )}
            </div>
          </div>

          {dtHistory.length > 0 && (
            <div className="bg-[#0F192B] border border-slate-800 rounded-lg p-4">
              <h3 className="text-sm font-bold text-[#F8FAFC] mb-2">Saved Simulation History</h3>
              <div className="flex flex-wrap gap-2">
                {dtHistory.slice(0, 10).map((h) => (
                  <button
                    key={h.sim_id}
                    onClick={() => setDtActiveRun(h)}
                    className={`px-2.5 py-1.5 rounded border text-[11px] font-mono cursor-pointer ${
                      dtActiveRun?.sim_id === h.sim_id
                        ? 'bg-[#00C8E8]/15 border-[#00C8E8] text-[#00C8E8]'
                        : 'bg-[#0B1220] border-slate-800 text-[#CBD5E1] hover:border-slate-600'
                    }`}
                  >
                    {h.machine_id} · {h.scenario_label} ({h.parameters.severity_pct}%)
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* MODULE 3: INDUSTRIAL CYBERSECURITY & OT SECURITY INTELLIGENCE     */}
      {/* ================================================================= */}
      {moduleTab === 'cybersecurity' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="bg-[#0F192B] border border-slate-800 rounded-lg p-4">
              <div className="text-[10px] font-mono uppercase text-[#64748B]">Overall OT Security Score</div>
              <div className="text-3xl font-bold font-mono text-[#22C55E] mt-1">
                {cyber?.overall_security_score ?? '—'} <span className="text-sm text-[#94A3B8]">/ 100</span>
              </div>
              <div className="text-[11px] text-[#94A3B8] mt-1">Baseline defensive telemetry (no external intrusive scans).</div>
            </div>
            <div className="bg-[#0F192B] border border-slate-800 rounded-lg p-4">
              <div className="text-[10px] font-mono uppercase text-[#64748B]">Connected OT Devices</div>
              <div className="text-3xl font-bold font-mono text-[#00C8E8] mt-1">{cyber?.connected_ot_devices ?? '—'}</div>
              <div className="text-[11px] text-[#94A3B8] mt-1">Monitored under read-only default policy.</div>
            </div>
            <div className="bg-[#0F192B] border border-slate-800 rounded-lg p-4">
              <div className="text-[10px] font-mono uppercase text-[#64748B]">Tracked Security Incidents</div>
              <div className="text-3xl font-bold font-mono text-[#F59E0B] mt-1">{cyber?.incidents.length ?? 0}</div>
              <div className="text-[11px] text-[#94A3B8] mt-1">With containment workflow & audit trail.</div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
            {(cyber?.posture || []).map((p) => (
              <div key={p.label} className="bg-[#0F192B] border border-slate-800 rounded-lg p-3 text-xs">
                <div className="text-[#94A3B8]">{p.label}</div>
                <div className="font-mono text-[#22C55E] mt-1 uppercase flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> {p.status}
                </div>
              </div>
            ))}
          </div>

          <div className="bg-[#0F192B] border border-slate-800 rounded-lg p-4 space-y-3">
            <h3 className="text-sm font-bold text-[#F8FAFC] flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4 text-[#F59E0B]" /> OT Security Incident Workflow
            </h3>
            <div className="space-y-3">
              {(cyber?.incidents || []).map((inc) => (
                <div key={inc.sec_id} className="bg-[#0B1220] border border-slate-800 rounded-lg p-3 text-xs space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-[#00C8E8]">{inc.sec_id}</span>
                      <span className={`px-2 py-0.5 rounded border font-mono text-[10px] uppercase ${SEVERITY_BADGE[inc.severity] || SEVERITY_BADGE.low}`}>
                        {inc.severity}
                      </span>
                      <span className="font-bold text-[#F8FAFC]">{inc.title}</span>
                    </div>
                    <select
                      value={inc.status}
                      onChange={(e) => void handleSecStatus(inc.sec_id, e.target.value as OtSecurityIncident['status'])}
                      className="bg-[#172437] border border-slate-700 rounded px-2 py-1 text-[11px] font-mono text-[#F8FAFC]"
                    >
                      <option value="detected">detected</option>
                      <option value="investigating">investigating</option>
                      <option value="contained">contained</option>
                      <option value="resolved">resolved</option>
                    </select>
                  </div>
                  <div className="text-[#CBD5E1]"><strong>Evidence:</strong> {inc.evidence}</div>
                  <div className="text-[#22C55E]"><strong>Containment:</strong> {inc.recommended_containment}</div>
                  <div className="text-[#94A3B8]"><strong>Impact:</strong> {inc.operational_impact}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-[#0F192B] border border-slate-800 rounded-lg p-4 space-y-2">
            <h3 className="text-sm font-bold text-[#F8FAFC]">Real Auth & Access Audit Stream</h3>
            <div className="max-h-64 overflow-y-auto space-y-1.5 text-xs">
              {(cyber?.auth_and_access_events || []).map((ev) => (
                <div key={ev.audit_id} className="bg-[#0B1220] border border-slate-800 rounded px-3 py-2 flex flex-wrap justify-between gap-2">
                  <div>
                    <span className="font-mono text-[#00C8E8] mr-2">{ev.action}</span>
                    <span className="text-[#F8FAFC] mr-2">{ev.user_email}</span>
                    <span className="text-[#94A3B8]">{ev.details}</span>
                  </div>
                  <span className="text-[10px] font-mono text-[#64748B]">{new Date(ev.timestamp).toLocaleString()}</span>
                </div>
              ))}
              {(cyber?.auth_and_access_events || []).length === 0 && (
                <div className="text-[#94A3B8] py-4 text-center">No auth/OT audit events recorded yet.</div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* MODULE 4: GLOBAL FACTORY CONTROL TOWER                            */}
      {/* ================================================================= */}
      {moduleTab === 'control_tower' && (
        <div className="space-y-5">
          {tower?.tenant_scoped && (
            <div className="bg-[#172437] border border-[#00C8E8]/40 rounded-lg p-2.5 text-xs text-[#00C8E8]">
              Tenant-scoped view active — showing only facilities assigned to your account.
            </div>
          )}

          <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-6 gap-3">
            {[
              { label: 'Facilities', value: tower?.summary.total_factories ?? 0, color: 'text-[#00C8E8]' },
              { label: 'Total Machines', value: tower?.summary.total_machines ?? 0, color: 'text-[#F8FAFC]' },
              { label: 'Online', value: tower?.summary.online_machines ?? 0, color: 'text-[#22C55E]' },
              { label: 'Offline', value: tower?.summary.offline_machines ?? 0, color: 'text-[#EF4444]' },
              { label: 'Critical Faults', value: tower?.summary.critical_faults ?? 0, color: 'text-[#F59E0B]' },
              { label: 'Energy (kWh/d)', value: tower?.summary.total_energy_kwh_day ?? 0, color: 'text-[#22C55E]' },
            ].map((k) => (
              <div key={k.label} className="bg-[#0F192B] border border-slate-800 rounded-lg p-3">
                <div className="text-[10px] font-mono uppercase text-[#64748B]">{k.label}</div>
                <div className={`text-xl font-bold font-mono mt-1 tabular-nums ${k.color}`}>{k.value}</div>
              </div>
            ))}
          </div>

          {/* Filters */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 text-xs">
            <select value={towerCountry} onChange={(e) => setTowerCountry(e.target.value)} className="bg-[#0F192B] border border-slate-800 rounded px-2.5 py-2 text-[#F8FAFC]">
              <option value="ALL">All Countries</option>
              {countries.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <select value={towerState} onChange={(e) => setTowerState(e.target.value)} className="bg-[#0F192B] border border-slate-800 rounded px-2.5 py-2 text-[#F8FAFC]">
              <option value="ALL">All States / Regions</option>
              {states.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <select value={towerCity} onChange={(e) => setTowerCity(e.target.value)} className="bg-[#0F192B] border border-slate-800 rounded px-2.5 py-2 text-[#F8FAFC]">
              <option value="ALL">All Cities</option>
              {cities.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <select value={towerSector} onChange={(e) => setTowerSector(e.target.value)} className="bg-[#0F192B] border border-slate-800 rounded px-2.5 py-2 text-[#F8FAFC]">
              <option value="ALL">All Sectors</option>
              {sectors.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Interactive SVG World Map */}
            <div className="lg:col-span-2 bg-[#0F192B] border border-slate-800 rounded-lg p-3">
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="font-bold text-[#F8FAFC]">Interactive Global Facility Map (Lat/Lon Projection)</span>
                <span className="text-[10px] font-mono text-[#64748B]">Click any pin to inspect facility</span>
              </div>
              <svg viewBox="0 0 1000 500" className="w-full h-auto bg-[#08101D] rounded border border-slate-800/80">
                {/* Grid lines */}
                {[100, 200, 300, 400].map((y) => (
                  <line key={`h-${y}`} x1={0} y1={y} x2={1000} y2={y} stroke="#1E293B" strokeWidth={0.6} strokeDasharray="4 4" />
                ))}
                {[200, 400, 600, 800].map((x) => (
                  <line key={`v-${x}`} x1={x} y1={0} x2={x} y2={500} stroke="#1E293B" strokeWidth={0.6} strokeDasharray="4 4" />
                ))}
                {/* Simplified continent silhouettes */}
                <g fill="#162338" stroke="#263854" strokeWidth={1}>
                  {/* North America */}
                  <path d="M90,90 L260,80 L290,145 L245,205 L205,235 L180,210 L145,170 L105,135 Z" />
                  {/* South America */}
                  <path d="M235,250 L300,260 L330,320 L295,410 L260,420 L245,345 Z" />
                  {/* Europe */}
                  <path d="M455,95 L560,85 L580,145 L515,170 L460,155 Z" />
                  {/* Africa */}
                  <path d="M465,180 L575,180 L610,255 L565,375 L515,380 L470,275 Z" />
                  {/* Asia */}
                  <path d="M565,80 L830,90 L865,175 L790,250 L705,260 L635,220 L580,165 Z" />
                  {/* India highlight peninsula */}
                  <path d="M685,205 L730,205 L722,265 L702,285 L686,255 Z" fill="#1C314D" stroke="#00C8E8" strokeWidth={0.8} strokeOpacity={0.5} />
                  {/* Australia */}
                  <path d="M775,320 L880,325 L895,390 L815,400 L775,365 Z" />
                </g>

                {filteredTower.map((f) => {
                  const x = ((f.lon + 180) / 360) * 1000;
                  const y = ((90 - f.lat) / 180) * 500;
                  const selected = selectedTowerFactory?.factory_id === f.factory_id;
                  const pinColor = f.critical_faults > 0 ? '#EF4444' : f.active_incidents > 0 ? '#F59E0B' : '#22C55E';
                  return (
                    <g key={f.factory_id} className="cursor-pointer" onClick={() => setSelectedTowerFactoryId(f.factory_id)}>
                      {selected && <circle cx={x} cy={y} r={14} fill="none" stroke="#00C8E8" strokeWidth={2} />}
                      <circle cx={x} cy={y} r={7} fill={pinColor} stroke="#0B1220" strokeWidth={2} />
                      <text x={x + 10} y={y + 4} fill="#E2E8F0" fontSize={11} fontFamily="monospace">
                        {f.factory_id}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            {/* Selected facility card */}
            <div className="bg-[#0F192B] border border-slate-800 rounded-lg p-4 space-y-3 text-xs">
              <div className="text-[10px] font-mono uppercase text-[#64748B]">Selected Facility</div>
              {selectedTowerFactory ? (
                <>
                  <div>
                    <div className="font-mono text-[#00C8E8]">{selectedTowerFactory.factory_id}</div>
                    <h3 className="text-base font-bold text-[#F8FAFC]">{selectedTowerFactory.name}</h3>
                    <div className="text-[#94A3B8]">
                      {selectedTowerFactory.city}, {selectedTowerFactory.state}, {selectedTowerFactory.country} · {selectedTowerFactory.sector}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 font-mono text-[11px]">
                    <div className="bg-[#0B1220] border border-slate-800 rounded p-2">
                      <div className="text-[#64748B]">EFFICIENCY</div>
                      <div className="text-[#22C55E] font-bold">{selectedTowerFactory.efficiency_pct}%</div>
                    </div>
                    <div className="bg-[#0B1220] border border-slate-800 rounded p-2">
                      <div className="text-[#64748B]">UTILIZATION</div>
                      <div className="text-[#00C8E8] font-bold">{selectedTowerFactory.utilization_pct}%</div>
                    </div>
                    <div className="bg-[#0B1220] border border-slate-800 rounded p-2">
                      <div className="text-[#64748B]">DOWNTIME</div>
                      <div className="text-[#F59E0B] font-bold">{selectedTowerFactory.downtime_hours}h</div>
                    </div>
                    <div className="bg-[#0B1220] border border-slate-800 rounded p-2">
                      <div className="text-[#64748B]">OUTPUT</div>
                      <div className="text-[#F8FAFC] font-bold">{selectedTowerFactory.production_output_units} u</div>
                    </div>
                  </div>
                  <div className="text-[#94A3B8]">
                    Assets: {selectedTowerFactory.online_machines}/{selectedTowerFactory.total_machines} online · Open work orders: {selectedTowerFactory.maintenance_open} · Energy: {selectedTowerFactory.energy_consumption_kwh_day} kWh/day
                  </div>
                </>
              ) : (
                <div className="text-[#94A3B8]">No facilities match the active filter.</div>
              )}
            </div>
          </div>

          {/* Comparative Rankings Table */}
          <div className="bg-[#0F192B] border border-slate-800 rounded-lg overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#0B1220] text-[#64748B] font-mono text-[10px] uppercase">
                <tr>
                  <th className="text-left px-3 py-2.5">Rank</th>
                  <th className="text-left px-3 py-2.5">Factory</th>
                  <th className="text-left px-3 py-2.5">Region / Sector</th>
                  <th className="text-left px-3 py-2.5">Machines</th>
                  <th className="text-left px-3 py-2.5">Health</th>
                  <th className="text-left px-3 py-2.5">Efficiency</th>
                  <th className="text-left px-3 py-2.5">Downtime</th>
                  <th className="text-left px-3 py-2.5">Energy/d</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {filteredTower
                  .slice()
                  .sort((a, b) => b.efficiency_pct - a.efficiency_pct)
                  .map((f, idx) => (
                    <tr
                      key={f.factory_id}
                      onClick={() => setSelectedTowerFactoryId(f.factory_id)}
                      className="hover:bg-[#172437]/50 cursor-pointer"
                    >
                      <td className="px-3 py-2 font-mono text-[#00C8E8]">#{idx + 1}</td>
                      <td className="px-3 py-2 font-semibold text-[#F8FAFC]">{f.name}</td>
                      <td className="px-3 py-2 text-[#94A3B8]">{f.city}, {f.country} · {f.sector}</td>
                      <td className="px-3 py-2 font-mono">{f.online_machines}/{f.total_machines}</td>
                      <td className="px-3 py-2 font-mono text-[#22C55E]">{f.avg_health_pct}%</td>
                      <td className="px-3 py-2 font-mono font-bold text-[#00C8E8]">{f.efficiency_pct}%</td>
                      <td className="px-3 py-2 font-mono text-[#F59E0B]">{f.downtime_hours}h</td>
                      <td className="px-3 py-2 font-mono">{f.energy_consumption_kwh_day} kWh</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* MODULE 5: AR REMOTE EXPERT ASSISTANCE & COLLABORATION             */}
      {/* ================================================================= */}
      {moduleTab === 'ar_remote' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="space-y-4">
            <form onSubmit={handleCreateSession} className="bg-[#0F192B] border border-slate-800 rounded-lg p-4 space-y-3 text-xs">
              <h3 className="text-sm font-bold text-[#F8FAFC]">Start Collaborative Session</h3>
              <select value={rexMachineId} onChange={(e) => setRexMachineId(e.target.value)} className="w-full bg-[#0B1220] border border-slate-800 rounded px-2.5 py-2 text-[#F8FAFC]">
                {(data?.machines || []).map((m) => (
                  <option key={m.machine_id} value={m.machine_id}>{m.machine_id} · {m.name}</option>
                ))}
              </select>
              <select value={rexIncidentId} onChange={(e) => setRexIncidentId(e.target.value)} className="w-full bg-[#0B1220] border border-slate-800 rounded px-2.5 py-2 text-[#F8FAFC]">
                <option value="">Optional Incident Link</option>
                {(data?.incidents || []).slice(0, 20).map((i) => (
                  <option key={i.incident_id} value={i.incident_id}>{i.incident_id} · {i.title}</option>
                ))}
              </select>
              <input
                value={rexTitle}
                onChange={(e) => setRexTitle(e.target.value)}
                placeholder="Session title"
                className="w-full bg-[#0B1220] border border-slate-800 rounded px-2.5 py-2 text-[#F8FAFC]"
              />
              <label className="flex items-start gap-2 text-[#CBD5E1] cursor-pointer">
                <input type="checkbox" checked={rexConsent} onChange={(e) => setRexConsent(e.target.checked)} className="mt-0.5" />
                <span>Recording / snapshot consent confirmed with field technician.</span>
              </label>
              <button type="submit" className="w-full py-2 rounded bg-[#00C8E8] text-[#0B1220] font-bold cursor-pointer">
                Create Session
              </button>
            </form>

            <div className="bg-[#0F192B] border border-slate-800 rounded-lg p-4 space-y-2 text-xs">
              <div className="font-bold text-[#F8FAFC]">Active & Recent Sessions</div>
              {remoteSessions.map((s) => (
                <button
                  key={s.session_id}
                  onClick={() => setActiveSessionId(s.session_id)}
                  className={`w-full text-left p-2.5 rounded border cursor-pointer ${
                    activeSession?.session_id === s.session_id
                      ? 'bg-[#00C8E8]/15 border-[#00C8E8] text-[#F8FAFC]'
                      : 'bg-[#0B1220] border-slate-800 text-[#94A3B8] hover:border-slate-600'
                  }`}
                >
                  <div className="font-mono text-[#00C8E8] text-[10px]">{s.session_id} · {s.machine_id}</div>
                  <div className="font-semibold text-[#F8FAFC] truncate">{s.title}</div>
                  <div className="text-[10px] mt-0.5">
                    {s.annotations.length} pins · {s.notes.length} notes · Consent: {s.recording_consent ? 'Yes' : 'No'}
                  </div>
                </button>
              ))}
              {remoteSessions.length === 0 && <div className="text-[#94A3B8] py-3">No sessions yet.</div>}
            </div>
          </div>

          <div className="lg:col-span-2 bg-[#0F192B] border border-slate-800 rounded-lg p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs">
                <div className="font-bold text-[#F8FAFC]">
                  {activeSession ? `${activeSession.title} (${activeSession.session_id})` : 'AR Inspection Canvas'}
                </div>
                <div className="text-[#94A3B8]">Click anywhere on the canvas to pin an AR annotation for the field technician.</div>
              </div>
              <div className="flex flex-wrap gap-1.5 text-xs">
                <button onClick={() => void startCamera()} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-[#172437] border border-slate-700 text-[#F8FAFC] hover:border-[#00C8E8] cursor-pointer">
                  <Camera className="w-3.5 h-3.5" /> Camera
                </button>
                <button onClick={() => void startScreenShare()} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-[#172437] border border-slate-700 text-[#F8FAFC] hover:border-[#00C8E8] cursor-pointer">
                  <MonitorUp className="w-3.5 h-3.5" /> Screen Share
                </button>
                {mediaMode !== 'none' && (
                  <button onClick={stopMedia} className="px-2.5 py-1.5 rounded bg-[#EF4444]/20 border border-[#EF4444]/40 text-[#EF4444] cursor-pointer">
                    Stop Feed
                  </button>
                )}
              </div>
            </div>

            {mediaNotice && (
              <div className="text-[11px] text-[#F59E0B] bg-[#F59E0B]/10 border border-[#F59E0B]/30 rounded px-3 py-2">
                {mediaNotice}
              </div>
            )}

            <div className="flex flex-wrap gap-2 text-xs">
              <input
                value={annLabel}
                onChange={(e) => setAnnLabel(e.target.value)}
                placeholder="Annotation label"
                className="flex-1 min-w-[180px] bg-[#0B1220] border border-slate-800 rounded px-2.5 py-1.5 text-[#F8FAFC]"
              />
              <select value={annSeverity} onChange={(e) => setAnnSeverity(e.target.value as 'info' | 'warning' | 'critical')} className="bg-[#0B1220] border border-slate-800 rounded px-2.5 py-1.5 text-[#F8FAFC]">
                <option value="info">Info Pin</option>
                <option value="warning">Warning Pin</option>
                <option value="critical">Critical Pin</option>
              </select>
            </div>

            <div
              onClick={handleCanvasClick}
              className="relative w-full aspect-video bg-[#08101D] border border-slate-700 rounded-lg overflow-hidden cursor-crosshair select-none"
            >
              <video ref={videoRef} autoPlay playsInline muted className={`w-full h-full object-cover ${mediaMode === 'none' ? 'hidden' : ''}`} />
              {mediaMode === 'none' && (
                <div className="w-full h-full flex flex-col items-center justify-center text-xs text-[#64748B] font-mono">
                  <Video className="w-8 h-8 mb-2 text-[#00C8E8]/50" />
                  <span>Click anywhere to pin AR annotation markers</span>
                  <span className="text-[10px] mt-1">Enable Camera or Screen Share above for live inspection feed</span>
                </div>
              )}

              {(activeSession?.annotations || []).map((ann) => (
                <div
                  key={ann.annotation_id}
                  style={{ left: `${ann.x_pct}%`, top: `${ann.y_pct}%` }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none"
                >
                  <div
                    className={`w-3.5 h-3.5 rounded-full border-2 border-[#0B1220] mx-auto ${
                      ann.severity === 'critical' ? 'bg-[#EF4444]' : ann.severity === 'warning' ? 'bg-[#F59E0B]' : 'bg-[#00C8E8]'
                    }`}
                  />
                  <div className="mt-1 px-1.5 py-0.5 rounded bg-[#0B1220]/90 border border-slate-600 text-[10px] font-mono text-[#F8FAFC] whitespace-nowrap">
                    {ann.label}
                  </div>
                </div>
              ))}
            </div>

            {/* Session Notes */}
            <div className="space-y-2">
              <form onSubmit={handleAddRexNote} className="flex gap-2 text-xs">
                <input
                  value={rexNote}
                  onChange={(e) => setRexNote(e.target.value)}
                  placeholder="Add technician / expert guidance note..."
                  className="flex-1 bg-[#0B1220] border border-slate-800 rounded px-2.5 py-2 text-[#F8FAFC]"
                />
                <button type="submit" className="px-3 py-2 rounded bg-[#00C8E8] text-[#0B1220] font-bold cursor-pointer">
                  Add Note
                </button>
              </form>
              <div className="max-h-36 overflow-y-auto space-y-1.5 text-xs">
                {(activeSession?.notes || []).map((n) => (
                  <div key={n.note_id} className="bg-[#0B1220] border border-slate-800 rounded px-3 py-1.5">
                    <span className="font-semibold text-[#00C8E8]">{n.author}:</span>{' '}
                    <span className="text-[#CBD5E1]">{n.text}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* MODULE 6: ENERGY INTELLIGENCE, SUSTAINABILITY & CARBON            */}
      {/* ================================================================= */}
      {moduleTab === 'energy_carbon' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 bg-[#172437] border border-[#22C55E]/30 rounded-lg p-3 text-xs">
            <div className="text-[#CBD5E1]">
              <strong className="text-[#22C55E]">Methodology:</strong> {energy?.methodology}
            </div>
            <a
              href={exportUrl}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#22C55E] text-[#0B1220] font-bold hover:opacity-90 shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Download Sustainability Excel
            </a>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-8 gap-2.5">
            {[
              { label: 'Electricity/d', value: `${energy?.summary.total_daily_kwh ?? '—'} kWh`, color: 'text-[#00C8E8]' },
              { label: 'Peak Demand', value: `${energy?.summary.peak_demand_kw ?? '—'} kW`, color: 'text-[#F59E0B]' },
              { label: 'Idle Waste/d', value: `${energy?.summary.idle_kwh_day ?? '—'} kWh`, color: 'text-[#EF4444]' },
              { label: 'Comp. Air*', value: `${energy?.summary.compressed_air_kwh_est ?? '—'} kWh`, color: 'text-[#CBD5E1]' },
              { label: 'HVAC/Cool*', value: `${energy?.summary.hvac_cooling_kwh_est ?? '—'} kWh`, color: 'text-[#CBD5E1]' },
              { label: 'Water*', value: `${energy?.summary.water_m3_est ?? '—'} m³`, color: 'text-[#00C8E8]' },
              { label: 'Fuel*', value: `${energy?.summary.fuel_liters_est ?? '—'} L`, color: 'text-[#F59E0B]' },
              { label: 'CO₂ Est/d', value: `${energy?.summary.estimated_co2_kg_day ?? '—'} kg`, color: 'text-[#22C55E]' },
            ].map((k) => (
              <div key={k.label} className="bg-[#0F192B] border border-slate-800 rounded-lg p-2.5">
                <div className="text-[10px] font-mono uppercase text-[#64748B]">{k.label}</div>
                <div className={`text-sm font-bold font-mono mt-1 tabular-nums ${k.color}`}>{k.value}</div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <form onSubmit={handleSaveEnergyConfig} className="bg-[#0F192B] border border-slate-800 rounded-lg p-4 space-y-3 text-xs">
              <h3 className="text-sm font-bold text-[#F8FAFC] flex items-center gap-1.5">
                <Zap className="w-4 h-4 text-[#22C55E]" /> Regional CO₂ Factor & Renewables
              </h3>
              <select
                value={engRegion}
                onChange={(e) => {
                  const label = e.target.value;
                  setEngRegion(label);
                  const preset = energy?.presets.find((p) => p.label === label);
                  if (preset) setEngFactor(String(preset.factor));
                }}
                className="w-full bg-[#0B1220] border border-slate-800 rounded px-2.5 py-2 text-[#F8FAFC]"
              >
                {(energy?.presets || []).map((p) => (
                  <option key={p.id} value={p.label}>{p.label} ({p.factor} kg/kWh)</option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-2.5">
                <label className="block">
                  <span className="text-[10px] font-mono text-[#64748B]">FACTOR (kg CO₂/kWh)</span>
                  <input type="number" step="0.01" min="0" max="2.5" value={engFactor} onChange={(e) => setEngFactor(e.target.value)} className="w-full bg-[#0B1220] border border-slate-800 rounded px-2 py-1.5 mt-1 text-[#F8FAFC] font-mono" />
                </label>
                <label className="block">
                  <span className="text-[10px] font-mono text-[#64748B]">RENEWABLE SHARE (%)</span>
                  <input type="number" min="0" max="100" value={engRenew} onChange={(e) => setEngRenew(e.target.value)} className="w-full bg-[#0B1220] border border-slate-800 rounded px-2 py-1.5 mt-1 text-[#F8FAFC] font-mono" />
                </label>
              </div>
              <button type="submit" className="w-full py-2 rounded bg-[#22C55E] text-[#0B1220] font-bold cursor-pointer">
                Save Emission Configuration
              </button>
              <div className="text-[10px] text-[#94A3B8]">* Proportional estimates until utility sub-meters are connected.</div>
            </form>

            <div className="lg:col-span-2 bg-[#0F192B] border border-slate-800 rounded-lg p-4 space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[#F8FAFC]">AI Energy & Decarbonisation Recommendations</h3>
                <span className="font-mono text-[#22C55E]">
                  Potential Savings: {energy?.summary.potential_savings_kwh_day ?? 0} kWh/day · {energy?.summary.potential_co2_saved_kg_year ?? 0} kg CO₂/yr
                </span>
              </div>
              <div className="space-y-2">
                {(energy?.recommendations || []).map((rec, i) => (
                  <div key={i} className="bg-[#0B1220] border border-slate-800 rounded p-2.5 text-[#CBD5E1] flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#22C55E] shrink-0 mt-0.5" />
                    <span>{rec}</span>
                  </div>
                ))}
              </div>
              <div className="text-[11px] font-mono text-[#94A3B8]">
                Projected Annual Footprint: {energy?.summary.estimated_co2_tons_year ?? 0} tonnes CO₂/yr · Renewable Generation Share: {energy?.summary.renewable_kwh_day ?? 0} kWh/day
              </div>
            </div>
          </div>

          {/* Machine Energy Table */}
          <div className="bg-[#0F192B] border border-slate-800 rounded-lg overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#0B1220] text-[#64748B] font-mono text-[10px] uppercase">
                <tr>
                  <th className="text-left px-3 py-2.5">Machine</th>
                  <th className="text-left px-3 py-2.5">Factory</th>
                  <th className="text-left px-3 py-2.5">Power</th>
                  <th className="text-left px-3 py-2.5">Daily kWh</th>
                  <th className="text-left px-3 py-2.5">Idle kWh</th>
                  <th className="text-left px-3 py-2.5">kWh / Unit</th>
                  <th className="text-left px-3 py-2.5">Eff. %</th>
                  <th className="text-left px-3 py-2.5">CO₂ kg/d</th>
                  <th className="text-left px-3 py-2.5">Flag</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {(energy?.machines || []).map((m) => (
                  <tr key={m.machine_id} className="hover:bg-[#172437]/40">
                    <td className="px-3 py-2">
                      <span className="font-mono text-[#00C8E8] mr-1.5">{m.machine_id}</span>
                      <span className="text-[#F8FAFC]">{m.name}</span>
                    </td>
                    <td className="px-3 py-2 font-mono text-[#94A3B8]">{m.factory_id}</td>
                    <td className="px-3 py-2 font-mono">{m.power_kw} kW</td>
                    <td className="px-3 py-2 font-mono">{m.daily_kwh}</td>
                    <td className="px-3 py-2 font-mono text-[#F59E0B]">{m.idle_kwh}</td>
                    <td className="px-3 py-2 font-mono">{m.kwh_per_unit}</td>
                    <td className="px-3 py-2 font-mono text-[#22C55E]">{m.efficiency_pct}%</td>
                    <td className="px-3 py-2 font-mono">{m.co2_kg_day}</td>
                    <td className="px-3 py-2">
                      <span
                        className={`px-2 py-0.5 rounded border text-[10px] font-mono ${
                          m.abnormal_usage
                            ? 'bg-[#EF4444]/15 text-[#EF4444] border-[#EF4444]/40'
                            : 'bg-[#22C55E]/15 text-[#22C55E] border-[#22C55E]/40'
                        }`}
                      >
                        {m.abnormal_usage ? 'REVIEW' : 'NORMAL'}
                      </span>
                    </td>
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
