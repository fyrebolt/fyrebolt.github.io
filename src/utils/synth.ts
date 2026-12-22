// ===== Tiny synth =====
//
// No audio files anywhere on the site: every sound in every app is a couple of
// oscillators and an envelope, which costs a few hundred bytes instead of a few
// hundred kilobytes. The context is created lazily on the first sound, so we
// never open an AudioContext before a user gesture has happened.
//
// Several games can be open at once — in the switcher, side by side — so each
// takes a `createVoice()` of its own: they share the plumbing and the iPad's
// volume, but muting one leaves the others alone. What each has to say is its
// own business (see `src/game/sfx.ts`, `src/feed/sfx.ts`, `src/retake/sfx.ts`).

import { settings, subscribeSettings } from '../os/settings';

let ctx: AudioContext | null = null;
let master: GainNode | null = null;

/** Full volume. The default setting, 80%, comes out at a comfortable 0.22. */
const LOUDEST = 0.275;

function audio(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    try {
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = LOUDEST * settings().volume;
      master.connect(ctx.destination);
      subscribeSettings(() => {
        if (ctx && master) {
          master.gain.setTargetAtTime(LOUDEST * settings().volume, ctx.currentTime, 0.02);
        }
      });
    } catch {
      return null;
    }
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

export interface BlipOptions {
  from: number;
  to?: number;
  dur?: number;
  type?: OscillatorType;
  gain?: number;
  /** Slight detune on a second voice, in cents — thickens the tone. */
  fat?: number;
}

function blip({
  from,
  to = from,
  dur = 0.12,
  type = 'sine',
  gain = 1,
  fat = 0,
}: BlipOptions) {
  const ac = audio();
  if (!ac || !master) return;
  const t0 = ac.currentTime;
  const env = ac.createGain();
  env.gain.setValueAtTime(0.0001, t0);
  env.gain.exponentialRampToValueAtTime(gain, t0 + 0.008);
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  env.connect(master);

  const voices = fat ? [0, fat] : [0];
  for (const detune of voices) {
    const osc = ac.createOscillator();
    osc.type = type;
    osc.detune.value = detune;
    osc.frequency.setValueAtTime(from, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t0 + dur);
    osc.connect(env);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }
}

function noise(dur: number, gain: number, cutoff: number) {
  const ac = audio();
  if (!ac || !master) return;
  const frames = Math.floor(ac.sampleRate * dur);
  const buf = ac.createBuffer(1, frames, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < frames; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
  const src = ac.createBufferSource();
  src.buffer = buf;
  const lp = ac.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = cutoff;
  const env = ac.createGain();
  env.gain.value = gain;
  src.connect(lp).connect(env).connect(master);
  src.start();
}

export interface Voice {
  setMuted(v: boolean): void;
  blip(o: BlipOptions): void;
  noise(dur: number, gain: number, cutoff: number): void;
}

export function createVoice(): Voice {
  let muted = false;
  return {
    setMuted(v) {
      muted = v;
    },
    blip(o) {
      if (!muted) blip(o);
    },
    noise(dur, gain, cutoff) {
      if (!muted) noise(dur, gain, cutoff);
    },
  };
}
