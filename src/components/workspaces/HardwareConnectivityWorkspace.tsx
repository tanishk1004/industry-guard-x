import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Bell,
  Box,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Cpu,
  Download,
  FlaskConical,
  KeyRound,
  Lock,
  Plus,
  Radio,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Terminal,
  Trash2,
  Wrench,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { TimeSeriesChart } from '../Charts';
import { OilPressureFault3D, PumpPartKey } from '../visuals/OilPressureFault3D';

type HwTab = 'devices' | 'sensors' | 'lab16' | 'alerts' | 'twin' | 'validate';
type OperatingMode = 'REAL_HARDWARE' | 'SIMULATION' | 'HISTORICAL';

interface HwMachine {
  machine_id: string;
  linked_twin_machine_id: string;
  name: string;
  manufacturer: string;
  category: string;
  model: string;
  serial_number: string;
  factory_id: string;
  gateway_id: string;
  gateway_type: string;
  protocol: string;
  token_prefix: string;
  revoked: boolean;
  status: 'connected_live' | 'stale' | 'offline' | 'revoked';
  cad_model_status: string;
  last_communication_at: string | null;
  packet_count: number;
  dropped_packet_count: number;
  avg_latency_ms: number;
  component_map: Array<{ component_id: string; name: string; modalities: string[]; twin_part_key: string }>;
}

interface HwAlert {
  fault_id: string;
  machine_id: string;
  mode: OperatingMode;
  fault_name: string;
  classification: 'CONFIRMED_FAULT' | 'SUSPECTED_FAULT' | 'ANOMALY_INVESTIGATE';
  suspected_component: string;
  twin_part_key: string;
  sensor_evidence: Array<{ modality: string; measured: number; unit: string; expected_range: string }>;
  severity: string;
  confidence: number;
  possible_root_cause: string;
  recommended_inspection: string;
  maintenance_recommendation: string;
  detected_at: string;
  acknowledged: boolean;
}

interface HwDiagnosticRun {
  run_id: string;
  machine_id: string;
  mode: OperatingMode;
  executed_at: string;
  overall_status: string;
  summary: string;
  evidence_readings_count: number;
  steps: Array<{
    step: number;
    title: string;
    status: 'completed' | 'warning' | 'fault_detected' | 'unavailable_data' | 'failed';
    input_summary: string;
    output_result: string;
    evidence_refs: string[];
    confidence: number;
  }>;
  faults: HwAlert[];
}

interface HwTicket {
  ticket_id: string;
  machine_id: string;
  mode: OperatingMode;
  title: string;
  suspected_component: string;
  assigned_technician: string;
  recommendation: string;
  status: 'pending_approval' | 'approved' | 'repair_recorded' | 'verified_recovered' | 'rejected';
  approval_by: string | null;
  approval_role: string | null;
  verification_summary: string | null;
  loto_confirmed: boolean;
}

interface HwOverview {
  api_health: { ingest_endpoint: string; stream_endpoint: string; uptime_seconds: number; status: string };
  counts: {
    total_paired: number;
    connected_live: number;
    stale: number;
    offline: number;
    revoked: number;
    real_packets: number;
    sim_packets: number;
    active_alerts: number;
  };
  modalities: Array<{ id: string; label: string; unit: string; normal_min: number; normal_max: number; warning: number; critical: number }>;
  machines: HwMachine[];
  alerts: HwAlert[];
  diagnostic_runs: HwDiagnosticRun[];
  maintenance_tickets: HwTicket[];
  audit_logs: Array<{ audit_id: string; timestamp: string; actor: string; action: string; machine_id: string | null; mode: string; detail: string }>;
}

const MODE_STYLE: Record<OperatingMode, string> = {
  REAL_HARDWARE: 'bg-[#22C55E]/15 text-[#22C55E] border-[#22C55E]/50',
  SIMULATION: 'bg-[#00C8E8]/15 text-[#00C8E8] border-[#00C8E8]/50',
  HISTORICAL: 'bg-[#F59E0B]/15 text-[#F59E0B] border-[#F59E0B]/50',
};

const STATUS_STYLE: Record<string, string> = {
  connected_live: 'text-[#22C55E] border-[#22C55E]/40 bg-[#22C55E]/10',
  stale: 'text-[#F59E0B] border-[#F59E0B]/40 bg-[#F59E0B]/10',
  offline: 'text-[#94A3B8] border-slate-700 bg-slate-800/50',
  revoked: 'text-[#EF4444] border-[#EF4444]/40 bg-[#EF4444]/10',
};

export const HardwareConnectivityWorkspace: React.FC = () => {
  const { apiFetch, authStatus, setAuthModalOpen, setWorkspace, setSelectedMachineId, data, pushToast, refreshData } = useApp();
  const authUser = authStatus?.user || null;

  const [tab, setTab] = useState<HwTab>('devices');
  const [mode, setMode] = useState<OperatingMode>('REAL_HARDWARE');
  const [overview, setOverview] = useState<HwOverview | null>(null);
  const [selectedId, setSelectedId] = useState<string>('');
  const [readingsResp, setReadingsResp] = useState<{ stale_warning: boolean; last_age_seconds: number | null; readings: Array<{ reading_id: string; timestamp: string; quality: string; missing_modalities: string[]; metrics: Record<string, number> }> } | null>(null);
  const [templates, setTemplates] = useState<{ curl: string; python_edge_bridge: string; esp32_arduino: string; security_note: string } | null>(null);
  const [validation, setValidation] = useState<{ executed_at: string; checks: Array<{ id: number; name: string; status: string; detail: string }> } | null>(null);
  const [sseLive, setSseLive] = useState(false);
  const [busy, setBusy] = useState(false);

  // Registration form
  const [regName, setRegName] = useState('');
  const [regMfg, setRegMfg] = useState('ABB / Siemens');
  const [regCat, setRegCat] = useState('pump');
  const [regModel, setRegModel] = useState('HP-200X');
  const [regSerial, setRegSerial] = useState('');
  const [regProto, setRegProto] = useState('ESP32_GATEWAY');
  const [regTwin, setRegTwin] = useState('M001');
  const [issuedToken, setIssuedToken] = useState<{ machineId: string; token: string } | null>(null);
  const [templateLang, setTemplateLang] = useState<'curl' | 'python' | 'esp32'>('python');
  const [simScenario, setSimScenario] = useState('oil_pressure_fault');
  const [repairNotes, setRepairNotes] = useState('Replaced suction strainer & verified discharge gauge under LOTO.');
  const [lotoChecked, setLotoChecked] = useState(false);

  const loadOverview = useCallback(async () => {
    try {
      const res = await apiFetch<HwOverview>('/api/hw/overview');
      setOverview(res);
      setSelectedId((prev) => prev || res.machines[0]?.machine_id || '');
    } catch (err) {
      pushToast('error', 'Hardware API Error', err instanceof Error ? err.message : 'Unable to load hardware overview.');
    }
  }, [apiFetch, pushToast]);

  const loadReadings = useCallback(async (machineId: string, activeMode: OperatingMode) => {
    if (!machineId) { setReadingsResp(null); return; }
    try {
      const res = await apiFetch<NonNullable<typeof readingsResp>>(`/api/hw/machines/${encodeURIComponent(machineId)}/readings?mode=${activeMode}`);
      setReadingsResp(res);
    } catch {
      setReadingsResp(null);
    }
  }, [apiFetch]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    if (selectedId) {
      void loadReadings(selectedId, mode);
    }
  }, [selectedId, mode, loadReadings]);

  // Live SSE real-time updates
  useEffect(() => {
    const es = new EventSource('/api/hw/stream');
    es.onopen = () => setSseLive(true);
    es.onerror = () => setSseLive(false);
    es.onmessage = (e) => {
      try {
        const msg = JSON.parse(e.data) as { type?: string; machine_id?: string; mode?: string };
        if (msg.type === 'telemetry' || msg.type === 'update') {
          void loadOverview();
          if (msg.machine_id && msg.machine_id === selectedId) {
            void loadReadings(selectedId, mode);
          }
          if (msg.type === 'telemetry' && msg.mode === 'REAL_HARDWARE') {
            void refreshData();
          }
        }
      } catch {
        // ignore heartbeat/non-JSON
      }
    };
    return () => {
      es.close();
      setSseLive(false);
    };
  }, [loadOverview, loadReadings, mode, refreshData, selectedId]);

  const ensureAuth = () => {
    if (!authUser) {
      pushToast('info', 'Sign-In Required', 'Sign in with an engineer or admin account to manage physical devices and tests.');
      setAuthModalOpen(true);
      return false;
    }
    return true;
  };

  const copyText = (txt: string, label: string) => {
    void navigator.clipboard?.writeText(txt);
    pushToast('success', 'Copied', `${label} copied to clipboard.`);
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ensureAuth()) return;
    if (!regName.trim()) return;
    setBusy(true);
    try {
      const res = await apiFetch<{ machine: HwMachine; one_time_device_token: string }>('/api/hw/machines/register', {
        method: 'POST',
        body: JSON.stringify({
          name: regName,
          manufacturer: regMfg,
          category: regCat,
          model: regModel,
          serial_number: regSerial,
          protocol: regProto,
          linked_twin_machine_id: regTwin,
        }),
      });
      setIssuedToken({ machineId: res.machine.machine_id, token: res.one_time_device_token });
      setSelectedId(res.machine.machine_id);
      setRegName('');
      setRegSerial('');
      await loadOverview();
      pushToast('success', 'Device Paired', `Copy the one-time token for ${res.machine.machine_id} now — it will not be shown again.`);
    } catch (err) {
      pushToast('error', 'Pairing Failed', err instanceof Error ? err.message : 'Requires admin or engineer role.');
    } finally {
      setBusy(false);
    }
  };

  const handleRotate = async (id: string) => {
    if (!ensureAuth()) return;
    setBusy(true);
    try {
      const res = await apiFetch<{ machine: HwMachine; one_time_device_token: string }>(`/api/hw/machines/${encodeURIComponent(id)}/rotate-token`, { method: 'POST' });
      setIssuedToken({ machineId: res.machine.machine_id, token: res.one_time_device_token });
      await loadOverview();
      pushToast('success', 'Token Rotated', 'Previous device key invalidated immediately.');
    } catch (err) {
      pushToast('error', 'Rotate Failed', err instanceof Error ? err.message : 'Unable to rotate key.');
    } finally {
      setBusy(false);
    }
  };

  const handleRevoke = async (id: string) => {
    if (!ensureAuth()) return;
    setBusy(true);
    try {
      await apiFetch(`/api/hw/machines/${encodeURIComponent(id)}/revoke`, { method: 'POST' });
      await loadOverview();
      pushToast('info', 'Device Revoked', 'Incoming ingestion for this device is now blocked.');
    } catch (err) {
      pushToast('error', 'Revoke Failed', err instanceof Error ? err.message : 'Unable to revoke device.');
    } finally {
      setBusy(false);
    }
  };

  const loadTemplatesFor = async (id: string) => {
    try {
      const res = await apiFetch<NonNullable<typeof templates>>(`/api/hw/machines/${encodeURIComponent(id)}/gateway-templates`);
      setTemplates(res);
    } catch (err) {
      pushToast('error', 'Template Error', err instanceof Error ? err.message : 'Unable to load gateway bridge code.');
    }
  };

  const handleSimulate = async () => {
    if (!ensureAuth() || !selectedId) return;
    setBusy(true);
    try {
      const res = await apiFetch<{ faults_detected?: number; faults: HwAlert[] }>(`/api/hw/machines/${encodeURIComponent(selectedId)}/simulate`, {
        method: 'POST',
        body: JSON.stringify({ scenario: simScenario }),
      });
      setMode('SIMULATION');
      await loadOverview();
      await loadReadings(selectedId, 'SIMULATION');
      pushToast('success', 'SIMULATION Injected', `Stored strictly in SIMULATION buffer. Faults flagged: ${res.faults?.length || 0}.`);
    } catch (err) {
      pushToast('error', 'Simulation Error', err instanceof Error ? err.message : 'Failed to inject simulation.');
    } finally {
      setBusy(false);
    }
  };

  const handleRun16 = async () => {
    if (!ensureAuth() || !selectedId) return;
    setBusy(true);
    try {
      const res = await apiFetch<{ run: HwDiagnosticRun }>(`/api/hw/machines/${encodeURIComponent(selectedId)}/diagnose-16`, {
        method: 'POST',
        body: JSON.stringify({ mode }),
      });
      await loadOverview();
      pushToast(
        res.run.overall_status === 'insufficient_evidence' ? 'info' : res.run.overall_status === 'fault_detected' ? 'error' : 'success',
        '16-Step Diagnostic Complete',
        res.run.summary
      );
    } catch (err) {
      pushToast('error', 'Lab Error', err instanceof Error ? err.message : '16-step diagnostic failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleValidation = async () => {
    if (!ensureAuth()) return;
    setBusy(true);
    try {
      const res = await apiFetch<NonNullable<typeof validation>>('/api/hw/validation/run', { method: 'POST' });
      setValidation(res);
      await loadOverview();
      pushToast('success', 'Validation Complete', '16-point hardware integration test finished.');
    } catch (err) {
      pushToast('error', 'Validation Error', err instanceof Error ? err.message : 'Failed to run validation.');
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadReport = async () => {
    if (!selectedId) return;
    try {
      const rep = await apiFetch<Record<string, unknown>>(`/api/hw/machines/${encodeURIComponent(selectedId)}/report`);
      const blob = new Blob([JSON.stringify(rep, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `IGX_Report_${selectedId}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      pushToast('error', 'Export Error', err instanceof Error ? err.message : 'Could not export report.');
    }
  };

  const activeMachine = overview?.machines.find((m) => m.machine_id === selectedId) || overview?.machines[0] || null;
  const latestReading = readingsResp?.readings?.[readingsResp.readings.length - 1] || null;
  const latestRun = overview?.diagnostic_runs.find((r) => r.machine_id === selectedId && r.mode === mode) || overview?.diagnostic_runs[0] || null;
  const latestAlert = overview?.alerts.find((a) => a.machine_id === selectedId && !a.acknowledged) || null;
  const activePartKey: PumpPartKey =
    latestAlert && ['pressure_ports', 'piston_barrel', 'manifold', 'housing'].includes(latestAlert.twin_part_key)
      ? (latestAlert.twin_part_key as PumpPartKey)
      : 'pressure_ports';

  const jumpToExistingModule = (ws: 'digital_twin' | 'ar_inspection' | 'vr_factory' | 'multimodal_lab') => {
    if (activeMachine) setSelectedMachineId(activeMachine.linked_twin_machine_id);
    setWorkspace(ws);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800/80 pb-5">
        <div className="space-y-1.5 max-w-3xl">
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
            <span className="text-[#00C8E8]">REAL-WORLD MACHINE CONNECTIVITY & IoT INTELLIGENCE CENTER</span>
            <span className={`px-2 py-0.5 rounded border text-[10px] ${sseLive ? 'text-[#22C55E] border-[#22C55E]/40 bg-[#22C55E]/10' : 'text-[#94A3B8] border-slate-700'}`}>
              {sseLive ? 'STREAM READY (SSE)' : 'RECONNECTING'}
            </span>
          </div>
          <h1 className="text-2xl font-bold text-[#F8FAFC] tracking-tight">
            Hardware-to-AI-to-Digital-Twin Live Pipeline
          </h1>
          <p className="text-sm text-[#94A3B8]">
            Pair physical machines via SHA-256 authenticated ESP32, Raspberry Pi, PLC, MQTT, OPC UA, or Modbus edge gateways. Strictly isolates REAL_HARDWARE, SIMULATION, and HISTORICAL streams.
          </p>
        </div>

        {/* 3-Mode Selector */}
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#0B1220] border border-slate-800">
          {(['REAL_HARDWARE', 'SIMULATION', 'HISTORICAL'] as OperatingMode[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`px-2.5 py-1.5 rounded text-[11px] font-mono border transition cursor-pointer ${
                mode === m ? MODE_STYLE[m] + ' font-semibold' : 'border-transparent text-[#94A3B8] hover:text-[#F8FAFC]'
              }`}
            >
              {m.replace('_', ' ')}
            </button>
          ))}
        </div>
      </div>

      {/* One-Time Device Token Reveal Banner */}
      {issuedToken && (
        <div className="rounded-xl border border-[#F59E0B]/60 bg-[#F59E0B]/10 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="text-xs font-semibold text-[#F59E0B] flex items-center gap-1.5">
              <KeyRound className="w-4 h-4" /> One-Time Device Token for {issuedToken.machineId} (copy now — stored only as SHA-256 hash)
            </div>
            <div className="font-mono text-xs text-[#F8FAFC] break-all bg-[#0B1220] px-2.5 py-1.5 rounded border border-slate-800">
              {issuedToken.token}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => copyText(issuedToken.token, 'Device token')} className="px-3 py-1.5 rounded bg-[#F59E0B] text-[#04070D] text-xs font-bold inline-flex items-center gap-1 cursor-pointer">
              <Copy className="w-3.5 h-3.5" /> Copy
            </button>
            <button type="button" onClick={() => setIssuedToken(null)} className="px-3 py-1.5 rounded border border-slate-700 text-xs text-[#CBD5E1] cursor-pointer">
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        {[
          { k: 'Paired Devices', v: overview?.counts.total_paired ?? 0, c: 'text-[#F8FAFC]' },
          { k: 'Connected Live', v: overview?.counts.connected_live ?? 0, c: 'text-[#22C55E]' },
          { k: 'Stale / Offline', v: (overview?.counts.stale ?? 0) + (overview?.counts.offline ?? 0), c: 'text-[#94A3B8]' },
          { k: 'Real Packets', v: overview?.counts.real_packets ?? 0, c: 'text-[#22C55E]' },
          { k: 'Sim Packets', v: overview?.counts.sim_packets ?? 0, c: 'text-[#00C8E8]' },
          { k: 'Active Alerts', v: overview?.counts.active_alerts ?? 0, c: 'text-[#EF4444]' },
        ].map((stat) => (
          <div key={stat.k} className="rounded-xl border border-slate-800 bg-[#0F192B] p-3">
            <div className="text-[10px] font-mono text-[#94A3B8] uppercase">{stat.k}</div>
            <div className={`text-xl font-bold font-mono tabular-nums mt-0.5 ${stat.c}`}>{stat.v}</div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-[#0B1220] border border-slate-800">
        {[
          { id: 'devices', label: 'Devices & Gateways', icon: Radio },
          { id: 'sensors', label: '12-Modality Sensors', icon: Activity },
          { id: 'lab16', label: '16-Step Agent Lab', icon: Cpu },
          { id: 'alerts', label: 'Alerts & Maintenance', icon: Bell },
          { id: 'twin', label: 'Twin, AR & VR Sync', icon: Box },
          { id: 'validate', label: 'E2E Validation & Logs', icon: ClipboardCheck },
        ].map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as HwTab)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition cursor-pointer ${
                active ? 'bg-[#00A3FF] text-[#04070D] font-semibold' : 'text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#0F192B]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" /> {t.label}
            </button>
          );
        })}
      </div>

      {/* Active machine selector across tabs */}
      {overview && overview.machines.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-800 bg-[#0B1220] px-3.5 py-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[#94A3B8]">Selected Physical Asset:</span>
            <select
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value)}
              className="bg-[#0F192B] border border-slate-700 rounded px-2.5 py-1 text-xs text-[#F8FAFC]"
            >
              {overview.machines.map((m) => (
                <option key={m.machine_id} value={m.machine_id}>
                  {m.machine_id} · {m.name} ({m.status.toUpperCase()})
                </option>
              ))}
            </select>
            {activeMachine && (
              <span className={`px-2 py-0.5 rounded border text-[10px] font-mono ${STATUS_STYLE[activeMachine.status]}`}>
                {activeMachine.status.toUpperCase()}
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => jumpToExistingModule('digital_twin')} className="text-[11px] font-mono text-[#00C8E8] hover:underline cursor-pointer">Open 3D Twin</button>
            <button type="button" onClick={() => jumpToExistingModule('ar_inspection')} className="text-[11px] font-mono text-[#00C8E8] hover:underline cursor-pointer">AR Inspect</button>
            <button type="button" onClick={() => jumpToExistingModule('vr_factory')} className="text-[11px] font-mono text-[#00C8E8] hover:underline cursor-pointer">VR Factory</button>
            <button type="button" onClick={() => jumpToExistingModule('multimodal_lab')} className="text-[11px] font-mono text-[#00C8E8] hover:underline cursor-pointer">Upload Lab</button>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 1: DEVICE REGISTRATION, PAIRING & GATEWAY BRIDGE TEMPLATES    */}
      {/* ================================================================= */}
      {tab === 'devices' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <form onSubmit={handleRegister} className="xl:col-span-4 rounded-xl border border-slate-800 bg-[#0F192B] p-4 space-y-3 h-fit">
            <div className="text-sm font-semibold text-[#F8FAFC] flex items-center gap-1.5">
              <Plus className="w-4 h-4 text-[#00C8E8]" /> Pair Physical Machine
            </div>
            <input value={regName} onChange={(e) => setRegName(e.target.value)} required placeholder="Machine Name (e.g. Hydraulic Press Pump #2)" className="w-full rounded border border-slate-700 bg-[#0B1220] px-2.5 py-2 text-xs text-[#F8FAFC]" />
            <div className="grid grid-cols-2 gap-2">
              <input value={regMfg} onChange={(e) => setRegMfg(e.target.value)} placeholder="Manufacturer" className="rounded border border-slate-700 bg-[#0B1220] px-2.5 py-2 text-xs text-[#F8FAFC]" />
              <input value={regModel} onChange={(e) => setRegModel(e.target.value)} placeholder="Model" className="rounded border border-slate-700 bg-[#0B1220] px-2.5 py-2 text-xs text-[#F8FAFC]" />
            </div>
            <input value={regSerial} onChange={(e) => setRegSerial(e.target.value)} placeholder="Serial Number (optional)" className="w-full rounded border border-slate-700 bg-[#0B1220] px-2.5 py-2 text-xs text-[#F8FAFC]" />
            <div className="grid grid-cols-2 gap-2">
              <select value={regCat} onChange={(e) => setRegCat(e.target.value)} className="rounded border border-slate-700 bg-[#0B1220] px-2 py-2 text-xs text-[#F8FAFC]">
                {['pump', 'industrial_motor', 'compressor', 'generator', 'cnc_machine', 'hydraulic_system', 'manufacturing_equipment', 'conveyor', 'automotive_engine', 'bus_heavy_vehicle', 'agricultural_machinery', 'electrical_machinery'].map((c) => (
                  <option key={c} value={c}>{c.replace(/_/g, ' ')}</option>
                ))}
              </select>
              <select value={regProto} onChange={(e) => setRegProto(e.target.value)} className="rounded border border-slate-700 bg-[#0B1220] px-2 py-2 text-xs text-[#F8FAFC]">
                {['ESP32_GATEWAY', 'RASPBERRY_PI_GATEWAY', 'MQTT', 'OPC_UA', 'MODBUS_TCP', 'MODBUS_RTU', 'REST_API', 'WEBSOCKET', 'INDUSTRIAL_PLC'].map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>
            <select value={regTwin} onChange={(e) => setRegTwin(e.target.value)} className="w-full rounded border border-slate-700 bg-[#0B1220] px-2.5 py-2 text-xs text-[#F8FAFC]">
              {(data?.machines || [{ machine_id: 'M001', name: 'Primary Machine' }]).slice(0, 30).map((m) => (
                <option key={m.machine_id} value={m.machine_id}>Link Twin: {m.machine_id} · {m.name}</option>
              ))}
            </select>
            <button type="submit" disabled={busy} className="w-full py-2 rounded-lg bg-[#00A3FF] hover:bg-[#00C8E8] text-[#04070D] text-xs font-bold cursor-pointer">
              Register & Generate Device Token
            </button>
            <p className="text-[10px] text-[#64748B] flex items-start gap-1">
              <Lock className="w-3 h-3 shrink-0 mt-0.5" /> Never expose PLCs directly to the internet. Run the edge bridge script on your LAN gateway to push HTTPS readings.
            </p>
          </form>

          <div className="xl:col-span-8 space-y-4">
            {!overview || overview.machines.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-700 bg-[#0B1220] p-8 text-center space-y-2">
                <Radio className="w-7 h-7 text-[#64748B] mx-auto" />
                <div className="text-sm font-semibold text-[#F8FAFC]">No Physical Gateways Paired Yet</div>
                <p className="text-xs text-[#94A3B8]">Register a machine on the left to issue a SHA-256 device token and get ready-to-run ESP32, Raspberry Pi, Modbus, OPC UA, and MQTT bridge code.</p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {overview.machines.map((m) => (
                  <div key={m.machine_id} className="rounded-xl border border-slate-800 bg-[#0F192B] p-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-[#F8FAFC]">{m.name}</span>
                        <span className={`px-2 py-0.5 rounded border text-[10px] font-mono ${STATUS_STYLE[m.status]}`}>{m.status.toUpperCase()}</span>
                      </div>
                      <div className="text-[11px] font-mono text-[#94A3B8]">
                        {m.machine_id} · {m.protocol} · Twin {m.linked_twin_machine_id} · Key {m.token_prefix} · {m.packet_count} real pkts
                      </div>
                      <div className="text-[10px] font-mono text-[#64748B]">
                        {m.manufacturer} {m.model} · Last seen: {m.last_communication_at ? new Date(m.last_communication_at).toLocaleString() : 'Never (awaiting gateway)'}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button type="button" onClick={() => { setSelectedId(m.machine_id); void loadTemplatesFor(m.machine_id); }} className="px-2.5 py-1.5 rounded border border-[#00C8E8]/50 text-[#00C8E8] text-[11px] inline-flex items-center gap-1 cursor-pointer">
                        <Terminal className="w-3 h-3" /> Bridge Code
                      </button>
                      <button type="button" onClick={() => void handleRotate(m.machine_id)} className="px-2.5 py-1.5 rounded border border-slate-700 text-[#CBD5E1] text-[11px] inline-flex items-center gap-1 cursor-pointer">
                        <RefreshCw className="w-3 h-3" /> Rotate Key
                      </button>
                      {!m.revoked && (
                        <button type="button" onClick={() => void handleRevoke(m.machine_id)} className="px-2.5 py-1.5 rounded border border-[#EF4444]/40 text-[#EF4444] text-[11px] inline-flex items-center gap-1 cursor-pointer">
                          <Trash2 className="w-3 h-3" /> Revoke
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {templates && (
              <div className="rounded-xl border border-[#00C8E8]/40 bg-[#0B1220] p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-mono text-[#00C8E8]">Edge Gateway Bridge Templates (LAN-Safe Outbound HTTPS)</div>
                  <div className="flex gap-1">
                    {(['python', 'esp32', 'curl'] as const).map((lang) => (
                      <button key={lang} type="button" onClick={() => setTemplateLang(lang)} className={`px-2 py-1 rounded text-[10px] font-mono cursor-pointer ${templateLang === lang ? 'bg-[#00A3FF] text-[#04070D] font-bold' : 'bg-[#0F192B] text-[#94A3B8]'}`}>
                        {lang === 'python' ? 'RPi / PLC Python' : lang === 'esp32' ? 'ESP32 Arduino' : 'cURL'}
                      </button>
                    ))}
                  </div>
                </div>
                <p className="text-[11px] text-[#94A3B8]">{templates.security_note}</p>
                <pre className="text-[10px] font-mono bg-[#060B14] border border-slate-800 rounded p-3 overflow-x-auto max-h-64 text-[#E2E8F0]">
                  {templateLang === 'python' ? templates.python_edge_bridge : templateLang === 'esp32' ? templates.esp32_arduino : templates.curl}
                </pre>
                <button
                  type="button"
                  onClick={() => copyText(templateLang === 'python' ? templates.python_edge_bridge : templateLang === 'esp32' ? templates.esp32_arduino : templates.curl, 'Gateway template')}
                  className="px-3 py-1 rounded border border-[#00C8E8]/50 text-[#00C8E8] text-[11px] inline-flex items-center gap-1 cursor-pointer"
                >
                  <Copy className="w-3 h-3" /> Copy Script
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 2: 12-MODALITY LIVE SENSORS & ISOLATED SIMULATION             */}
      {/* ================================================================= */}
      {tab === 'sensors' && (
        <div className="space-y-4">
          {readingsResp?.stale_warning && mode === 'REAL_HARDWARE' && (
            <div className="rounded-lg border border-[#F59E0B]/50 bg-[#F59E0B]/10 p-3 text-xs text-[#F59E0B] flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              REAL_HARDWARE stream is {readingsResp.last_age_seconds === null ? 'awaiting first authenticated gateway packet' : `stale (${readingsResp.last_age_seconds}s since last reading)`}. No fake readings are displayed.
            </div>
          )}

          {/* Isolated SIMULATION Test Injector */}
          <div className="rounded-xl border border-[#00C8E8]/30 bg-[#0B1220] p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="text-xs font-semibold text-[#00C8E8] flex items-center gap-1.5">
                <FlaskConical className="w-4 h-4" /> Controlled Fault Test Injector (SIMULATION MODE ONLY)
              </div>
              <p className="text-[11px] text-[#94A3B8]">Tests the 14-signature fault engine & 16-step lab without mixing into REAL_HARDWARE or modifying live twin state.</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select value={simScenario} onChange={(e) => setSimScenario(e.target.value)} className="rounded border border-slate-700 bg-[#0F192B] px-2.5 py-1.5 text-xs text-[#F8FAFC]">
                <option value="oil_pressure_fault">Oil-Pressure Drop</option>
                <option value="bearing_degradation">Bearing Degradation</option>
                <option value="motor_overload">Motor Overload & Overheat</option>
                <option value="pump_cavitation">Pump Cavitation</option>
                <option value="belt_slip_rpm">Belt Slip / Abnormal RPM</option>
                <option value="nominal">Nominal Baseline</option>
              </select>
              <button type="button" disabled={busy || !selectedId} onClick={() => void handleSimulate()} className="px-3.5 py-1.5 rounded bg-[#00C8E8] text-[#04070D] text-xs font-bold disabled:opacity-40 cursor-pointer">
                Inject Test Frame
              </button>
            </div>
          </div>

          {/* 12 Modality Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">
            {(overview?.modalities || []).map((mod) => {
              const val = latestReading?.metrics?.[mod.id];
              const missing = typeof val !== 'number';
              return (
                <div key={mod.id} className="rounded-xl border border-slate-800 bg-[#0F192B] p-3 space-y-1">
                  <div className="flex items-center justify-between gap-1 text-[10px] font-mono">
                    <span className="text-[#94A3B8] truncate">{mod.label}</span>
                    <span className={`px-1 rounded border ${MODE_STYLE[mode]}`}>{mode === 'REAL_HARDWARE' ? 'REAL' : mode === 'SIMULATION' ? 'SIM' : 'HIST'}</span>
                  </div>
                  <div className={`text-xl font-bold font-mono tabular-nums ${missing ? 'text-[#64748B]' : 'text-[#F8FAFC]'}`}>
                    {missing ? 'UNAVAILABLE' : `${val} ${mod.unit}`}
                  </div>
                  <div className="text-[10px] font-mono text-[#64748B]">Normal {mod.normal_min}–{mod.normal_max} {mod.unit}</div>
                </div>
              );
            })}
          </div>

          {readingsResp && readingsResp.readings.length > 0 && (
            <TimeSeriesChart
              title={`Sensor Stream Trends (${mode})`}
              subtitle={`${readingsResp.readings.length} recorded packets for ${selectedId}`}
              labels={readingsResp.readings.slice(-20).map((r) => new Date(r.timestamp).toLocaleTimeString())}
              series={[
                { name: 'Temp (°C)', color: '#F59E0B', values: readingsResp.readings.slice(-20).map((r) => r.metrics.temperature ?? 0) },
                { name: 'Vibration (mm/s)', color: '#EF4444', values: readingsResp.readings.slice(-20).map((r) => r.metrics.vibration ?? 0) },
                { name: 'Pressure (bar)', color: '#00C8E8', values: readingsResp.readings.slice(-20).map((r) => r.metrics.pressure ?? 0) },
              ]}
              height={210}
            />
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 3: INTEGRATED 16-STEP MULTIMODAL AGENT LAB                    */}
      {/* ================================================================= */}
      {tab === 'lab16' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#0B1220] p-4">
            <div className="space-y-0.5">
              <div className="text-sm font-semibold text-[#F8FAFC]">16-Step Multimodal Agent Diagnostic Lab ({mode})</div>
              <p className="text-xs text-[#94A3B8]">Runs honestly against actual {mode} evidence — never claims diagnosis if required sensor channels are missing or stale.</p>
            </div>
            <button type="button" disabled={busy || !selectedId} onClick={() => void handleRun16()} className="px-4 py-2 rounded-lg bg-[#00A3FF] hover:bg-[#00C8E8] text-[#04070D] text-xs font-bold disabled:opacity-40 cursor-pointer">
              Run 16-Step Diagnosis
            </button>
          </div>

          {latestRun && (
            <div className="space-y-3">
              <div className={`rounded-xl border p-3.5 text-xs ${latestRun.overall_status === 'fault_detected' ? 'border-[#EF4444]/50 bg-[#EF4444]/10 text-[#FCA5A5]' : latestRun.overall_status === 'insufficient_evidence' ? 'border-[#F59E0B]/50 bg-[#F59E0B]/10 text-[#FCD34D]' : 'border-[#22C55E]/40 bg-[#22C55E]/10 text-[#86EFAC]'}`}>
                <strong className="font-mono mr-2">[{latestRun.run_id} · {latestRun.mode} · {latestRun.overall_status.toUpperCase()}]</strong>
                {latestRun.summary}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-2.5">
                {latestRun.steps.map((s) => {
                  const col =
                    s.status === 'fault_detected' ? 'border-[#EF4444]/50 text-[#EF4444]'
                    : s.status === 'warning' ? 'border-[#F59E0B]/50 text-[#F59E0B]'
                    : s.status === 'unavailable_data' || s.status === 'failed' ? 'border-slate-700 text-[#94A3B8]'
                    : 'border-[#22C55E]/40 text-[#22C55E]';
                  return (
                    <div key={s.step} className={`rounded-lg border bg-[#0F192B] p-3 space-y-1 ${col.split(' ')[0]}`}>
                      <div className="flex items-center justify-between text-[10px] font-mono">
                        <span className="text-[#CBD5E1] font-semibold">Step {s.step}</span>
                        <span className={col.split(' ')[1]}>{s.status.toUpperCase()}</span>
                      </div>
                      <div className="text-xs font-semibold text-[#F8FAFC]">{s.title}</div>
                      <div className="text-[11px] text-[#94A3B8]">{s.output_result}</div>
                      <div className="text-[10px] font-mono text-[#64748B]">Conf {Math.round(s.confidence * 100)}%</div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 4: LIVE FAULT ALERTS & HUMAN-APPROVED MAINTENANCE             */}
      {/* ================================================================= */}
      {tab === 'alerts' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <div className="xl:col-span-6 space-y-3">
            <h2 className="text-sm font-semibold text-[#F8FAFC] flex items-center gap-1.5"><Bell className="w-4 h-4 text-[#EF4444]" /> Fault Alerts ({overview?.alerts.length ?? 0})</h2>
            {(overview?.alerts || []).length === 0 ? (
              <div className="rounded-xl border border-slate-800 bg-[#0F192B] p-6 text-xs text-[#94A3B8]">No hardware or simulated fault alerts triggered yet.</div>
            ) : (
              (overview?.alerts || []).slice(0, 12).map((a) => (
                <div key={a.fault_id} className="rounded-xl border border-slate-800 bg-[#0F192B] p-3.5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#F8FAFC]">{a.fault_name}</span>
                    <div className="flex gap-1.5 text-[10px] font-mono">
                      <span className={`px-1.5 py-0.5 rounded border ${MODE_STYLE[a.mode]}`}>{a.mode === 'REAL_HARDWARE' ? 'REAL' : 'SIM'}</span>
                      <span className="px-1.5 py-0.5 rounded border border-[#EF4444]/40 text-[#EF4444]">{a.classification}</span>
                    </div>
                  </div>
                  <p className="text-xs text-[#94A3B8]">{a.possible_root_cause}</p>
                  <div className="text-[10px] font-mono text-[#CBD5E1]">
                    {a.sensor_evidence.map((e) => `${e.modality}: ${e.measured} ${e.unit} (exp ${e.expected_range})`).join(' · ')}
                  </div>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {!a.acknowledged && (
                      <button type="button" onClick={async () => { if (!ensureAuth()) return; await apiFetch(`/api/hw/alerts/${a.fault_id}/ack`, { method: 'POST' }); void loadOverview(); }} className="px-2.5 py-1 rounded border border-slate-700 text-[11px] text-[#CBD5E1] cursor-pointer">Acknowledge</button>
                    )}
                    <button
                      type="button"
                      onClick={async () => {
                        if (!ensureAuth()) return;
                        await apiFetch('/api/hw/maintenance/create', {
                          method: 'POST',
                          body: JSON.stringify({ machine_id: a.machine_id, fault_id: a.fault_id, mode: a.mode, title: a.fault_name, suspected_component: a.suspected_component, recommendation: a.maintenance_recommendation }),
                        });
                        await loadOverview();
                        pushToast('success', 'Work Order Created', 'Awaiting human approval before repair.');
                      }}
                      className="px-2.5 py-1 rounded bg-[#00A3FF] text-[#04070D] text-[11px] font-semibold cursor-pointer"
                    >
                      Create LOTO Work Order
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="xl:col-span-6 space-y-3">
            <h2 className="text-sm font-semibold text-[#F8FAFC] flex items-center gap-1.5"><Wrench className="w-4 h-4 text-[#F59E0B]" /> Human-Approved Maintenance Tickets</h2>
            <p className="text-[11px] text-[#94A3B8]">Diagnostic AI never stops or operates physical machinery directly. All repairs require human sign-off & LOTO confirmation.</p>
            {(overview?.maintenance_tickets || []).length === 0 ? (
              <div className="rounded-xl border border-slate-800 bg-[#0F192B] p-6 text-xs text-[#94A3B8]">Create a work order from any fault alert to run the approval → repair → verification loop.</div>
            ) : (
              (overview?.maintenance_tickets || []).map((t) => (
                <div key={t.ticket_id} className="rounded-xl border border-slate-800 bg-[#0F192B] p-3.5 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[#00C8E8]">{t.ticket_id} · {t.machine_id}</span>
                    <span className="font-mono text-[10px] text-[#F59E0B]">{t.status.toUpperCase()}</span>
                  </div>
                  <div className="font-semibold text-[#F8FAFC]">{t.title}</div>
                  {t.status === 'pending_approval' && (
                    <div className="flex gap-2">
                      <button type="button" onClick={async () => { if (!ensureAuth()) return; await apiFetch(`/api/hw/maintenance/${t.ticket_id}/approve`, { method: 'POST', body: JSON.stringify({ decision: 'approved' }) }); void loadOverview(); }} className="px-3 py-1 rounded bg-[#22C55E] text-[#04070D] text-[11px] font-bold cursor-pointer">Approve</button>
                      <button type="button" onClick={async () => { if (!ensureAuth()) return; await apiFetch(`/api/hw/maintenance/${t.ticket_id}/approve`, { method: 'POST', body: JSON.stringify({ decision: 'rejected' }) }); void loadOverview(); }} className="px-3 py-1 rounded border border-[#EF4444]/40 text-[#EF4444] text-[11px] cursor-pointer">Reject</button>
                    </div>
                  )}
                  {t.status === 'approved' && (
                    <div className="space-y-2">
                      <input value={repairNotes} onChange={(e) => setRepairNotes(e.target.value)} className="w-full rounded border border-slate-700 bg-[#0B1220] px-2 py-1 text-[11px] text-[#F8FAFC]" />
                      <label className="flex items-center gap-2 text-[11px] text-[#CBD5E1] cursor-pointer">
                        <input type="checkbox" checked={lotoChecked} onChange={(e) => setLotoChecked(e.target.checked)} className="accent-[#00C8E8]" /> LOTO safety cleared
                      </label>
                      <button type="button" disabled={!lotoChecked} onClick={async () => { if (!ensureAuth()) return; await apiFetch(`/api/hw/maintenance/${t.ticket_id}/complete`, { method: 'POST', body: JSON.stringify({ repair_notes: repairNotes, loto_confirmed: lotoChecked, parts_replaced: ['Verified OEM replacement'] }) }); void loadOverview(); }} className="px-3 py-1 rounded bg-[#00A3FF] text-[#04070D] text-[11px] font-bold disabled:opacity-40 cursor-pointer">Record Repair</button>
                    </div>
                  )}
                  {t.status === 'repair_recorded' && (
                    <button type="button" onClick={async () => { if (!ensureAuth()) return; try { await apiFetch(`/api/hw/maintenance/${t.ticket_id}/verify`, { method: 'POST' }); void loadOverview(); } catch (e) { pushToast('error', 'Verify Error', e instanceof Error ? e.message : 'Fresh reading required.'); } }} className="px-3 py-1 rounded bg-[#22C55E] text-[#04070D] text-[11px] font-bold cursor-pointer">Verify Recovery vs Fresh Sensor</button>
                  )}
                  {t.verification_summary && <div className="text-[11px] font-mono text-[#22C55E]">{t.verification_summary}</div>}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 5: SYNCHRONIZED DIGITAL TWIN, AR & VR HANDOFF                 */}
      {/* ================================================================= */}
      {tab === 'twin' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <div className="xl:col-span-7">
            <OilPressureFault3D
              activePartKey={activePartKey}
              healthState={latestAlert ? 'fault' : 'nominal'}
              oilPressureBar={latestReading?.metrics?.pressure ?? 4.6}
              bearingTempC={latestReading?.metrics?.temperature ?? 54}
            />
          </div>
          <div className="xl:col-span-5 rounded-xl border border-slate-800 bg-[#0F192B] p-4 space-y-4">
            <div className="text-sm font-semibold text-[#F8FAFC]">Physical-to-Digital Identity Sync</div>
            <p className="text-xs text-[#94A3B8]">
              Approximate parametric 3D model shown when exact OEM CAD is unavailable. Real hardware telemetry syncs automatically into the existing Digital Twin, AR Inspection, and VR Factory views.
            </p>
            <div className="grid grid-cols-1 gap-2">
              <button type="button" onClick={() => jumpToExistingModule('digital_twin')} className="py-2.5 px-3 rounded-lg bg-[#00A3FF] text-[#04070D] text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer">
                <Box className="w-4 h-4" /> Open Synchronized Digital Twin
              </button>
              <button type="button" onClick={() => jumpToExistingModule('ar_inspection')} className="py-2.5 px-3 rounded-lg border border-[#00C8E8]/50 text-[#00C8E8] text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer">
                <Smartphone className="w-4 h-4" /> Launch Upgraded AR Machine Inspection
              </button>
              <button type="button" onClick={() => jumpToExistingModule('vr_factory')} className="py-2.5 px-3 rounded-lg border border-slate-700 text-[#CBD5E1] text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer">
                <ShieldCheck className="w-4 h-4" /> Enter Live VR Factory Dashboard
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 6: 16-POINT E2E VALIDATION CONSOLE & AUDIT LOGS               */}
      {/* ================================================================= */}
      {tab === 'validate' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#0B1220] p-4">
            <div className="text-xs font-mono text-[#CBD5E1]">
              API Status: <strong className="text-[#22C55E]">{overview?.api_health.status.toUpperCase()}</strong> · Ingest {overview?.api_health.ingest_endpoint} · Uptime {overview?.api_health.uptime_seconds}s
            </div>
            <div className="flex gap-2">
              <button type="button" disabled={!selectedId} onClick={() => void handleDownloadReport()} className="px-3 py-1.5 rounded border border-slate-700 text-xs text-[#CBD5E1] inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer">
                <Download className="w-3.5 h-3.5" /> Export Report JSON
              </button>
              <button type="button" disabled={busy} onClick={() => void handleValidation()} className="px-4 py-1.5 rounded bg-[#00A3FF] text-[#04070D] text-xs font-bold cursor-pointer">
                Run 16-Point E2E Validation
              </button>
            </div>
          </div>

          {validation && (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-2.5">
              {validation.checks.map((c) => (
                <div key={c.id} className={`rounded-lg border p-3 bg-[#0F192B] ${c.status === 'pass' ? 'border-[#22C55E]/40' : 'border-[#F59E0B]/40'}`}>
                  <div className="flex items-center justify-between text-[10px] font-mono">
                    <span className="text-[#94A3B8]">#{c.id}</span>
                    <span className={c.status === 'pass' ? 'text-[#22C55E]' : 'text-[#F59E0B]'}>{c.status.toUpperCase()}</span>
                  </div>
                  <div className="text-xs font-semibold text-[#F8FAFC] mt-0.5">{c.name}</div>
                  <div className="text-[11px] text-[#94A3B8] mt-1">{c.detail}</div>
                </div>
              ))}
            </div>
          )}

          <div className="rounded-xl border border-slate-800 bg-[#0B1220] p-4 space-y-2">
            <div className="text-xs font-mono text-[#94A3B8] flex items-center gap-1.5"><ShieldAlert className="w-3.5 h-3.5" /> Recent Hardware Security & Telemetry Audit Log</div>
            <div className="max-h-60 overflow-y-auto space-y-1.5 text-[11px]">
              {(overview?.audit_logs || []).slice(0, 20).map((a) => (
                <div key={a.audit_id} className="border-b border-slate-800/70 pb-1 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-mono text-[#00C8E8] mr-1.5">[{a.action}]</span>
                    <span className="text-[#CBD5E1]">{a.detail}</span>
                    <span className="font-mono text-[#64748B] ml-2">by {a.actor}</span>
                  </div>
                  <span className="font-mono text-[10px] text-[#64748B]">{new Date(a.timestamp).toLocaleTimeString()}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
