import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Box,
  CheckCircle2,
  Download,
  FlaskConical,
  Globe,
  Play,
  Plus,
  Puzzle,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { FaultInjectionResult, MachineTestReport, UniversalMachineType } from '../../types/app';

const DEFAULT_FAULT_TYPES = [
  { id: 'low_oil_level', label: 'Low Oil Level' },
  { id: 'oil_leakage', label: 'Oil Leakage' },
  { id: 'high_temperature', label: 'High Temperature' },
  { id: 'abnormal_vibration', label: 'Abnormal Vibration' },
  { id: 'bearing_damage', label: 'Bearing Damage' },
  { id: 'motor_failure', label: 'Motor Failure' },
  { id: 'electrical_short_circuit', label: 'Electrical Short-Circuit (Simulated)' },
  { id: 'voltage_fluctuations', label: 'Voltage Fluctuations' },
  { id: 'sensor_failure', label: 'Sensor Failure' },
  { id: 'hydraulic_leakage', label: 'Hydraulic Leakage' },
  { id: 'pressure_loss', label: 'Pressure Loss' },
  { id: 'gear_damage', label: 'Gear Damage' },
  { id: 'mechanical_misalignment', label: 'Mechanical Misalignment' },
  { id: 'blockage', label: 'Blockage / Flow Restriction' },
  { id: 'cooling_system_failure', label: 'Cooling-System Failure' },
  { id: 'communication_failure', label: 'Communication Failure' },
  { id: 'component_wear', label: 'Component Wear' },
];

const CONNECTION_BADGE: Record<string, { label: string; cls: string }> = {
  physically_connected: { label: 'PHYSICALLY CONNECTED', cls: 'text-[#22C55E] border-[#22C55E]/50 bg-[#22C55E]/10' },
  registered_offline: { label: 'REGISTERED · OFFLINE', cls: 'text-[#94A3B8] border-slate-700 bg-slate-800/60' },
  virtual_only: { label: 'VIRTUAL ONLY', cls: 'text-[#00C8E8] border-[#00C8E8]/50 bg-[#00C8E8]/10' },
  simulated: { label: 'SIMULATED', cls: 'text-[#F59E0B] border-[#F59E0B]/50 bg-[#F59E0B]/10' },
  historical_dataset: { label: 'HISTORICAL DATASET', cls: 'text-[#A855F7] border-[#A855F7]/50 bg-[#A855F7]/10' },
};

export const FaultStudioWorkspace: React.FC = () => {
  const { data, selectedMachineId, setSelectedMachineId, setWorkspace, apiFetch, refreshData, pushToast } = useApp();
  const [tab, setTab] = useState<'studio' | 'runner' | 'registry' | 'reports'>('studio');

  const machines = data?.machines || [];
  const machine = machines.find((m) => m.machine_id === selectedMachineId) || machines[0];
  const components = useMemo(
    () => (data?.machine_components || []).filter((c) => c.machine_id === machine?.machine_id),
    [data?.machine_components, machine?.machine_id]
  );
  const faultCatalog = (data?.fault_catalog || []).filter((f) => f.id !== 'multiple_simultaneous');
  const faultOptions = faultCatalog.length ? faultCatalog : DEFAULT_FAULT_TYPES;

  // Manual Fault Studio state
  const [mode, setMode] = useState<'single' | 'multi'>('single');
  const [faultRows, setFaultRows] = useState<Array<{ fault_type: string; component_id: string; severity: 'low' | 'moderate' | 'high' | 'critical' }>>([
    { fault_type: 'bearing_damage', component_id: '', severity: 'high' },
  ]);
  const [durationMin, setDurationMin] = useState(30);
  const [loadPct, setLoadPct] = useState(85);
  const [ambientTemp, setAmbientTemp] = useState(26);
  const [rpmPct, setRpmPct] = useState(100);
  const [busy, setBusy] = useState(false);
  const [latestResult, setLatestResult] = useState<FaultInjectionResult | null>(null);

  // Test Runner state
  const [latestReport, setLatestReport] = useState<MachineTestReport | null>(null);
  const [runnerBusy, setRunnerBusy] = useState(false);

  // Global Machine Registration state
  const [gName, setGName] = useState('');
  const [gMfg, setGMfg] = useState('');
  const [gModel, setGModel] = useState('');
  const [gSerial, setGSerial] = useState('');
  const [gType, setGType] = useState<UniversalMachineType>('industrial_sewing_machine');
  const [gEnv, setGEnv] = useState('Factory Floor · Controlled HVAC');
  const [gConn, setGConn] = useState<'physically_connected' | 'registered_offline' | 'virtual_only' | 'simulated' | 'historical_dataset'>('virtual_only');
  const [gDoc, setGDoc] = useState('');

  // Plugin state
  const [pType, setPType] = useState<'machine_class' | 'manufacturer' | 'sensor_type' | 'component_db' | 'cad_asset' | 'fault_model'>('fault_model');
  const [pName, setPName] = useState('');
  const [pVendor, setPVendor] = useState('');
  const [pVersion, setPVersion] = useState('1.0.0');
  const [pDesc, setPDesc] = useState('');

  const activeResult = latestResult || (data?.fault_injections || []).find((x) => x.machine_id === machine?.machine_id) || null;
  const savedDatasets = data?.machine_test_datasets || {};
  const modelKey = machine ? `${machine.manufacturer}::${machine.model}` : '';
  const modelReports = modelKey ? savedDatasets[modelKey] || [] : [];
  const displayedReport = latestReport?.model_key === modelKey ? latestReport : modelReports[0] || null;

  const handleInject = async () => {
    if (!machine) return;
    setBusy(true);
    try {
      const prepared = faultRows.map((r) => ({
        fault_type: r.fault_type,
        component_id: r.component_id || components[0]?.component_id || '',
        severity: r.severity,
      }));
      const res = await apiFetch<{ injection: FaultInjectionResult }>('/api/fault-studio/inject', {
        method: 'POST',
        body: JSON.stringify({
          machine_id: machine.machine_id,
          mode,
          faults: mode === 'single' ? [prepared[0]] : prepared,
          duration_minutes: durationMin,
          operating_conditions: {
            load_pct: loadPct,
            ambient_temp_c: ambientTemp,
            rpm_pct: rpmPct,
            duty_cycle: 'continuous',
          },
        }),
      });
      setLatestResult(res.injection);
      await refreshData();
      pushToast(
        'warning',
        `Virtual Fault Synced (${machine.machine_id})`,
        `Independent AI detected ${res.injection.independent_detection.detected_faults.length} fault(s) in ${res.injection.independent_detection.detection_latency_ms} ms. Highlighted in 3D, AR & VR.`
      );
    } catch (err) {
      pushToast('error', 'Injection Failed', err instanceof Error ? err.message : 'Sign in required.');
    } finally {
      setBusy(false);
    }
  };

  const handleReset = async () => {
    if (!machine) return;
    setBusy(true);
    try {
      await apiFetch('/api/fault-studio/reset', {
        method: 'POST',
        body: JSON.stringify({ machine_id: machine.machine_id }),
      });
      setLatestResult(null);
      await refreshData();
      pushToast('success', 'Machine Reset to Healthy Baseline', `${machine.machine_id} virtual faults cleared across 3D, AR & VR.`);
    } catch (err) {
      pushToast('error', 'Reset Failed', err instanceof Error ? err.message : 'Sign in required.');
    } finally {
      setBusy(false);
    }
  };

  const handleRunTests = async () => {
    if (!machine) return;
    setRunnerBusy(true);
    try {
      const res = await apiFetch<{ report: MachineTestReport }>('/api/test-runner/execute', {
        method: 'POST',
        body: JSON.stringify({ machine_id: machine.machine_id }),
      });
      setLatestReport(res.report);
      await refreshData();
      pushToast(
        'success',
        'Automated Test Suite Complete',
        `${res.report.model_key}: F1=${res.report.f1_score}, Location Accuracy=${res.report.location_accuracy_pct}%`
      );
    } catch (err) {
      pushToast('error', 'Test Runner Failed', err instanceof Error ? err.message : 'Sign in required.');
    } finally {
      setRunnerBusy(false);
    }
  };

  const handleRegisterGlobalMachine = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ machine: { machine_id: string; name: string } }>('/api/machines/register-global', {
        method: 'POST',
        body: JSON.stringify({
          name: gName,
          manufacturer: gMfg,
          model: gModel,
          serial_number: gSerial,
          machine_type: gType,
          operating_environment: gEnv,
          technical_doc_url: gDoc,
          connection_state: gConn,
        }),
      });
      await refreshData();
      setSelectedMachineId(res.machine.machine_id);
      setGName('');
      setGMfg('');
      setGModel('');
      setGSerial('');
      setGDoc('');
      pushToast('success', 'Global Machine Registered', `${res.machine.machine_id} (${res.machine.name}) added via authorized registry.`);
    } catch (err) {
      pushToast('error', 'Registration Failed', err instanceof Error ? err.message : 'Sign in required.');
    }
  };

  const handleAddPlugin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/plugins', {
        method: 'POST',
        body: JSON.stringify({
          plugin_type: pType,
          name: pName,
          vendor: pVendor,
          version: pVersion,
          description: pDesc,
        }),
      });
      await refreshData();
      setPName('');
      setPVendor('');
      setPDesc('');
      pushToast('success', 'Plugin Registered', `${pName} v${pVersion} added without rebuild.`);
    } catch (err) {
      pushToast('error', 'Plugin Registration Failed', err instanceof Error ? err.message : 'Sign in required.');
    }
  };

  const exportReportsJson = () => {
    const payload = {
      exported_at: new Date().toISOString(),
      machine_id: machine?.machine_id,
      fault_injections: data?.fault_injections || [],
      machine_test_datasets: savedDatasets,
      registry_plugins: data?.registry_plugins || [],
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `industrial-guard-x-fault-studio-${machine?.machine_id || 'fleet'}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!machine) return null;

  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-800/80 pb-4">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-wider text-[#00C8E8]">
            Virtual Simulation Only · Blinded Independent AI Detection · 3D / AR / VR Sync
          </div>
          <h1 className="text-xl font-bold text-[#F8FAFC] mt-0.5">
            Global Machine Intelligence & Automated Fault Studio
          </h1>
          <p className="text-xs text-[#94A3B8] mt-1">
            Inject single or multiple controlled faults, evaluate independent AI detection accuracy, register authorized global machines & plugins, and sync highlights across 3D, AR, and VR.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            value={machine.machine_id}
            onChange={(e) => {
              setSelectedMachineId(e.target.value);
              setLatestResult(null);
            }}
            className="bg-[#0B1220] border border-slate-700 rounded px-2.5 py-1.5 text-[#F8FAFC]"
          >
            {machines.map((m) => (
              <option key={m.machine_id} value={m.machine_id}>
                {m.machine_id} · {m.name} ({m.manufacturer})
              </option>
            ))}
          </select>
          <button onClick={() => setWorkspace('digital_twin')} className="px-2.5 py-1.5 rounded border border-slate-700 bg-[#172437] text-[#00C8E8] inline-flex items-center gap-1 cursor-pointer">
            <Box className="w-3.5 h-3.5" /> 3D Twin
          </button>
          <button onClick={() => setWorkspace('ar_inspection')} className="px-2.5 py-1.5 rounded border border-slate-700 bg-[#172437] text-[#F8FAFC] inline-flex items-center gap-1 cursor-pointer">
            <Smartphone className="w-3.5 h-3.5" /> AR View
          </button>
          <button onClick={() => setWorkspace('vr_factory')} className="px-2.5 py-1.5 rounded border border-slate-700 bg-[#172437] text-[#F8FAFC] inline-flex items-center gap-1 cursor-pointer">
            <ShieldCheck className="w-3.5 h-3.5" /> VR Factory
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 text-xs">
        {[
          { id: 'studio', label: 'Manual Fault Studio (18 Scenarios)', Icon: FlaskConical },
          { id: 'runner', label: 'Automated Test Runner', Icon: Play },
          { id: 'registry', label: 'Global Registry & Plugins', Icon: Globe },
          { id: 'reports', label: 'Reports & Export', Icon: Download },
        ].map(({ id, label, Icon }) => (
          <button
            key={id}
            onClick={() => setTab(id as typeof tab)}
            className={`px-3 py-1.5 rounded border inline-flex items-center gap-1.5 font-medium cursor-pointer ${
              tab === id ? 'bg-[#00C8E8] text-[#0B1220] border-[#00C8E8]' : 'bg-[#172437] border-slate-700 text-[#CBD5E1]'
            }`}
          >
            <Icon className="w-3.5 h-3.5" /> {label}
          </button>
        ))}
      </div>

      {/* TAB 1: MANUAL FAULT STUDIO */}
      {tab === 'studio' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          <div className="xl:col-span-5 bg-[#172437] border border-slate-800 rounded-lg p-4 space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#F8FAFC]">Controlled Virtual Fault Injection</h2>
              <span className="px-2 py-0.5 rounded font-mono text-[10px] border border-[#F59E0B]/50 text-[#F59E0B] bg-[#F59E0B]/10">
                VIRTUAL ONLY
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => {
                  setMode('single');
                  setFaultRows((rows) => [rows[0]]);
                }}
                className={`py-1.5 rounded border font-medium cursor-pointer ${mode === 'single' ? 'bg-[#00C8E8]/20 border-[#00C8E8] text-[#00C8E8]' : 'bg-[#0B1220] border-slate-700 text-[#94A3B8]'}`}
              >
                Single Fault
              </button>
              <button
                onClick={() => setMode('multi')}
                className={`py-1.5 rounded border font-medium cursor-pointer ${mode === 'multi' ? 'bg-[#00C8E8]/20 border-[#00C8E8] text-[#00C8E8]' : 'bg-[#0B1220] border-slate-700 text-[#94A3B8]'}`}
              >
                Multiple Simultaneous
              </button>
            </div>

            <div className="space-y-2">
              {faultRows.map((row, idx) => (
                <div key={idx} className="bg-[#0B1220] border border-slate-800 rounded p-2.5 space-y-2">
                  <div className="flex items-center justify-between font-mono text-[10px] text-[#94A3B8]">
                    <span>FAULT #{idx + 1}</span>
                    {mode === 'multi' && faultRows.length > 1 && (
                      <button
                        onClick={() => setFaultRows((rs) => rs.filter((_, i) => i !== idx))}
                        className="text-[#EF4444] inline-flex items-center gap-0.5 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" /> Remove
                      </button>
                    )}
                  </div>
                  <select
                    value={row.fault_type}
                    onChange={(e) =>
                      setFaultRows((rs) => rs.map((r, i) => (i === idx ? { ...r, fault_type: e.target.value } : r)))
                    }
                    className="w-full bg-[#111C2D] border border-slate-700 rounded px-2 py-1.5 text-[#F8FAFC]"
                  >
                    {faultOptions.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.label}
                      </option>
                    ))}
                  </select>
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={row.component_id || components[0]?.component_id || ''}
                      onChange={(e) =>
                        setFaultRows((rs) => rs.map((r, i) => (i === idx ? { ...r, component_id: e.target.value } : r)))
                      }
                      className="bg-[#111C2D] border border-slate-700 rounded px-2 py-1.5 text-[#F8FAFC]"
                    >
                      {components.map((c) => (
                        <option key={c.component_id} value={c.component_id}>
                          {c.component_name}
                        </option>
                      ))}
                    </select>
                    <select
                      value={row.severity}
                      onChange={(e) =>
                        setFaultRows((rs) =>
                          rs.map((r, i) => (i === idx ? { ...r, severity: e.target.value as typeof row.severity } : r))
                        )
                      }
                      className="bg-[#111C2D] border border-slate-700 rounded px-2 py-1.5 text-[#F8FAFC]"
                    >
                      <option value="low">Low Severity</option>
                      <option value="moderate">Moderate Severity</option>
                      <option value="high">High Severity</option>
                      <option value="critical">Critical Severity</option>
                    </select>
                  </div>
                </div>
              ))}
              {mode === 'multi' && (
                <button
                  onClick={() =>
                    setFaultRows((rs) => [
                      ...rs,
                      { fault_type: 'low_oil_level', component_id: components[0]?.component_id || '', severity: 'high' },
                    ])
                  }
                  className="w-full py-1.5 rounded border border-dashed border-slate-600 text-[#00C8E8] inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Concurrent Fault
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <label className="space-y-1 text-[#94A3B8]">
                <span>Duration: {durationMin} min</span>
                <input type="range" min={5} max={180} value={durationMin} onChange={(e) => setDurationMin(Number(e.target.value))} className="w-full accent-[#00C8E8]" />
              </label>
              <label className="space-y-1 text-[#94A3B8]">
                <span>Load: {loadPct}%</span>
                <input type="range" min={30} max={130} value={loadPct} onChange={(e) => setLoadPct(Number(e.target.value))} className="w-full accent-[#00C8E8]" />
              </label>
              <label className="space-y-1 text-[#94A3B8]">
                <span>Ambient: {ambientTemp}°C</span>
                <input type="range" min={5} max={50} value={ambientTemp} onChange={(e) => setAmbientTemp(Number(e.target.value))} className="w-full accent-[#00C8E8]" />
              </label>
              <label className="space-y-1 text-[#94A3B8]">
                <span>Speed: {rpmPct}% RPM</span>
                <input type="range" min={20} max={125} value={rpmPct} onChange={(e) => setRpmPct(Number(e.target.value))} className="w-full accent-[#00C8E8]" />
              </label>
            </div>

            <div className="flex gap-2">
              <button
                onClick={handleInject}
                disabled={busy}
                className="flex-1 py-2.5 rounded bg-[#EF4444] text-white font-bold hover:bg-[#DC2626] disabled:opacity-50 cursor-pointer inline-flex items-center justify-center gap-1.5"
              >
                <ShieldAlert className="w-4 h-4" />
                {busy ? 'Simulating & Diagnosing...' : 'Inject Virtual Fault & Run Blinded AI'}
              </button>
              <button
                onClick={handleReset}
                disabled={busy}
                className="px-3 py-2.5 rounded border border-slate-700 bg-[#0B1220] text-[#22C55E] hover:border-[#22C55E] cursor-pointer inline-flex items-center gap-1"
                title="Restore healthy baseline"
              >
                <RotateCcw className="w-4 h-4" /> Reset
              </button>
            </div>

            <p className="text-[11px] text-[#64748B]">
              All fault injection runs strictly inside the virtual digital twin sandbox. Physical machinery is never commanded or modified.
            </p>
          </div>

          <div className="xl:col-span-7 space-y-4 text-xs">
            {activeResult ? (
              <>
                <div className="bg-[#172437] border border-slate-800 rounded-lg p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="font-mono text-[10px] text-[#00C8E8]">
                        {activeResult.injection_id} · {activeResult.independent_detection.detector_version} (Blinded Analysis)
                      </div>
                      <h3 className="text-sm font-bold text-[#F8FAFC]">
                        Independent AI Fault Detection Result
                      </h3>
                    </div>
                    <div className="flex gap-2 font-mono text-[11px]">
                      <span className="px-2 py-0.5 rounded bg-[#0B1220] border border-slate-700 text-[#00C8E8]">
                        Latency: {activeResult.independent_detection.detection_latency_ms} ms
                      </span>
                      <span className="px-2 py-0.5 rounded bg-[#0B1220] border border-slate-700 text-[#F59E0B]">
                        Anomaly: {Math.round(activeResult.independent_detection.composite_anomaly_score * 100)}%
                      </span>
                    </div>
                  </div>

                  <div className="text-[11px] text-[#94A3B8]">
                    Sources analyzed independently: {activeResult.independent_detection.sources_analyzed.join(' · ')}
                  </div>

                  <div className="space-y-2">
                    {activeResult.independent_detection.detected_faults.length === 0 ? (
                      <div className="p-3 rounded bg-[#0B1220] border border-slate-800 text-[#22C55E] inline-flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4" /> No fault signature exceeded detection thresholds.
                      </div>
                    ) : (
                      activeResult.independent_detection.detected_faults.map((df, i) => (
                        <div key={i} className="bg-[#0B1220] border border-slate-700 rounded p-3 space-y-1.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-bold text-[#F8FAFC] flex items-center gap-1.5">
                              <AlertTriangle className={df.severity === 'critical' ? 'w-3.5 h-3.5 text-[#EF4444]' : 'w-3.5 h-3.5 text-[#F59E0B]'} />
                              {df.fault_signature.replace(/_/g, ' ').toUpperCase()}
                              {df.is_unknown_anomaly && (
                                <span className="px-1.5 py-0.5 rounded bg-[#A855F7]/20 text-[#A855F7] text-[10px]">UNKNOWN ANOMALY</span>
                              )}
                            </span>
                            <span className="font-mono text-[10px] text-[#00C8E8]">
                              {df.severity.toUpperCase()} · {Math.round(df.confidence * 100)}% conf
                            </span>
                          </div>
                          <div className="text-[11px] text-[#CBD5E1]">
                            Affected Component: <span className="font-mono text-[#F59E0B]">{df.affected_component_name} ({df.affected_component_id})</span>
                          </div>
                          <div className="text-[11px] text-[#94A3B8]">Evidence: {df.evidence.join(' | ')}</div>
                          <div className="text-[11px] text-[#94A3B8]">Root Cause: {df.possible_root_cause}</div>
                          <div className="text-[11px] text-[#22C55E]">Recommended: {df.recommended_action}</div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className="bg-[#172437] border border-slate-800 rounded-lg p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-[#F8FAFC] flex items-center gap-1.5">
                      <Activity className="w-3.5 h-3.5 text-[#00C8E8]" /> Simulated Sensor Response (PROVENANCE: SIMULATED)
                    </h4>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-[11px] font-mono">
                      <thead>
                        <tr className="text-[#64748B] border-b border-slate-800 text-left">
                          <th className="py-1.5 pr-3">Min</th>
                          <th className="py-1.5 pr-3">Temp °C</th>
                          <th className="py-1.5 pr-3">Vib mm/s</th>
                          <th className="py-1.5 pr-3">Current A</th>
                          <th className="py-1.5 pr-3">Press bar</th>
                          <th className="py-1.5 pr-3">Oil %</th>
                          <th className="py-1.5">Volt V</th>
                        </tr>
                      </thead>
                      <tbody>
                        {activeResult.simulated_series.map((pt, i) => (
                          <tr key={i} className="border-b border-slate-800/60 text-[#CBD5E1]">
                            <td className="py-1 pr-3 text-[#00C8E8]">{pt.minute}m</td>
                            <td className="py-1 pr-3">{pt.temperature}</td>
                            <td className="py-1 pr-3">{pt.vibration}</td>
                            <td className="py-1 pr-3">{pt.current}</td>
                            <td className="py-1 pr-3">{pt.pressure}</td>
                            <td className="py-1 pr-3">{pt.oil_level_pct}%</td>
                            <td className="py-1">{pt.voltage_v}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            ) : (
              <div className="bg-[#172437] border border-slate-800 rounded-lg p-10 text-center space-y-2">
                <FlaskConical className="w-8 h-8 text-[#00C8E8] mx-auto" />
                <div className="text-sm font-bold text-[#F8FAFC]">Ready to Test {machine.machine_id}</div>
                <p className="text-xs text-[#94A3B8] max-w-md mx-auto">
                  Configure one or more simulated faults on the left, then click Inject Virtual Fault. The blinded AI detector will analyze the resulting telemetry, historical baseline, dependencies, and maintenance logs independently and highlight the fault across 3D, AR, and VR.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: AUTOMATED TEST RUNNER */}
      {tab === 'runner' && (
        <div className="space-y-4 text-xs">
          <div className="bg-[#172437] border border-slate-800 rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-[#F8FAFC]">Automated Machine Fault Detection Test Runner</h2>
              <p className="text-[#94A3B8] mt-0.5">
                Model Dataset Key: <span className="font-mono text-[#00C8E8]">{modelKey}</span> · Saved Runs: {modelReports.length}
              </p>
            </div>
            <button
              onClick={handleRunTests}
              disabled={runnerBusy}
              className="px-4 py-2 rounded bg-[#00C8E8] text-[#0B1220] font-bold hover:bg-[#38BDF8] disabled:opacity-50 cursor-pointer inline-flex items-center gap-1.5"
            >
              <Play className="w-3.5 h-3.5" /> {runnerBusy ? 'Executing Suite...' : 'Run Automated Benchmark'}
            </button>
          </div>

          {displayedReport ? (
            <>
              <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-6 gap-3 font-mono">
                {[
                  { label: 'F1 SCORE', val: displayedReport.f1_score.toFixed(2), cls: 'text-[#22C55E]' },
                  { label: 'PRECISION', val: `${Math.round(displayedReport.precision * 100)}%`, cls: 'text-[#00C8E8]' },
                  { label: 'RECALL', val: `${Math.round(displayedReport.recall * 100)}%`, cls: 'text-[#00C8E8]' },
                  { label: 'LOCATION ACC', val: `${displayedReport.location_accuracy_pct}%`, cls: 'text-[#F59E0B]' },
                  { label: 'AVG LATENCY', val: `${displayedReport.avg_detection_latency_ms} ms`, cls: 'text-[#F8FAFC]' },
                  { label: 'TP / TN / FP / FN', val: `${displayedReport.true_positives}/${displayedReport.true_negatives}/${displayedReport.false_positives}/${displayedReport.false_negatives}`, cls: 'text-[#CBD5E1]' },
                ].map((k) => (
                  <div key={k.label} className="bg-[#172437] border border-slate-800 rounded-lg p-3">
                    <div className="text-[10px] text-[#64748B]">{k.label}</div>
                    <div className={`text-lg font-bold mt-0.5 ${k.cls}`}>{k.val}</div>
                  </div>
                ))}
              </div>

              <div className="bg-[#172437] border border-slate-800 rounded-lg p-4 overflow-x-auto">
                <table className="w-full text-[11px]">
                  <thead>
                    <tr className="text-[#64748B] border-b border-slate-800 text-left font-mono">
                      <th className="py-2 pr-3">Scenario</th>
                      <th className="py-2 pr-3">Actual Fault(s)</th>
                      <th className="py-2 pr-3">Predicted Fault(s)</th>
                      <th className="py-2 pr-3">Outcome</th>
                      <th className="py-2 pr-3">Loc Match</th>
                      <th className="py-2 pr-3">Latency</th>
                      <th className="py-2">Evidence</th>
                    </tr>
                  </thead>
                  <tbody>
                    {displayedReport.scenarios.map((s) => (
                      <tr key={s.scenario_id} className="border-b border-slate-800/60 text-[#CBD5E1]">
                        <td className="py-2 pr-3 font-medium text-[#F8FAFC]">{s.label}</td>
                        <td className="py-2 pr-3 font-mono text-[#F59E0B]">{s.actual_faults.join(', ')}</td>
                        <td className="py-2 pr-3 font-mono text-[#00C8E8]">{s.predicted_faults.join(', ')}</td>
                        <td className="py-2 pr-3 font-mono">
                          <span className={s.outcome === 'TP' || s.outcome === 'TN' ? 'text-[#22C55E]' : 'text-[#EF4444]'}>
                            {s.outcome}
                          </span>
                        </td>
                        <td className="py-2 pr-3">{s.location_match ? 'YES' : 'NO'}</td>
                        <td className="py-2 pr-3 font-mono">{s.detection_latency_ms} ms</td>
                        <td className="py-2 text-[#94A3B8]">{s.evidence_summary}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <div className="bg-[#172437] border border-slate-800 rounded-lg p-8 text-center text-[#94A3B8]">
              No saved test run yet for {modelKey}. Click Run Automated Benchmark to generate a separate persisted evaluation dataset for this model.
            </div>
          )}
        </div>
      )}

      {/* TAB 3: GLOBAL REGISTRY & PLUGINS */}
      {tab === 'registry' && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 text-xs">
          <form onSubmit={handleRegisterGlobalMachine} className="bg-[#172437] border border-slate-800 rounded-lg p-4 space-y-3">
            <h2 className="text-sm font-bold text-[#F8FAFC] flex items-center gap-1.5">
              <Globe className="w-4 h-4 text-[#00C8E8]" /> Authorized Global Machine Registration
            </h2>
            <p className="text-[11px] text-[#94A3B8]">
              Machines are registered through authorized data integrations only. Connection state strictly separates physical live feeds from offline, virtual, simulated, or historical assets.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input required value={gName} onChange={(e) => setGName(e.target.value)} placeholder="Asset Name" className="bg-[#0B1220] border border-slate-700 rounded px-2.5 py-1.5 text-[#F8FAFC]" />
              <input required value={gMfg} onChange={(e) => setGMfg(e.target.value)} placeholder="Manufacturer" className="bg-[#0B1220] border border-slate-700 rounded px-2.5 py-1.5 text-[#F8FAFC]" />
              <input required value={gModel} onChange={(e) => setGModel(e.target.value)} placeholder="Model Number" className="bg-[#0B1220] border border-slate-700 rounded px-2.5 py-1.5 text-[#F8FAFC]" />
              <input value={gSerial} onChange={(e) => setGSerial(e.target.value)} placeholder="Serial Number (Optional)" className="bg-[#0B1220] border border-slate-700 rounded px-2.5 py-1.5 text-[#F8FAFC]" />
              <select value={gType} onChange={(e) => setGType(e.target.value as UniversalMachineType)} className="bg-[#0B1220] border border-slate-700 rounded px-2.5 py-1.5 text-[#F8FAFC]">
                {(data?.universal_machine_types || []).map((mt) => (
                  <option key={mt.id} value={mt.id}>{mt.label}</option>
                ))}
              </select>
              <select value={gConn} onChange={(e) => setGConn(e.target.value as typeof gConn)} className="bg-[#0B1220] border border-slate-700 rounded px-2.5 py-1.5 text-[#F8FAFC]">
                <option value="physically_connected">Physically Connected</option>
                <option value="registered_offline">Registered (Offline)</option>
                <option value="virtual_only">Virtual Only</option>
                <option value="simulated">Simulated</option>
                <option value="historical_dataset">Historical Dataset</option>
              </select>
            </div>
            <input value={gEnv} onChange={(e) => setGEnv(e.target.value)} placeholder="Operating Environment" className="w-full bg-[#0B1220] border border-slate-700 rounded px-2.5 py-1.5 text-[#F8FAFC]" />
            <input value={gDoc} onChange={(e) => setGDoc(e.target.value)} placeholder="Technical Manual URL (Optional)" className="w-full bg-[#0B1220] border border-slate-700 rounded px-2.5 py-1.5 text-[#F8FAFC]" />
            <button type="submit" className="w-full py-2 rounded bg-[#00C8E8] text-[#0B1220] font-bold cursor-pointer">
              Register Authorized Machine & Spawn Twin
            </button>

            <div className="pt-2 border-t border-slate-800 space-y-1.5 max-h-56 overflow-y-auto">
              {machines.slice(-8).reverse().map((m) => {
                const state = m.connection_state || (m.simulation_flag ? 'simulated' : 'physically_connected');
                const badge = CONNECTION_BADGE[state] || CONNECTION_BADGE.simulated;
                return (
                  <div key={m.machine_id} className="flex items-center justify-between bg-[#0B1220] border border-slate-800 rounded px-2.5 py-1.5">
                    <span className="truncate text-[#F8FAFC]">{m.machine_id} · {m.manufacturer} {m.model}</span>
                    <span className={`px-1.5 py-0.5 rounded border font-mono text-[9px] shrink-0 ${badge.cls}`}>{badge.label}</span>
                  </div>
                );
              })}
            </div>
          </form>

          <form onSubmit={handleAddPlugin} className="bg-[#172437] border border-slate-800 rounded-lg p-4 space-y-3">
            <h2 className="text-sm font-bold text-[#F8FAFC] flex items-center gap-1.5">
              <Puzzle className="w-4 h-4 text-[#00C8E8]" /> Extensible Plugin Registry (Zero-Rebuild)
            </h2>
            <p className="text-[11px] text-[#94A3B8]">
              Register new machine classes, manufacturers, sensors, component DBs, CAD packs, and custom fault models dynamically.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <select value={pType} onChange={(e) => setPType(e.target.value as typeof pType)} className="bg-[#0B1220] border border-slate-700 rounded px-2.5 py-1.5 text-[#F8FAFC]">
                <option value="machine_class">Machine Class Plugin</option>
                <option value="manufacturer">Manufacturer Catalog</option>
                <option value="sensor_type">Sensor Definition</option>
                <option value="component_db">Component Database</option>
                <option value="cad_asset">CAD Asset Pack</option>
                <option value="fault_model">Fault Model Pack</option>
              </select>
              <input required value={pVersion} onChange={(e) => setPVersion(e.target.value)} placeholder="Version (e.g. 1.0.0)" className="bg-[#0B1220] border border-slate-700 rounded px-2.5 py-1.5 text-[#F8FAFC]" />
              <input required value={pName} onChange={(e) => setPName(e.target.value)} placeholder="Plugin Name" className="bg-[#0B1220] border border-slate-700 rounded px-2.5 py-1.5 text-[#F8FAFC]" />
              <input value={pVendor} onChange={(e) => setPVendor(e.target.value)} placeholder="Vendor / Integrator" className="bg-[#0B1220] border border-slate-700 rounded px-2.5 py-1.5 text-[#F8FAFC]" />
            </div>
            <input value={pDesc} onChange={(e) => setPDesc(e.target.value)} placeholder="Description / integration notes" className="w-full bg-[#0B1220] border border-slate-700 rounded px-2.5 py-1.5 text-[#F8FAFC]" />
            <button type="submit" className="w-full py-2 rounded bg-[#22C55E] text-[#0B1220] font-bold cursor-pointer">
              Add Runtime Plugin
            </button>

            <div className="pt-2 border-t border-slate-800 space-y-1.5 max-h-56 overflow-y-auto">
              {(data?.registry_plugins || []).length === 0 ? (
                <div className="text-[#64748B] text-center py-3">No custom plugins added yet.</div>
              ) : (
                (data?.registry_plugins || []).map((pl) => (
                  <div key={pl.plugin_id} className="bg-[#0B1220] border border-slate-800 rounded px-2.5 py-1.5 flex items-center justify-between gap-2">
                    <div className="truncate">
                      <span className="font-semibold text-[#F8FAFC]">{pl.name}</span>
                      <span className="text-[#94A3B8] ml-1.5 font-mono text-[10px]">v{pl.version} · {pl.plugin_type}</span>
                    </div>
                    <span className="text-[#22C55E] font-mono text-[10px]">ACTIVE</span>
                  </div>
                ))
              )}
            </div>
          </form>
        </div>
      )}

      {/* TAB 4: REPORTS & EXPORT */}
      {tab === 'reports' && (
        <div className="bg-[#172437] border border-slate-800 rounded-lg p-4 space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-[#F8FAFC]">Simulation & Benchmark Export</h2>
              <p className="text-[#94A3B8]">
                {(data?.fault_injections || []).length} virtual fault runs · {Object.keys(savedDatasets).length} model test datasets
              </p>
            </div>
            <button onClick={exportReportsJson} className="px-3.5 py-2 rounded bg-[#00C8E8] text-[#0B1220] font-bold inline-flex items-center gap-1.5 cursor-pointer">
              <Download className="w-3.5 h-3.5" /> Export JSON Report
            </button>
          </div>

          <div className="space-y-2">
            {(data?.fault_injections || []).slice(0, 10).map((inj) => (
              <div key={inj.injection_id} className="bg-[#0B1220] border border-slate-800 rounded p-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-mono text-[#00C8E8]">{inj.injection_id}</span>
                  <span className="text-[#F8FAFC] ml-2 font-semibold">{inj.machine_id}</span>
                  <span className="text-[#94A3B8] ml-2">Injected: {inj.faults.map((f) => f.fault_type).join(', ')}</span>
                </div>
                <div className="font-mono text-[10px] text-[#22C55E]">
                  AI Detected: {inj.independent_detection.detected_faults.map((d) => d.fault_signature).join(', ') || 'none'} ({inj.independent_detection.detection_latency_ms} ms)
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
