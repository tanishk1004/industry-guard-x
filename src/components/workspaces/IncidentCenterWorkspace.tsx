import React, { useMemo, useState } from 'react';
import { AlertTriangle, Check, FileText, Layers, MessageSquarePlus, ShieldAlert, UserCheck, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export const IncidentCenterWorkspace: React.FC = () => {
  const { data, apiFetch, refreshData, pushToast, setSelectedMachineId, setWorkspace } = useApp();
  const [selectedIncId, setSelectedIncId] = useState<string>('');
  const [noteText, setNoteText] = useState('');
  const [assignee, setAssignee] = useState('A. Sharma (Lead Reliability Engineer)');

  const incidents = data?.incidents || [];
  const activeIncident = useMemo(
    () => incidents.find((i) => i.incident_id === selectedIncId) || incidents[0] || null,
    [incidents, selectedIncId]
  );

  const investigation = useMemo(
    () => (data?.investigations || []).find((inv) => inv.incident_id === activeIncident?.incident_id) || null,
    [data?.investigations, activeIncident?.incident_id]
  );

  const evidenceList = useMemo(
    () => (data?.evidence_records || []).filter((e) => e.incident_id === activeIncident?.incident_id),
    [data?.evidence_records, activeIncident?.incident_id]
  );

  const handleAction = async (endpoint: string, body: Record<string, unknown>, label: string) => {
    if (!activeIncident) return;
    try {
      await apiFetch(`/api/incidents/${activeIncident.incident_id}/${endpoint}`, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      await refreshData();
      pushToast('success', label, `Updated ${activeIncident.incident_id}.`);
    } catch (err) {
      pushToast('error', 'Action Failed', err instanceof Error ? err.message : 'Sign in required.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-4">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-wider text-[#00C8E8]">
            Collaborative Root-Cause &amp; Human-Approval Gate
          </div>
          <h1 className="text-xl font-bold text-[#F8FAFC] mt-0.5">Incident Investigation Center</h1>
        </div>
        <a
          href="/api/export/excel-12-sheets"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#22C55E] text-[#0B1220] text-xs font-semibold hover:opacity-90"
        >
          <FileText className="w-3.5 h-3.5" /> Export 12-Sheet XLSX
        </a>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Left: Incident Queue */}
        <div className="bg-[#172437] border border-slate-800/80 rounded-lg p-4 space-y-2.5 max-h-[680px] overflow-y-auto">
          <h2 className="text-xs font-mono uppercase text-[#94A3B8]">Persisted Incidents ({incidents.length})</h2>
          {incidents.map((inc) => (
            <button
              key={inc.incident_id}
              onClick={() => setSelectedIncId(inc.incident_id)}
              className={`w-full text-left p-3 rounded border transition cursor-pointer ${
                activeIncident?.incident_id === inc.incident_id
                  ? 'bg-[#00C8E8]/10 border-[#00C8E8]'
                  : 'bg-[#0B1220] border-slate-800 hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between text-[11px] font-mono">
                <span className="text-[#00C8E8]">{inc.incident_id}</span>
                <span className={inc.severity === 'critical' ? 'text-[#EF4444]' : inc.severity === 'high' ? 'text-[#F59E0B]' : 'text-[#22C55E]'}>
                  {inc.severity.toUpperCase()} · RISK {inc.risk_score}
                </span>
              </div>
              <div className="text-xs font-semibold text-[#F8FAFC] mt-1">{inc.title}</div>
              <div className="text-[11px] text-[#94A3B8] mt-1">
                {inc.machine_id} · Status: {inc.status} {inc.simulation_flag ? '· Simulated' : ''}
              </div>
            </button>
          ))}
          {incidents.length === 0 && (
            <div className="text-xs text-[#94A3B8] py-8 text-center">No incidents recorded yet. Trigger a Multimodal Investigation or Bearing Demo.</div>
          )}
        </div>

        {/* Right: Detailed Evidence & Competing Hypotheses */}
        <div className="lg:col-span-2 space-y-4">
          {activeIncident ? (
            <div className="bg-[#172437] border border-slate-800/80 rounded-lg p-5 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-4">
                <div>
                  <div className="flex items-center gap-2 text-xs font-mono text-[#00C8E8]">
                    <span>{activeIncident.incident_id}</span>
                    <span className="text-slate-600">·</span>
                    <span>Machine {activeIncident.machine_id}</span>
                    <span className="text-slate-600">·</span>
                    <span className="text-[#F59E0B]">{activeIncident.simulation_flag ? 'simulation_flag=true' : activeIncident.data_origin}</span>
                  </div>
                  <h2 className="text-lg font-bold text-[#F8FAFC] mt-1">{activeIncident.title}</h2>
                  <p className="text-xs text-[#94A3B8] mt-1">
                    Modalities: {activeIncident.modalities_involved.join(', ') || 'None'} · Assigned: {activeIncident.assigned_to || 'Unassigned'} · Status:{' '}
                    <span className="text-[#F8FAFC] font-mono">{activeIncident.status}</span>
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => {
                      setSelectedMachineId(activeIncident.machine_id);
                      setWorkspace('failure_xray');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#0B1220] border border-[#00C8E8]/60 text-xs text-[#00C8E8] cursor-pointer"
                  >
                    <Layers className="w-3.5 h-3.5" /> 3D Failure X-Ray
                  </button>
                  <button
                    onClick={() => handleAction('approve', {}, 'Recommendation Approved')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#22C55E] text-[#0B1220] text-xs font-semibold cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" /> Approve Plan
                  </button>
                  <button
                    onClick={() => handleAction('reject', {}, 'Recommendation Rejected')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#0B1220] border border-slate-700 text-xs text-[#F8FAFC] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" /> Reject
                  </button>
                  <button
                    onClick={() => handleAction('escalate', {}, 'Incident Escalated')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#EF4444]/20 border border-[#EF4444] text-xs text-[#EF4444] cursor-pointer"
                  >
                    <ShieldAlert className="w-3.5 h-3.5" /> Escalate
                  </button>
                  <button
                    onClick={() => handleAction('acknowledge', {}, 'Alert Acknowledged')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#0B1220] border border-[#F59E0B]/60 text-xs text-[#F59E0B] cursor-pointer"
                  >
                    {activeIncident.acknowledged_by ? 'Acknowledged' : 'Acknowledge Alert'}
                  </button>
                </div>
              </div>

              {/* 7-Stage Industrial Incident Workflow */}
              <div className="bg-[#0B1220] border border-slate-800 rounded p-3 space-y-2">
                <div className="flex items-center justify-between text-[10px] font-mono uppercase text-[#94A3B8]">
                  <span>7-Stage Workflow Lifecycle</span>
                  <span className="text-[#00C8E8]">{activeIncident.workflow_stage || activeIncident.status.toUpperCase()}</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {([
                    'DETECTED',
                    'INVESTIGATING',
                    'ASSIGNED',
                    'REPAIR IN PROGRESS',
                    'REPAIR COMPLETED',
                    'VERIFICATION',
                    'CLOSED',
                  ] as const).map((stage) => {
                    const isCurrent = (activeIncident.workflow_stage || '').toUpperCase() === stage;
                    return (
                      <button
                        key={stage}
                        onClick={() => handleAction('workflow', { stage }, `Stage: ${stage}`)}
                        className={`px-2 py-1 rounded text-[10px] font-mono border cursor-pointer transition ${
                          isCurrent
                            ? 'bg-[#00C8E8] text-[#0B1220] border-[#00C8E8] font-bold'
                            : 'bg-[#172437] text-[#CBD5E1] border-slate-700 hover:border-[#00C8E8]'
                        }`}
                      >
                        {stage}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Fusion Summary & Contradictions / Missing Modalities */}
              {investigation && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div className="bg-[#0B1220] border border-slate-800 rounded p-3 space-y-1">
                    <div className="font-mono text-[11px] uppercase text-[#00C8E8]">Multimodal Fusion (AGT-06)</div>
                    <div className="text-[#F8FAFC] leading-relaxed">{investigation.fusion_summary}</div>
                    {investigation.contradictions.length > 0 && (
                      <div className="text-[#F59E0B] mt-1">
                        Contradictions: {investigation.contradictions.join(' | ')}
                      </div>
                    )}
                  </div>
                  <div className="bg-[#0B1220] border border-slate-800 rounded p-3 space-y-1">
                    <div className="font-mono text-[11px] uppercase text-[#F59E0B]">Risk & Missing Evidence</div>
                    <div className="text-[#F8FAFC]">
                      Risk Score: <span className="font-mono font-bold">{investigation.risk_assessment?.risk_score ?? activeIncident.risk_score}/100</span> · Uncertainty:{' '}
                      {Math.round((investigation.risk_assessment?.uncertainty ?? 0.2) * 100)}%
                    </div>
                    <div className="text-[#94A3B8]">
                      Missing modalities (not fabricated): {investigation.modalities_missing.join(', ') || 'None'}
                    </div>
                  </div>
                </div>
              )}

              {/* Ranked Competing Root-Cause Hypotheses */}
              <div className="space-y-2.5">
                <h3 className="text-xs font-mono uppercase text-[#94A3B8]">Competing Root-Cause Hypotheses (AGT-07)</h3>
                {(investigation?.hypotheses || []).map((hyp) => (
                  <div key={hyp.hypothesis_id} className="bg-[#0B1220] border border-slate-800 rounded p-3 text-xs space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#F8FAFC]">
                        #{hyp.rank} · {hyp.fault_title}
                      </span>
                      <span className="font-mono text-[#00C8E8]">
                        Confidence {Math.round(hyp.confidence * 100)}% (±{Math.round(hyp.uncertainty * 100)}%)
                      </span>
                    </div>
                    <p className="text-[#CBD5E1]">{hyp.description}</p>
                    <div className="flex flex-wrap gap-4 text-[11px] font-mono pt-1">
                      <span className="text-[#22C55E]">Supporting: {hyp.supporting_evidence.join(', ') || 'None'}</span>
                      <span className="text-[#EF4444]">Contradictory: {hyp.contradictory_evidence.join(', ') || 'None'}</span>
                      <span className="text-[#F59E0B]">Missing: {hyp.missing_evidence.join(', ') || 'None'}</span>
                    </div>
                    <div className="text-[11px] text-[#94A3B8]">Verification Step: {hyp.recommended_verification}</div>
                  </div>
                ))}
              </div>

              {/* Linked Evidence Records */}
              <div className="space-y-2">
                <h3 className="text-xs font-mono uppercase text-[#94A3B8]">Verified Evidence Records ({evidenceList.length})</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {evidenceList.map((ev) => (
                    <div key={ev.evidence_id} className="bg-[#0B1220] border border-slate-800 rounded p-2.5 text-xs">
                      <div className="flex justify-between font-mono text-[10px] text-[#00C8E8]">
                        <span>{ev.evidence_id} · {ev.modality.toUpperCase()}</span>
                        <span>{ev.observed_or_predicted.toUpperCase()}</span>
                      </div>
                      <div className="text-[#F8FAFC] mt-1">{ev.summary}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Assign & Add Notes */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-slate-800">
                <div className="flex gap-2">
                  <input
                    value={assignee}
                    onChange={(e) => setAssignee(e.target.value)}
                    className="flex-1 bg-[#0B1220] border border-slate-800 rounded px-2.5 py-1.5 text-xs text-[#F8FAFC]"
                  />
                  <button
                    onClick={() => handleAction('assign', { assignee }, 'Investigator Assigned')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-[#0B1220] border border-slate-700 text-xs text-[#F8FAFC] cursor-pointer"
                  >
                    <UserCheck className="w-3.5 h-3.5" /> Assign
                  </button>
                </div>

                <div className="flex gap-2">
                  <input
                    value={noteText}
                    onChange={(e) => setNoteText(e.target.value)}
                    placeholder="Add engineering investigation note..."
                    className="flex-1 bg-[#0B1220] border border-slate-800 rounded px-2.5 py-1.5 text-xs text-[#F8FAFC]"
                  />
                  <button
                    onClick={() => {
                      handleAction('notes', { text: noteText }, 'Note Saved');
                      setNoteText('');
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-[#00C8E8] text-[#0B1220] text-xs font-semibold cursor-pointer"
                  >
                    <MessageSquarePlus className="w-3.5 h-3.5" /> Add Note
                  </button>
                </div>
              </div>

              {activeIncident.notes.length > 0 && (
                <div className="space-y-1.5">
                  {activeIncident.notes.map((n) => (
                    <div key={n.note_id} className="text-xs bg-[#0B1220] border border-slate-800 rounded p-2 text-[#CBD5E1]">
                      <span className="font-semibold text-[#00C8E8]">{n.author}:</span> {n.text}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="bg-[#172437] border border-slate-800/80 rounded-lg p-12 text-center text-xs text-[#94A3B8]">
              <AlertTriangle className="w-6 h-6 text-[#F59E0B] mx-auto mb-2" />
              Select an incident from the queue or run the Bearing Fault Demo to populate diagnostic evidence.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
