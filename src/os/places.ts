// ===== Places =====
//
// The things inside the apps that somebody might come looking for by name: a
// project, a setting, the résumé. Search looks through them, and the ones marked
// `quick` are also what holding an app's icon offers.
//
// Whatever an app already keeps a list of is read from that list, so a project
// added to the App Store can be found here without anyone doing anything.

import { POSTS, SKILLS } from '../about/data.ts';
import { PROJECTS, type Project } from '../appstore/projects.ts';
import type { GlyphName } from '../ios/glyphs.ts';
import { SETTINGS_PAGES } from '../settings/pages.ts';

export interface Place {
  id: string;
  title: string;
  /** The line under it. */
  detail: string;
  /** What it is listed under in Search. */
  group: 'About Me' | 'Projects' | 'Settings';
  /** The app it is in. Left out for somewhere else on the web. */
  app?: string;
  url: string;
  /** What else it might be called. */
  words?: string;
  /** Its picture: a glyph on a tile of this colour, or a project's own icon. */
  glyph: GlyphName | 'github';
  tint: string;
  project?: Project;
  quick?: boolean;
}

export const PLACES: readonly Place[] = [
  {
    id: 'resume',
    title: 'Résumé',
    detail: 'Opens in Printer',
    group: 'About Me',
    app: 'printer',
    url: '/printer/',
    words: 'cv curriculum vitae experience education work history job pdf',
    glyph: 'file-text',
    tint: '#12b5a5',
  },
  {
    id: 'contact',
    title: 'Get in Touch',
    detail: 'About Me',
    group: 'About Me',
    app: 'about',
    url: '/about/#contact',
    words: 'contact message email mail hire write say hello',
    glyph: 'message-square',
    tint: '#30b651',
    quick: true,
  },
  {
    id: 'skills',
    title: 'Skills',
    detail: SKILLS.join(', '),
    group: 'About Me',
    app: 'about',
    url: '/about/#skills',
    words: 'languages frameworks tools stack technologies',
    glyph: 'code-xml',
    tint: '#ff8a1f',
    quick: true,
  },
  {
    id: 'writing',
    title: 'Writing',
    detail: 'About Me',
    group: 'About Me',
    app: 'about',
    url: '/about/#writing',
    words: 'blog posts articles essays',
    glyph: 'pen-line',
    tint: '#ff8a1f',
    quick: true,
  },
  ...POSTS.map(
    (post): Place => ({
      id: `post-${post.id}`,
      title: post.title,
      detail: `Writing · ${post.date}`,
      group: 'About Me',
      app: 'about',
      url: '/about/#writing',
      words: `blog post article ${post.tags.join(' ')}`,
      glyph: 'pen-line',
      tint: '#ff8a1f',
    }),
  ),
  {
    id: 'github',
    title: 'GitHub',
    detail: 'github.com/fyrebolt',
    group: 'About Me',
    url: 'https://github.com/fyrebolt',
    words: 'source code repositories open',
    glyph: 'github',
    tint: '#1f2328',
  },
  ...PROJECTS.map(
    (project, i): Place => ({
      id: project.id,
      title: project.name,
      detail: `${project.category} · ${project.tagline}`,
      group: 'Projects',
      app: 'appstore',
      url: `/appstore/#${project.id}`,
      // Not "project": all of them are, and that is what the App Store is for.
      words: `${project.tags.join(' ')} ${project.year}`,
      glyph: 'layers',
      tint: '#0a84ff',
      project,
      quick: i < 3,
    }),
  ),
  ...SETTINGS_PAGES.map(
    (page): Place => ({
      id: `settings-${page.id}`,
      title: page.title,
      detail: 'Settings',
      group: 'Settings',
      app: 'settings',
      url: `/settings/#${page.id}`,
      words: page.words,
      glyph: page.glyph,
      tint: page.tint,
      quick: page.id === 'display' || page.id === 'wallpaper' || page.id === 'gestures',
    }),
  ),
];

/** What is offered before anything has been typed. */
export const SUGGESTED = ['resume', 'contact', 'settings-gestures'].flatMap(
  (id) => PLACES.find((p) => p.id === id) ?? [],
);
