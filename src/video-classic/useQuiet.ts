import { useEffect, type RefObject } from 'react';
import { useAppActive } from '../os/hooks';

/**
 * Stops a preview when another app takes the screen. Previews loop until they are
 * stopped, sound and all, and this app is still running behind the next one. An
 * export is left to finish.
 */
export function useQuiet(player: RefObject<{ stop(): void } | null>, exporting: boolean) {
  const active = useAppActive();
  useEffect(() => {
    if (!active && !exporting) player.current?.stop();
  }, [active, exporting, player]);
}
