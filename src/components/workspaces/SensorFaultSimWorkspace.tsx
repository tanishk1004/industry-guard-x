import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Flame,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { VisualAssetEntry, resolveVisualForFault } from '../../data/visualLibrary';
import { UniversalAssetImage } from '../visuals/PartIllustration';
import { UniversalAssetModal } from '../visuals/UniversalAssetModal';

interface SensorSpec {
  id: string;
  name: string;
  unit: string;
  normal_range: string;
  detects: string;
}

interface FaultSpec {
  id: string;
  label: string;
  severity: string;
  component: string;
  sensors: string[];
  cause: string;
  action: string;
}

interface SimRun {
  sim_id: string;
  provenance: 'SIMULATED';
  industry_id: string;
  asset_name: string;
  component_name: string;
  fault_id: string;
  fault_label: string;
  severity: string;
  failure_probability_pct: number;
  workflow_stages: Array<{ stage: string; status: 'completed' | 'awaiting_human_approval'; detail: string }>;
  series: Array<{ minute: number; vibration: number; temperature: number; pressure: number; current: number; oil_level: number }>;
  root_cause_report: string;
  recommended_maintenance: string[];
  human_approval_required: true;
  post_repair_verified: boolean;
  created_by: string;
  created_at: string;
}

interface Snapshot {
  sensors: SensorSpec[];
  faults: FaultSpec[];
  recent_runs: SimRun[];
  live_hardware_note: string;
}

export const SensorFaultSimWorkspace: React.FC = () => {
  const { apiFetch, pushToast, setWorkspace } = useApp();
  const [snap, setSnap] = useState<Snapshot | null>(null);
  const [industryId, setIndustryId] = useState('IND-TEX-SILK');
  const [assetName, setAssetName] = useState('Automatic Silk Reeling Machine');
  const [componentName, setComponentName] = useState('6205-2RS Sealed Ball Bearing');
  const [faultId, setFaultId] = useState('bearing_damage');
  const [severity, setSeverity] = useState('critical');
  const [activeRun, setActiveRun] = useState<SimRun | null>(null);
  const [busy, setBusy] = useState(false);
  const [faultModal, setFaultModal] = useState<{ asset: VisualAssetEntry; part: string; label: string; explanation: string } | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await apiFetch<Snapshot>('/api/uni/sensor-faults');
      setSnap(res);
      if (!activeRun && res.recent_runs[0]) setActiveRun(res.recent_runs[0]);
    } catch (err) {
      pushToast('error', 'Sensor Engine Error', err instanceof Error ? err.message : 'Unable to load fault engine.');
    }
  }, [apiFetch, pushToast, activeRun]);

  useEffect(() => {
    void load();
  }, []);

  const handleRun = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await apiFetch<{ run: SimRun }>('/api/uni/fault-sim/run', {
        method: 'POST',
        body: JSON.stringify({
          industry_id: industryId,
          asset_name: assetName,
          component_name: componentName,
          fault_id: faultId,
          severity,
        }),
      });
      setActiveRun(res.run);
      pushToast('warning', 'SIMULATED Fault Activated', `${res.run.fault_label} — 8-stage workflow running.`);
      void load();
    } catch (err) {
      pushToast('error', 'Simulation Error', err instanceof Error ? err.message : 'Sign in to run automated fault simulations.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerify = async () => {
    if (!activeRun) return;
    setBusy(true);
    try {
      const res = await apiFetch<{ run: SimRun }>('/api/uni/fault-sim/verify', {
        method: 'POST',
        body: JSON.stringify({ sim_id: activeRun.sim_id }),
      });
      setActiveRun(res.run);
      pushToast('success', 'Post-Repair Verification Complete', 'SIMULATED sensor readings returned to healthy baseline.');
    } catch (err) {
      pushToast('error', 'Verification Error', err instanceof Error ? err.message : 'Unable to verify simulation.');
    } finally {
      setBusy(false);
    }
  };

  // Build SVG polyline for temperature & vibration
  const buildPath = (vals: number[], maxVal: number, w = 520, h = 150) =>
    vals
      .map((v, i) => {
        const x = (i / Math.max(1, vals.length - 1)) * w;
        const y = h - Math.min(1, v / maxVal) * (h - 14) - 6;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-wider text-[#00C8E8]">
            Intelligent Sensor Intelligence (14 Types) & Universal Fault Simulation (16 Faults)
          </div>
          <h1 className="text-xl font-bold text-[#F8FAFC] mt-0.5 flex items-center gap-2">
            <Activity className="w-5 h-5 text-[#00C8E8]" />
            Automated Fault Simulation & Detect-to-Verify Workflow
          </h1>
          <p className="text-xs text-[#94A3B8] mt-0.5">{snap?.live_hardware_note || 'Loading sensor intelligence...'}</p>
        </div>
        <button onClick={() => setWorkspace('universal_parts_3d')} className="px-3 py-1.5 rounded bg-[#172437] border border-[#00C8E8]/50 text-[#00C8E8] text-xs font-mono cursor-pointer">
          View Fault in 3D Parts Inspector
        </button>
      </div>

      {/* Simulation Notice */}
      <div className="bg-[#F59E0B]/10 border border-[#F59E0B]/40 rounded-lg p-3 text-xs text-[#FDE68A] flex items-start gap-2.5">
        <AlertTriangle className="w-4 h-4 text-[#F59E0B] shrink-0 mt-0.5" />
        <div>
          <strong>Safety & Simulation Boundary:</strong> All generated waveforms and progression reports here are strictly <strong>SIMULATED</strong>. Simulated readings are never presented as live physical machine readings, and safety-critical repairs always require qualified human approval (LOTO).
        </div>
      </div>

      {/* Interactive Fault Launcher */}
      <form onSubmit={handleRun} className="bg-[#0F192B] border border-slate-800 rounded-lg p-4 grid grid-cols-1 md:grid-cols-6 gap-3 items-end text-xs">
        <div>
          <label className="block text-[10px] font-mono uppercase text-[#64748B] mb-1">Industry</label>
          <select value={industryId} onChange={(e) => setIndustryId(e.target.value)} className="w-full bg-[#0B1220] border border-slate-800 rounded px-2 py-2 text-[#F8FAFC]">
            <option value="IND-TEX-SILK">Textile & Silk</option>
            <option value="IND-SOAP-CHEM">Soap & Chemical</option>
            <option value="IND-FOOD-BEV">Food & Beverage</option>
            <option value="IND-AUTO">Automotive</option>
            <option value="IND-STEEL">Steel & Metal</option>
            <option value="IND-RAIL">Railway Transport</option>
          </select>
        </div>
        <div>
          <label className="block text-[10px] font-mono uppercase text-[#64748B] mb-1">Asset / Machine</label>
          <input value={assetName} onChange={(e) => setAssetName(e.target.value)} className="w-full bg-[#0B1220] border border-slate-800 rounded px-2.5 py-2 text-[#F8FAFC]" />
        </div>
        <div>
          <label className="block text-[10px] font-mono uppercase text-[#64748B] mb-1">Component</label>
          <input value={componentName} onChange={(e) => setComponentName(e.target.value)} className="w-full bg-[#0B1220] border border-slate-800 rounded px-2.5 py-2 text-[#F8FAFC]" />
        </div>
        <div>
          <label className="block text-[10px] font-mono uppercase text-[#64748B] mb-1">Fault Signature (16)</label>
          <select value={faultId} onChange={(e) => setFaultId(e.target.value)} className="w-full bg-[#0B1220] border border-slate-800 rounded px-2 py-2 text-[#F8FAFC]">
            {(snap?.faults || []).map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-[10px] font-mono uppercase text-[#64748B] mb-1">Severity</label>
          <select value={severity} onChange={(e) => setSeverity(e.target.value)} className="w-full bg-[#0B1220] border border-slate-800 rounded px-2 py-2 text-[#F8FAFC]">
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="critical">Critical</option>
          </select>
        </div>
        <button type="submit" disabled={busy} className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded bg-[#EF4444] text-white font-bold cursor-pointer disabled:opacity-50">
          <Flame className="w-3.5 h-3.5" /> Run SIMULATED Fault
        </button>
      </form>

      {/* Active Simulation Result & 8-Stage Workflow */}
      {activeRun && (
        <div className="bg-[#0F192B] border border-[#00C8E8]/40 rounded-lg p-4 space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="px-2 py-0.5 rounded bg-[#EF4444]/15 border border-[#EF4444]/40 text-[#EF4444] font-mono text-[10px] mr-2">
                {activeRun.provenance}
              </span>
              <span className="font-mono text-[#00C8E8]">{activeRun.sim_id}</span>
              <h2 className="text-base font-bold text-[#F8FAFC] mt-1">{activeRun.fault_label} · {activeRun.asset_name}</h2>
            </div>
            <div className="flex items-center gap-3">
              <div className="text-right font-mono">
                <div className="text-[10px] text-[#64748B]">FAILURE PROB</div>
                <div className={`text-lg font-bold ${activeRun.post_repair_verified ? 'text-[#22C55E]' : 'text-[#EF4444]'}`}>
                  {activeRun.failure_probability_pct}%
                </div>
              </div>
              {!activeRun.post_repair_verified ? (
                <button onClick={() => void handleVerify()} disabled={busy} className="px-3 py-2 rounded bg-[#22C55E] text-[#0B1220] font-bold cursor-pointer">
                  Run Post-Repair Verification
                </button>
              ) : (
                <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-[#22C55E]/15 border border-[#22C55E]/40 text-[#22C55E] font-mono font-bold">
                  <CheckCircle2 className="w-4 h-4" /> VERIFIED
                </span>
              )}
            </div>
          </div>

          {/* Sensor-Linked 3D Fault Visualization */}
          {(() => {
            const mapped = resolveVisualForFault(activeRun.fault_label, activeRun.asset_name);
            return (
              <div className="rounded-lg border border-[#F59E0B]/40 bg-[#0B1220] p-3 grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                <div className="md:col-span-4">
                  <UniversalAssetImage
                    asset={mapped.asset}
                    aspectClass="aspect-[16/10] rounded-md border border-slate-800"
                    onInspect3D={() =>
                      setFaultModal({
                        asset: mapped.asset,
                        part: mapped.highlightedPart,
                        label: activeRun.fault_label,
                        explanation: mapped.explanation,
                      })
                    }
                  />
                </div>
                <div className="md:col-span-8 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-[11px] font-mono text-[#F59E0B] flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      Sensor-Linked Fault Highlight · {mapped.asset.title}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setFaultModal({
                          asset: mapped.asset,
                          part: mapped.highlightedPart,
                          label: activeRun.fault_label,
                          explanation: mapped.explanation,
                        })
                      }
                      className="px-3 py-1.5 rounded bg-[#F59E0B] hover:bg-[#fbbf24] text-[#04070D] text-[11px] font-bold cursor-pointer"
                    >
                      Inspect Highlighted Fault in 3D
                    </button>
                  </div>
                  <p className="text-xs text-[#CBD5E1]">{mapped.explanation}</p>
                  <p className="text-[10px] text-[#94A3B8]">
                    Simulated/sensor reading label: <strong className="text-[#E2E8F0]">{activeRun.provenance}</strong>. Visual highlights guide inspection and never confirm a physical fault by imagery alone.
                  </p>
                </div>
              </div>
            );
          })()}

          {/* Telemetry Progression SVG */}
          <div className="bg-[#0B1220] border border-slate-800 rounded p-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between text-[10px] font-mono text-[#94A3B8]">
              <span>SIMULATED SENSOR PROGRESSION (0–45 MIN)</span>
              <span className="flex gap-3">
                <span className="text-[#EF4444]">— Temp (°C)</span>
                <span className="text-[#00C8E8]">— Vibration (mm/s)</span>
                <span className="text-[#22C55E]">— Oil Level (%)</span>
              </span>
            </div>
            <svg viewBox="0 0 520 150" className="w-full h-36 block">
              <line x1="0" y1="75" x2="520" y2="75" stroke="#1E293B" strokeDasharray="4 4" />
              <polyline fill="none" stroke="#EF4444" strokeWidth="2.5" points={buildPath(activeRun.series.map((s) => s.temperature), 130)} />
              <polyline fill="none" stroke="#00C8E8" strokeWidth="2.5" points={buildPath(activeRun.series.map((s) => s.vibration), 16)} />
              <polyline fill="none" stroke="#22C55E" strokeWidth="2" points={buildPath(activeRun.series.map((s) => s.oil_level), 100)} />
            </svg>
          </div>

          {/* 8-Stage Workflow */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
            {activeRun.workflow_stages.map((st, idx) => (
              <div key={st.stage} className={`p-2.5 rounded border ${st.status === 'completed' ? 'bg-[#0B1220] border-[#22C55E]/40' : 'bg-[#0B1220] border-[#F59E0B]/40'}`}>
                <div className="flex items-center justify-between font-mono text-[10px]">
                  <span className="text-[#00C8E8]">{idx + 1}. {st.stage}</span>
                  <span className={st.status === 'completed' ? 'text-[#22C55E]' : 'text-[#F59E0B]'}>
                    {st.status === 'completed' ? 'OK' : 'APPROVAL'}
                  </span>
                </div>
                <div className="text-[11px] text-[#CBD5E1] mt-1">{st.detail}</div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="bg-[#0B1220] border border-slate-800 rounded p-3">
              <div className="text-[10px] font-mono uppercase text-[#64748B] mb-1">Root-Cause Report</div>
              <p className="text-[#F8FAFC]">{activeRun.root_cause_report}</p>
            </div>
            <div className="bg-[#0B1220] border border-slate-800 rounded p-3">
              <div className="text-[10px] font-mono uppercase text-[#22C55E] mb-1 flex items-center gap-1">
                <Wrench className="w-3 h-3" /> Recommended Maintenance (Human Approval Gate)
              </div>
              <ol className="list-decimal list-inside space-y-0.5 text-[#CBD5E1]">
                {activeRun.recommended_maintenance.map((r, i) => <li key={i}>{r}</li>)}
              </ol>
            </div>
          </div>
        </div>
      )}

      {/* 14 Supported Sensor Types Grid */}
      <div className="space-y-2.5">
        <h2 className="text-sm font-bold text-[#F8FAFC] flex items-center gap-1.5">
          <ShieldCheck className="w-4 h-4 text-[#00C8E8]" /> Supported Industrial Sensor Types ({snap?.sensors.length ?? 14})
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5 text-xs">
          {(snap?.sensors || []).map((s) => (
            <div key={s.id} className="bg-[#0F192B] border border-slate-800 rounded-lg p-3 space-y-1">
              <div className="font-bold text-[#F8FAFC]">{s.name}</div>
              <div className="font-mono text-[10px] text-[#00C8E8]">Unit: {s.unit} · Ref: {s.normal_range}</div>
              <div className="text-[11px] text-[#94A3B8]">Detects: {s.detects}</div>
            </div>
          ))}
        </div>
      </div>
      {faultModal && (
        <UniversalAssetModal
          asset={faultModal.asset}
          faultPartKey={faultModal.part}
          faultLabel={faultModal.label}
          faultExplanation={faultModal.explanation}
          onClose={() => setFaultModal(null)}
        />
      )}
    </div>
  );
};
