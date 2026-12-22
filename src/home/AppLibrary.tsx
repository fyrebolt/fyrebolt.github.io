import { useMemo, useState } from 'react';
import AppArt from '../os/AppArt';
import { HOME_APPS, type AppCategory } from '../os/apps';
import { isPlainClick } from '../os/links';
import { searchApps } from '../os/search';
import { stage } from '../os/stage';
import AppIcon from './AppIcon';

const SECTIONS: readonly { id: AppCategory; label: string }[] = [
  { id: 'essentials', label: 'Essentials' },
  { id: 'games', label: 'Games' },
  { id: 'creativity', label: 'Creativity' },
  { id: 'social', label: 'Social' },
];

/**
 * Everything on the iPad, sorted into what it is for. The last page of the Home
 * Screen, and what the button at the end of the Dock opens.
 */
export default function AppLibrary({ compact }: { compact: boolean }) {
  const [query, setQuery] = useState('');
  const found = useMemo(() => searchApps(query), [query]);

  return (
    <div className="library" data-scrolls data-compact={compact || undefined}>
      <label className="library-search">
        <SearchGlyph />
        <input
          type="text"
          inputMode="search"
          enterKeyHint="go"
          autoComplete="off"
          spellCheck={false}
          placeholder="App Library"
          aria-label="Search the App Library"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              if (query) setQuery('');
              // With nothing left to clear, it goes on to turn the page back.
              else e.currentTarget.blur();
            }
            if (e.key === 'Enter' && found[0]) stage.launch(found[0].id);
          }}
        />
      </label>

      {query.trim() ? (
        <ul className="library-list">
          {found.map((app) => (
            <li key={app.id}>
              <a
                href={app.route}
                onPointerEnter={() => void stage.load(app.id)}
                onClick={(e) => {
                  if (!isPlainClick(e)) return;
                  e.preventDefault();
                  stage.launch(app.id, {
                    from: e.currentTarget.querySelector<HTMLElement>('.icon-art'),
                  });
                }}
              >
                <span className="icon-art">
                  <AppArt id={app.id} />
                </span>
                <span>
                  <b>{app.label}</b>
                  <small>{app.blurb}</small>
                </span>
              </a>
            </li>
          ))}
          {!found.length && <li className="library-none">No Results</li>}
        </ul>
      ) : (
        <div className="library-grid">
          {SECTIONS.map(({ id, label }) => (
            <section key={id} className="folder" aria-label={label}>
              <div className="folder-box">
                {HOME_APPS.filter((a) => a.category === id).map((app) => (
                  <AppIcon key={app.id} app={app} place="library" label={false} />
                ))}
              </div>
              <h2 className="icon-label">{label}</h2>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

export function SearchGlyph() {
  return (
    <svg className="glyph-search" viewBox="0 0 16 16" fill="none" aria-hidden>
      <circle cx="6.75" cy="6.75" r="5" stroke="currentColor" strokeWidth="1.7" />
      <path d="M10.5 10.5 14.4 14.4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

/** The App Library's own icon: a folder of the four categories. */
export function LibraryGlyph() {
  return (
    <span className="art library-glyph" aria-hidden>
      <span className="library-glyph-grid">
        {SECTIONS.map(({ id }) => {
          const app = HOME_APPS.find((a) => a.category === id);
          return (
            app && (
              <span key={id}>
                <AppArt id={app.id} />
              </span>
            )
          );
        })}
      </span>
      <svg className="art-edge" viewBox="0 0 120 120">
        <use href="#icon-edge" />
      </svg>
    </span>
  );
}
