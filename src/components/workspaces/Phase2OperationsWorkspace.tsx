import React, { useEffect, useMemo, useState } from 'react';
import {
  Bot,
  Cpu,
  Download,
  Factory,
  FileBadge2,
  GitFork,
  Lock,
  Printer,
  Scale,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Machine3DViewer } from '../three/Machine3DViewer';

const ROBOT_STEPS = [
  'Navigate to machine cell',
  'Scan asset ID & safety perimeter',
  'Identify target component',
  'Localize active fault signature',
  'Select virtual tool (Torque/Socket)',
  'Virtually remove faulty component',
  'Install replacement spare part',
  'Run simulated functional test',
  'Verify post-repair telemetry',
];

export const Phase2OperationsWorkspace: React.FC = () => {
  const { data, selectedMachineId, setSelectedMachineId, setWorkspace, apiFetch, pushToast } = useApp();
  const [tab, setTab] = useState<'compare' | 'physics' | 'robot' | 'factory' | 'passport' | 'security' | 'spares' | 'rootcause'>('compare');

  const machines = data?.machines || [];
  const machine = machines.find((m) => m.machine_id === selectedMachineId) || machines[0];
  const [compareIdB, setCompareIdB] = useState(machines[1]?.machine_id || machines[0]?.machine_id || '');
  const machineB = machines.find((m) => m.machine_id === compareIdB) || machines[0];

  const compsA = useMemo(() => (data?.machine_components || []).filter((c) => c.machine_id === machine?.machine_id), [data?.machine_components, machine?.machine_id]);
  const compsB = useMemo(() => (data?.machine_components || []).filter((c) => c.machine_id === machineB?.machine_id), [data?.machine_components, machineB?.machine_id]);

  // Physics state
  const [physLoad, setPhysLoad] = useState(85);
  const [physRpm, setPhysRpm] = useState(100);
  const [physAmbient, setPhysAmbient] = useState(26);
  const [physFriction, setPhysFriction] = useState(0.06);
  const [physVisc, setPhysVisc] = useState(1.0);
  const [physOut, setPhysOut] = useState<{ outputs: Record<string, number>; model_notes: string } | null>(null);

  // Robot state
  const [robotStep, setRobotStep] = useState(0);
  const [robotTool, setRobotTool] = useState('Insulated Torque Wrench (10 mm)');

  // Factory layout state
  const [lineIds, setLineIds] = useState<string[]>(['M001', 'M002', 'M019', 'M020']);
  const [layoutName, setLayoutName] = useState('Production Line Alpha');

  // Passport / Security / Spares / RootCause state
  const [passport, setPassport] = useState<Record<string, unknown> | null>(null);
  const [security, setSecurity] = useState<{
    rbac_enforced: boolean;
    session_persistence: string;
    google_oauth_status: string;
    mfa_enrolled_count: number;
    suspicious_events: Array<{ audit_id: string; action: string; details: string; timestamp: string }>;
    gateway_security: Array<{ gateway_id: string; protocol: string; identity_verified: boolean; encryption_recommendation: string }>;
    network_segmentation_guidance: string[];
  } | null>(null);
  const [spares, setSpares] = useState<{
    assumptions: string[];
    summary: Record<string, number>;
    parts: Array<{ part_number: string; component_name: string; priority: string; unit_cost_usd_est: number; availability: string; catalog_verification: string }>;
  } | null>(null);
  const [rcGraph, setRcGraph] = useState<{ confirmed_edges: number; inferred_edges: number; edges: Array<{ from: string; to: string; relation_type: string; rationale: string }> } | null>(null);

  useEffect(() => {
    if (!machine) return;
    if (tab === 'physics') {
      void apiFetch<{ outputs: Record<string, number>; model_notes: string }>('/api/phase2/physics-simulate', {
        method: 'POST',
        body: JSON.stringify({
          machine_id: machine.machine_id,
          load_pct: physLoad,
          rpm_pct: physRpm,
          ambient_temp_c: physAmbient,
          friction_coeff: physFriction,
          oil_viscosity_idx: physVisc,
        }),
      }).then(setPhysOut).catch(() => {});
    } else if (tab === 'passport') {
      void apiFetch<Record<string, unknown>>(`/api/phase2/passport/${machine.machine_id}`).then(setPassport).catch(() => {});
    } else if (tab === 'security') {
      void apiFetch<NonNullable<typeof security>>('/api/phase2/security-status').then(setSecurity).catch(() => {});
    } else if (tab === 'spares') {
      void apiFetch<NonNullable<typeof spares>>(`/api/phase2/spare-parts/${machine.machine_id}`).then(setSpares).catch(() => {});
    } else if (tab === 'rootcause') {
      void apiFetch<NonNullable<typeof rcGraph>>(`/api/phase2/root-cause-graph/${machine.machine_id}`).then(setRcGraph).catch(() => {});
    }
  }, [apiFetch, machine, physAmbient, physFriction, physLoad, physRpm, physVisc, tab]);

  if (!machine) return null;

  const lineMachines = lineIds.map((id) => machines.find((m) => m.machine_id === id)).filter(Boolean);
  const bottleneck = [...lineMachines].sort((a, b) => (a?.health_score ?? 100) - (b?.health_score ?? 100))[0];
  const lineEnergy = lineMachines.reduce((a, m) => a + (m?.energy_kw || 0), 0);

  const exportBackup = async () => {
    try {
      const snap = await apiFetch<Record<string, unknown>>('/api/phase2/security/backup');
      const blob = new Blob([JSON.stringify(snap, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `industrial-guard-x-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      pushToast('success', 'Backup Exported', 'Redacted backup snapshot downloaded (no credentials included).');
    } catch (err) {
      pushToast('error', 'Backup Failed', err instanceof Error ? err.message : 'Admin or Engineer sign-in required.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-800/80 pb-4">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-wider text-[#00C8E8]">
            Phase 2 Additive Upgrade · Modules 6–13 · Non-Destructive Integration
          </div>
          <h1 className="text-xl font-bold text-[#F8FAFC] mt-0.5">
            Factory, Physics, Passport & Security Operations
          </h1>
          <p className="text-xs text-[#94A3B8] mt-1">
            Side-by-side 3D comparison, physics simulation, virtual maintenance robot, production line factory builder, confirmed vs inferred root-cause graph, digital passport, cybersecurity, and spare-parts intelligence.
          </p>
        </div>

        <select
          value={machine.machine_id}
          onChange={(e) => setSelectedMachineId(e.target.value)}
          className="bg-[#0B1220] border border-slate-700 rounded px-3 py-1.5 text-xs text-[#F8FAFC]"
        >
          {machines.map((m) => (
            <option key={m.machine_id} value={m.machine_id}>
              {m.machine_id} · {m.name}
            </option>
          ))}
        </select>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 text-xs">
        {[
          { id: 'compare', label: '6. Machine Compare', Icon: Scale },
          { id: 'physics', label: '7. Physics Sim', Icon: Cpu },
          { id: 'robot', label: '8. Robot Sim', Icon: Bot },
          { id: 'factory', label: '9. Factory Line', Icon: Factory },
          { id: 'rootcause', label: '10. Root-Cause Links', Icon: GitFork },
          { id: 'passport', label: '11. Digital Passport', Icon: FileBadge2 },
          { id: 'security', label: '12. Cybersecurity', Icon: Lock },
          { id: 'spares', label: '13. Spare Parts', Icon: Wrench },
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

      {/* MODULE 6: UNIVERSAL MACHINE COMPARISON */}
      {tab === 'compare' && machineB && (
        <div className="space-y-4 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-[#94A3B8]">Compare <strong className="text-[#00C8E8]">{machine.machine_id}</strong> against:</span>
            <select value={compareIdB} onChange={(e) => setCompareIdB(e.target.value)} className="bg-[#0B1220] border border-slate-700 rounded px-2.5 py-1.5 text-[#F8FAFC]">
              {machines.map((m) => (
                <option key={m.machine_id} value={m.machine_id}>{m.machine_id} · {m.name} ({m.manufacturer})</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Machine3DViewer machine={machine} components={compsA} selectedComponentId={null} onSelectComponent={() => {}} visualizations={[]} viewMode="normal" explodeFactor={0} heightClass="h-[280px]" showLabels={false} />
            <Machine3DViewer machine={machineB} components={compsB} selectedComponentId={null} onSelectComponent={() => {}} visualizations={[]} viewMode="normal" explodeFactor={0} heightClass="h-[280px]" showLabels={false} />
          </div>
          <div className="bg-[#172437] border border-slate-800 rounded-lg p-4 overflow-x-auto">
            <table className="w-full text-[11px] font-mono">
              <thead>
                <tr className="text-[#64748B] border-b border-slate-800 text-left">
                  <th className="py-1.5 pr-3">Metric</th>
                  <th className="py-1.5 pr-3 text-[#00C8E8]">{machine.machine_id} ({machine.model})</th>
                  <th className="py-1.5 text-[#F59E0B]">{machineB.machine_id} ({machineB.model})</th>
                </tr>
              </thead>
              <tbody>
                {[
                  ['Manufacturer', machine.manufacturer, machineB.manufacturer],
                  ['Machine Type', machine.machine_type, machineB.machine_type],
                  ['Health Score', `${machine.health_score}%`, `${machineB.health_score}%`],
                  ['Temperature', `${machine.temperature}°C`, `${machineB.temperature}°C`],
                  ['Vibration', `${machine.vibration} mm/s`, `${machineB.vibration} mm/s`],
                  ['Energy Draw', `${machine.energy_kw} kW`, `${machineB.energy_kw} kW`],
                  ['Oil Level', machine.oil_level_pct != null ? `${machine.oil_level_pct}%` : 'N/A (not equivalent)', machineB.oil_level_pct != null ? `${machineB.oil_level_pct}%` : 'N/A (not equivalent)'],
                  ['Heater Rating', machine.heater_rating_w ? `${machine.heater_rating_w} W` : 'N/A', machineB.heater_rating_w ? `${machineB.heater_rating_w} W` : 'N/A'],
                  ['Registered Parts', String(compsA.length), String(compsB.length)],
                ].map(([label, a, b]) => (
                  <tr key={label} className="border-b border-slate-800/60 text-[#CBD5E1]">
                    <td className="py-1.5 pr-3 text-[#94A3B8]">{label}</td>
                    <td className="py-1.5 pr-3">{a}</td>
                    <td className="py-1.5">{b}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MODULE 7: PHYSICS SIMULATOR */}
      {tab === 'physics' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 text-xs">
          <div className="xl:col-span-5 bg-[#172437] border border-slate-800 rounded-lg p-4 space-y-3">
            <div className="font-bold text-[#F8FAFC]">Virtual Operating Parameters (PHYSICS SIMULATION ONLY)</div>
            <label className="block text-[#94A3B8]">Load: {physLoad}%<input type="range" min={20} max={160} value={physLoad} onChange={(e) => setPhysLoad(Number(e.target.value))} className="w-full accent-[#00C8E8]" /></label>
            <label className="block text-[#94A3B8]">RPM Factor: {physRpm}%<input type="range" min={10} max={140} value={physRpm} onChange={(e) => setPhysRpm(Number(e.target.value))} className="w-full accent-[#00C8E8]" /></label>
            <label className="block text-[#94A3B8]">Ambient Temp: {physAmbient}°C<input type="range" min={5} max={50} value={physAmbient} onChange={(e) => setPhysAmbient(Number(e.target.value))} className="w-full accent-[#00C8E8]" /></label>
            <label className="block text-[#94A3B8]">Friction Coeff: {physFriction.toFixed(2)}<input type="range" min={0.02} max={0.35} step={0.01} value={physFriction} onChange={(e) => setPhysFriction(Number(e.target.value))} className="w-full accent-[#00C8E8]" /></label>
            <label className="block text-[#94A3B8]">Oil Viscosity Index: {physVisc.toFixed(2)}<input type="range" min={0.6} max={1.8} step={0.05} value={physVisc} onChange={(e) => setPhysVisc(Number(e.target.value))} className="w-full accent-[#00C8E8]" /></label>
          </div>
          <div className="xl:col-span-7 bg-[#172437] border border-slate-800 rounded-lg p-4 space-y-3">
            <div className="font-mono text-[10px] text-[#F59E0B]">NON-PHYSICAL SANDBOX · {physOut?.model_notes || 'Computing...'}</div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 font-mono">
              {Object.entries(physOut?.outputs || {}).map(([k, v]) => (
                <div key={k} className="bg-[#0B1220] border border-slate-800 rounded p-2.5">
                  <div className="text-[10px] text-[#64748B] uppercase">{k.replace(/_/g, ' ')}</div>
                  <div className="text-sm font-bold text-[#00C8E8] mt-0.5">{v}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* MODULE 8: MAINTENANCE ROBOT SIMULATOR */}
      {tab === 'robot' && (
        <div className="bg-[#172437] border border-slate-800 rounded-lg p-4 space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-[#F8FAFC]">Virtual Maintenance Robot Procedure ({machine.machine_id})</h2>
              <p className="text-[#94A3B8]">Sandbox simulation only — cannot command or actuate physical robotics.</p>
            </div>
            <select value={robotTool} onChange={(e) => setRobotTool(e.target.value)} className="bg-[#0B1220] border border-slate-700 rounded px-2.5 py-1.5 text-[#F8FAFC]">
              <option>Insulated Torque Wrench (10 mm)</option>
              <option>Bearing Puller Gripper</option>
              <option>Thermal / Ultrasonic Inspection Probe</option>
              <option>Lubrication Injector Nozzle</option>
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {ROBOT_STEPS.map((st, idx) => (
              <div key={st} className={`p-2.5 rounded border ${idx < robotStep ? 'bg-[#22C55E]/10 border-[#22C55E]/50 text-[#22C55E]' : idx === robotStep ? 'bg-[#00C8E8]/15 border-[#00C8E8] text-[#F8FAFC]' : 'bg-[#0B1220] border-slate-800 text-[#64748B]'}`}>
                <div className="font-mono text-[10px]">STEP {idx + 1}</div>
                <div className="font-medium mt-0.5">{st}</div>
              </div>
            ))}
          </div>
          <div className="flex gap-2">
            <button onClick={() => setRobotStep((s) => Math.min(ROBOT_STEPS.length, s + 1))} className="px-4 py-2 rounded bg-[#00C8E8] text-[#0B1220] font-bold cursor-pointer">
              Advance Virtual Robot ({robotTool.split(' ')[0]})
            </button>
            <button onClick={() => setRobotStep(0)} className="px-3 py-2 rounded border border-slate-700 bg-[#0B1220] text-[#CBD5E1] cursor-pointer">
              Reset Sequence
            </button>
            <button onClick={() => setWorkspace('vr_factory')} className="px-3 py-2 rounded border border-slate-700 bg-[#0B1220] text-[#00C8E8] cursor-pointer ml-auto">
              Open VR Factory
            </button>
          </div>
        </div>
      )}

      {/* MODULE 9: VIRTUAL FACTORY LINE SIMULATOR */}
      {tab === 'factory' && (
        <div className="bg-[#172437] border border-slate-800 rounded-lg p-4 space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <input value={layoutName} onChange={(e) => setLayoutName(e.target.value)} className="bg-[#0B1220] border border-slate-700 rounded px-2.5 py-1.5 text-[#F8FAFC]" />
            <div className="flex gap-2">
              <select
                onChange={(e) => {
                  const id = e.target.value;
                  if (id && !lineIds.includes(id)) setLineIds((prev) => [...prev, id]);
                }}
                defaultValue=""
                className="bg-[#0B1220] border border-slate-700 rounded px-2.5 py-1.5 text-[#F8FAFC]"
              >
                <option value="">+ Add Machine to Line</option>
                {machines.map((m) => <option key={m.machine_id} value={m.machine_id}>{m.machine_id} · {m.name}</option>)}
              </select>
              <button
                onClick={async () => {
                  try {
                    await apiFetch('/api/phase2/factory-layouts', {
                      method: 'POST',
                      body: JSON.stringify({
                        name: layoutName,
                        line_nodes: lineIds.map((id, idx) => ({ machine_id: id, x: idx * 20, y: 40, stage_order: idx + 1 })),
                      }),
                    });
                    pushToast('success', 'Factory Layout Saved', `${layoutName} stored with ${lineIds.length} connected machines.`);
                  } catch (err) {
                    pushToast('error', 'Save Failed', err instanceof Error ? err.message : 'Sign in required.');
                  }
                }}
                className="px-3 py-1.5 rounded bg-[#00C8E8] text-[#0B1220] font-bold cursor-pointer"
              >
                Save Line Layout
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {lineMachines.map((m, idx) => m && (
              <React.Fragment key={m.machine_id}>
                <div className={`p-3 rounded-lg border min-w-[160px] ${m.machine_id === bottleneck?.machine_id ? 'border-[#EF4444] bg-[#EF4444]/10' : 'border-slate-700 bg-[#0B1220]'}`}>
                  <div className="font-mono text-[10px] text-[#00C8E8]">{m.machine_id} {m.machine_id === bottleneck?.machine_id && '· BOTTLENECK'}</div>
                  <div className="font-bold text-[#F8FAFC] truncate">{m.name}</div>
                  <div className="text-[10px] text-[#94A3B8]">Health {m.health_score}% · {m.energy_kw} kW</div>
                  <button onClick={() => setLineIds((ls) => ls.filter((id) => id !== m.machine_id))} className="text-[10px] text-[#EF4444] mt-1 cursor-pointer">Remove</button>
                </div>
                {idx < lineMachines.length - 1 && <span className="text-[#00C8E8] font-bold">→</span>}
              </React.Fragment>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-3 font-mono text-[11px]">
            <div className="bg-[#0B1220] border border-slate-800 rounded p-2.5"><div className="text-[#64748B]">LINE ENERGY</div><div className="text-[#F8FAFC] font-bold">{lineEnergy.toFixed(1)} kW</div></div>
            <div className="bg-[#0B1220] border border-slate-800 rounded p-2.5"><div className="text-[#64748B]">BOTTLENECK</div><div className="text-[#EF4444] font-bold">{bottleneck?.machine_id || 'None'} ({bottleneck?.health_score ?? '--'}%)</div></div>
            <div className="bg-[#0B1220] border border-slate-800 rounded p-2.5"><div className="text-[#64748B]">STATIONS</div><div className="text-[#00C8E8] font-bold">{lineMachines.length}</div></div>
          </div>
        </div>
      )}

      {/* MODULE 10: ROOT-CAUSE GRAPH CONFIRMED VS INFERRED */}
      {tab === 'rootcause' && (
        <div className="bg-[#172437] border border-slate-800 rounded-lg p-4 space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-[#F8FAFC]">Confirmed vs Inferred Relationships ({machine.machine_id})</h2>
              <p className="text-[#94A3B8]">Confirmed: {rcGraph?.confirmed_edges ?? 0} · Inferred propagation risk: {rcGraph?.inferred_edges ?? 0}</p>
            </div>
            <button onClick={() => setWorkspace('knowledge_graph')} className="px-3 py-1.5 rounded bg-[#00C8E8] text-[#0B1220] font-bold cursor-pointer">
              Open Full Interactive SVG Graph
            </button>
          </div>
          <div className="space-y-1.5 max-h-80 overflow-y-auto">
            {(rcGraph?.edges || []).map((e, i) => (
              <div key={i} className="bg-[#0B1220] border border-slate-800 rounded p-2 flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[#F8FAFC]">{e.from} → {e.to}</span>
                <span className={`px-1.5 py-0.5 rounded font-mono text-[10px] ${e.relation_type === 'confirmed' ? 'bg-[#22C55E]/15 text-[#22C55E]' : 'bg-[#A855F7]/15 text-[#A855F7]'}`}>
                  {e.relation_type.toUpperCase()}
                </span>
                <span className="text-[#94A3B8] text-[11px]">{e.rationale}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* MODULE 11: MACHINE DIGITAL PASSPORT */}
      {tab === 'passport' && (
        <div className="bg-[#172437] border border-slate-800 rounded-lg p-4 space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#F8FAFC]">Digital Machine Passport · {machine.machine_id}</h2>
            <button onClick={() => window.print()} className="px-3 py-1.5 rounded bg-[#00C8E8] text-[#0B1220] font-bold inline-flex items-center gap-1.5 cursor-pointer">
              <Printer className="w-3.5 h-3.5" /> Print / Save PDF
            </button>
          </div>
          <pre className="bg-[#0B1220] border border-slate-800 rounded p-3 text-[11px] font-mono text-[#CBD5E1] max-h-96 overflow-auto whitespace-pre-wrap">
            {JSON.stringify(passport, null, 2)}
          </pre>
        </div>
      )}

      {/* MODULE 12: CYBERSECURITY & PROTECTION */}
      {tab === 'security' && (
        <div className="bg-[#172437] border border-slate-800 rounded-lg p-4 space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-[#F8FAFC] flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#22C55E]" /> Industrial Cybersecurity Posture
              </h2>
              <p className="text-[#94A3B8]">
                {security ? `RBAC Enforced · MFA Enrolled: ${security.mfa_enrolled_count} · OAuth: ${security.google_oauth_status}` : 'Sign in to inspect security posture.'}
              </p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={async () => {
                  try {
                    const res = await apiFetch<{ mfa_enabled: boolean }>('/api/phase2/security/mfa-toggle', { method: 'POST' });
                    pushToast('success', 'MFA Updated', res.mfa_enabled ? 'MFA enabled for current session user.' : 'MFA disabled.');
                    const st = await apiFetch<NonNullable<typeof security>>('/api/phase2/security-status');
                    setSecurity(st);
                  } catch (err) {
                    pushToast('error', 'MFA Toggle Failed', err instanceof Error ? err.message : 'Sign in required.');
                  }
                }}
                className="px-3 py-1.5 rounded border border-[#00C8E8] text-[#00C8E8] cursor-pointer"
              >
                Toggle My MFA
              </button>
              <button onClick={exportBackup} className="px-3 py-1.5 rounded bg-[#00C8E8] text-[#0B1220] font-bold inline-flex items-center gap-1 cursor-pointer">
                <Download className="w-3.5 h-3.5" /> Export Backup
              </button>
            </div>
          </div>

          {security && (
            <div className="space-y-3">
              <div className="bg-[#0B1220] border border-slate-800 rounded p-3 space-y-1 text-[11px] text-[#CBD5E1]">
                <div className="font-mono text-[10px] text-[#00C8E8]">NETWORK SEGMENTATION GUIDANCE</div>
                {security.network_segmentation_guidance.map((g, i) => <div key={i}>• {g}</div>)}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {security.gateway_security.map((g) => (
                  <div key={g.gateway_id} className="bg-[#0B1220] border border-slate-800 rounded p-2.5 text-[11px]">
                    <div className="font-mono text-[#00C8E8]">{g.gateway_id} · {g.protocol}</div>
                    <div className="text-[#94A3B8]">{g.encryption_recommendation}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* MODULE 13: SPARE PARTS & COST INTELLIGENCE */}
      {tab === 'spares' && spares && (
        <div className="space-y-3 text-xs">
          <div className="bg-[#0B1220] border border-[#F59E0B]/40 rounded px-3 py-2 text-[11px] text-[#F59E0B]">
            {spares.assumptions.join(' ')}
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 font-mono">
            <div className="bg-[#172437] border border-slate-800 rounded p-3"><div className="text-[10px] text-[#64748B]">PRIORITY PARTS</div><div className="text-lg font-bold text-[#F59E0B]">{spares.summary.priority_replacements}</div></div>
            <div className="bg-[#172437] border border-slate-800 rounded p-3"><div className="text-[10px] text-[#64748B]">EST. PARTS COST</div><div className="text-lg font-bold text-[#F8FAFC]">${spares.summary.estimated_parts_cost_usd}</div></div>
            <div className="bg-[#172437] border border-slate-800 rounded p-3"><div className="text-[10px] text-[#64748B]">EST. DOWNTIME</div><div className="text-lg font-bold text-[#00C8E8]">{spares.summary.estimated_downtime_hours}h</div></div>
            <div className="bg-[#172437] border border-slate-800 rounded p-3"><div className="text-[10px] text-[#64748B]">EST. TOTAL</div><div className="text-lg font-bold text-[#22C55E]">${spares.summary.total_estimated_cost_usd}</div></div>
          </div>
          <div className="bg-[#172437] border border-slate-800 rounded-lg p-3 overflow-x-auto">
            <table className="w-full text-[11px]">
              <thead>
                <tr className="text-[#64748B] border-b border-slate-800 text-left font-mono">
                  <th className="py-1.5 pr-3">Part #</th>
                  <th className="py-1.5 pr-3">Component</th>
                  <th className="py-1.5 pr-3">Priority</th>
                  <th className="py-1.5 pr-3">Est. Cost</th>
                  <th className="py-1.5">Catalog Status</th>
                </tr>
              </thead>
              <tbody>
                {spares.parts.map((p) => (
                  <tr key={p.part_number} className="border-b border-slate-800/60 text-[#CBD5E1]">
                    <td className="py-1.5 pr-3 font-mono text-[#00C8E8]">{p.part_number}</td>
                    <td className="py-1.5 pr-3">{p.component_name}</td>
                    <td className={`py-1.5 pr-3 font-mono ${p.priority === 'URGENT' ? 'text-[#EF4444]' : p.priority === 'HIGH' ? 'text-[#F59E0B]' : 'text-[#22C55E]'}`}>{p.priority}</td>
                    <td className="py-1.5 pr-3 font-mono">${p.unit_cost_usd_est}</td>
                    <td className="py-1.5 text-[#94A3B8]">{p.availability}</td>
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
