// ===== Widgets =====
//
// What can go on the Home Screen besides icons. Springboard.tsx decides the
// order. Everything on them is real — the visitor's own clock and calendar, the
// site's own numbers — because a widget with made-up contents is a picture of
// a widget.

import type { ComponentType } from 'react';
import CalendarWidget from './widgets/CalendarWidget';
import ClockWidget from './widgets/ClockWidget';
import InstagramWidget from './widgets/InstagramWidget';
import ProfileWidget from './widgets/ProfileWidget';
import TipsWidget from './widgets/TipsWidget';
import TodayWidget from './widgets/TodayWidget';

/** Small is a square, medium two of them side by side, large four. */
export type WidgetSize = 's' | 'm' | 'l';

export const WIDGETS: Record<string, { size: WidgetSize; Widget: ComponentType }> = {
  profile: { size: 'm', Widget: ProfileWidget },
  clock: { size: 's', Widget: ClockWidget },
  calendar: { size: 's', Widget: CalendarWidget },
  today: { size: 'l', Widget: TodayWidget },
  tips: { size: 'm', Widget: TipsWidget },
  instagram: { size: 'm', Widget: InstagramWidget },
};
