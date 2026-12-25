import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Box,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Factory,
  Package,
  Play,
  RefreshCw,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { WorkspaceId } from '../../types/app';

export type FinalFourModuleId = 'spare_parts' | 'production_opt' | 'compliance_safety' | 'zero_manual';

const TABS: Array<{ id: FinalFourModuleId; label: string; icon: React.FC<{ className?: string }> }> = [
  { id: 'zero_manual', label: 'Zero-Manual Command', icon: Zap },
  { id: 'spare_parts', label: 'Spare Parts & Supply', icon: Package },
  { id: 'production_opt', label: 'Production Optimisation', icon: Factory },
  { id: 'compliance_safety', label: 'Compliance & Safety', icon: ClipboardCheck },
];

const TITLES: Record<FinalFourModuleId, { sub: string; title: string }> = {
  zero_manual: {
    sub: 'Module 10 · Autonomous Fault Lifecycle Engine',
    title: 'ZERO-MANUAL INDUSTRIAL INTELLIGENCE COMMAND CENTRE',
  },
  spare_parts: {
    sub: 'Module 7 · Global Inventory & Procurement Intelligence',
    title: 'AI SPARE PARTS & SUPPLY CHAIN CONTROL',
  },
  production_opt: {
    sub: 'Module 8 · Smart Planning & Capacity Analytics',
    title: 'AI PRODUCTION OPTIMISATION COMMAND CENTRE',
  },
  compliance_safety: {
    sub: 'Module 9 · Inspections, Certifications & Audit Governance',
    title: 'GLOBAL INDUSTRIAL COMPLIANCE & SAFETY CENTRE',
  },
};

const SEV_COLOR: Record<string, string> = {
  critical: 'bg-[#EF4444]/15 text-[#EF4444] border-[#EF4444]/40',
  high: 'bg-[#EF4444]/15 text-[#EF4444] border-[#EF4444]/40',
  medium: 'bg-[#F59E0B]/15 text-[#F59E0B] border-[#F59E0B]/40',
  low: 'bg-[#00C8E8]/15 text-[#00C8E8] border-[#00C8E8]/40',
};

export const FinalFourWorkspace: React.FC<{ initialModule?: FinalFourModuleId }> = ({
  initialModule = 'zero_manual',
}) => {
  const { data, selectedFactoryId, authStatus, apiFetch, pushToast, setWorkspace } = useApp();
  const [mod, setMod] = useState<FinalFourModuleId>(initialModule);
  const [loading, setLoading] = useState(false);

  // Module 7 state
  const [spareSnap, setSpareSnap] = useState<any>(null);
  const [spSector, setSpSector] = useState('ALL');
  const [newPartNo, setNewPartNo] = useState('');
  const [newPartName, setNewPartName] = useState('');
  const [newPartSector, setNewPartSector] = useState('industrial');
  const [newPartQty, setNewPartQty] = useState(4);
  const [newPartPrice, setNewPartPrice] = useState('220');
  const [prPartId, setPrPartId] = useState('');
  const [prQty, setPrQty] = useState(2);

  // Module 8 state
  const [prodSnap, setProdSnap] = useState<any>(null);
  const [schName, setSchName] = useState('');
  const [schShift, setSchShift] = useState('Morning');
  const [schTarget, setSchTarget] = useState(640);
  const [schMaintHrs, setSchMaintHrs] = useState(2);
  const [schWorkforce, setSchWorkforce] = useState(14);
  const [schValidateId, setSchValidateId] = useState<string | null>(null);

  // Module 9 state
  const [compSnap, setCompSnap] = useState<any>(null);
  const [cmpTitle, setCmpTitle] = useState('');
  const [cmpType, setCmpType] = useState('inspection');
  const [cmpStd, setCmpStd] = useState('ISO 45001 / Plant SOP');
  const [cmpOrigin, setCmpOrigin] = useState('MANUAL_UPLOAD');
  const [cmpExpiry, setCmpExpiry] = useState('');
  const [cmpFindings, setCmpFindings] = useState('');

  // Module 10 state
  const [zmSnap, setZmSnap] = useState<any>(null);
  const [selectedZmId, setSelectedZmId] = useState<string | null>(null);
  const [zmLang, setZmLang] = useState<'en' | 'kn' | 'hi'>('en');
  const [zmNote, setZmNote] = useState('');
  const [postHealth, setPostHealth] = useState('88');
  const [postVib, setPostVib] = useState('1.8');
  const [postTemp, setPostTemp] = useState('56');

  useEffect(() => setMod(initialModule), [initialModule]);

  const load = useCallback(
    async (target: FinalFourModuleId) => {
      setLoading(true);
      try {
        const fq = selectedFactoryId && selectedFactoryId !== 'ALL' ? `?factory_id=${encodeURIComponent(selectedFactoryId)}` : '';
        if (target === 'spare_parts') {
          const res = await apiFetch<any>('/api/final4/spare-parts');
          setSpareSnap(res);
          if (!prPartId && res.parts?.[0]) setPrPartId(res.parts[0].part_id);
        } else if (target === 'production_opt') {
          setProdSnap(await apiFetch<any>(`/api/final4/production${fq}`));
        } else if (target === 'compliance_safety') {
          setCompSnap(await apiFetch<any>(`/api/final4/compliance${fq}`));
        } else if (target === 'zero_manual') {
          const res = await apiFetch<any>('/api/final4/zero-manual');
          setZmSnap(res);
          if (!selectedZmId && res.incidents?.[0]) setSelectedZmId(res.incidents[0].zm_id);
        }
      } catch (err) {
        pushToast('error', 'Load Error', err instanceof Error ? err.message : 'Failed to load module data.');
      } finally {
        setLoading(false);
      }
    },
    [apiFetch, prPartId, pushToast, selectedFactoryId, selectedZmId]
  );

  useEffect(() => {
    void load(mod);
  }, [mod, selectedFactoryId]);

  const switchMod = (next: FinalFourModuleId) => {
    setMod(next);
    setWorkspace(next as WorkspaceId);
  };

  const isPrivileged = authStatus?.authenticated && (authStatus.user?.role === 'admin' || authStatus.user?.role === 'engineer');

  // Module 7 actions
  const handleAddPart = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/final4/spare-parts', {
        method: 'POST',
        body: JSON.stringify({
          part_number: newPartNo,
          name: newPartName,
          sector: newPartSector,
          stock_qty: newPartQty,
          unit_price_usd: newPartPrice,
        }),
      });
      setNewPartNo('');
      setNewPartName('');
      pushToast('success', 'Spare Part Saved', 'Added with MANUAL_ENTRY provenance.');
      void load('spare_parts');
    } catch (err) {
      pushToast('error', 'Add Part Failed', err instanceof Error ? err.message : 'Sign in required.');
    }
  };

  const handleCreatePR = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/final4/purchase-requests', {
        method: 'POST',
        body: JSON.stringify({ part_id: prPartId, quantity: prQty, urgency: 'priority' }),
      });
      pushToast('success', 'Purchase Request Created', 'Awaiting authorised human approval.');
      void load('spare_parts');
    } catch (err) {
      pushToast('error', 'PR Failed', err instanceof Error ? err.message : 'Sign in required.');
    }
  };

  const handlePrStatus = async (id: string, status: string) => {
    try {
      await apiFetch(`/api/final4/purchase-requests/${encodeURIComponent(id)}/status`, {
        method: 'POST',
        body: JSON.stringify({ status }),
      });
      pushToast('success', 'Purchase Updated', `${id} → ${status}`);
      void load('spare_parts');
    } catch (err) {
      pushToast('error', 'Approval Blocked', err instanceof Error ? err.message : 'Admin or Engineer role required.');
    }
  };

  // Module 8 actions
  const handleCreateSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/final4/production/schedules', {
        method: 'POST',
        body: JSON.stringify({
          name: schName,
          shift: schShift,
          target_units: schTarget,
          maintenance_window_hrs: schMaintHrs,
          workforce_count: schWorkforce,
          factory_id: selectedFactoryId && selectedFactoryId !== 'ALL' ? selectedFactoryId : data?.factories?.[0]?.factory_id,
        }),
      });
      setSchName('');
      pushToast('success', 'Schedule Simulated', 'Saved as draft — manager safety approval required to publish.');
      void load('production_opt');
    } catch (err) {
      pushToast('error', 'Schedule Failed', err instanceof Error ? err.message : 'Sign in required.');
    }
  };

  const handleApproveSchedule = async (id: string, publish: boolean) => {
    try {
      await apiFetch(`/api/final4/production/schedules/${encodeURIComponent(id)}/approve`, {
        method: 'POST',
        body: JSON.stringify({ safety_validated: true, publish }),
      });
      setSchValidateId(null);
      pushToast('success', publish ? 'Schedule Published' : 'Schedule Approved', `${id} safety-validated by ${authStatus?.user?.email}.`);
      void load('production_opt');
    } catch (err) {
      pushToast('error', 'Approval Failed', err instanceof Error ? err.message : 'Admin or Engineer role required.');
    }
  };

  // Module 9 actions
  const handleAddCompliance = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/final4/compliance', {
        method: 'POST',
        body: JSON.stringify({
          title: cmpTitle,
          record_type: cmpType,
          authority_or_standard: cmpStd,
          document_origin: cmpOrigin,
          expiry_date: cmpExpiry || undefined,
          findings_summary: cmpFindings,
          factory_id: selectedFactoryId && selectedFactoryId !== 'ALL' ? selectedFactoryId : data?.factories?.[0]?.factory_id,
        }),
      });
      setCmpTitle('');
      setCmpFindings('');
      pushToast('success', 'Compliance Record Saved', 'AI classification assigned; provenance labelled.');
      void load('compliance_safety');
    } catch (err) {
      pushToast('error', 'Save Failed', err instanceof Error ? err.message : 'Sign in required.');
    }
  };

  // Module 10 actions
  const handleUpdatePolicy = async (patch: Record<string, unknown>) => {
    try {
      await apiFetch('/api/final4/zero-manual/policy', { method: 'POST', body: JSON.stringify(patch) });
      pushToast('success', 'Autonomy Policy Updated', 'Safety gates for PLC & purchasing remain locked.');
      void load('zero_manual');
    } catch (err) {
      pushToast('error', 'Policy Update Failed', err instanceof Error ? err.message : 'Admin or Engineer role required.');
    }
  };

  const handleRunDetectCycle = async () => {
    try {
      const res = await apiFetch<any>('/api/final4/zero-manual/run-cycle', { method: 'POST', body: JSON.stringify({}) });
      setZmSnap(res.snapshot);
      if (res.created_incidents?.[0]) setSelectedZmId(res.created_incidents[0].zm_id);
      pushToast(
        'warning',
        'Detect → Investigate → Notify Complete',
        `Scanned ${res.scanned_machines} machines · Created ${res.created_incidents.length} automated incident(s) · Sent ${res.notifications_sent} alert(s).`
      );
    } catch (err) {
      pushToast('error', 'Cycle Failed', err instanceof Error ? err.message : 'Sign in required to run automated cycle.');
    }
  };

  const handleZmAction = async (zmId: string, action: string, extra: Record<string, unknown> = {}) => {
    try {
      const res = await apiFetch<any>(`/api/final4/zero-manual/incidents/${encodeURIComponent(zmId)}/action`, {
        method: 'POST',
        body: JSON.stringify({ action, ...extra }),
      });
      setZmSnap(res.snapshot);
      setZmNote('');
      pushToast('success', `Stage: ${res.incident.stage}`, res.incident.verification_summary || `Action ${action} recorded.`);
    } catch (err) {
      pushToast('error', 'Action Failed', err instanceof Error ? err.message : 'Insufficient permissions.');
    }
  };

  const selectedZm = (zmSnap?.incidents || []).find((i: any) => i.zm_id === selectedZmId) || zmSnap?.incidents?.[0] || null;
  const filteredParts = (spareSnap?.parts || []).filter((p: any) => spSector === 'ALL' || p.sector === spSector);
  const compExportUrl =
    selectedFactoryId && selectedFactoryId !== 'ALL'
      ? `/api/export/compliance-excel?factory_id=${encodeURIComponent(selectedFactoryId)}`
      : '/api/export/compliance-excel';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-wider text-[#00C8E8]">{TITLES[mod].sub}</div>
          <h1 className="text-lg sm:text-xl font-bold text-[#F8FAFC] mt-0.5">{TITLES[mod].title}</h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setWorkspace('global_xr_catalog')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#00C8E8]/15 border border-[#00C8E8]/50 text-xs text-[#00C8E8] hover:bg-[#00C8E8]/25 cursor-pointer"
          >
            <Box className="w-3.5 h-3.5" /> 3D AR/VR Transport & Spares
          </button>
          <button
            onClick={() => void load(mod)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#172437] border border-slate-700 text-xs text-[#F8FAFC] hover:border-[#00C8E8] cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#00C8E8]' : ''}`} /> Refresh
          </button>
        </div>
      </div>

      {/* Module Tabs */}
      <div className="flex flex-wrap gap-1.5">
        {TABS.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => switchMod(t.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium border cursor-pointer ${
                mod === t.id
                  ? 'bg-[#00C8E8]/15 border-[#00C8E8]/60 text-[#00C8E8]'
                  : 'bg-[#0F192B] border-slate-800 text-[#94A3B8] hover:text-[#F8FAFC]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" /> {t.label}
            </button>
          );
        })}
      </div>

      {/* ================================================================= */}
      {/* MODULE 10: ZERO-MANUAL INDUSTRIAL INTELLIGENCE                    */}
      {/* ================================================================= */}
      {mod === 'zero_manual' && (
        <div className="space-y-5">
          <div className="bg-[#172437] border border-[#00C8E8]/40 rounded-lg p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="text-[#CBD5E1] max-w-3xl">
              <strong className="text-[#00C8E8]">Safety Boundary:</strong> {zmSnap?.safety_notice}
            </div>
            <button
              onClick={() => void handleRunDetectCycle()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-[#00C8E8] text-[#0B1220] font-bold hover:opacity-90 cursor-pointer shrink-0"
            >
              <Play className="w-3.5 h-3.5 fill-current" /> Run Autonomous Detect Cycle
            </button>
          </div>

          {/* KPIs */}
          <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-2.5">
            {[
              { label: 'Monitored', value: zmSnap?.kpis.total_machines_monitored ?? 0, color: 'text-[#00C8E8]' },
              { label: 'Active Faults', value: zmSnap?.kpis.machines_with_active_faults ?? 0, color: 'text-[#EF4444]' },
              { label: 'Auto Incidents', value: zmSnap?.kpis.auto_detected_incidents ?? 0, color: 'text-[#F59E0B]' },
              { label: 'Notifications', value: zmSnap?.kpis.notifications_delivered ?? 0, color: 'text-[#00C8E8]' },
              { label: 'Awaiting Appr.', value: zmSnap?.kpis.repairs_awaiting_approval ?? 0, color: 'text-[#F59E0B]' },
              { label: 'In Repair', value: zmSnap?.kpis.repairs_in_progress ?? 0, color: 'text-[#CBD5E1]' },
              { label: 'Verified', value: zmSnap?.kpis.verified_count ?? 0, color: 'text-[#22C55E]' },
              { label: 'Downtime Saved', value: zmSnap?.kpis.downtime_avoided_hrs !== null && zmSnap?.kpis.downtime_avoided_hrs !== undefined ? `${zmSnap.kpis.downtime_avoided_hrs}h*` : 'N/A', color: 'text-[#22C55E]' },
            ].map((k) => (
              <div key={k.label} className="bg-[#0F192B] border border-slate-800 rounded-lg p-2.5">
                <div className="text-[10px] font-mono uppercase text-[#64748B]">{k.label}</div>
                <div className={`text-lg font-bold font-mono mt-0.5 tabular-nums ${k.color}`}>{k.value}</div>
              </div>
            ))}
          </div>

          {/* Visual 11-Stage Lifecycle Tracker */}
          <div className="bg-[#0F192B] border border-slate-800 rounded-lg p-3 overflow-x-auto">
            <div className="text-[10px] font-mono uppercase text-[#64748B] mb-2">
              End-to-End Autonomous Incident Lifecycle {selectedZm ? `· Focused: ${selectedZm.zm_id} (${selectedZm.stage})` : ''}
            </div>
            <div className="flex items-center gap-1.5 min-w-max">
              {(zmSnap?.lifecycle_stages || []).map((st: string, i: number) => {
                const reached = selectedZm?.timeline?.some((t: any) => t.stage === st) || selectedZm?.stage === st;
                const current = selectedZm?.stage === st;
                return (
                  <React.Fragment key={st}>
                    <span
                      className={`px-2 py-1 rounded border text-[10px] font-mono ${
                        current
                          ? 'bg-[#00C8E8] text-[#0B1220] border-[#00C8E8] font-bold'
                          : reached
                            ? 'bg-[#22C55E]/15 text-[#22C55E] border-[#22C55E]/40'
                            : 'bg-[#0B1220] text-[#64748B] border-slate-800'
                      }`}
                    >
                      {st.replace(/_/g, ' ')}
                    </span>
                    {i < (zmSnap?.lifecycle_stages?.length || 1) - 1 && <span className="text-slate-600 text-[10px]">→</span>}
                  </React.Fragment>
                );
              })}
            </div>
          </div>

          {/* Automation Policy Selector */}
          <div className="bg-[#0F192B] border border-slate-800 rounded-lg p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div>
              <div className="font-bold text-[#F8FAFC]">Autonomous Operation Policy Level</div>
              <div className="text-[#94A3B8] mt-0.5">Current: <span className="text-[#00C8E8] font-mono">Level {zmSnap?.policy.automation_level}</span> — {zmSnap?.policy.level_label}</div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={zmSnap?.policy.automation_level ?? 4}
                onChange={(e) => void handleUpdatePolicy({ automation_level: Number(e.target.value) })}
                className="bg-[#0B1220] border border-slate-700 rounded px-2.5 py-1.5 text-xs text-[#F8FAFC]"
              >
                {(zmSnap?.automation_levels || []).map((al: any) => (
                  <option key={al.level} value={al.level}>Level {al.level}: {al.label}</option>
                ))}
              </select>
              <span className="text-[10px] font-mono text-[#22C55E] border border-[#22C55E]/40 bg-[#22C55E]/10 px-2 py-1 rounded">
                PLC & Purchase Gates LOCKED
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Incident Queue */}
            <div className="bg-[#0F192B] border border-slate-800 rounded-lg p-4 space-y-2 text-xs max-h-[520px] overflow-y-auto">
              <div className="font-bold text-[#F8FAFC] mb-1">Automated Incidents ({zmSnap?.incidents.length ?? 0})</div>
              {(zmSnap?.incidents || []).map((inc: any) => (
                <button
                  key={inc.zm_id}
                  onClick={() => setSelectedZmId(inc.zm_id)}
                  className={`w-full text-left p-2.5 rounded border cursor-pointer ${
                    selectedZm?.zm_id === inc.zm_id
                      ? 'bg-[#00C8E8]/15 border-[#00C8E8]'
                      : 'bg-[#0B1220] border-slate-800 hover:border-slate-600'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[#00C8E8]">{inc.zm_id}</span>
                    <span className={`px-1.5 py-0.5 rounded border text-[9px] font-mono uppercase ${SEV_COLOR[inc.severity] || SEV_COLOR.low}`}>
                      {inc.severity}
                    </span>
                  </div>
                  <div className="font-semibold text-[#F8FAFC] mt-1">{inc.machine_id} · {inc.machine_name}</div>
                  <div className="text-[10px] font-mono text-[#94A3B8] mt-0.5">
                    Stage: {inc.stage} · Tech: {inc.assigned_technician_name || 'Pending'} · {inc.provenance}
                  </div>
                </button>
              ))}
              {(zmSnap?.incidents || []).length === 0 && (
                <div className="text-[#94A3B8] py-8 text-center">
                  Click <strong>Run Autonomous Detect Cycle</strong> above to execute Detect → Investigate → Explain → Notify → Assign.
                </div>
              )}
            </div>

            {/* Selected Incident Full Detail + Actions */}
            <div className="lg:col-span-2 bg-[#0F192B] border border-slate-800 rounded-lg p-4 space-y-4 text-xs">
              {selectedZm ? (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
                    <div>
                      <div className="text-[10px] font-mono text-[#F59E0B]">{selectedZm.provenance} · Confidence {selectedZm.confidence_pct}%</div>
                      <h3 className="text-base font-bold text-[#F8FAFC]">{selectedZm.zm_id} · {selectedZm.machine_id} ({selectedZm.machine_name})</h3>
                      <div className="text-[#94A3B8]">Assigned: {selectedZm.assigned_technician_name || 'Unassigned'} ({selectedZm.assignment_mode}) · Work Order: {selectedZm.work_order_id || 'Pending Approval'}</div>
                    </div>
                    <div className="flex gap-1.5">
                      {(['en', 'kn', 'hi'] as const).map((l) => (
                        <button
                          key={l}
                          onClick={() => setZmLang(l)}
                          className={`px-2 py-1 rounded text-[10px] font-mono border cursor-pointer ${
                            zmLang === l ? 'bg-[#00C8E8] text-[#0B1220] border-[#00C8E8] font-bold' : 'bg-[#0B1220] border-slate-700 text-[#CBD5E1]'
                          }`}
                        >
                          {l === 'en' ? 'English' : l === 'kn' ? 'ಕನ್ನಡ' : 'हिन्दी'}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Multilingual Explanations */}
                  {zmLang === 'en' ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 bg-[#0B1220] border border-slate-800 rounded-lg p-3">
                      <div><strong className="text-[#00C8E8]">What happened:</strong> {selectedZm.explanations.en.what_happened}</div>
                      <div><strong className="text-[#00C8E8]">Affected asset:</strong> {selectedZm.explanations.en.affected_asset}</div>
                      <div><strong className="text-[#00C8E8]">Sensors:</strong> {selectedZm.explanations.en.supporting_readings}</div>
                      <div><strong className="text-[#F59E0B]">Probable cause:</strong> {selectedZm.explanations.en.probable_root_cause}</div>
                      <div><strong className="text-[#EF4444]">If unaddressed:</strong> {selectedZm.explanations.en.consequence_if_unaddressed}</div>
                      <div><strong className="text-[#94A3B8]">Missing info:</strong> {selectedZm.explanations.en.missing_info}</div>
                    </div>
                  ) : (
                    <div className="bg-[#0B1220] border border-[#00C8E8]/40 rounded-lg p-3 text-sm leading-relaxed text-[#F8FAFC]">
                      {zmLang === 'kn' ? selectedZm.explanations.kn_summary : selectedZm.explanations.hi_summary}
                    </div>
                  )}

                  {/* Workflow Controls */}
                  <div className="flex flex-wrap gap-2 items-center">
                    {['DETECTED', 'INVESTIGATING', 'EXPLAINED', 'NOTIFIED', 'ASSIGNED', 'APPROVAL_PENDING'].includes(selectedZm.stage) && (
                      <button
                        onClick={() => void handleZmAction(selectedZm.zm_id, 'approve_repair')}
                        className="px-3 py-1.5 rounded bg-[#22C55E] text-[#0B1220] font-bold cursor-pointer"
                      >
                        1. Approve Repair (Admin/Eng)
                      </button>
                    )}
                    {selectedZm.stage === 'REPAIR_IN_PROGRESS' && (
                      <button
                        onClick={() => void handleZmAction(selectedZm.zm_id, 'complete_repair', { note: zmNote || 'Repair completed under LOTO.' })}
                        className="px-3 py-1.5 rounded bg-[#00C8E8] text-[#0B1220] font-bold cursor-pointer"
                      >
                        2. Mark Repair Completed
                      </button>
                    )}
                    {['REPAIR_COMPLETED', 'REOPENED'].includes(selectedZm.stage) && (
                      <div className="flex flex-wrap items-center gap-2 bg-[#0B1220] border border-slate-700 rounded p-2">
                        <span className="text-[10px] font-mono text-[#94A3B8]">Post-Repair:</span>
                        <input value={postHealth} onChange={(e) => setPostHealth(e.target.value)} className="w-14 bg-[#172437] border border-slate-700 rounded px-1.5 py-1 text-[11px]" placeholder="Hlth%" />
                        <input value={postVib} onChange={(e) => setPostVib(e.target.value)} className="w-14 bg-[#172437] border border-slate-700 rounded px-1.5 py-1 text-[11px]" placeholder="Vib" />
                        <input value={postTemp} onChange={(e) => setPostTemp(e.target.value)} className="w-14 bg-[#172437] border border-slate-700 rounded px-1.5 py-1 text-[11px]" placeholder="Temp" />
                        <button
                          onClick={() =>
                            void handleZmAction(selectedZm.zm_id, 'verify', {
                              post_health_score: Number(postHealth),
                              post_vib_mms: Number(postVib),
                              post_temp_c: Number(postTemp),
                            })
                          }
                          className="px-3 py-1 rounded bg-[#22C55E] text-[#0B1220] font-bold cursor-pointer"
                        >
                          3. Verify Recovery
                        </button>
                      </div>
                    )}
                  </div>

                  {selectedZm.verification_summary && (
                    <div className={`rounded p-2.5 border ${selectedZm.stage === 'VERIFIED' ? 'bg-[#22C55E]/10 border-[#22C55E]/40 text-[#22C55E]' : 'bg-[#EF4444]/10 border-[#EF4444]/40 text-[#EF4444]'}`}>
                      {selectedZm.verification_summary}
                    </div>
                  )}

                  {/* Timeline & Notes */}
                  <div className="space-y-1.5 max-h-40 overflow-y-auto">
                    <div className="text-[10px] font-mono uppercase text-[#64748B]">Audit Timeline</div>
                    {selectedZm.timeline.map((t: any, idx: number) => (
                      <div key={idx} className="bg-[#0B1220] border border-slate-800 rounded px-2.5 py-1.5 flex justify-between gap-2 text-[11px]">
                        <span><strong className="text-[#00C8E8]">{t.stage}</strong> · {t.actor}: {t.note}</span>
                        <span className="text-[#64748B] font-mono shrink-0">{new Date(t.timestamp).toLocaleTimeString()}</span>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <div className="text-[#94A3B8] py-16 text-center">Select or generate a Zero-Manual incident to inspect its full lifecycle.</div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* MODULE 7: AI SPARE PARTS & SUPPLY CHAIN CONTROL                   */}
      {/* ================================================================= */}
      {mod === 'spare_parts' && (
        <div className="space-y-5">
          <div className="bg-[#172437] border border-[#F59E0B]/30 rounded-lg p-3 text-xs text-[#CBD5E1]">
            <strong className="text-[#F59E0B]">Transparency Notice:</strong> {spareSnap?.data_notice} All purchase requests require authorised human approval.
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="bg-[#0F192B] border border-slate-800 rounded-lg p-3">
              <div className="text-[10px] font-mono uppercase text-[#64748B]">Catalog Parts</div>
              <div className="text-xl font-bold font-mono text-[#00C8E8]">{spareSnap?.parts.length ?? 0}</div>
            </div>
            <div className="bg-[#0F192B] border border-slate-800 rounded-lg p-3">
              <div className="text-[10px] font-mono uppercase text-[#64748B]">Low Stock Alerts</div>
              <div className="text-xl font-bold font-mono text-[#EF4444]">{spareSnap?.low_stock_alerts.length ?? 0}</div>
            </div>
            <div className="bg-[#0F192B] border border-slate-800 rounded-lg p-3">
              <div className="text-[10px] font-mono uppercase text-[#64748B]">Counterfeit Watch</div>
              <div className="text-xl font-bold font-mono text-[#F59E0B]">{spareSnap?.counterfeit_watch.length ?? 0}</div>
            </div>
            <div className="bg-[#0F192B] border border-slate-800 rounded-lg p-3">
              <div className="text-[10px] font-mono uppercase text-[#64748B]">Purchase Requests</div>
              <div className="text-xl font-bold font-mono text-[#22C55E]">{spareSnap?.purchase_requests.length ?? 0}</div>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5 text-xs">
            {['ALL', 'industrial', 'road', 'air', 'water'].map((s) => (
              <button
                key={s}
                onClick={() => setSpSector(s)}
                className={`px-3 py-1 rounded border uppercase font-mono text-[10px] cursor-pointer ${
                  spSector === s ? 'bg-[#00C8E8]/20 border-[#00C8E8] text-[#00C8E8]' : 'bg-[#0F192B] border-slate-800 text-[#94A3B8]'
                }`}
              >
                {s}
              </button>
            ))}
          </div>

          <div className="bg-[#0F192B] border border-slate-800 rounded-lg overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#0B1220] text-[#64748B] font-mono text-[10px] uppercase">
                <tr>
                  <th className="text-left px-3 py-2.5">Part # / Name</th>
                  <th className="text-left px-3 py-2.5">Sector</th>
                  <th className="text-left px-3 py-2.5">Stock / Min</th>
                  <th className="text-left px-3 py-2.5">Unit Price*</th>
                  <th className="text-left px-3 py-2.5">Supplier / Lead</th>
                  <th className="text-left px-3 py-2.5">Counterfeit Risk</th>
                  <th className="text-left px-3 py-2.5">3D</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {filteredParts.map((p: any) => (
                  <tr key={p.part_id} className="hover:bg-[#172437]/40">
                    <td className="px-3 py-2">
                      <div className="font-mono text-[#00C8E8]">{p.part_number}</div>
                      <div className="font-semibold text-[#F8FAFC]">{p.name}</div>
                    </td>
                    <td className="px-3 py-2 uppercase font-mono text-[11px]">{p.sector}</td>
                    <td className="px-3 py-2 font-mono">
                      <span className={p.stock_qty <= p.reorder_threshold ? 'text-[#EF4444] font-bold' : 'text-[#22C55E]'}>
                        {p.stock_qty}
                      </span>{' '}
                      / {p.reorder_threshold}
                    </td>
                    <td className="px-3 py-2 font-mono">
                      {p.unit_price_usd !== null ? `$${p.unit_price_usd}` : 'Quote Req'}
                      <div className="text-[9px] text-[#64748B]">{p.price_source}</div>
                    </td>
                    <td className="px-3 py-2 text-[#CBD5E1]">
                      {p.supplier_name}
                      <div className="text-[10px] text-[#94A3B8]">{p.lead_time_days}d · {p.warehouse_location}</div>
                    </td>
                    <td className="px-3 py-2">
                      <span className={`px-2 py-0.5 rounded border text-[10px] font-mono uppercase ${SEV_COLOR[p.counterfeit_risk] || SEV_COLOR.low}`}>
                        {p.counterfeit_risk}
                      </span>
                    </td>
                    <td className="px-3 py-2">
                      <button
                        onClick={() => setWorkspace('global_xr_catalog')}
                        className="px-2 py-1 rounded bg-[#00C8E8]/15 border border-[#00C8E8]/40 text-[#00C8E8] text-[10px] font-mono cursor-pointer"
                      >
                        Inspect 3D
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <form onSubmit={handleCreatePR} className="bg-[#0F192B] border border-slate-800 rounded-lg p-4 space-y-3 text-xs">
              <h3 className="text-sm font-bold text-[#F8FAFC]">Submit Purchase Request (Approval Required)</h3>
              <select value={prPartId} onChange={(e) => setPrPartId(e.target.value)} className="w-full bg-[#0B1220] border border-slate-800 rounded px-2.5 py-2 text-[#F8FAFC]">
                {(spareSnap?.parts || []).map((p: any) => (
                  <option key={p.part_id} value={p.part_id}>{p.part_number} · {p.name}</option>
                ))}
              </select>
              <input type="number" min={1} value={prQty} onChange={(e) => setPrQty(Number(e.target.value))} className="w-full bg-[#0B1220] border border-slate-800 rounded px-2.5 py-2 text-[#F8FAFC]" />
              <button type="submit" className="px-4 py-2 rounded bg-[#00C8E8] text-[#0B1220] font-bold cursor-pointer">Create Purchase Request</button>
            </form>

            <form onSubmit={handleAddPart} className="bg-[#0F192B] border border-slate-800 rounded-lg p-4 space-y-3 text-xs">
              <h3 className="text-sm font-bold text-[#F8FAFC]">Add Spare Part (Manual Entry)</h3>
              <div className="grid grid-cols-2 gap-2">
                <input required value={newPartNo} onChange={(e) => setNewPartNo(e.target.value)} placeholder="Part Number" className="bg-[#0B1220] border border-slate-800 rounded px-2.5 py-2 text-[#F8FAFC]" />
                <input required value={newPartName} onChange={(e) => setNewPartName(e.target.value)} placeholder="Part Name" className="bg-[#0B1220] border border-slate-800 rounded px-2.5 py-2 text-[#F8FAFC]" />
                <select value={newPartSector} onChange={(e) => setNewPartSector(e.target.value)} className="bg-[#0B1220] border border-slate-800 rounded px-2.5 py-2 text-[#F8FAFC]">
                  <option value="industrial">Industrial</option>
                  <option value="road">Road (Car/Bike/Bus/Tempo/Truck)</option>
                  <option value="air">Air (Flight/Aircraft)</option>
                  <option value="water">Water (Boat/Marine)</option>
                </select>
                <div className="flex gap-2">
                  <input type="number" min={0} value={newPartQty} onChange={(e) => setNewPartQty(Number(e.target.value))} placeholder="Qty" className="w-1/2 bg-[#0B1220] border border-slate-800 rounded px-2 py-2 text-[#F8FAFC]" />
                  <input type="number" min={0} value={newPartPrice} onChange={(e) => setNewPartPrice(e.target.value)} placeholder="USD" className="w-1/2 bg-[#0B1220] border border-slate-800 rounded px-2 py-2 text-[#F8FAFC]" />
                </div>
              </div>
              <button type="submit" className="px-4 py-2 rounded bg-[#22C55E] text-[#0B1220] font-bold cursor-pointer">Save Part</button>
            </form>
          </div>

          {(spareSnap?.purchase_requests || []).length > 0 && (
            <div className="bg-[#0F192B] border border-slate-800 rounded-lg p-4 space-y-2 text-xs">
              <h3 className="text-sm font-bold text-[#F8FAFC]">Purchase Request Approval Queue</h3>
              {spareSnap.purchase_requests.map((pr: any) => (
                <div key={pr.request_id} className="bg-[#0B1220] border border-slate-800 rounded p-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-mono text-[#00C8E8] mr-2">{pr.request_id}</span>
                    <strong>{pr.quantity}× {pr.part_name}</strong> · Est. ${pr.estimated_total_usd ?? 'N/A'} · Status: <span className="font-mono text-[#F59E0B] uppercase">{pr.status}</span>
                  </div>
                  {isPrivileged && pr.status === 'requested' && (
                    <div className="flex gap-1.5">
                      <button onClick={() => void handlePrStatus(pr.request_id, 'approved')} className="px-2.5 py-1 rounded bg-[#22C55E] text-[#0B1220] font-bold cursor-pointer">Approve</button>
                      <button onClick={() => void handlePrStatus(pr.request_id, 'rejected')} className="px-2.5 py-1 rounded bg-[#EF4444]/20 border border-[#EF4444]/40 text-[#EF4444] cursor-pointer">Reject</button>
                    </div>
                  )}
                  {isPrivileged && pr.status === 'approved' && (
                    <button onClick={() => void handlePrStatus(pr.request_id, 'delivered')} className="px-2.5 py-1 rounded bg-[#00C8E8] text-[#0B1220] font-bold cursor-pointer">Mark Delivered (+Stock)</button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* MODULE 8: AI PRODUCTION OPTIMISATION & SMART SCHEDULING           */}
      {/* ================================================================= */}
      {mod === 'production_opt' && (
        <div className="space-y-5">
          <div className="bg-[#172437] border border-[#00C8E8]/30 rounded-lg p-3 text-xs text-[#CBD5E1]">
            <strong className="text-[#00C8E8]">Planning Estimate:</strong> {prodSnap?.data_notice}
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              { label: 'Planned / Day', value: prodSnap?.summary.planned_units_day ?? 0, color: 'text-[#00C8E8]' },
              { label: 'Actual (Est) / Day', value: prodSnap?.summary.actual_units_day ?? 0, color: 'text-[#22C55E]' },
              { label: 'Bottlenecks', value: prodSnap?.summary.bottleneck_count ?? 0, color: 'text-[#EF4444]' },
              { label: 'Avg Utilisation', value: `${prodSnap?.summary.avg_utilization_pct ?? 0}%`, color: 'text-[#F59E0B]' },
            ].map((k) => (
              <div key={k.label} className="bg-[#0F192B] border border-slate-800 rounded-lg p-3">
                <div className="text-[10px] font-mono uppercase text-[#64748B]">{k.label}</div>
                <div className={`text-xl font-bold font-mono mt-0.5 ${k.color}`}>{k.value}</div>
              </div>
            ))}
          </div>

          <div className="bg-[#0F192B] border border-slate-800 rounded-lg overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#0B1220] text-[#64748B] font-mono text-[10px] uppercase">
                <tr>
                  <th className="text-left px-3 py-2.5">Factory</th>
                  <th className="text-left px-3 py-2.5">Util. %</th>
                  <th className="text-left px-3 py-2.5">Avail. %</th>
                  <th className="text-left px-3 py-2.5">Planned</th>
                  <th className="text-left px-3 py-2.5">Actual</th>
                  <th className="text-left px-3 py-2.5">Variance</th>
                  <th className="text-left px-3 py-2.5">Cycle</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {(prodSnap?.factory_comparison || []).map((f: any) => (
                  <tr key={f.factory_id}>
                    <td className="px-3 py-2 font-semibold text-[#F8FAFC]">{f.name}</td>
                    <td className="px-3 py-2 font-mono text-[#00C8E8]">{f.utilization_pct}%</td>
                    <td className="px-3 py-2 font-mono text-[#22C55E]">{f.availability_pct}%</td>
                    <td className="px-3 py-2 font-mono">{f.planned_units_day}</td>
                    <td className="px-3 py-2 font-mono">{f.actual_units_day}</td>
                    <td className={`px-3 py-2 font-mono ${f.variance_pct < -15 ? 'text-[#EF4444]' : 'text-[#22C55E]'}`}>{f.variance_pct}%</td>
                    <td className="px-3 py-2 font-mono">{f.avg_cycle_sec}s</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <form onSubmit={handleCreateSchedule} className="bg-[#0F192B] border border-slate-800 rounded-lg p-4 space-y-3 text-xs">
              <h3 className="text-sm font-bold text-[#F8FAFC]">Simulate Alternative Smart Schedule</h3>
              <input required value={schName} onChange={(e) => setSchName(e.target.value)} placeholder="Schedule Name (e.g. Shift A Rebalance)" className="w-full bg-[#0B1220] border border-slate-800 rounded px-2.5 py-2 text-[#F8FAFC]" />
              <div className="grid grid-cols-2 gap-2">
                <select value={schShift} onChange={(e) => setSchShift(e.target.value)} className="bg-[#0B1220] border border-slate-800 rounded px-2.5 py-2 text-[#F8FAFC]">
                  {['Morning', 'Afternoon', 'Night', '24x7'].map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
                <input type="number" value={schTarget} onChange={(e) => setSchTarget(Number(e.target.value))} placeholder="Target Units" className="bg-[#0B1220] border border-slate-800 rounded px-2.5 py-2 text-[#F8FAFC]" />
                <input type="number" value={schMaintHrs} onChange={(e) => setSchMaintHrs(Number(e.target.value))} placeholder="Maint Window (hrs)" className="bg-[#0B1220] border border-slate-800 rounded px-2.5 py-2 text-[#F8FAFC]" />
                <input type="number" value={schWorkforce} onChange={(e) => setSchWorkforce(Number(e.target.value))} placeholder="Workforce" className="bg-[#0B1220] border border-slate-800 rounded px-2.5 py-2 text-[#F8FAFC]" />
              </div>
              <button type="submit" className="px-4 py-2 rounded bg-[#00C8E8] text-[#0B1220] font-bold cursor-pointer">Create Draft Schedule</button>
            </form>

            <div className="bg-[#0F192B] border border-slate-800 rounded-lg p-4 space-y-2 text-xs">
              <h3 className="text-sm font-bold text-[#F8FAFC]">Bottlenecks & Optimisation Recommendations</h3>
              {(prodSnap?.recommendations || []).map((r: string, i: number) => (
                <div key={i} className="bg-[#0B1220] border border-slate-800 rounded p-2.5 text-[#CBD5E1] flex gap-2">
                  <AlertTriangle className="w-4 h-4 text-[#F59E0B] shrink-0" /> <span>{r}</span>
                </div>
              ))}
              {(prodSnap?.schedules || []).map((s: any) => (
                <div key={s.schedule_id} className="bg-[#0B1220] border border-slate-800 rounded p-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-mono text-[#00C8E8] mr-1.5">{s.schedule_id}</span>
                    <strong>{s.name}</strong> ({s.projected_efficiency_pct}% eff · <span className="uppercase text-[#F59E0B]">{s.status}</span>)
                  </div>
                  {s.status === 'draft' && (
                    <div className="flex items-center gap-1.5">
                      <label className="text-[10px] flex items-center gap-1">
                        <input type="checkbox" checked={schValidateId === s.schedule_id} onChange={(e) => setSchValidateId(e.target.checked ? s.schedule_id : null)} />
                        Safety OK
                      </label>
                      <button
                        disabled={schValidateId !== s.schedule_id}
                        onClick={() => void handleApproveSchedule(s.schedule_id, true)}
                        className="px-2 py-1 rounded bg-[#22C55E] text-[#0B1220] font-bold text-[10px] disabled:opacity-40 cursor-pointer"
                      >
                        Approve & Publish
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* MODULE 9: GLOBAL INDUSTRIAL COMPLIANCE & SAFETY CENTRE            */}
      {/* ================================================================= */}
      {mod === 'compliance_safety' && (
        <div className="space-y-5">
          <div className="bg-[#172437] border border-[#22C55E]/30 rounded-lg p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="text-[#CBD5E1] max-w-3xl">
              <strong className="text-[#22C55E]">Legal Distinction:</strong> {compSnap?.legal_notice}
            </div>
            <a href={compExportUrl} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#22C55E] text-[#0B1220] font-bold shrink-0">
              <Download className="w-3.5 h-3.5" /> Export Audit Excel
            </a>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            {[
              { label: 'Total Records', value: compSnap?.summary.total_records ?? 0, color: 'text-[#00C8E8]' },
              { label: 'Verified & Signed', value: compSnap?.summary.verified_signed ?? 0, color: 'text-[#22C55E]' },
              { label: 'AI Suggestions Only', value: compSnap?.summary.ai_suggestions ?? 0, color: 'text-[#F59E0B]' },
              { label: 'Expiring ≤ 30d', value: compSnap?.summary.expiring_within_30d ?? 0, color: 'text-[#EF4444]' },
              { label: 'Open Findings', value: compSnap?.summary.unresolved_findings ?? 0, color: 'text-[#F59E0B]' },
            ].map((k) => (
              <div key={k.label} className="bg-[#0F192B] border border-slate-800 rounded-lg p-3">
                <div className="text-[10px] font-mono uppercase text-[#64748B]">{k.label}</div>
                <div className={`text-xl font-bold font-mono mt-0.5 ${k.color}`}>{k.value}</div>
              </div>
            ))}
          </div>

          <form onSubmit={handleAddCompliance} className="bg-[#0F192B] border border-slate-800 rounded-lg p-4 space-y-3 text-xs">
            <h3 className="text-sm font-bold text-[#F8FAFC]">Add Inspection, Certificate, SOP, or Risk Record</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
              <input required value={cmpTitle} onChange={(e) => setCmpTitle(e.target.value)} placeholder="Document Title" className="bg-[#0B1220] border border-slate-800 rounded px-2.5 py-2 text-[#F8FAFC]" />
              <select value={cmpType} onChange={(e) => setCmpType(e.target.value)} className="bg-[#0B1220] border border-slate-800 rounded px-2.5 py-2 text-[#F8FAFC]">
                {['inspection', 'certificate', 'safety_checklist', 'risk_assessment', 'corrective_action', 'sop', 'regulatory_doc'].map((t) => (
                  <option key={t} value={t}>{t.replace(/_/g, ' ')}</option>
                ))}
              </select>
              <input value={cmpStd} onChange={(e) => setCmpStd(e.target.value)} placeholder="Authority / Standard" className="bg-[#0B1220] border border-slate-800 rounded px-2.5 py-2 text-[#F8FAFC]" />
              <select value={cmpOrigin} onChange={(e) => setCmpOrigin(e.target.value)} className="bg-[#0B1220] border border-slate-800 rounded px-2.5 py-2 text-[#F8FAFC]">
                <option value="MANUAL_UPLOAD">Manual Upload (Pending Review)</option>
                <option value="AI_SUGGESTION">AI Draft Suggestion</option>
                <option value="SIGNED_VERIFIED_RECORD">Signed Verified (Eng/Admin)</option>
              </select>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input type="date" value={cmpExpiry} onChange={(e) => setCmpExpiry(e.target.value)} className="bg-[#0B1220] border border-slate-800 rounded px-2.5 py-2 text-[#F8FAFC]" />
              <input value={cmpFindings} onChange={(e) => setCmpFindings(e.target.value)} placeholder="Findings summary..." className="sm:col-span-2 bg-[#0B1220] border border-slate-800 rounded px-2.5 py-2 text-[#F8FAFC]" />
            </div>
            <button type="submit" className="px-4 py-2 rounded bg-[#00C8E8] text-[#0B1220] font-bold cursor-pointer">Save & AI-Classify Record</button>
          </form>

          <div className="bg-[#0F192B] border border-slate-800 rounded-lg overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#0B1220] text-[#64748B] font-mono text-[10px] uppercase">
                <tr>
                  <th className="text-left px-3 py-2.5">Record</th>
                  <th className="text-left px-3 py-2.5">Origin (Verified vs AI)</th>
                  <th className="text-left px-3 py-2.5">Standard / AI Class</th>
                  <th className="text-left px-3 py-2.5">Expiry</th>
                  <th className="text-left px-3 py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {(compSnap?.records || []).map((r: any) => (
                  <tr key={r.record_id}>
                    <td className="px-3 py-2">
                      <div className="font-mono text-[#00C8E8]">{r.record_id} · {r.factory_id}</div>
                      <div className="font-semibold text-[#F8FAFC]">{r.title}</div>
                    </td>
                    <td className="px-3 py-2">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-mono ${
                          r.document_origin === 'SIGNED_VERIFIED_RECORD'
                            ? 'bg-[#22C55E]/15 text-[#22C55E] border-[#22C55E]/40'
                            : r.document_origin === 'AI_SUGGESTION'
                              ? 'bg-[#F59E0B]/15 text-[#F59E0B] border-[#F59E0B]/40'
                              : 'bg-[#00C8E8]/15 text-[#00C8E8] border-[#00C8E8]/40'
                        }`}
                      >
                        {r.document_origin === 'SIGNED_VERIFIED_RECORD' ? <ShieldCheck className="w-3 h-3" /> : <CheckCircle2 className="w-3 h-3" />}
                        {r.document_origin}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-[#CBD5E1]">
                      {r.authority_or_standard}
                      <div className="text-[10px] font-mono text-[#64748B]">AI: {r.ai_classification}</div>
                    </td>
                    <td className="px-3 py-2 font-mono">{r.expiry_date || '—'}</td>
                    <td className="px-3 py-2 uppercase font-mono text-[10px] text-[#F59E0B]">{r.status}</td>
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
