import type { GlyphName } from '../ios/glyphs.ts';

export interface SettingsPage {
  /** After the # in its address: /settings/#wallpaper. */
  id: string;
  title: string;
  glyph: GlyphName;
  tint: string;
  /** What else someone might call it, for Search. */
  words: string;
}

/** Everything in Settings, in the order it is listed there. */
export const SETTINGS_PAGES: readonly SettingsPage[] = [
  {
    id: 'display',
    title: 'Display & Brightness',
    glyph: 'sun',
    tint: '#0a7aff',
    words: 'dark mode light appearance theme night automatic full screen dim',
  },
  {
    id: 'wallpaper',
    title: 'Wallpaper',
    glyph: 'image',
    tint: '#23a5d8',
    words: 'background picture home screen tide dusk meadow slate',
  },
  {
    id: 'sounds',
    title: 'Sounds',
    glyph: 'volume-2',
    tint: '#ff2d55',
    words: 'volume silent mute quiet loud audio',
  },
  {
    id: 'motion',
    title: 'Motion',
    glyph: 'blend',
    tint: '#24a148',
    words: 'reduce motion animation accessibility',
  },
  {
    id: 'gestures',
    title: 'Gestures & Keyboard',
    glyph: 'pointer',
    tint: '#5e5ce6',
    words: 'help how to use tips swipe multitasking shortcuts keys',
  },
  {
    id: 'about',
    title: 'About This iPad',
    glyph: 'info',
    tint: '#8e8e93',
    words: 'general version software source code credits licences reset information',
  },
];
