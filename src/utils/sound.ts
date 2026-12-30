const MUTE_KEY = 'sjtu-xuanke-muted-v1';

let audioCtx: AudioContext | null = null;

function getSafeStorage(): Storage | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

export function isSoundMuted(): boolean {
  const storage = getSafeStorage();
  if (!storage) return false;
  try {
    return storage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

export function setSoundMuted(muted: boolean): void {
  const storage = getSafeStorage();
  if (!storage) return;
  try {
    storage.setItem(MUTE_KEY, muted ? '1' : '0');
  } catch {
    // ignore storage errors
  }
}

export function toggleSoundMuted(): boolean {
  const next = !isSoundMuted();
  setSoundMuted(next);
  return next;
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (isSoundMuted()) return null;
  try {
    if (!audioCtx) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      audioCtx = new Ctor();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  } catch {
    return null;
  }
}

function playTone(
  freq: number,
  durationMs: number,
  opts?: {
    type?: OscillatorType;
    gain?: number;
    delayMs?: number;
    endFreq?: number;
  }
): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const start = ctx.currentTime + (opts?.delayMs ?? 0) / 1000;
    const dur = Math.max(0.015, durationMs / 1000);
    const osc = ctx.createOscillator();
    const gainNode = ctx.createGain();
    osc.type = opts?.type ?? 'sine';
    osc.frequency.setValueAtTime(freq, start);
    if (opts?.endFreq !== undefined) {
      osc.frequency.linearRampToValueAtTime(opts.endFreq, start + dur);
    }
    const peak = opts?.gain ?? 0.06;
    gainNode.gain.setValueAtTime(0.0001, start);
    gainNode.gain.linearRampToValueAtTime(peak, start + 0.01);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(gainNode);
    gainNode.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + dur + 0.02);
  } catch {
    // silently ignore playback errors in restricted environments
  }
}

export function playClick(): void {
  playTone(520, 28, { type: 'sine', gain: 0.04 });
}

export function playSuccess(): void {
  playTone(587.33, 90, { type: 'triangle', gain: 0.07 });
  playTone(880, 160, { type: 'triangle', gain: 0.07, delayMs: 80 });
}

export function playError(): void {
  playTone(190, 180, { type: 'sawtooth', gain: 0.055, endFreq: 140 });
}

export function playNotify(): void {
  playTone(783.99, 100, { type: 'sine', gain: 0.06 });
  playTone(1046.5, 160, { type: 'sine', gain: 0.06, delayMs: 90 });
}

export function playAlert(): void {
  playTone(440, 120, { type: 'square', gain: 0.045 });
  playTone(330, 180, { type: 'square', gain: 0.045, delayMs: 130 });
}

export function playCelebrate(): void {
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((n, idx) => {
    playTone(n, idx === notes.length - 1 ? 260 : 110, {
      type: 'triangle',
      gain: 0.065,
      delayMs: idx * 95,
    });
  });
}
