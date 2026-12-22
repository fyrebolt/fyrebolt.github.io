import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
} from 'react';
import ProjectIcon from '../appstore/ProjectIcon';
import AppIcon from '../home/AppIcon';
import GitHubMark from '../ios/GitHubMark';
import Glyph from '../ios/Glyph';
import AppArt from './AppArt';
import { appById, HOME_APPS, type AppDef } from './apps';
import { useOS } from './hooks';
import { isPlainClick } from './links';
import { SUGGESTED, type Place } from './places';
import { pulls } from './pull';
import { searchEverything, type Hit, type HitGroup } from './search';
import { stage } from './stage';
import { usePull } from './usePull';
import './search.css';

const pull = pulls.search;

/** How many apps are suggested: a row of them, or two on a phone. */
const SUGGESTIONS = 8;

const suggested: HitGroup = {
  title: 'Shortcuts',
  hits: SUGGESTED.map((place) => ({ kind: 'place', place })),
};

/**
 * Drawn down over the Home Screen, or summoned by typing. It looks through
 * everything on the iPad: the apps, and what is inside them.
 */
export default function Search({ compact }: { compact: boolean }) {
  const open = useOS((s) => s.panel === 'search');
  const running = useOS((s) => s.running);
  const home = useOS((s) => s.view === 'home');
  const [wasOpen, setWasOpen] = useState(open);
  const [query, setQuery] = useState('');
  /** Which result the Return key would open. */
  const [at, setAt] = useState(-1);
  const [recent, setRecent] = useState(() => suggest(running));
  const root = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const veil = usePull('search');

  // Every visit starts afresh. Not on the way out: it would change as it leaves.
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setQuery('');
      setAt(-1);
      setRecent(suggest(running));
    }
  } else if (!open && home) {
    // Ready before it is wanted: it can be seen from the first moment of a pull.
    const next = suggest(running);
    if (next.some((app, i) => app !== recent[i])) setRecent(next);
  }

  const groups = useMemo(() => (query.trim() ? searchEverything(query) : [suggested]), [query]);
  const hits = groups.flatMap((g) => g.hits);

  useLayoutEffect(() => {
    pull.attach(root.current, stage.recede);
    return () => pull.attach(null);
  }, []);

  // Before the browser gets any further, so that whatever key or finger opened
  // it goes on into the field: a letter is typed, a phone brings up its keyboard.
  useLayoutEffect(() => {
    pull.to(open);
    if (!open) return;
    const field = input.current;
    const before = document.activeElement as HTMLElement | null;
    list.current?.scrollTo(0, 0);
    field?.focus({ preventScroll: true });
    return () => {
      field?.blur();
      before?.focus?.({ preventScroll: true });
    };
  }, [open]);

  // The field can lose the keyboard: scrolling the results by finger puts a
  // phone's away. Whatever is typed after that is still meant for it.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
      if (document.activeElement === input.current) return;
      if (e.key === 'Escape') stage.closePanel();
      else if (/^[\p{L}\p{N}]$/u.test(e.key) || e.key === 'Backspace' || e.key === 'ArrowDown') {
        input.current?.focus({ preventScroll: true });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  useEffect(() => {
    if (at >= 0) document.getElementById(`hit-${at}`)?.scrollIntoView({ block: 'nearest' });
  }, [at]);

  const type = (text: string) => {
    setQuery(text);
    setAt(text.trim() ? 0 : -1);
    list.current?.scrollTo(0, 0);
  };
  const onKeyDown = (e: KeyboardEvent) => {
    // Halfway through a character made of several, the keys belong to that.
    if (e.nativeEvent.isComposing) return;
    if (e.key === 'ArrowDown') setAt(Math.min(hits.length - 1, at + 1));
    else if (e.key === 'ArrowUp') setAt(Math.max(query.trim() ? 0 : -1, at - 1));
    else if (e.key === 'Enter') document.getElementById(`hit-${at}`)?.click();
    else if (e.key === 'Escape') stage.closePanel();
    else return;
    e.preventDefault();
    e.stopPropagation();
  };

  let index = 0;
  return (
    <div
      ref={root}
      className="search"
      role="dialog"
      aria-label="Search"
      aria-hidden={!open}
      inert={!open}
      onKeyDown={onKeyDown}
      // Pressing on something in here doesn't take the keyboard from the field.
      onMouseDown={(e) => {
        if (e.target !== input.current) e.preventDefault();
      }}
      onWheel={(e) => {
        // Down from the Home Screen with a wheel, and back up with one.
        if (!query && e.deltaY > 12) stage.closePanel();
      }}
    >
      <div className="search-veil" {...veil} />
      <div className="search-body">
        <div className="search-top">
          <label className="search-field">
            <Glyph name="search" size="1.15em" weight={2.3} />
            <input
              ref={input}
              type="text"
              inputMode="search"
              enterKeyHint="go"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              placeholder="Search"
              role="combobox"
              aria-label="Search this iPad"
              aria-expanded={hits.length > 0}
              aria-controls="search-hits"
              aria-autocomplete="list"
              aria-activedescendant={hits[at] ? `hit-${at}` : undefined}
              value={query}
              onChange={(e) => type(e.target.value)}
            />
            {query && (
              <button
                className="search-clear"
                aria-label="Clear"
                onClick={() => {
                  type('');
                  input.current?.focus();
                }}
              >
                <Glyph name="x" size="68%" weight={3} />
              </button>
            )}
          </label>
          {compact && (
            <button className="search-close" aria-label="Close" onClick={() => stage.closePanel()}>
              <Glyph name="x" size="46%" weight={2.4} />
            </button>
          )}
        </div>

        <div
          className="search-list"
          ref={list}
          data-scrolls
          // Reading the results, not typing: give them the keyboard's half back.
          onTouchMove={() => input.current?.blur()}
        >
          {!query.trim() && (
            <section aria-label="Suggestions">
              <h2>Suggestions</h2>
              <div className="search-card search-apps">
                {recent.map((app) => (
                  <AppIcon key={app.id} app={app} place="search" />
                ))}
              </div>
            </section>
          )}
          <div id="search-hits" role="listbox" aria-label="Results">
            {groups.map((group) => (
              <section key={group.title} role="group" aria-label={group.title}>
                <h2>{group.title}</h2>
                <div className="search-card">
                  {group.hits.map((hit, i) => {
                    const n = index++;
                    return (
                      <Row
                        key={hit.kind === 'app' ? hit.app.id : hit.place.id}
                        hit={hit}
                        n={n}
                        large={group.title === 'Top Hit' && i === 0}
                        chosen={n === at}
                        onPoint={() => setAt(n)}
                      />
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
          {query.trim() && !hits.length && (
            <p className="search-none" role="status">
              No Results
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

/** Whatever was used last, then everything else in its usual order. */
function suggest(running: readonly string[]): AppDef[] {
  const used = [...running].reverse().flatMap((id) => appById(id) ?? []);
  return [...new Set([...used.filter((a) => !a.unlisted), ...HOME_APPS])].slice(0, SUGGESTIONS);
}

/** One result. A real link, like everything else that opens something. */
function Row({
  hit,
  n,
  large,
  chosen,
  onPoint,
}: {
  hit: Hit;
  n: number;
  large: boolean;
  chosen: boolean;
  onPoint: () => void;
}) {
  const app = hit.kind === 'app' ? hit.app : appById(hit.place.app);
  const title = hit.kind === 'app' ? hit.app.label : hit.place.title;
  const detail = hit.kind === 'app' ? hit.app.blurb : hit.place.detail;
  const go = (e: MouseEvent<HTMLAnchorElement>) => {
    if (!isPlainClick(e)) return;
    if (!app) return stage.closePanel();
    e.preventDefault();
    stage.launch(app.id, {
      from: e.currentTarget.querySelector<HTMLElement>('.hit-icon'),
      // An app is opened where it was left; somewhere in one, exactly there.
      url: hit.kind === 'place' ? hit.place.url : undefined,
    });
  };
  return (
    <a
      id={`hit-${n}`}
      className="hit"
      role="option"
      aria-selected={chosen}
      data-large={large || undefined}
      tabIndex={-1}
      draggable={false}
      href={hit.kind === 'app' ? hit.app.route : hit.place.url}
      target={app ? undefined : '_blank'}
      rel={app ? undefined : 'noopener noreferrer'}
      onClick={go}
      onPointerEnter={() => app && void stage.load(app.id)}
      // Moved, not merely found underneath when the list scrolled past.
      onPointerMove={() => !chosen && onPoint()}
    >
      <span className="hit-icon">
        {hit.kind === 'app' ? <AppArt id={hit.app.id} /> : <PlaceIcon place={hit.place} />}
      </span>
      <span className="hit-text">
        <b>{title}</b>
        <small>{detail}</small>
      </span>
      <Glyph
        name={app ? 'corner-down-left' : 'arrow-up-right'}
        className="hit-key"
        size="1.15em"
        weight={2.2}
      />
    </a>
  );
}

function PlaceIcon({ place }: { place: Place }) {
  if (place.project) return <ProjectIcon project={place.project} />;
  return (
    <span className="art hit-tile" style={{ background: place.tint }}>
      {place.glyph === 'github' ? (
        <GitHubMark size="58%" />
      ) : (
        <Glyph name={place.glyph} size="58%" weight={2} />
      )}
    </span>
  );
}
