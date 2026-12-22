// ===== The marks along the top of the timeline =====

/** Lengths of time worth writing a number at, in seconds. */
const STEPS = [0.1, 0.2, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 1800, 3600];
/** Numbers nearer together than this run into each other, px. */
const APART = 62;

export interface Marks {
  /** Seconds from one number to the next. */
  step: number;
  /** Little marks in each step. */
  parts: number;
}

/** How to mark a ruler on which a second is `pps` pixels long. */
export function marksFor(pps: number): Marks {
  const step = STEPS.find((s) => s * pps >= APART) ?? STEPS[STEPS.length - 1];
  const parts = step === 15 || step === 30 ? 3 : step === 60 || step === 120 ? 4 : 5;
  return { step, parts };
}

/** `0:07`, with tenths when the numbers are closer together than a second. */
export function markLabel(sec: number, step: number): string {
  const tenths = Math.round(sec * 10);
  const m = Math.floor(tenths / 600);
  const s = Math.floor((tenths % 600) / 10);
  const head = `${m}:${String(s).padStart(2, '0')}`;
  return step < 1 ? `${head}.${tenths % 10}` : head;
}
