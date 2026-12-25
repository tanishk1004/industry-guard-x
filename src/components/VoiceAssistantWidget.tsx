import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bot,
  Compass,
  Mic,
  MicOff,
  Play,
  Send,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { WorkspaceId } from '../types/app';
import { speakBrowserVoice, stopBrowserVoice } from '../utils/soundAlerts';

interface VoiceTurn {
  id: string;
  transcript: string;
  reply_text: string;
  spoken_text: string;
  tts_engine: string;
  powered_by: string;
  audio_base64: string | null;
  ui_actions: Array<{ type: string; value: string; label: string }>;
  lang?: string;
  page_title?: string;
}

const LANG_OPTIONS = [
  { code: 'en-US', label: 'EN · English' },
  { code: 'kn-IN', label: 'KN · ಕನ್ನಡ' },
  { code: 'hi-IN', label: 'HI · हिन्दी' },
  { code: 'ta-IN', label: 'TA · தமிழ்' },
  { code: 'te-IN', label: 'TE · తెలుగు' },
  { code: 'ml-IN', label: 'ML · മലയാളം' },
  { code: 'bn-IN', label: 'BN · বাংলা' },
  { code: 'mr-IN', label: 'MR · मराठी' },
  { code: 'gu-IN', label: 'GU · ગુજરાતી' },
  { code: 'pa-IN', label: 'PA · ਪੰਜਾਬੀ' },
  { code: 'es-ES', label: 'ES · Español' },
  { code: 'fr-FR', label: 'FR · Français' },
  { code: 'de-DE', label: 'DE · Deutsch' },
  { code: 'ja-JP', label: 'JA · 日本語' },
  { code: 'zh-CN', label: 'ZH · 中文' },
  { code: 'ar-SA', label: 'AR · العربية' },
];

const GUIDED_TOUR_PAGES: Array<{ id: WorkspaceId; label: string }> = [
  { id: 'dashboard', label: 'Executive Dashboard' },
  { id: 'visual_library', label: 'Visual Library (3D/2D)' },
  { id: 'universal_industries', label: '17 Industry Sectors' },
  { id: 'universal_parts_3d', label: '10-Layer 3D Parts AR' },
  { id: 'universal_transport_3d', label: 'Transport 3D Twin' },
  { id: 'sensor_fault_sim', label: 'Sensor & Fault Sim' },
  { id: 'digital_twin', label: 'Industrial Digital Twin' },
  { id: 'failure_xray', label: 'AI Failure X-Ray Mode' },
  { id: 'universal_search', label: 'Universal Search' },
  { id: 'india_factory_3d', label: 'India 3D Factory Map' },
  { id: 'agents', label: 'AI Agent Center' },
  { id: 'incidents', label: 'Incident Center' },
  { id: 'maintenance', label: 'Maintenance Management' },
  { id: 'reports', label: 'Reports & Analytics' },
];

const QUICK_PROMPTS = [
  'Open Visual Library',
  'Open 17 Industry Sectors',
  'Open Transport 3D Twin',
  'Open Sensor & Fault Sim',
  'Open Digital Twin',
  'Explain this page',
  'Replay 3D Intro',
];

export const VoiceAssistantWidget: React.FC = () => {
  const {
    workspace,
    setWorkspace,
    voiceDockOpen,
    setVoiceDockOpen,
    apiFetch,
    pushToast,
  } = useApp();

  const [voiceLang, setVoiceLang] = useState<string>(() => {
    try {
      return window.localStorage.getItem('igx_lang') || 'en-US';
    } catch {
      return 'en-US';
    }
  });
  const [autoSpeak, setAutoSpeak] = useState<boolean>(true);
  const [autoExplain, setAutoExplain] = useState<boolean>(true);
  const [inputText, setInputText] = useState<string>('');
  const [recording, setRecording] = useState<boolean>(false);
  const [busy, setBusy] = useState<boolean>(false);
  const [speaking, setSpeaking] = useState<boolean>(false);
  const [micHint, setMicHint] = useState<string | null>(null);
  const [turns, setTurns] = useState<VoiceTurn[]>([]);

  const speechRecRef = useRef<{ stop: () => void } | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<BlobPart[]>([]);
  const liveTranscriptRef = useRef<string>('');
  const submittedRef = useRef<boolean>(false);
  const prevAutoWsRef = useRef<string>(workspace);
  const tourIdxRef = useRef<number>(0);

  const stopPlayback = useCallback(() => {
    stopBrowserVoice();
    setSpeaking(false);
  }, []);

  useEffect(() => {
    return () => {
      stopBrowserVoice();
      try {
        speechRecRef.current?.stop();
      } catch {
        // ignore
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  const speakResponse = useCallback(
    (text: string, langCode: string) => {
      if (!text.trim()) return;
      stopPlayback();
      setSpeaking(true);
      speakBrowserVoice(text, langCode, {
        onStart: () => setSpeaking(true),
        onEnd: () => setSpeaking(false),
        onError: () => setSpeaking(false),
      });
    },
    [stopPlayback]
  );

  // Strict safe action handler: ONLY navigates between website pages or replays the 3D intro
  const executeNavigationActions = useCallback(
    (actions: VoiceTurn['ui_actions']) => {
      for (const act of actions) {
        if (act.type === 'navigate') {
          prevAutoWsRef.current = act.value; // prevent double auto-explain right after navigation
          setWorkspace(act.value as WorkspaceId);
        } else if (act.type === 'replay_intro') {
          window.dispatchEvent(new CustomEvent('igx_replay_intro'));
        }
      }
    },
    [setWorkspace]
  );

  const submitVoiceTranscript = useCallback(
    async (text: string, overrideLang?: string, overrideWorkspace?: string) => {
      const clean = text.trim();
      if (!clean) return;
      const targetLang = overrideLang || voiceLang;
      const targetWs = overrideWorkspace || workspace;

      setBusy(true);
      setMicHint(null);
      try {
        const res = await apiFetch<Omit<VoiceTurn, 'id'>>('/api/voice/ask', {
          method: 'POST',
          body: JSON.stringify({
            transcript: clean,
            speak: autoSpeak,
            workspace: targetWs,
            lang: targetLang,
          }),
        });
        const turn: VoiceTurn = { id: `VCE-${Date.now()}`, ...res };
        setTurns((prev) => [turn, ...prev].slice(0, 12));
        setInputText('');

        if (res.ui_actions && res.ui_actions.length > 0) {
          executeNavigationActions(res.ui_actions);
        }
        if (autoSpeak && res.spoken_text) {
          speakResponse(res.spoken_text, res.lang || targetLang);
        }
      } catch (err) {
        pushToast(
          'error',
          'AI Voice Guide Error',
          err instanceof Error ? err.message : 'Unable to process voice command.'
        );
      } finally {
        setBusy(false);
      }
    },
    [apiFetch, autoSpeak, executeNavigationActions, pushToast, speakResponse, voiceLang, workspace]
  );

  // Automated Hands-Free Explain whenever switching pages while Auto-Explain is ON & panel is open
  useEffect(() => {
    if (!autoExplain || !voiceDockOpen) {
      prevAutoWsRef.current = workspace;
      return;
    }
    if (prevAutoWsRef.current !== workspace) {
      prevAutoWsRef.current = workspace;
      void submitVoiceTranscript('Explain this page', voiceLang, workspace);
    }
  }, [workspace, autoExplain, voiceDockOpen, voiceLang, submitVoiceTranscript]);

  const handleLanguageChange = (nextLang: string) => {
    setVoiceLang(nextLang);
    try {
      window.localStorage.setItem('igx_lang', nextLang);
      window.dispatchEvent(new CustomEvent('igx_lang_change', { detail: nextLang }));
    } catch {
      // ignore storage errors
    }
    if (voiceDockOpen) {
      void submitVoiceTranscript('Explain this page', nextLang, workspace);
    }
  };

  const handleNextTourPage = () => {
    const curIdx = GUIDED_TOUR_PAGES.findIndex((p) => p.id === workspace);
    const nextIdx = curIdx >= 0 ? (curIdx + 1) % GUIDED_TOUR_PAGES.length : (tourIdxRef.current++) % GUIDED_TOUR_PAGES.length;
    const nextPage = GUIDED_TOUR_PAGES[nextIdx];
    void submitVoiceTranscript(`Open ${nextPage.label}`, voiceLang, nextPage.id);
  };

  const startRecording = async () => {
    stopPlayback();
    liveTranscriptRef.current = '';
    submittedRef.current = false;
    setMicHint(null);

    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;

    let startedSpeechRec = false;
    if (SpeechRec) {
      try {
        const rec = new SpeechRec() as {
          lang: string;
          interimResults: boolean;
          continuous: boolean;
          onresult: (e: { results: ArrayLike<{ isFinal?: boolean; 0?: { transcript: string } }> }) => void;
          onerror: (e: { error?: string }) => void;
          onend: () => void;
          start: () => void;
          stop: () => void;
        };
        rec.lang = voiceLang;
        rec.interimResults = true;
        rec.continuous = false;
        rec.onresult = (e) => {
          const text = Array.from(e.results)
            .map((r) => r[0]?.transcript || '')
            .join(' ')
            .trim();
          liveTranscriptRef.current = text;
          setInputText(text);
        };
        rec.onerror = (e) => {
          if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
            setMicHint('Microphone blocked in browser — type your command or tap a quick button below.');
          }
        };
        rec.onend = () => {
          speechRecRef.current = null;
          setRecording(false);
          const finalText = liveTranscriptRef.current.trim();
          if (finalText && !submittedRef.current) {
            submittedRef.current = true;
            void submitVoiceTranscript(finalText);
          }
        };
        rec.start();
        speechRecRef.current = rec;
        startedSpeechRec = true;
        setRecording(true);
        setMicHint(`Listening in ${LANG_OPTIONS.find((l) => l.code === voiceLang)?.label || voiceLang}...`);
      } catch {
        startedSpeechRec = false;
      }
    }

    // Fallback to server-side transcription only when Web Speech API is unavailable
    if (!startedSpeechRec) {
      if (!navigator.mediaDevices?.getUserMedia) {
        setMicHint('Voice mic unavailable in this browser frame — use text or quick buttons below.');
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const mr = new MediaRecorder(stream);
        audioChunksRef.current = [];
        mr.ondataavailable = (e) => {
          if (e.data.size > 0) audioChunksRef.current.push(e.data);
        };
        mr.onstop = async () => {
          stream.getTracks().forEach((t) => t.stop());
          const blob = new Blob(audioChunksRef.current, { type: mr.mimeType || 'audio/webm' });
          if (blob.size < 400) return;
          setBusy(true);
          try {
            const fd = new FormData();
            fd.append('audio', blob, 'voice_command.webm');
            const tr = await apiFetch<{ transcript: string }>('/api/voice/transcribe', {
              method: 'POST',
              body: fd,
            });
            setInputText(tr.transcript);
            await submitVoiceTranscript(tr.transcript);
          } catch (err) {
            setMicHint(
              err instanceof Error
                ? err.message
                : 'Audio transcription unavailable — type a command or tap a quick button.'
            );
            setBusy(false);
          }
        };
        mr.start();
        mediaRecorderRef.current = mr;
        setRecording(true);
        setMicHint('Recording audio... click mic again to send.');
      } catch {
        setRecording(false);
        setMicHint('Microphone access denied — use text input or quick buttons below.');
      }
    }
  };

  const stopRecording = () => {
    setRecording(false);
    setMicHint(null);
    if (speechRecRef.current) {
      try {
        speechRecRef.current.stop();
      } catch {
        // ignore
      }
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // ignore
      }
    }
  };

  if (!voiceDockOpen) {
    return (
      <button
        type="button"
        onClick={() => setVoiceDockOpen(true)}
        className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#00C8E8] text-[#0B1220] text-xs font-bold shadow-2xl hover:bg-[#38BDF8] transition cursor-pointer"
        title="Open Automated AI Voice Guide"
      >
        <Mic className="w-4 h-4" />
        <span>AI Voice Guide</span>
      </button>
    );
  }

  return (
    <div className="fixed bottom-5 right-5 z-50 w-[400px] max-w-[94vw] bg-[#111C2E] border border-[#00C8E8]/60 rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[82vh]">
      {/* Header */}
      <div className="px-4 py-3 bg-[#0B1220] border-b border-slate-800 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Bot className="w-4 h-4 text-[#00C8E8] shrink-0" />
          <div className="min-w-0">
            <div className="text-xs font-bold text-[#F8FAFC] truncate">Automated AI Voice Guide</div>
            <div className="text-[10px] font-mono text-[#94A3B8] truncate">
              Page navigation & feature explanations · 16 languages
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {speaking && (
            <button
              type="button"
              onClick={stopPlayback}
              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#EF4444]/20 border border-[#EF4444]/50 text-[#EF4444] text-[10px] font-mono cursor-pointer"
              title="Stop Speaking"
            >
              <Square className="w-2.5 h-2.5 fill-current" /> Stop
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              stopPlayback();
              setVoiceDockOpen(false);
            }}
            className="p-1 rounded text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
            title="Minimize Voice Guide"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Controls Row */}
      <div className="px-3.5 py-2 bg-[#070D18] border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <select
          value={voiceLang}
          onChange={(e) => handleLanguageChange(e.target.value)}
          className="bg-[#111C2E] border border-slate-700 rounded px-2 py-1 text-[11px] text-[#00C8E8] cursor-pointer"
          aria-label="Select voice language"
        >
          {LANG_OPTIONS.map((l) => (
            <option key={l.code} value={l.code}>
              {l.label}
            </option>
          ))}
        </select>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleNextTourPage}
            disabled={busy}
            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#00A3FF]/20 border border-[#00A3FF]/50 text-[#38BDF8] text-[10px] font-mono hover:bg-[#00A3FF]/30 disabled:opacity-50 cursor-pointer"
            title="Automatically open and explain the next page"
          >
            <Compass className="w-3 h-3" /> Next Page
          </button>
          <button
            type="button"
            onClick={() => void submitVoiceTranscript('Explain this page')}
            disabled={busy}
            className="px-2 py-1 rounded bg-[#111C2E] border border-slate-700 text-[#00C8E8] text-[10px] font-mono hover:border-[#00C8E8] disabled:opacity-50 cursor-pointer"
          >
            Explain
          </button>
          <label className="inline-flex items-center gap-1 text-[#22C55E] cursor-pointer" title="Automatically explain each page when opened">
            <input type="checkbox" checked={autoExplain} onChange={(e) => setAutoExplain(e.target.checked)} />
            <span>Auto</span>
          </label>
          <label className="inline-flex items-center gap-1 text-[#CBD5E1] cursor-pointer" title="Read responses aloud">
            <input type="checkbox" checked={autoSpeak} onChange={(e) => setAutoSpeak(e.target.checked)} />
            <span>Speak</span>
          </label>
        </div>
      </div>

      {/* Conversation History */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-3 min-h-[200px] max-h-[340px]">
        {micHint && (
          <div className="text-[11px] font-mono text-[#F59E0B] bg-[#F59E0B]/10 border border-[#F59E0B]/30 rounded-lg px-3 py-2">
            {micHint}
          </div>
        )}

        {turns.length === 0 ? (
          <div className="space-y-2.5">
            <div className="text-xs text-[#CBD5E1] leading-relaxed">
              Ask in any of the 16 languages to open website pages and hear how each feature works. I never change or delete your data.
            </div>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_PROMPTS.map((q) => (
                <button
                  key={q}
                  type="button"
                  disabled={busy}
                  onClick={() => void submitVoiceTranscript(q)}
                  className="px-2.5 py-1.5 rounded-md bg-[#0B1220] border border-slate-800 text-[11px] text-[#CBD5E1] hover:border-[#00C8E8] hover:text-[#00C8E8] disabled:opacity-50 cursor-pointer transition"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        ) : (
          turns.map((t) => (
            <div key={t.id} className="bg-[#0B1220] border border-slate-800 rounded-lg p-3 space-y-2 text-xs">
              <div className="font-semibold text-[#00C8E8] flex items-center justify-between gap-2">
                <span className="truncate">“{t.transcript}”</span>
                <button
                  type="button"
                  onClick={() => speakResponse(t.spoken_text, t.lang || voiceLang)}
                  className="inline-flex items-center gap-1 text-[10px] font-mono text-[#22C55E] hover:underline cursor-pointer shrink-0"
                >
                  <Play className="w-3 h-3" /> Replay
                </button>
              </div>
              <div className="text-[#F8FAFC] leading-relaxed">{t.reply_text}</div>
              {t.ui_actions.length > 0 && (
                <div className="text-[10px] font-mono text-[#F59E0B]">
                  Opened: {t.ui_actions.map((a) => a.label).join(' · ')}
                </div>
              )}
              <div className="text-[10px] font-mono text-[#64748B] flex items-center justify-between">
                <span>{t.page_title || workspace}</span>
                <span>{t.lang || voiceLang}</span>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Input + Push-To-Talk Mic Bar */}
      <div className="p-3 bg-[#0B1220] border-t border-slate-800">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={recording ? stopRecording : () => void startRecording()}
            disabled={busy}
            className={`p-2.5 rounded-lg border cursor-pointer transition shrink-0 ${
              recording
                ? 'bg-[#EF4444] border-[#EF4444] text-white'
                : 'bg-[#111C2E] border-[#00C8E8]/60 text-[#00C8E8] hover:bg-[#00C8E8]/15'
            }`}
            title={recording ? 'Stop Listening' : 'Speak Command'}
            aria-label={recording ? 'Stop listening' : 'Start voice command'}
          >
            {recording ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>

          <input
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !busy && inputText.trim()) {
                void submitVoiceTranscript(inputText);
              }
            }}
            placeholder={recording ? 'Listening...' : 'Say or type: Open Visual Library...'}
            className="flex-1 bg-[#111C2E] border border-slate-700 rounded-lg px-3 py-2 text-xs text-[#F8FAFC] placeholder:text-[#64748B]"
          />

          <button
            type="button"
            onClick={() => void submitVoiceTranscript(inputText)}
            disabled={busy || !inputText.trim()}
            className="p-2.5 rounded-lg bg-[#00C8E8] text-[#0B1220] hover:bg-[#38BDF8] disabled:opacity-50 cursor-pointer shrink-0"
            title="Send"
            aria-label="Send voice command"
          >
            {busy ? <Volume2 className="w-4 h-4" /> : <Send className="w-4 h-4" />}
          </button>
        </div>
      </div>
    </div>
  );
};
