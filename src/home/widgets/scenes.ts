import type { ComponentType } from 'react';
import { DoomscrollScene, DriftScene, RetakeScene } from './GameScenes';

/** Poster art for the featured game, and the line that sells it. */
export const SCENES: readonly { id: string; Scene: ComponentType; pitch: string }[] = [
  { id: 'game', Scene: DriftScene, pitch: 'Your cursor stops being yours.' },
  { id: 'retake', Scene: RetakeScene, pitch: 'Co-op with your own past attempts.' },
  { id: 'feed', Scene: DoomscrollScene, pitch: 'The feed reads you back.' },
];

/** Which game is up today. Everyone gets the same one, and it moves on at midnight. */
export function gameOfTheDay(now: Date) {
  const day = Math.floor(
    (Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - Date.UTC(2026, 0, 1)) / 86_400_000,
  );
  return SCENES[((day % SCENES.length) + SCENES.length) % SCENES.length];
}
