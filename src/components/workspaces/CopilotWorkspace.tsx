import React, { useState } from 'react';
import { Bot, Mic, Send, Sparkles, Volume2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { speakBrowserVoice } from '../../utils/soundAlerts';

interface CopilotTurn {
  id: string;
  question: string;
  answer?: string;
  facts: string[];
  predictions: string[];
  recommendations: string[];
  citations: Array<{ id: string; type: string; label: string }> | string[];
  powered_by?: string;
  used_gemini?: boolean;
  caveat?: string;
}

const SUGGESTED_QUESTIONS = [
  'Why is Machine M001 at risk right now?',
  'What did the 10 AI agents conclude on the latest incident?',
  'Which component needs immediate maintenance and LOTO approval?',
  'Compare machine M001 and M002 vibration and temperature telemetry.',
];

export const CopilotWorkspace: React.FC = () => {
  const { data, selectedMachineId, setSelectedMachineId, setVoiceDockOpen, apiFetch, pushToast } = useApp();
  const [question, setQuestion] = useState('');
  const [busy, setBusy] = useState(false);
  const [speakingTurnId, setSpeakingTurnId] = useState<string | null>(null);
  const [turns, setTurns] = useState<CopilotTurn[]>([]);

  const ask = async (qText?: string) => {
    const q = (qText ?? question).trim();
    if (!q) return;
    setBusy(true);
    try {
      const res = await apiFetch<Omit<CopilotTurn, 'id' | 'question'>>('/api/copilot/ask', {
        method: 'POST',
        body: JSON.stringify({ question: q, machine_id: selectedMachineId }),
      });
      setTurns((prev) => [{ id: `CPL-${Date.now()}`, question: q, ...res }, ...prev]);
      if (!qText) setQuestion('');
    } catch (err) {
      pushToast('error', 'Copilot Error', err instanceof Error ? err.message : 'Query failed.');
    } finally {
      setBusy(false);
    }
  };

  const speakTurn = async (turn: CopilotTurn) => {
    const summaryText =
      turn.answer ||
      [turn.facts[0], turn.predictions[0], turn.recommendations[0]].filter(Boolean).join(' ');
    if (!summaryText) return;
    setSpeakingTurnId(turn.id);
    try {
      const tts = await apiFetch<{ audio_base64: string; mime_type: string }>('/api/voice/speak', {
        method: 'POST',
        body: JSON.stringify({ text: summaryText, voice_name: 'Kore' }),
      });
      const audio = new Audio(`data:${tts.mime_type};base64,${tts.audio_base64}`);
      audio.onended = () => setSpeakingTurnId(null);
      audio.onerror = () => {
        setSpeakingTurnId(null);
        speakBrowserVoice(summaryText);
      };
      await audio.play();
    } catch {
      speakBrowserVoice(summaryText);
      window.setTimeout(() => setSpeakingTurnId(null), 4000);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800/80 pb-4">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-wider text-[#00C8E8]">
            Evidence-Grounded Engineering & Voice Assistant
          </div>
          <h1 className="text-xl font-bold text-[#F8FAFC] mt-0.5">Explainable AI Copilot</h1>
          <p className="text-xs text-[#94A3B8] mt-1">
            Answers strictly from live database state and retrieved evidence records, separating Observed Facts, Model Predictions, and Recommended Actions.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setVoiceDockOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded bg-[#172437] border border-[#00C8E8]/60 text-xs text-[#00C8E8] hover:bg-[#00C8E8]/10 cursor-pointer"
          >
            <Mic className="w-3.5 h-3.5" /> Open Voice Assistant
          </button>
          <select
            value={selectedMachineId}
            onChange={(e) => setSelectedMachineId(e.target.value)}
            className="bg-[#172437] border border-slate-700 rounded px-3 py-2 text-xs text-[#F8FAFC]"
          >
            {(data?.machines || []).map((m) => (
              <option key={m.machine_id} value={m.machine_id}>
                Focus: {m.machine_id} · {m.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Prompt Bar & Quick Questions */}
      <div className="bg-[#172437] border border-slate-800/80 rounded-lg p-4 space-y-3">
        <div className="flex gap-2">
          <input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && ask()}
            placeholder="Ask about machine telemetry, competing hypotheses, work orders, or evidence records..."
            className="flex-1 bg-[#0B1220] border border-slate-700 rounded px-3 py-2.5 text-xs text-[#F8FAFC]"
          />
          <button
            onClick={() => ask()}
            disabled={busy}
            className="inline-flex items-center gap-2 px-4 py-2 rounded bg-[#00C8E8] text-[#0B1220] text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5" />
            {busy ? 'Querying...' : 'Ask Copilot'}
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {SUGGESTED_QUESTIONS.map((sq) => (
            <button
              key={sq}
              onClick={() => ask(sq)}
              className="text-[11px] px-2.5 py-1 rounded bg-[#0B1220] border border-slate-800 text-[#94A3B8] hover:text-[#00C8E8] hover:border-[#00C8E8] cursor-pointer"
            >
              {sq}
            </button>
          ))}
        </div>
      </div>

      {/* Structured Responses */}
      <div className="space-y-4">
        {turns.map((t) => (
          <div key={t.id} className="bg-[#172437] border border-slate-800/80 rounded-lg p-4 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2.5 gap-2">
              <div className="text-sm font-semibold text-[#F8FAFC] flex items-center gap-2">
                <Bot className="w-4 h-4 text-[#00C8E8]" /> {t.question}
              </div>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => speakTurn(t)}
                  className="inline-flex items-center gap-1 text-[11px] font-mono text-[#00C8E8] hover:underline cursor-pointer"
                >
                  <Volume2 className="w-3.5 h-3.5" /> {speakingTurnId === t.id ? 'Speaking...' : 'Read Aloud'}
                </button>
                <span className="text-[10px] font-mono text-[#94A3B8]">
                  {t.powered_by || (t.used_gemini ? 'Gemini Grounded Synthesis' : 'Deterministic Evidence Synthesizer')}
                </span>
              </div>
            </div>

            {t.answer && <div className="text-xs text-[#E2E8F0] leading-relaxed bg-[#0B1220] border border-slate-800 rounded p-3">{t.answer}</div>}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <div className="bg-[#0B1220] border border-[#22C55E]/40 rounded p-3 space-y-1.5">
                <div className="font-mono text-[11px] uppercase text-[#22C55E] font-semibold">Observed Facts</div>
                <ul className="space-y-1 text-[#CBD5E1] list-disc pl-4">
                  {t.facts.map((f, i) => (
                    <li key={i}>{f}</li>
                  ))}
                </ul>
              </div>

              <div className="bg-[#0B1220] border border-[#8B5CF6]/40 rounded p-3 space-y-1.5">
                <div className="font-mono text-[11px] uppercase text-[#8B5CF6] font-semibold">Model Predictions</div>
                <ul className="space-y-1 text-[#CBD5E1] list-disc pl-4">
                  {t.predictions.map((p, i) => (
                    <li key={i}>{p}</li>
                  ))}
                </ul>
              </div>

              <div className="bg-[#0B1220] border border-[#00C8E8]/40 rounded p-3 space-y-1.5">
                <div className="font-mono text-[11px] uppercase text-[#00C8E8] font-semibold">Recommended Actions</div>
                <ul className="space-y-1 text-[#CBD5E1] list-disc pl-4">
                  {t.recommendations.map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[#94A3B8] pt-1">
              <span>
                Citations:{' '}
                {t.citations
                  .map((c) => (typeof c === 'string' ? c : `[${c.id}]`))
                  .join(', ') || 'Fleet State'}
              </span>
              {t.caveat && <span className="text-[#F59E0B]">{t.caveat}</span>}
            </div>
          </div>
        ))}

        {turns.length === 0 && (
          <div className="bg-[#172437] border border-slate-800/80 rounded-lg p-10 text-center text-xs text-[#94A3B8]">
            <Sparkles className="w-6 h-6 text-[#00C8E8] mx-auto mb-2" />
            Ask a reliability or diagnostic question above, or use the Voice Assistant to speak hands-free commands.
          </div>
        )}
      </div>
    </div>
  );
};

