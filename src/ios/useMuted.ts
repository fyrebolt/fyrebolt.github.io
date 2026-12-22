import { useCallback, useEffect, useState } from 'react';
import type { Voice } from '../utils/synth';

/** Whether one app is muted, remembered under `key` and passed on to its voice. */
export function useMuted(key: string, voice: Pick<Voice, 'setMuted'>) {
  const [muted, setMuted] = useState(() => {
    try {
      return localStorage.getItem(key) === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    voice.setMuted(muted);
    try {
      localStorage.setItem(key, muted ? '1' : '0');
    } catch {
      /* private mode — the preference just won't stick */
    }
  }, [key, muted, voice]);

  const toggle = useCallback(() => setMuted((m) => !m), []);
  return [muted, toggle] as const;
}
