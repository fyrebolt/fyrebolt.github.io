// ===== The device =====

import { useEffect, useState } from 'react';
import { deviceMetrics, type DeviceMetrics } from './layout.ts';

/** Whether the screen being looked at is itself something you touch. */
export const isTouchscreen = () => window.matchMedia('(pointer: coarse)').matches;

/**
 * The size and shape of the iPad for this window. On something you hold there
 * is already a bezel around the screen, so drawing another one inside it would
 * only cost room.
 */
export function measureDevice(expanded: boolean): DeviceMetrics {
  return deviceMetrics(window.innerWidth, window.innerHeight, {
    bleed: expanded || isTouchscreen(),
  });
}

export function useDevice(expanded: boolean): DeviceMetrics {
  const [metrics, setMetrics] = useState(() => measureDevice(expanded));
  useEffect(() => {
    const update = () => setMetrics(measureDevice(expanded));
    update();
    window.addEventListener('resize', update);
    const mq = window.matchMedia('(pointer: coarse)');
    mq.addEventListener('change', update);
    return () => {
      window.removeEventListener('resize', update);
      mq.removeEventListener('change', update);
    };
  }, [expanded]);
  return metrics;
}
