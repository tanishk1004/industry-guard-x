import React, { useEffect, useRef, useState } from 'react';
import {
  Bot,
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
  citations: Array<{ id: string; type: string; label: string }>;
}

const QUICK_VOICE_PROMPTS = [
  'What is the health status of this machine?',
  'Open AI Failure X-Ray Mode',
  'Switch to Compressor M004 and open 3D Digital Twin',
  'Summarize active incidents and pending work orders',
];

export const VoiceAssistantWidget: React.FC = () => {
  const {
    selectedMachineId,
    setSelectedMachineId,
    setWorkspace,
    setSoundEnabled,
    voiceDockOpen,
    setVoiceDockOpen,
    apiFetch,
    refreshData,
    pushToast,
  } = useApp();

  const [voiceName, setVoiceName] = useState<'Kore' | 'Zephyr' | 'Puck' | 'Fenrir' | 'Charon'>('Kore');
  const [autoSpeak, setAutoSpeak] = useState<boolean>(true);
  const [inputText, setInputText] = useState<string>('');
  const [recording, setRecording] = useState<boolean>(false);
  const [busy, setBusy] = useState<boolean>(false);
  const [speaking, setSpeaking] = useState<boolean>(false);
  const [turns, setTurns] = useState<VoiceTurn[]>([]);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<BlobPart[]>([]);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const speechRecRef = useRef<{ stop: () => void } | null>(null);
  const liveTranscriptRef = useRef<string>('');

  useEffect(() => {
    return () => {
      audioElRef.current?.pause();
      stopBrowserVoice();
      speechRecRef.current?.stop();
    };
  }, []);

  const stopPlayback = () => {
    if (audioElRef.current) {
      audioElRef.current.pause();
      audioElRef.current.currentTime = 0;
    }
    stopBrowserVoice();
    setSpeaking(false);
  };

  const playVoiceResponse = (audioBase64: string | null, spokenText: string, ttsEngine: string) => {
    stopPlayback();
    if (audioBase64 && ttsEngine === 'gemini-3.8-flash-lite-tts') {
      const audio = new Audio(`data:audio/wav;base64,${audioBase64}`);
      audioElRef.current = audio;
      setSpeaking(true);
      audio.onended = () => setSpeaking(false);
      audio.onerror = () => {
        setSpeaking(false);
        speakBrowserVoice(spokenText);
      };
      void audio.play().catch(() => {
        setSpeaking(false);
        speakBrowserVoice(spokenText);
      });
    } else if (spokenText) {
      setSpeaking(true);
      speakBrowserVoice(spokenText);
      window.setTimeout(() => setSpeaking(false), Math.min(9000, Math.max(2000, spokenText.length * 60)));
    }
  };

  const executeActions = async (actions: VoiceTurn['ui_actions']) => {
    for (const act of actions) {
      if (act.type === 'select_machine') {
        setSelectedMachineId(act.value);
      } else if (act.type === 'navigate') {
        setWorkspace(act.value as WorkspaceId);
      } else if (act.type === 'toggle_sound') {
        setSoundEnabled(act.value === 'on');
      } else if (act.type === 'export_excel') {
        try {
          const res = await fetch('/api/export/excel');
          if (res.ok) {
            const blob = await res.blob();
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `industrial_guard_x_voice_${new Date().toISOString().slice(0, 10)}.xlsx`;
            a.click();
            URL.revokeObjectURL(url);
          }
        } catch {
          // ignore
        }
      } else if (act.type === 'run_demo') {
        try {
          await apiFetch('/api/demo/run-bearing-fault', { method: 'POST' });
          await refreshData();
        } catch {
          // user may not be signed in yet
        }
      }
    }
  };

  const submitVoiceTranscript = async (text: string) => {
    const clean = text.trim();
    if (!clean) return;
    setBusy(true);
    try {
      const res = await apiFetch<Omit<VoiceTurn, 'id'>>('/api/voice/ask', {
        method: 'POST',
        body: JSON.stringify({
          transcript: clean,
          machine_id: selectedMachineId,
          voice_name: voiceName,
          speak: autoSpeak,
        }),
      });
      const turn: VoiceTurn = { id: `VCE-${Date.now()}`, ...res };
      setTurns((prev) => [turn, ...prev].slice(0, 12));
      setInputText('');

      if (res.ui_actions.length > 0) {
        await executeActions(res.ui_actions);
      }
      if (autoSpeak) {
        playVoiceResponse(res.audio_base64, res.spoken_text, res.tts_engine);
      }
    } catch (err) {
      pushToast('error', 'AI Voice Assistant Error', err instanceof Error ? err.message : 'Unable to process voice query.');
    } finally {
      setBusy(false);
    }
  };

  const startRecording = async () => {
    stopPlayback();
    liveTranscriptRef.current = '';

    // Try browser Web Speech API live dictation alongside MediaRecorder
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;

    if (SpeechRec) {
      try {
        const rec = new SpeechRec() as {
          lang: string;
          interimResults: boolean;
          onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
          start: () => void;
          stop: () => void;
        };
        rec.lang = 'en-US';
        rec.interimResults = true;
        rec.onresult = (e) => {
          const text = Array.from(e.results)
            .map((r) => r[0]?.transcript || '')
            .join(' ')
            .trim();
          liveTranscriptRef.current = text;
          setInputText(text);
        };
        rec.start();
        speechRecRef.current = rec;
      } catch {
        // continue with MediaRecorder audio capture
      }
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
        speechRecRef.current?.stop();
        speechRecRef.current = null;

        const typedOrDictated = liveTranscriptRef.current.trim();
        if (typedOrDictated) {
          await submitVoiceTranscript(typedOrDictated);
          return;
        }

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
          pushToast(
            'warning',
            'Microphone Transcription Note',
            err instanceof Error ? err.message : 'Type or use Chrome speech dictation if server transcription key is unset.'
          );
          setBusy(false);
        }
      };
      mr.start();
      mediaRecorderRef.current = mr;
      setRecording(true);
    } catch {
      // If mic hardware permission unavailable in iframe, rely on SpeechRecognition or text input
      setRecording(false);
      pushToast(
        'info',
        'Microphone Access Unavailable',
        'Type your engineering command or enable browser microphone permission to speak directly.'
      );
    }
  };

  const stopRecording = () => {
    setRecording(false);
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    } else {
      speechRecRef.current?.stop();
      if (liveTranscriptRef.current.trim()) {
        void submitVoiceTranscript(liveTranscriptRef.current.trim());
      }
    }
  };

  if (!voiceDockOpen) {
    return (
      <button
        onClick={() => setVoiceDockOpen(true)}
        className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#00C8E8] text-[#0B1220] text-xs font-bold shadow-2xl hover:bg-[#38BDF8] transition cursor-pointer"
        title="Open AI Voice Assistant"
      >
        <Mic className="w-4 h-4" />
        <span>AI Voice Assistant</span>
      </button>
    );
  }

  return (
    <div className="fixed bottom-5 right-5 z-50 w-[390px] max-w-[94vw] bg-[#172437] border border-[#00C8E8]/60 rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[82vh]">
      {/* Header */}
      <div className="px-4 py-3 bg-[#0F192B] border-b border-slate-800 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Bot className="w-4 h-4 text-[#00C8E8]" />
          <div>
            <div className="text-xs font-bold text-[#F8FAFC]">INDUSTRIAL-GUARD AI Voice</div>
            <div className="text-[10px] font-mono text-[#94A3B8]">
              Asset: {selectedMachineId} · Voice: {voiceName}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          {speaking && (
            <button
              onClick={stopPlayback}
              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#EF4444]/20 border border-[#EF4444]/50 text-[#EF4444] text-[10px] font-mono cursor-pointer"
              title="Stop Speaking"
            >
              <Square className="w-2.5 h-2.5 fill-current" /> Stop
            </button>
          )}
          <button
            onClick={() => setVoiceDockOpen(false)}
            className="p-1 rounded text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
            title="Minimize Voice Assistant"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Controls Row */}
      <div className="px-3.5 py-2 bg-[#0B1220] border-b border-slate-800 flex items-center justify-between gap-2 text-[11px]">
        <div className="flex items-center gap-2">
          <span className="text-[#94A3B8]">Voice:</span>
          <select
            value={voiceName}
            onChange={(e) => setVoiceName(e.target.value as typeof voiceName)}
            className="bg-[#172437] border border-slate-700 rounded px-2 py-0.5 text-[11px] text-[#F8FAFC]"
          >
            <option value="Kore">Kore (Clear)</option>
            <option value="Zephyr">Zephyr (Calm)</option>
            <option value="Puck">Puck (Bright)</option>
            <option value="Fenrir">Fenrir (Deep)</option>
            <option value="Charon">Charon (Studio)</option>
          </select>
        </div>

        <label className="inline-flex items-center gap-1.5 text-[#CBD5E1] cursor-pointer">
          <input type="checkbox" checked={autoSpeak} onChange={(e) => setAutoSpeak(e.target.checked)} />
          <span>Auto-Speak Replies</span>
        </label>
      </div>

      {/* Conversation History */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-3 min-h-[200px] max-h-[340px]">
        {turns.length === 0 ? (
          <div className="space-y-2.5">
            <div className="text-xs text-[#94A3B8] leading-relaxed">
              Speak or type a hands-free engineering command or reliability question. I cite live telemetry and can switch 3D machines or workspaces automatically.
            </div>
            <div className="space-y-1.5">
              {QUICK_VOICE_PROMPTS.map((q) => (
                <button
                  key={q}
                  onClick={() => submitVoiceTranscript(q)}
                  className="w-full text-left px-2.5 py-1.5 rounded bg-[#0B1220] border border-slate-800 text-[11px] text-[#CBD5E1] hover:border-[#00C8E8] hover:text-[#00C8E8] cursor-pointer transition"
                >
                  “{q}”
                </button>
              ))}
            </div>
          </div>
        ) : (
          turns.map((t) => (
            <div key={t.id} className="bg-[#0B1220] border border-slate-800 rounded-lg p-3 space-y-2 text-xs">
              <div className="font-semibold text-[#00C8E8] flex items-center justify-between gap-2">
                <span>You: “{t.transcript}”</span>
                <button
                  onClick={() => playVoiceResponse(t.audio_base64, t.spoken_text, t.tts_engine)}
                  className="inline-flex items-center gap-1 text-[10px] font-mono text-[#22C55E] hover:underline cursor-pointer shrink-0"
                >
                  <Play className="w-3 h-3" /> Replay
                </button>
              </div>
              <div className="text-[#F8FAFC] leading-relaxed">{t.reply_text}</div>
              {t.ui_actions.length > 0 && (
                <div className="text-[10px] font-mono text-[#F59E0B]">
                  Executed: {t.ui_actions.map((a) => a.label).join(' · ')}
                </div>
              )}
              <div className="text-[10px] font-mono text-[#64748B] flex items-center justify-between">
                <span>{t.tts_engine}</span>
                <span>{t.powered_by}</span>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Input + Push-To-Talk Mic Bar */}
      <div className="p-3 bg-[#0F192B] border-t border-slate-800 space-y-2">
        <div className="flex items-center gap-2">
          <button
            onClick={recording ? stopRecording : startRecording}
            disabled={busy}
            className={`p-2.5 rounded-lg border cursor-pointer transition shrink-0 ${
              recording
                ? 'bg-[#EF4444] border-[#EF4444] text-white animate-pulse'
                : 'bg-[#0B1220] border-[#00C8E8]/60 text-[#00C8E8] hover:bg-[#00C8E8]/15'
            }`}
            title={recording ? 'Stop Recording & Send' : 'Speak Voice Command'}
          >
            {recording ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>

          <input
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && !busy && submitVoiceTranscript(inputText)}
            placeholder={recording ? 'Listening... click mic to send' : 'Ask or command (e.g. Open 3D X-Ray)...'}
            className="flex-1 bg-[#0B1220] border border-slate-700 rounded-lg px-3 py-2 text-xs text-[#F8FAFC]"
          />

          <button
            onClick={() => submitVoiceTranscript(inputText)}
            disabled={busy || !inputText.trim()}
            className="p-2.5 rounded-lg bg-[#00C8E8] text-[#0B1220] hover:bg-[#38BDF8] disabled:opacity-50 cursor-pointer shrink-0"
            title="Send Voice Query"
          >
            {busy ? <Volume2 className="w-4 h-4 animate-pulse" /> : <Send className="w-4 h-4" />}
          </button>
        </div>
      </div>
    </div>
  );
};
