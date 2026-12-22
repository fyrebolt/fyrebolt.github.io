// ===== The device =====

import { useEffect, useState } from 'react';
import { deviceMetrics, type DeviceMetrics, type Insets } from './layout.ts';

/** What the key next to the space bar is called on the visitor's keyboard. */
export const COMMAND = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl';

/** A shortcut, the way it is written on that keyboard: ⇧⌘Z, or Ctrl+Shift+Z. */
export const shortcut = (key: string, shift = false) =>
  COMMAND === '⌘' ? `${shift ? '⇧' : ''}⌘${key}` : `Ctrl+${shift ? 'Shift+' : ''}${key}`;

/** Whether the screen being looked at is itself something you touch. */
export const isTouchscreen = () => window.matchMedia('(pointer: coarse)').matches;

/**
 * Nothing but CSS is told where the notch is, so something has to be laid out
 * by it and measured. It also changes size when they move, which nothing else
 * announces.
 */
let ruler: HTMLElement | null = null;
function insetRuler(): HTMLElement {
  if (ruler) return ruler;
  ruler = document.createElement('div');
  ruler.setAttribute('aria-hidden', 'true');
  ruler.style.cssText = `position: fixed; top: 0; left: 0; visibility: hidden; pointer-events: none;
    padding: env(safe-area-inset-top, 0px) env(safe-area-inset-right, 0px)
      env(safe-area-inset-bottom, 0px) env(safe-area-inset-left, 0px)`;
  document.body.append(ruler);
  return ruler;
}

function safeArea(): Insets {
  const s = getComputedStyle(insetRuler());
  return {
    top: parseFloat(s.paddingTop) || 0,
    right: parseFloat(s.paddingRight) || 0,
    bottom: parseFloat(s.paddingBottom) || 0,
    left: parseFloat(s.paddingLeft) || 0,
  };
}

/**
 * The size and shape of the iPad for this window. On something you hold there
 * is already a bezel around the screen, so drawing another one inside it would
 * only cost room.
 */
export function measureDevice(expanded: boolean): DeviceMetrics {
  return deviceMetrics(window.innerWidth, window.innerHeight, {
    bleed: expanded || isTouchscreen(),
    safe: safeArea(),
    px: 1 / (window.devicePixelRatio || 1),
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
    const insets = new ResizeObserver(update);
    insets.observe(insetRuler(), { box: 'border-box' });
    return () => {
      insets.disconnect();
      window.removeEventListener('resize', update);
      mq.removeEventListener('change', update);
    };
  }, [expanded]);
  return metrics;
}
