let sharedAudioCtx: AudioContext | null = null;
let unlockBound = false;

function getAudioContext(): AudioContext | null {
  try {
    if (typeof window === 'undefined') return null;
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    if (!sharedAudioCtx) {
      sharedAudioCtx = new Ctx();
    }
    if (sharedAudioCtx.state === 'suspended') {
      void sharedAudioCtx.resume();
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

export function unlockAlertAudio(): void {
  if (typeof window === 'undefined' || unlockBound) return;
  unlockBound = true;
  const unlock = () => {
    const ctx = getAudioContext();
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume();
    }
  };
  window.addEventListener('pointerdown', unlock, { passive: true });
  window.addEventListener('keydown', unlock, { passive: true });
}

export type AlertSoundKind =
  | 'info'
  | 'success'
  | 'warning'
  | 'error'
  | 'emergency_shutdown'
  | 'offline'
  | 'repair_completed';

export function playAlertSound(kind: AlertSoundKind): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const triggerNotes = () => {
    const now = ctx.currentTime;
    const scheduleTone = (
      freq: number,
      startOffset: number,
      duration: number,
      type: OscillatorType,
      peakGain: number
    ) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + startOffset);
      gain.gain.setValueAtTime(0.0001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(peakGain, now + startOffset + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration + 0.02);
    };

    if (kind === 'emergency_shutdown') {
      // Alternating high-urgency industrial klaxon
      scheduleTone(1040, 0, 0.16, 'sawtooth', 0.095);
      scheduleTone(560, 0.17, 0.16, 'sawtooth', 0.095);
      scheduleTone(1040, 0.34, 0.16, 'sawtooth', 0.095);
      scheduleTone(560, 0.51, 0.22, 'sawtooth', 0.095);
    } else if (kind === 'error') {
      // Urgent 3-pulse industrial fault siren
      scheduleTone(920, 0, 0.15, 'sawtooth', 0.08);
      scheduleTone(680, 0.17, 0.16, 'sawtooth', 0.08);
      scheduleTone(920, 0.35, 0.2, 'sawtooth', 0.085);
    } else if (kind === 'offline') {
      // Low descending disconnect tone
      scheduleTone(440, 0, 0.18, 'square', 0.05);
      scheduleTone(311, 0.2, 0.28, 'square', 0.045);
    } else if (kind === 'warning') {
      // Double amber attention chime
      scheduleTone(740, 0, 0.13, 'triangle', 0.07);
      scheduleTone(740, 0.17, 0.16, 'triangle', 0.07);
    } else if (kind === 'success' || kind === 'repair_completed') {
      // Ascending harmonic confirmation chime
      scheduleTone(523.25, 0, 0.11, 'sine', 0.055);
      scheduleTone(659.25, 0.1, 0.13, 'sine', 0.055);
      scheduleTone(783.99, 0.2, 0.15, 'sine', 0.05);
      if (kind === 'repair_completed') {
        scheduleTone(1046.5, 0.32, 0.2, 'sine', 0.05);
      }
    } else {
      // Clean cyan telemetry chime
      scheduleTone(587.33, 0, 0.12, 'sine', 0.045);
      scheduleTone(880, 0.1, 0.12, 'sine', 0.04);
    }
  };

  if (ctx.state === 'suspended') {
    void ctx.resume().then(triggerNotes).catch(() => {});
  } else {
    triggerNotes();
  }
}

export async function requestBrowserNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  if (Notification.permission === 'granted') return 'granted';
  try {
    return await Notification.requestPermission();
  } catch {
    return 'denied';
  }
}

export function sendBrowserAlertNotification(title: string, body: string): void {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;
  try {
    new Notification(title, { body });
  } catch {
    // ignore restricted notification contexts
  }
}

export function speakBrowserVoice(
  text: string,
  lang = 'en-US',
  callbacks?: { onStart?: () => void; onEnd?: () => void; onError?: () => void }
): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    callbacks?.onError?.();
    return;
  }
  try {
    const synth = window.speechSynthesis;
    synth.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = lang;
    utter.rate = 0.98;
    utter.pitch = 1.0;
    utter.volume = 0.95;

    const pickVoice = () => {
      const voices = synth.getVoices();
      if (!voices.length) return;
      const lower = lang.toLowerCase();
      const base = lower.split('-')[0];
      const exact = voices.find((v) => v.lang.toLowerCase() === lower);
      const prefix = voices.find((v) => v.lang.toLowerCase().startsWith(`${base}-`) || v.lang.toLowerCase() === base);
      if (exact) utter.voice = exact;
      else if (prefix) utter.voice = prefix;
    };

    pickVoice();
    utter.onstart = () => callbacks?.onStart?.();
    utter.onend = () => callbacks?.onEnd?.();
    utter.onerror = () => callbacks?.onError?.();

    synth.speak(utter);
  } catch {
    callbacks?.onError?.();
  }
}

export function stopBrowserVoice(): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore
  }
}
