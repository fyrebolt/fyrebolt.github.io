// ===== What you can do with it =====
//
// This looks like an iPad, and it is reasonable to assume it only looks like
// one. The Tips widget says otherwise, a gesture at a time, and Settings has the
// whole list. GestureDemo.tsx draws the picture that goes with each.

export interface Gesture {
  id: 'home' | 'switch' | 'slide' | 'dock' | 'search' | 'control';
  title: string;
  body: string;
}

export const GESTURES: readonly Gesture[] = [
  {
    id: 'home',
    title: 'Go Home',
    body: 'Swipe up from the bottom edge of any app, or click the bar there.',
  },
  {
    id: 'switch',
    title: 'See Open Apps',
    body: 'Swipe up from the bottom and pause. Flick a card away to close it.',
  },
  {
    id: 'slide',
    title: 'Jump Between Apps',
    body: 'Swipe sideways along the bottom edge to get back to the last one.',
  },
  {
    id: 'control',
    title: 'Control Center',
    body: 'Swipe down from the top right corner, or click the battery.',
  },
  {
    id: 'search',
    title: 'Search',
    body: 'Swipe down on the Home Screen, or just start typing.',
  },
  {
    id: 'dock',
    title: 'Bring Up the Dock',
    body: 'In an app, swipe up a little from the bottom edge and let go.',
  },
];
