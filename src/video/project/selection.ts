// ===== What is selected =====
//
// Only ever one thing: a layer, a clip, or the cut into a clip. Each has settings
// of its own in the inspector, and a layer and a clip both have handles on the
// picture, so two at once would be two things in one place.

export interface Selection {
  layer: string | null;
  clip: string | null;
  /** The cut INTO the clip at this index. */
  cut: number | null;
  /** The clip or sticker that is selected is being cropped. */
  crop: boolean;
}

export const NOTHING: Selection = { layer: null, clip: null, cut: null, crop: false };

/** What to change, or how to work that out from what is selected now. */
export type Select = Partial<Selection> | ((now: Selection) => Partial<Selection>);

/**
 * Selecting anything lets go of the rest, and of cropping unless it was the very
 * same thing again. Setting one to null lets go of that one only.
 */
export function selectionAfter(now: Selection, how: Select): Selection {
  const change = typeof how === 'function' ? how(now) : how;
  const selects = change.layer != null || change.clip != null || change.cut != null;
  const next = { ...(selects ? NOTHING : now), ...change };
  const same = next.layer === now.layer && next.clip === now.clip && next.cut === now.cut;
  const crop = change.crop ?? (same && now.crop);
  return same && crop === now.crop ? now : { ...next, crop };
}
