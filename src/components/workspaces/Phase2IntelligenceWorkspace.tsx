import React, { useEffect, useState } from 'react';
import {
  Activity,
  BookOpen,
  Bot,
  Box,
  Clock,
  FlaskConical,
  Layers,
  Mic,
  Play,
  Send,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';

interface AutonomousInsight {
  machine_id: string;
  name: string;
  machine_type: string;
  model_key: string;
  health_score: number;
  efficiency_pct: number;
  degradation_slope_vib: number;
  operational_state: string;
  anomaly_count: number;
  anomalies: string[];
  degraded_components: string[];
  last_maintenance: string;
  recommendation: string;
  data_provenance: string;
  model_specialization: string;
}

interface GeneratedScenario {
  scenario_id: string;
  index: number;
  component_id: string;
  component_name: string;
  fault_type: string;
  category: string;
  pattern: string;
  severity: 'low' | 'moderate' | 'high' | 'critical';
  fault_description: string;
  simulated_sensor_signature: { temperature_c: number; vibration_mms: number; oil_level_pct: number; primary_channels: string[] };
  expected_behaviour: string;
  expected_diagnostic_outcome: string;
  testing_procedure: string;
}

interface PredictionTimelineData {
  machine_id: string;
  data_support_status: string;
  disclaimer: string;
  components: Array<{
    component_id: string;
    component_name: string;
    current_status: string;
    historical_samples_available: number;
    rul_supported: boolean;
    rul_range_hours: string | null;
    rul_note: string;
    projections: Array<{
      horizon_id: string;
      label: string;
      projected_risk_low: number;
      projected_risk_mid: number;
      projected_risk_high: number;
      uncertainty_pct: number;
      recommended_action: string;
    }>;
  }>;
}

interface KnowledgeAnswer {
  question: string;
  machine_id: string;
  verified_documentation_facts: string;
  ai_generated_interpretation: string;
  cited_sources: Array<{ source_id: string; title: string; type: string }>;
}

export const Phase2IntelligenceWorkspace: React.FC = () => {
  const { data, selectedMachineId, setSelectedMachineId, setWorkspace, apiFetch, refreshData, pushToast } = useApp();
  const [tab, setTab] = useState<'autonomous' | 'deepscan' | 'generator' | 'timeline' | 'copilot' | 'knowledge'>('autonomous');

  const machines = data?.machines || [];
  const machine = machines.find((m) => m.machine_id === selectedMachineId) || machines[0];

  const [insights, setInsights] = useState<AutonomousInsight[]>([]);
  const [genCount, setGenCount] = useState(50);
  const [scenarios, setScenarios] = useState<GeneratedScenario[]>([]);
  const [genBusy, setGenBusy] = useState(false);
  const [timeline, setTimeline] = useState<PredictionTimelineData | null>(null);

  // Module 5: Copilot Command Bar
  const [cmdInput, setCmdInput] = useState('');
  const [cmdLog, setCmdLog] = useState<Array<{ cmd: string; response: string; requiresConfirm?: boolean; action?: () => void }>>([]);
  const [pendingConfirm, setPendingConfirm] = useState<{ label: string; run: () => void } | null>(null);

  // Module 15: Knowledge Centre
  const [kbQuery, setKbQuery] = useState('What causes overheating in this machine?');
  const [kbAnswer, setKbAnswer] = useState<KnowledgeAnswer | null>(null);
  const [kbBusy, setKbBusy] = useState(false);

  useEffect(() => {
    void apiFetch<{ insights: AutonomousInsight[] }>('/api/phase2/autonomous-intelligence')
      .then((res) => setInsights(res.insights))
      .catch(() => {});
  }, [apiFetch, data?.machines?.length]);

  useEffect(() => {
    if (!machine || tab !== 'timeline') return;
    void apiFetch<PredictionTimelineData>(`/api/phase2/prediction-timeline/${machine.machine_id}`)
      .then(setTimeline)
      .catch(() => {});
  }, [apiFetch, machine, tab]);

  if (!machine) return null;

  const handleGenerate = async () => {
    setGenBusy(true);
    try {
      const res = await apiFetch<{ scenarios: GeneratedScenario[] }>('/api/phase2/fault-generator', {
        method: 'POST',
        body: JSON.stringify({ machine_id: machine.machine_id, count: genCount }),
      });
      setScenarios(res.scenarios);
      pushToast('success', 'Fault Scenarios Generated', `${res.scenarios.length} machine-specific virtual scenarios ready.`);
    } catch (err) {
      pushToast('error', 'Generation Failed', err instanceof Error ? err.message : 'Sign in required.');
    } finally {
      setGenBusy(false);
    }
  };

  const executeScenario = async (sc: GeneratedScenario) => {
    try {
      const res = await apiFetch<{ injection: { independent_detection: { detected_faults: Array<{ fault_signature: string }>; detection_latency_ms: number } } }>(
        '/api/fault-studio/inject',
        {
          method: 'POST',
          body: JSON.stringify({
            machine_id: machine.machine_id,
            mode: 'single',
            faults: [{ fault_type: sc.fault_type, component_id: sc.component_id, severity: sc.severity }],
            duration_minutes: 30,
          }),
        }
      );
      await refreshData();
      pushToast(
        'warning',
        `Executed ${sc.scenario_id}`,
        `Blinded AI detected: ${res.injection.independent_detection.detected_faults.map((d) => d.fault_signature).join(', ') || 'none'} (${res.injection.independent_detection.detection_latency_ms} ms)`
      );
    } catch (err) {
      pushToast('error', 'Execution Failed', err instanceof Error ? err.message : 'Sign in required.');
    }
  };

  const runCopilotCommand = async (raw: string) => {
    const q = raw.trim().toLowerCase();
    if (!q) return;
    setCmdInput('');
    if (q.includes('internal') || q.includes('open') || q.includes('disassembl') || q.includes('motor')) {
      setCmdLog((prev) => [{ cmd: raw, response: `Navigating to DeepScan 3D Digital Twin for ${machine.machine_id} so you can open virtual covers and inspect internal assemblies.` }, ...prev]);
      setWorkspace('digital_twin');
    } else if (q.includes('bearing') || q.includes('highlight')) {
      setCmdLog((prev) => [{ cmd: raw, response: `Opening AI Failure X-Ray Mode for ${machine.machine_id} to highlight bearings and active fault overlays.` }, ...prev]);
      setWorkspace('failure_xray');
    } else if (q.includes('sensor')) {
      setCmdLog((prev) => [{ cmd: raw, response: `Displaying ${machine.sensors.length} configured sensors in Live Sensor Monitoring.` }, ...prev]);
      setWorkspace('sensor_monitoring');
    } else if (q.includes('lubric') || q.includes('oil')) {
      setCmdLog((prev) => [{ cmd: raw, response: `${machine.machine_id} oil level reads ${machine.oil_level_pct ?? 'N/A'}% (pressure ${machine.oil_pressure_bar ?? 'N/A'} bar). Provenance: ${machine.simulation_flag ? 'SIMULATED' : 'CONNECTED_LIVE'}.` }, ...prev]);
    } else if (q.includes('fault') || q.includes('simul')) {
      setPendingConfirm({
        label: `Open Fault Studio & generate virtual test scenarios for ${machine.machine_id}?`,
        run: () => {
          setPendingConfirm(null);
          setWorkspace('fault_studio');
        },
      });
      setCmdLog((prev) => [{ cmd: raw, response: 'Confirmation requested before opening virtual fault simulation controls.', requiresConfirm: true }, ...prev]);
    } else if (q.includes('compare')) {
      setCmdLog((prev) => [{ cmd: raw, response: 'Opening Universal Machine Comparison Engine.' }, ...prev]);
      setWorkspace('phase2_ops');
    } else if (q.includes('maintenance') || q.includes('history')) {
      setCmdLog((prev) => [{ cmd: raw, response: 'Opening Maintenance Management & History.' }, ...prev]);
      setWorkspace('maintenance');
    } else if (q.includes('report')) {
      setCmdLog((prev) => [{ cmd: raw, response: 'Opening Reports & Analytics.' }, ...prev]);
      setWorkspace('reports');
    } else {
      try {
        const res = await apiFetch<{ answer: string }>('/api/copilot/ask', {
          method: 'POST',
          body: JSON.stringify({ question: raw, machine_id: machine.machine_id }),
        });
        setCmdLog((prev) => [{ cmd: raw, response: res.answer }, ...prev]);
      } catch {
        setCmdLog((prev) => [{ cmd: raw, response: `Context captured for ${machine.machine_id} (${machine.health_score}% health, ${machine.operational_state}). Use tabs or /copilot for deep analysis.` }, ...prev]);
      }
    }
  };

  const askKnowledge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!kbQuery.trim()) return;
    setKbBusy(true);
    try {
      const res = await apiFetch<KnowledgeAnswer>('/api/phase2/knowledge-query', {
        method: 'POST',
        body: JSON.stringify({ question: kbQuery.trim(), machine_id: machine.machine_id }),
      });
      setKbAnswer(res);
    } catch (err) {
      pushToast('error', 'Query Failed', err instanceof Error ? err.message : 'Unable to query knowledge base.');
    } finally {
      setKbBusy(false);
    }
  };

  const startVoiceCmd = () => {
    const SR = (window as unknown as { SpeechRecognition?: new () => { lang: string; onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void; start: () => void }; webkitSpeechRecognition?: new () => { lang: string; onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void; start: () => void } }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => { lang: string; onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void; start: () => void } }).webkitSpeechRecognition;
    if (!SR) {
      pushToast('warning', 'Voice Unavailable', 'Browser Speech Recognition not supported; type your command instead.');
      return;
    }
    const rec = new SR();
    rec.lang = 'en-US';
    rec.onresult = (ev) => {
      const transcript = ev.results?.[0]?.[0]?.transcript;
      if (transcript) void runCopilotCommand(transcript);
    };
    rec.start();
    pushToast('info', 'Listening...', 'Speak a command like "Open machine", "Show sensors", or "Highlight bearing".');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-800/80 pb-4">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-wider text-[#00C8E8]">
            Phase 2 Additive Upgrade · Modules 1–5 & 15 · Non-Destructive Integration
          </div>
          <h1 className="text-xl font-bold text-[#F8FAFC] mt-0.5">Phase 2 AI Intelligence Suite</h1>
          <p className="text-xs text-[#94A3B8] mt-1">
            Machine-specific autonomous monitoring, DeepScan X-Ray disassembly, 50-scenario fault generator, predictive timelines, context-aware copilot, and source-cited engineering knowledge.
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
          { id: 'autonomous', label: '1. Autonomous AI', Icon: Activity },
          { id: 'deepscan', label: '2. DeepScan X-Ray', Icon: Layers },
          { id: 'generator', label: '3. Fault Generator (50)', Icon: FlaskConical },
          { id: 'timeline', label: '4. Prediction Timeline', Icon: Clock },
          { id: 'copilot', label: '5. AI Copilot', Icon: Bot },
          { id: 'knowledge', label: '15. Knowledge Centre', Icon: BookOpen },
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

      {/* MODULE 1: AUTONOMOUS INTELLIGENCE */}
      {tab === 'autonomous' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 text-xs">
          {insights.map((ins) => (
            <div key={ins.machine_id} className="bg-[#172437] border border-slate-800 rounded-lg p-3.5 space-y-2">
              <div className="flex items-center justify-between font-mono text-[10px]">
                <span className="text-[#00C8E8] font-bold">{ins.machine_id} · {ins.model_specialization}</span>
                <span className={ins.data_provenance === 'CONNECTED_LIVE' ? 'text-[#22C55E]' : 'text-[#F59E0B]'}>{ins.data_provenance}</span>
              </div>
              <div className="font-bold text-[#F8FAFC]">{ins.name}</div>
              <div className="grid grid-cols-3 gap-2 font-mono text-[10px] bg-[#0B1220] border border-slate-800 rounded p-2">
                <div><div className="text-[#64748B]">HEALTH</div><div className="text-[#F8FAFC] font-bold">{ins.health_score}%</div></div>
                <div><div className="text-[#64748B]">EFFICIENCY</div><div className="text-[#22C55E] font-bold">{ins.efficiency_pct}%</div></div>
                <div><div className="text-[#64748B]">ANOMALIES</div><div className={ins.anomaly_count > 0 ? 'text-[#EF4444] font-bold' : 'text-[#22C55E] font-bold'}>{ins.anomaly_count}</div></div>
              </div>
              {ins.anomalies.length > 0 && (
                <div className="text-[11px] text-[#F59E0B]">{ins.anomalies.join(' · ')}</div>
              )}
              <div className="text-[11px] text-[#94A3B8]">{ins.recommendation}</div>
            </div>
          ))}
        </div>
      )}

      {/* MODULE 2: DEEPSCAN X-RAY LAUNCHER (Reuses existing DigitalTwinExplorerWorkspace!) */}
      {tab === 'deepscan' && (
        <div className="bg-[#172437] border border-slate-800 rounded-lg p-6 space-y-4 text-xs">
          <h2 className="text-base font-bold text-[#F8FAFC] flex items-center gap-2">
            <Layers className="w-5 h-5 text-[#00C8E8]" /> AI DeepScan X-Ray — Full Machine Disassembly ({machine.machine_id})
          </h2>
          <p className="text-[#94A3B8]">
            DeepScan integrates directly with your existing 3D Digital Twin Explorer (preserving zero duplication). Launch directly into any inspection mode with 12-layer toggles, virtual cover removal, electrical/mechanical/hydraulic filtering, isolation, healthy-vs-current comparison, virtual replace/remove, and AR/VR sync.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              { title: 'Assembly & Transparent', desc: 'Inspect exterior & translucent shells', ws: 'digital_twin' as const },
              { title: 'Exploded Disassembly', desc: 'Separate nested subassemblies', ws: 'explorer_3d' as const },
              { title: 'X-Ray & Fault Cutaway', desc: 'Highlight internal fault meshes', ws: 'failure_xray' as const },
              { title: 'AR / VR Live Sync', desc: 'Sync overlays to field XR view', ws: 'ar_inspection' as const },
            ].map((card) => (
              <button
                key={card.title}
                onClick={() => setWorkspace(card.ws)}
                className="text-left bg-[#0B1220] border border-slate-700 hover:border-[#00C8E8] rounded-lg p-4 space-y-1 cursor-pointer"
              >
                <div className="font-bold text-[#F8FAFC] flex items-center gap-1.5">
                  <Box className="w-4 h-4 text-[#00C8E8]" /> {card.title}
                </div>
                <div className="text-[11px] text-[#94A3B8]">{card.desc}</div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* MODULE 3: AI 50-SCENARIO FAULT GENERATOR */}
      {tab === 'generator' && (
        <div className="space-y-4 text-xs">
          <div className="bg-[#172437] border border-slate-800 rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-[#F8FAFC]">AI Fault Creation Generator</h2>
              <p className="text-[#94A3B8]">
                Generate machine-specific fault test scenarios and execute any scenario inside the existing virtual Fault Studio with blinded independent AI detection.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <select value={genCount} onChange={(e) => setGenCount(Number(e.target.value))} className="bg-[#0B1220] border border-slate-700 rounded px-2.5 py-1.5 text-[#F8FAFC]">
                <option value={10}>10 Scenarios</option>
                <option value={25}>25 Scenarios</option>
                <option value={50}>50 Scenarios</option>
              </select>
              <button
                onClick={handleGenerate}
                disabled={genBusy}
                className="px-4 py-1.5 rounded bg-[#00C8E8] text-[#0B1220] font-bold cursor-pointer inline-flex items-center gap-1.5"
              >
                <Sparkles className="w-3.5 h-3.5" /> {genBusy ? 'Generating...' : `Generate ${genCount} Scenarios`}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-3 max-h-[560px] overflow-y-auto pr-1">
            {scenarios.map((sc) => (
              <div key={sc.scenario_id} className="bg-[#172437] border border-slate-800 rounded-lg p-3 space-y-1.5">
                <div className="flex items-center justify-between font-mono text-[10px]">
                  <span className="text-[#00C8E8]">{sc.scenario_id} · {sc.category.toUpperCase()} · {sc.pattern}</span>
                  <span className={sc.severity === 'critical' ? 'text-[#EF4444]' : sc.severity === 'high' ? 'text-[#F59E0B]' : 'text-[#22C55E]'}>{sc.severity.toUpperCase()}</span>
                </div>
                <div className="font-bold text-[#F8FAFC]">{sc.fault_type.replace(/_/g, ' ')} → {sc.component_name}</div>
                <div className="text-[11px] text-[#94A3B8]">{sc.fault_description}</div>
                <div className="text-[10px] font-mono text-[#CBD5E1]">
                  Est. Sig: {sc.simulated_sensor_signature.temperature_c}°C · {sc.simulated_sensor_signature.vibration_mms} mm/s · Oil {sc.simulated_sensor_signature.oil_level_pct}%
                </div>
                <button
                  onClick={() => executeScenario(sc)}
                  className="px-2.5 py-1 rounded bg-[#0B1220] border border-[#00C8E8]/50 text-[#00C8E8] hover:bg-[#00C8E8]/15 cursor-pointer inline-flex items-center gap-1 text-[11px]"
                >
                  <Play className="w-3 h-3" /> Execute in Virtual Fault Studio
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* MODULE 4: PREDICTION TIMELINE */}
      {tab === 'timeline' && (
        <div className="space-y-3 text-xs">
          {timeline && (
            <div className="bg-[#0B1220] border border-[#F59E0B]/40 rounded-lg px-3 py-2 text-[11px] text-[#F59E0B]">
              <strong>Uncertainty Notice ({timeline.data_support_status}):</strong> {timeline.disclaimer}
            </div>
          )}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
            {(timeline?.components || []).map((c) => (
              <div key={c.component_id} className="bg-[#172437] border border-slate-800 rounded-lg p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#F8FAFC]">{c.component_name}</span>
                  <span className="font-mono text-[10px] text-[#00C8E8]">{c.current_status.toUpperCase()}</span>
                </div>
                <div className="text-[10px] text-[#94A3B8]">
                  History samples: {c.historical_samples_available} · RUL: {c.rul_supported ? c.rul_range_hours : 'Not supported (insufficient run-to-failure data)'}
                </div>
                <div className="grid grid-cols-4 gap-1.5 font-mono text-[10px]">
                  {c.projections.map((p) => (
                    <div key={p.horizon_id} className="bg-[#0B1220] border border-slate-800 rounded p-2">
                      <div className="text-[#64748B]">{p.horizon_id.toUpperCase()}</div>
                      <div className={`font-bold ${p.projected_risk_mid >= 0.65 ? 'text-[#EF4444]' : p.projected_risk_mid >= 0.35 ? 'text-[#F59E0B]' : 'text-[#22C55E]'}`}>
                        {Math.round(p.projected_risk_mid * 100)}%
                      </div>
                      <div className="text-[#94A3B8]">±{p.uncertainty_pct}%</div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* MODULE 5: CONTEXT-AWARE AI INDUSTRIAL COPILOT */}
      {tab === 'copilot' && (
        <div className="bg-[#172437] border border-slate-800 rounded-lg p-4 space-y-3 text-xs">
          <div className="flex flex-wrap gap-1.5">
            {[
              'Show the complete internal machine',
              'Display all connected sensors',
              'Highlight the damaged bearing',
              'Show the lubrication system',
              'Generate a fault simulation',
              'Compare two machine components',
              'Display maintenance history',
            ].map((sample) => (
              <button
                key={sample}
                onClick={() => runCopilotCommand(sample)}
                className="px-2.5 py-1 rounded bg-[#0B1220] border border-slate-700 text-[#CBD5E1] hover:border-[#00C8E8] cursor-pointer text-[11px]"
              >
                {sample}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runCopilotCommand(cmdInput);
            }}
            className="flex gap-2"
          >
            <input
              value={cmdInput}
              onChange={(e) => setCmdInput(e.target.value)}
              placeholder={`Ask or command for ${machine.machine_id}...`}
              className="flex-1 bg-[#0B1220] border border-slate-700 rounded px-3 py-2 text-[#F8FAFC]"
            />
            <button type="button" onClick={startVoiceCmd} className="px-3 py-2 rounded border border-slate-700 bg-[#0B1220] text-[#00C8E8] cursor-pointer" title="Voice Command">
              <Mic className="w-4 h-4" />
            </button>
            <button type="submit" className="px-4 py-2 rounded bg-[#00C8E8] text-[#0B1220] font-bold cursor-pointer inline-flex items-center gap-1">
              <Send className="w-3.5 h-3.5" /> Run
            </button>
          </form>

          {pendingConfirm && (
            <div className="bg-[#F59E0B]/15 border border-[#F59E0B] rounded p-3 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[#F59E0B] font-semibold inline-flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4" /> Authorization Required: {pendingConfirm.label}
              </span>
              <div className="flex gap-2">
                <button onClick={pendingConfirm.run} className="px-3 py-1 rounded bg-[#F59E0B] text-[#0B1220] font-bold cursor-pointer">Confirm</button>
                <button onClick={() => setPendingConfirm(null)} className="px-3 py-1 rounded border border-slate-600 text-[#CBD5E1] cursor-pointer">Cancel</button>
              </div>
            </div>
          )}

          <div className="space-y-2 max-h-72 overflow-y-auto">
            {cmdLog.map((item, i) => (
              <div key={i} className="bg-[#0B1220] border border-slate-800 rounded p-2.5 space-y-1">
                <div className="text-[#00C8E8] font-mono text-[10px]">COMMAND: {item.cmd}</div>
                <div className="text-[#F8FAFC]">{item.response}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* MODULE 15: INDUSTRIAL KNOWLEDGE CENTRE */}
      {tab === 'knowledge' && (
        <div className="bg-[#172437] border border-slate-800 rounded-lg p-4 space-y-4 text-xs">
          <div className="flex flex-wrap gap-1.5">
            {[
              'What causes overheating in this machine?',
              'Explain the internal lubrication system.',
              'How do I inspect the bearing assembly?',
              'Which components are connected to this motor?',
              'Show the manufacturer-recommended maintenance procedure.',
            ].map((q) => (
              <button
                key={q}
                onClick={() => setKbQuery(q)}
                className="px-2.5 py-1 rounded bg-[#0B1220] border border-slate-700 text-[#CBD5E1] hover:border-[#00C8E8] cursor-pointer text-[11px]"
              >
                {q}
              </button>
            ))}
          </div>

          <form onSubmit={askKnowledge} className="flex gap-2">
            <input
              value={kbQuery}
              onChange={(e) => setKbQuery(e.target.value)}
              className="flex-1 bg-[#0B1220] border border-slate-700 rounded px-3 py-2 text-[#F8FAFC]"
            />
            <button type="submit" disabled={kbBusy} className="px-4 py-2 rounded bg-[#00C8E8] text-[#0B1220] font-bold cursor-pointer">
              {kbBusy ? 'Searching...' : 'Ask Knowledge Base'}
            </button>
          </form>

          {kbAnswer && (
            <div className="space-y-3">
              <div className="bg-[#0B1220] border border-[#22C55E]/40 rounded p-3">
                <div className="font-mono text-[10px] text-[#22C55E] mb-1">VERIFIED DOCUMENTATION & REGISTRY FACTS</div>
                <div className="text-[#F8FAFC]">{kbAnswer.verified_documentation_facts}</div>
              </div>
              <div className="bg-[#0B1220] border border-[#00C8E8]/40 rounded p-3">
                <div className="font-mono text-[10px] text-[#00C8E8] mb-1">AI-GENERATED ENGINEERING INTERPRETATION</div>
                <div className="text-[#CBD5E1]">{kbAnswer.ai_generated_interpretation}</div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {kbAnswer.cited_sources.map((s) => (
                  <span key={s.source_id} className="px-2 py-0.5 rounded bg-[#0B1220] border border-slate-700 font-mono text-[10px] text-[#94A3B8]">
                    [{s.source_id}] {s.title}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
