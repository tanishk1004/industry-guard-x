import React, { useMemo, useState } from 'react';
import { Bot, CheckCircle2, Clock, Play, RotateCcw, SkipForward, XCircle } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { AgentExecutionRecord } from '../../types/app';

const TEN_AGENTS = [
  { id: 'AGT-01', name: 'Vision Inspection Agent', role: 'Surface Defect Detection', col: 0, row: 0 },
  { id: 'AGT-02', name: 'Acoustic Anomaly Agent', role: 'Audio Spectrogram & Centroid', col: 0, row: 1 },
  { id: 'AGT-03', name: 'Thermal Analysis Agent', role: 'Radiometric Thermal Matrix', col: 0, row: 2 },
  { id: 'AGT-04', name: 'Vibration Signal Agent', role: 'FFT Spectrum & BPFI/BPFO', col: 0, row: 3 },
  { id: 'AGT-05', name: 'Sensor Telemetry Agent', role: 'SCADA Multi-Channel Drift', col: 0, row: 4 },
  { id: 'AGT-06', name: 'Multimodal Fusion Agent', role: 'Cross-Modal Alignment & Contradictions', col: 1, row: 2 },
  { id: 'AGT-07', name: 'Root-Cause Diagnostic Agent', role: 'Competing Failure Hypotheses', col: 2, row: 2 },
  { id: 'AGT-08', name: 'Risk Assessment Agent', role: 'Criticality & Uncertainty Scoring', col: 3, row: 1.5 },
  { id: 'AGT-09', name: 'Maintenance Planning Agent', role: 'LOTO-Gated Work Order Draft', col: 3, row: 3 },
  { id: 'AGT-10', name: 'Verification & Learning Agent', role: 'Post-Maintenance Delta Check', col: 4, row: 2.2 },
];

export const AgentCommandWorkspace: React.FC = () => {
  const { data, selectedMachineId, setSelectedMachineId, apiFetch, refreshData, pushToast } = useApp();
  const [selectedInvId, setSelectedInvId] = useState<string>('');
  const [selectedAgentId, setSelectedAgentId] = useState<string>('AGT-06');
  const [busy, setBusy] = useState(false);

  const investigations = data?.investigations || [];
  const activeInv = useMemo(
    () => investigations.find((i) => i.investigation_id === selectedInvId) || investigations[0] || null,
    [investigations, selectedInvId]
  );

  const executionsForInv = useMemo(() => {
    if (!activeInv) return [];
    return (data?.agent_executions || []).filter((e) => e.investigation_id === activeInv.investigation_id);
  }, [data?.agent_executions, activeInv]);

  const messagesForInv = useMemo(() => {
    if (!activeInv) return [];
    return (data?.agent_messages || []).filter((m) => m.investigation_id === activeInv.investigation_id);
  }, [data?.agent_messages, activeInv]);

  const execByAgent = useMemo(() => {
    const map = new Map<string, AgentExecutionRecord>();
    executionsForInv.forEach((e) => map.set(e.agent_id, e));
    return map;
  }, [executionsForInv]);

  const selectedExec = execByAgent.get(selectedAgentId);
  const selectedAgentMeta = TEN_AGENTS.find((a) => a.id === selectedAgentId) || TEN_AGENTS[0];

  const runNewWorkflow = async () => {
    setBusy(true);
    try {
      const res = await apiFetch<{ investigation: { investigation_id: string } }>('/api/agents/investigate', {
        method: 'POST',
        body: JSON.stringify({
          machine_id: selectedMachineId,
          trigger_reason: 'Manual Re-Run from AI Agent Command Center',
          include_vibration: true,
          include_audio: true,
          include_sensor: true,
        }),
      });
      await refreshData();
      setSelectedInvId(res.investigation.investigation_id);
      pushToast('success', 'Workflow Executed', `10-Agent investigation ${res.investigation.investigation_id} completed.`);
    } catch (err) {
      pushToast('error', 'Agent Execution Error', err instanceof Error ? err.message : 'Sign in required.');
    } finally {
      setBusy(false);
    }
  };

  const statusBadge = (st?: string) => {
    switch (st) {
      case 'completed':
        return { text: 'COMPLETED', color: 'text-[#22C55E]', border: 'border-[#22C55E]/50' };
      case 'skipped_missing_modality':
        return { text: 'SKIPPED (MISSING MODALITY)', color: 'text-[#F59E0B]', border: 'border-[#F59E0B]/50' };
      case 'waiting_approval':
        return { text: 'WAITING HUMAN APPROVAL', color: 'text-[#00C8E8]', border: 'border-[#00C8E8]/50' };
      case 'failed':
        return { text: 'FAILED', color: 'text-[#EF4444]', border: 'border-[#EF4444]/50' };
      default:
        return { text: 'STANDBY', color: 'text-[#94A3B8]', border: 'border-slate-800' };
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-800/80 pb-4">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-wider text-[#00C8E8]">
            LangGraph-Style Multi-Agent StateGraph (10 Specialized Agents)
          </div>
          <h1 className="text-xl font-bold text-[#F8FAFC] mt-0.5">AI Agent Command Center</h1>
          <p className="text-xs text-[#94A3B8] mt-1">
            Inspect perception nodes (AGT-01..05), multimodal fusion & contradiction detection (AGT-06), root-cause reasoning (AGT-07..09), and verification (AGT-10).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={selectedMachineId}
            onChange={(e) => setSelectedMachineId(e.target.value)}
            className="bg-[#172437] border border-slate-700 rounded px-2.5 py-2 text-xs text-[#F8FAFC]"
          >
            {(data?.machines || []).map((m) => (
              <option key={m.machine_id} value={m.machine_id}>
                {m.machine_id} · {m.name}
              </option>
            ))}
          </select>

          <select
            value={activeInv?.investigation_id || ''}
            onChange={(e) => setSelectedInvId(e.target.value)}
            className="bg-[#172437] border border-slate-700 rounded px-2.5 py-2 text-xs text-[#F8FAFC]"
          >
            {investigations.length === 0 && <option value="">No runs yet</option>}
            {investigations.map((inv) => (
              <option key={inv.investigation_id} value={inv.investigation_id}>
                {inv.investigation_id} ({inv.machine_id})
              </option>
            ))}
          </select>

          <button
            onClick={runNewWorkflow}
            disabled={busy}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md bg-[#00C8E8] text-[#0B1220] text-xs font-semibold hover:bg-[#38BDF8] disabled:opacity-50 cursor-pointer"
          >
            {busy ? <RotateCcw className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
            {busy ? 'Running 10 Agents...' : 'Run 10-Agent Workflow'}
          </button>
        </div>
      </div>

      {/* Directed Workflow Graph Visualization */}
      <div className="bg-[#172437] border border-slate-800/80 rounded-lg p-4">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold text-[#F8FAFC]">10-Agent Collaboration Topology</h2>
          <span className="text-[11px] font-mono text-[#94A3B8]">
            {activeInv ? `Showing Run ${activeInv.investigation_id} · Machine ${activeInv.machine_id}` : 'Run an investigation or Bearing Demo to trace live edges'}
          </span>
        </div>

        <div className="bg-[#0B1220] border border-slate-800 rounded-lg p-4 overflow-x-auto">
          <div className="min-w-[820px] grid grid-cols-5 gap-4 items-center">
            {/* Col 0: Perception Agents */}
            <div className="space-y-2">
              {TEN_AGENTS.slice(0, 5).map((ag) => {
                const ex = execByAgent.get(ag.id);
                const st = statusBadge(ex?.status);
                const active = selectedAgentId === ag.id;
                return (
                  <button
                    key={ag.id}
                    onClick={() => setSelectedAgentId(ag.id)}
                    className={`w-full text-left p-2.5 rounded border bg-[#172437] transition cursor-pointer ${
                      active ? 'ring-1 ring-[#00C8E8] border-[#00C8E8]' : st.border
                    }`}
                  >
                    <div className="flex items-center justify-between text-[10px] font-mono">
                      <span className="text-[#00C8E8] font-bold">{ag.id}</span>
                      <span className={st.color}>{ex ? `${ex.duration_ms}ms` : 'IDLE'}</span>
                    </div>
                    <div className="text-xs font-semibold text-[#F8FAFC] mt-0.5 truncate">{ag.name}</div>
                    <div className={`text-[10px] font-mono mt-0.5 ${st.color}`}>{st.text}</div>
                  </button>
                );
              })}
            </div>

            {/* Col 1: Fusion */}
            <div className="flex flex-col items-center">
              {(() => {
                const ag = TEN_AGENTS[5];
                const ex = execByAgent.get(ag.id);
                const st = statusBadge(ex?.status);
                return (
                  <button
                    onClick={() => setSelectedAgentId(ag.id)}
                    className={`w-full text-left p-3 rounded border bg-[#172437] cursor-pointer ${
                      selectedAgentId === ag.id ? 'ring-1 ring-[#00C8E8] border-[#00C8E8]' : st.border
                    }`}
                  >
                    <div className="flex justify-between text-[10px] font-mono">
                      <span className="text-[#00C8E8] font-bold">{ag.id}</span>
                      <span className={st.color}>{ex ? `${ex.duration_ms}ms` : 'IDLE'}</span>
                    </div>
                    <div className="text-xs font-semibold text-[#F8FAFC] mt-1">{ag.name}</div>
                    <div className="text-[11px] text-[#94A3B8] mt-1">Aligns modalities & flags contradictions</div>
                  </button>
                );
              })()}
            </div>

            {/* Col 2: Root Cause */}
            <div>
              {(() => {
                const ag = TEN_AGENTS[6];
                const ex = execByAgent.get(ag.id);
                const st = statusBadge(ex?.status);
                return (
                  <button
                    onClick={() => setSelectedAgentId(ag.id)}
                    className={`w-full text-left p-3 rounded border bg-[#172437] cursor-pointer ${
                      selectedAgentId === ag.id ? 'ring-1 ring-[#00C8E8] border-[#00C8E8]' : st.border
                    }`}
                  >
                    <div className="flex justify-between text-[10px] font-mono">
                      <span className="text-[#00C8E8] font-bold">{ag.id}</span>
                      <span className={st.color}>{ex ? `${ex.duration_ms}ms` : 'IDLE'}</span>
                    </div>
                    <div className="text-xs font-semibold text-[#F8FAFC] mt-1">{ag.name}</div>
                    <div className="text-[11px] text-[#94A3B8] mt-1">Generates ranked competing hypotheses</div>
                  </button>
                );
              })()}
            </div>

            {/* Col 3: Risk + Planning */}
            <div className="space-y-4">
              {TEN_AGENTS.slice(7, 9).map((ag) => {
                const ex = execByAgent.get(ag.id);
                const st = statusBadge(ex?.status);
                return (
                  <button
                    key={ag.id}
                    onClick={() => setSelectedAgentId(ag.id)}
                    className={`w-full text-left p-3 rounded border bg-[#172437] cursor-pointer ${
                      selectedAgentId === ag.id ? 'ring-1 ring-[#00C8E8] border-[#00C8E8]' : st.border
                    }`}
                  >
                    <div className="flex justify-between text-[10px] font-mono">
                      <span className="text-[#00C8E8] font-bold">{ag.id}</span>
                      <span className={st.color}>{ex ? `${ex.duration_ms}ms` : 'IDLE'}</span>
                    </div>
                    <div className="text-xs font-semibold text-[#F8FAFC] mt-1">{ag.name}</div>
                    <div className={`text-[10px] font-mono mt-1 ${st.color}`}>{st.text}</div>
                  </button>
                );
              })}
            </div>

            {/* Col 4: Verification */}
            <div>
              {(() => {
                const ag = TEN_AGENTS[9];
                const ex = execByAgent.get(ag.id);
                const st = statusBadge(ex?.status);
                return (
                  <button
                    onClick={() => setSelectedAgentId(ag.id)}
                    className={`w-full text-left p-3 rounded border bg-[#172437] cursor-pointer ${
                      selectedAgentId === ag.id ? 'ring-1 ring-[#00C8E8] border-[#00C8E8]' : st.border
                    }`}
                  >
                    <div className="flex justify-between text-[10px] font-mono">
                      <span className="text-[#00C8E8] font-bold">{ag.id}</span>
                      <span className={st.color}>{ex ? `${ex.duration_ms}ms` : 'IDLE'}</span>
                    </div>
                    <div className="text-xs font-semibold text-[#F8FAFC] mt-1">{ag.name}</div>
                    <div className="text-[11px] text-[#94A3B8] mt-1">Triggered after Maintenance completion</div>
                  </button>
                );
              })()}
            </div>
          </div>
        </div>
      </div>

      {/* Inspector + Agent Message Bus Log */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-[#172437] border border-slate-800/80 rounded-lg p-4 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
            <div>
              <span className="font-mono text-xs text-[#00C8E8]">{selectedAgentMeta.id}</span>
              <h3 className="text-sm font-bold text-[#F8FAFC]">{selectedAgentMeta.name}</h3>
            </div>
            <Bot className="w-4 h-4 text-[#00C8E8]" />
          </div>

          {selectedExec ? (
            <div className="space-y-3 text-xs">
              <div className="flex flex-wrap gap-4 font-mono text-[11px]">
                <span className={statusBadge(selectedExec.status).color}>STATUS: {selectedExec.status}</span>
                <span className="text-[#94A3B8]">DURATION: {selectedExec.duration_ms} ms</span>
                <span className="text-[#94A3B8]">CONFIDENCE: {Math.round(selectedExec.finding.confidence * 100)}%</span>
              </div>
              <div className="bg-[#0B1220] border border-slate-800 rounded p-3">
                <div className="text-[10px] font-mono uppercase text-[#94A3B8]">Input Summary</div>
                <div className="text-[#F8FAFC] mt-1">{selectedExec.input_summary}</div>
              </div>
              <div className="bg-[#0B1220] border border-slate-800 rounded p-3">
                <div className="text-[10px] font-mono uppercase text-[#94A3B8]">Output & Findings</div>
                <div className="text-[#F8FAFC] mt-1">{selectedExec.finding.findings_summary}</div>
                <div className="text-[11px] font-mono text-[#00C8E8] mt-2">
                  Component: {selectedExec.finding.component_id || 'Unmapped'} · Mesh: {selectedExec.finding.mesh_identifier || 'None'} · Evidence:{' '}
                  {selectedExec.finding.evidence_ids.join(', ') || 'None'}
                </div>
              </div>
            </div>
          ) : (
            <div className="text-xs text-[#94A3B8] py-8 text-center">
              No execution trace selected for {selectedAgentMeta.id}. Click &quot;Run 10-Agent Workflow&quot; above.
            </div>
          )}
        </div>

        <div className="bg-[#172437] border border-slate-800/80 rounded-lg p-4 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
            <h3 className="text-sm font-bold text-[#F8FAFC]">Inter-Agent Message Bus & Timeline</h3>
            <Clock className="w-4 h-4 text-[#00C8E8]" />
          </div>
          <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
            {messagesForInv.map((msg) => (
              <div key={msg.message_id} className="bg-[#0B1220] border border-slate-800 rounded p-2.5 text-xs">
                <div className="flex items-center justify-between font-mono text-[10px]">
                  <span className="text-[#00C8E8]">
                    {msg.from_agent_id} → {msg.to_agent_id} ({msg.message_type})
                  </span>
                  <span className="text-[#64748B]">{new Date(msg.timestamp).toLocaleTimeString()}</span>
                </div>
                <div className="text-[#F8FAFC] mt-1">{msg.summary}</div>
              </div>
            ))}
            {messagesForInv.length === 0 && (
              <div className="text-xs text-[#94A3B8] py-8 text-center">No inter-agent messages recorded for this selection.</div>
            )}
          </div>
          {executionsForInv.length > 0 && (
            <div className="flex flex-wrap gap-3 pt-2 border-t border-slate-800 text-[11px] text-[#94A3B8]">
              <span className="inline-flex items-center gap-1 text-[#22C55E]">
                <CheckCircle2 className="w-3.5 h-3.5" /> {executionsForInv.filter((e) => e.status === 'completed').length} completed
              </span>
              <span className="inline-flex items-center gap-1 text-[#F59E0B]">
                <SkipForward className="w-3.5 h-3.5" /> {executionsForInv.filter((e) => e.status === 'skipped_missing_modality').length} skipped
              </span>
              <span className="inline-flex items-center gap-1 text-[#EF4444]">
                <XCircle className="w-3.5 h-3.5" /> {executionsForInv.filter((e) => e.status === 'failed').length} failed
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
