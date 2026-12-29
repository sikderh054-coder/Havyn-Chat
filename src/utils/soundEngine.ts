/**
 * Zero-latency Web Audio API Ringtone & Messenger/Instagram UI Sound Engine.
 * Works completely offline with zero network fetch delay or missing audio files.
 */

export type RingtoneId = 'havyn-signature' | 'river-sonata' | 'crystal-marimba' | 'midnight-pulse';

export interface RingtoneMeta {
  id: RingtoneId;
  name: string;
  subtitle: string;
  durationMs: number;
}

export const RINGTONE_OPTIONS: RingtoneMeta[] = [
  {
    id: 'havyn-signature',
    name: 'Havyn Signature',
    subtitle: 'Warm polyphonic harmonic chime',
    durationMs: 2800,
  },
  {
    id: 'river-sonata',
    name: 'River Sonata',
    subtitle: 'Flowing piano & soft harp arpeggio',
    durationMs: 3200,
  },
  {
    id: 'crystal-marimba',
    name: 'Crystal Marimba',
    subtitle: 'Crisp modern marimba rhythm',
    durationMs: 2600,
  },
  {
    id: 'midnight-pulse',
    name: 'Midnight Pulse',
    subtitle: 'Smooth ambient Messenger pulse',
    durationMs: 2800,
  },
];

const RINGTONE_STORAGE_KEY = 'havyn_selected_ringtone';
const SOUND_FX_STORAGE_KEY = 'havyn_sound_fx_enabled';

let audioCtx: AudioContext | null = null;
let ringLoopTimer: number | null = null;
let activeRingNodes: AudioNode[] = [];
let activeRingId: RingtoneId | null = null;

function getAudioContext(allowCreate = false): AudioContext | null {
  try {
    if (!audioCtx && !allowCreate) {
      return null;
    }
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    if (!audioCtx || audioCtx.state === 'closed') {
      if (!allowCreate) return null;
      audioCtx = new Ctx();
    }
    if (audioCtx.state === 'suspended' && allowCreate) {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  } catch {
    return null;
  }
}

export function unlockAudioFromGesture(): void {
  getAudioContext(true);
}

export function getSelectedRingtone(): RingtoneId {
  try {
    const saved = localStorage.getItem(RINGTONE_STORAGE_KEY) as RingtoneId | null;
    if (saved && RINGTONE_OPTIONS.some((r) => r.id === saved)) return saved;
  } catch {
    // ignore storage errors
  }
  return 'havyn-signature';
}

export function setSelectedRingtone(id: RingtoneId): void {
  try {
    localStorage.setItem(RINGTONE_STORAGE_KEY, id);
  } catch {
    // ignore storage errors
  }
}

export function getSoundEffectsEnabled(): boolean {
  try {
    const raw = localStorage.getItem(SOUND_FX_STORAGE_KEY);
    if (raw === null) return true;
    return raw === 'true';
  } catch {
    return true;
  }
}

export function setSoundEffectsEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(SOUND_FX_STORAGE_KEY, enabled ? 'true' : 'false');
  } catch {
    // ignore storage errors
  }
}

/** Play a single envelope-shaped oscillator note and track it for instant stop */
function scheduleTone(
  ctx: AudioContext,
  freq: number,
  startOffsetSec: number,
  durationSec: number,
  gainPeak: number,
  type: OscillatorType = 'sine',
  targetFreq?: number,
  trackForRing = false
): void {
  const now = ctx.currentTime + startOffsetSec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (targetFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, targetFreq), now + durationSec);
  }

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(gainPeak, now + 0.014);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);

  if (trackForRing) {
    activeRingNodes.push(osc, gain);
  }

  osc.start(now);
  osc.stop(now + durationSec + 0.03);
}

/** Messenger/Instagram-style crisp soft "Pop/Swoosh" on sending a message (user tap) */
export function playSendSound(): void {
  if (!getSoundEffectsEnabled()) return;
  const ctx = getAudioContext(true);
  if (!ctx) return;

  // Soft rising pitch pop + subtle airy tail
  scheduleTone(ctx, 320, 0, 0.095, 0.085, 'sine', 690);
  scheduleTone(ctx, 540, 0.015, 0.085, 0.038, 'triangle', 920);
}

/** Clear melodic "Crystal Chime" on receiving an incoming message (only if already unlocked by tap) */
export function playReceiveSound(): void {
  if (!getSoundEffectsEnabled()) return;
  const ctx = getAudioContext(false);
  if (!ctx) return;

  // Clean two-note harmonic bell chime (E5 -> B5)
  scheduleTone(ctx, 659.25, 0, 0.28, 0.075, 'sine');
  scheduleTone(ctx, 1318.5, 0, 0.22, 0.025, 'triangle');
  scheduleTone(ctx, 987.77, 0.085, 0.36, 0.08, 'sine');
  scheduleTone(ctx, 1975.53, 0.085, 0.24, 0.02, 'sine');
}

/** Subtle "Bubble Pop" when double-tapping or adding a reaction (user tap) */
export function playReactionSound(): void {
  if (!getSoundEffectsEnabled()) return;
  const ctx = getAudioContext(true);
  if (!ctx) return;

  scheduleTone(ctx, 420, 0, 0.07, 0.09, 'sine', 860);
  scheduleTone(ctx, 840, 0.022, 0.055, 0.035, 'triangle', 1120);
}

function playRingtoneOnce(id: RingtoneId, allowCreate = false): void {
  const ctx = getAudioContext(allowCreate);
  if (!ctx) return;

  switch (id) {
    case 'havyn-signature': {
      // Warm modern polyphonic harmonic chime melody (Cmaj9 inspired)
      const notes: Array<[number, number, number, number, OscillatorType]> = [
        [523.25, 0.0, 0.55, 0.1, 'sine'],       // C5
        [659.25, 0.0, 0.55, 0.06, 'triangle'],  // E5
        [783.99, 0.22, 0.6, 0.1, 'sine'],       // G5
        [987.77, 0.44, 0.68, 0.095, 'sine'],    // B5
        [1174.66, 0.66, 0.9, 0.085, 'sine'],    // D6
        [783.99, 0.66, 0.82, 0.045, 'triangle'],// G5 pad
        [987.77, 1.05, 0.72, 0.09, 'sine'],     // B5
        [783.99, 1.28, 0.95, 0.095, 'sine'],    // G5
        [523.25, 1.28, 1.05, 0.05, 'triangle'], // C5 warm root
      ];
      for (const [f, s, d, g, t] of notes) scheduleTone(ctx, f, s, d, g, t, undefined, true);
      break;
    }

    case 'river-sonata': {
      // Gentle flowing acoustic piano & soft harp arpeggio
      const arp: Array<[number, number, number]> = [
        [392.0, 0.0, 0.72],   // G4
        [493.88, 0.16, 0.7],  // B4
        [587.33, 0.32, 0.72], // D5
        [783.99, 0.48, 0.78], // G5
        [659.25, 0.74, 0.76], // E5
        [587.33, 0.92, 0.72], // D5
        [493.88, 1.1, 0.76],  // B4
        [587.33, 1.28, 0.82], // D5
        [783.99, 1.52, 0.95], // G5
        [987.77, 1.72, 1.1],  // B5
      ];
      for (const [f, s, d] of arp) {
        scheduleTone(ctx, f, s, d, 0.09, 'sine', undefined, true);
        scheduleTone(ctx, f * 2, s, d * 0.45, 0.024, 'triangle', undefined, true);
      }
      break;
    }

    case 'crystal-marimba': {
      // Crisp modern marimba percussion ringtone
      const hits: Array<[number, number]> = [
        [587.33, 0.0],
        [739.99, 0.14],
        [880.0, 0.28],
        [1174.66, 0.42],
        [880.0, 0.62],
        [739.99, 0.76],
        [880.0, 0.98],
        [1174.66, 1.12],
        [1479.98, 1.28],
        [1174.66, 1.5],
      ];
      for (const [f, s] of hits) {
        scheduleTone(ctx, f, s, 0.22, 0.11, 'sine', undefined, true);
        scheduleTone(ctx, f * 3, s, 0.06, 0.022, 'triangle', undefined, true);
      }
      break;
    }

    case 'midnight-pulse': {
      // Smooth contemporary Messenger-inspired ambient pulse
      const pulses: Array<[number, number, number, number]> = [
        [293.66, 0.0, 0.62, 0.075],  // D4 bass pad
        [440.0, 0.0, 0.58, 0.065],   // A4
        [587.33, 0.18, 0.54, 0.075], // D5
        [659.25, 0.4, 0.58, 0.08],   // E5
        [440.0, 0.85, 0.62, 0.065],  // A4
        [587.33, 1.02, 0.58, 0.075], // D5
        [880.0, 1.22, 0.78, 0.085],  // A5
        [739.99, 1.52, 0.85, 0.07],  // F#5
      ];
      for (const [f, s, d, g] of pulses) {
        scheduleTone(ctx, f, s, d, g, 'sine', undefined, true);
        scheduleTone(ctx, f / 2, s, d * 0.9, g * 0.35, 'triangle', undefined, true);
      }
      break;
    }
  }
}

/** Play a ringtone once as a Settings preview (user click/tap) */
export function previewRingtone(id: RingtoneId): void {
  stopRingtone();
  playRingtoneOnce(id, true);
}

/** Loop the selected (or specified) ringtone cleanly until stopRingtone() is called */
export function startRingtoneLoop(id?: RingtoneId): void {
  const chosen = id || getSelectedRingtone();
  if (activeRingId === chosen && ringLoopTimer !== null) return;
  stopRingtone();
  activeRingId = chosen;
  const meta = RINGTONE_OPTIONS.find((r) => r.id === chosen) || RINGTONE_OPTIONS[0];
  playRingtoneOnce(chosen);
  ringLoopTimer = window.setInterval(() => {
    playRingtoneOnce(chosen);
  }, meta.durationMs);
}

/** Stop any looping or previewing ringtone immediately */
export function stopRingtone(): void {
  if (ringLoopTimer !== null) {
    window.clearInterval(ringLoopTimer);
    ringLoopTimer = null;
  }
  activeRingId = null;
  for (const node of activeRingNodes) {
    try {
      if ('stop' in node && typeof (node as OscillatorNode).stop === 'function') {
        (node as OscillatorNode).stop();
      }
      node.disconnect();
    } catch {
      // node already stopped/disconnected
    }
  }
  activeRingNodes = [];
}

let ringbackTimer: number | null = null;
let ringbackNodes: AudioNode[] = [];

function playRingbackPulse(): void {
  const ctx = getAudioContext(true);
  if (!ctx) return;
  const now = ctx.currentTime;
  // Soft warm harmonic FaceTime-inspired chime pulse (C5 + G5 gentle shimmer)
  const notes = [
    { freq: 523.25, peak: 0.022, delay: 0, dur: 0.95 },
    { freq: 783.99, peak: 0.014, delay: 0.08, dur: 0.95 },
  ];
  for (const note of notes) {
    const t0 = now + note.delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(note.freq, t0);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(note.peak, t0 + 0.12);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + note.dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    ringbackNodes.push(osc, gain);
    osc.start(t0);
    osc.stop(t0 + note.dur + 0.06);
  }
}

/** Play a soft, warm harmonic outgoing call ringback pulse immediately on user tap */
export function startRingbackTone(): void {
  if (ringbackTimer !== null) return;
  playRingbackPulse();
  ringbackTimer = window.setInterval(() => {
    playRingbackPulse();
  }, 2600);
}

/** Stop the outgoing call ringback tone immediately */
export function stopRingbackTone(): void {
  if (ringbackTimer !== null) {
    window.clearInterval(ringbackTimer);
    ringbackTimer = null;
  }
  for (const node of ringbackNodes) {
    try {
      if ('stop' in node && typeof (node as OscillatorNode).stop === 'function') {
        (node as OscillatorNode).stop();
      }
      node.disconnect();
    } catch {
      // ignore already stopped/disconnected node
    }
  }
  ringbackNodes = [];
}
