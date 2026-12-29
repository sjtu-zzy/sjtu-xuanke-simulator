// 轻量 Web Audio 合成提示音，无外部音频依赖

let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) audioCtx = new Ctx();
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  freq: number,
  duration: number,
  type: OscillatorType = 'sine',
  gainVal = 0.08,
  delay = 0
) {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(gainVal, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playSuccessSound(enabled: boolean) {
  if (!enabled) return;
  playTone(523.25, 0.11, 'triangle', 0.09, 0);
  playTone(659.25, 0.16, 'triangle', 0.09, 0.08);
}

export function playErrorSound(enabled: boolean) {
  if (!enabled) return;
  playTone(210, 0.16, 'sawtooth', 0.06, 0);
  playTone(155, 0.22, 'sawtooth', 0.05, 0.12);
}

export function playTickSound(enabled: boolean) {
  if (!enabled) return;
  playTone(880, 0.05, 'sine', 0.04, 0);
}

export function playCrashSound(enabled: boolean) {
  if (!enabled) return;
  playTone(180, 0.18, 'square', 0.05, 0);
  playTone(120, 0.35, 'sawtooth', 0.06, 0.14);
}

export function playFanfareSound(enabled: boolean) {
  if (!enabled) return;
  playTone(523.25, 0.14, 'triangle', 0.09, 0);
  playTone(659.25, 0.14, 'triangle', 0.09, 0.12);
  playTone(783.99, 0.16, 'triangle', 0.09, 0.24);
  playTone(1046.5, 0.35, 'triangle', 0.1, 0.38);
}
