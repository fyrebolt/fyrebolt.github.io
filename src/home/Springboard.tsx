import { useCallback, useEffect, useMemo, useRef, type CSSProperties } from 'react';
import { HOME_APPS, type AppDef } from '../os/apps';
import { stage } from '../os/stage';
import AppIcon from './AppIcon';
import AppLibrary, { SearchGlyph } from './AppLibrary';
import { flow, PAGE_BREAK, type HomeGrid, type Span } from './layout';
import { usePager } from './usePager';
import { usePullDown } from './usePullDown';
import { WIDGETS, type WidgetSize } from './widgets';
import './home.css';

type Item = { kind: 'app'; app: AppDef } | { kind: 'widget'; id: string };

/** Cells a widget covers. A phone's grid is finer, so they span more of it. */
const SPANS: Record<'ipad' | 'phone', Record<WidgetSize, Span>> = {
  ipad: { s: { w: 1, h: 1 }, m: { w: 2, h: 1 }, l: { w: 2, h: 2 } },
  phone: { s: { w: 2, h: 2 }, m: { w: 4, h: 2 }, l: { w: 4, h: 4 } },
};

const APP_ITEMS: Item[] = HOME_APPS.map((app) => ({ kind: 'app', app }));
const widget = (id: string): Item => ({ kind: 'widget', id });

/** In reading order; flow() decides where that puts them. */
const IPAD_ITEMS = [
  widget('profile'),
  widget('clock'),
  widget('calendar'),
  widget('today'),
  widget('tips'),
  widget('instagram'),
  ...APP_ITEMS,
];
const PHONE_ITEMS = [
  widget('profile'),
  ...APP_ITEMS,
  PAGE_BREAK,
  widget('clock'),
  widget('calendar'),
  widget('instagram'),
] as const;

/** The Home Screen: widgets and icons on their grid, a page at a time. */
export default function Springboard({
  grid,
  compact,
  onPage,
}: {
  grid: HomeGrid;
  compact: boolean;
  onPage?: (page: number, count: number, goTo: (i: number) => void) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const { cols, rows } = grid;
  const pages = useMemo(
    () =>
      flow<Item>(
        compact ? PHONE_ITEMS : IPAD_ITEMS,
        (it) =>
          it.kind === 'app'
            ? { w: 1, h: 1 }
            : SPANS[compact ? 'phone' : 'ipad'][WIDGETS[it.id].size],
        cols,
        rows,
      ),
    [compact, cols, rows],
  );
  const count = pages.length + 1;
  const first = useCallback(() => (ref.current?.scrollLeft ?? 0) < 2, []);
  usePullDown(ref, first);
  const { page, goTo } = usePager(ref, count);

  useEffect(() => onPage?.(page, count, goTo), [onPage, page, count, goTo]);
  useEffect(() => {
    stage.onHomeFlick = () => goTo(0);
    return () => {
      stage.onHomeFlick = null;
    };
  }, [goTo]);

  // A phone has a Search button where the dots are, and dots while it is moving
  // between pages. Straight to the document: this is once per frame of a swipe.
  const dots = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!compact || !el) return;
    let timer = 0;
    const onScroll = () => {
      dots.current?.setAttribute('data-paging', '');
      window.clearTimeout(timer);
      timer = window.setTimeout(() => dots.current?.removeAttribute('data-paging'), 1100);
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.clearTimeout(timer);
      el.removeEventListener('scroll', onScroll);
    };
  }, [compact]);

  return (
    <>
      <div
        className="pager"
        ref={ref}
        // The browser would rather drag a widget's link off somewhere.
        onDragStart={(e) => e.preventDefault()}
      >
        <div className="pager-track">
          {pages.map((items, p) => (
            <section
              key={p}
              className="home-page"
              aria-label={`Page ${p + 1} of ${count}`}
              // Off-screen pages stay out of the tab order.
              inert={p !== page}
            >
              <div className="home-grid" style={gridStyle(grid)}>
                {items.map(({ item, col, row, w, h }) => (
                  <div
                    key={item.kind === 'app' ? item.app.id : `w-${item.id}`}
                    className={item.kind === 'app' ? 'cell' : 'cell cell-widget'}
                    style={{
                      gridArea: `${row + 1} / ${col + 1} / span ${h} / span ${w}`,
                      ...(item.kind === 'widget' && widgetSize(item.id, w, h, grid)),
                    }}
                  >
                    {item.kind === 'app' ? (
                      <AppIcon app={item.app} place="page" />
                    ) : (
                      <WidgetFrame id={item.id} />
                    )}
                  </div>
                ))}
              </div>
            </section>
          ))}
          <section
            className="home-page page-library"
            aria-label={`App Library, page ${count} of ${count}`}
            inert={page !== count - 1}
          >
            <AppLibrary compact={compact} />
          </section>
        </div>
      </div>

      <div className="dots" aria-label="Pages" ref={dots}>
        {compact && (
          <button className="dots-search" onClick={() => stage.openPanel('search')}>
            <SearchGlyph />
            Search
          </button>
        )}
        {Array.from({ length: count }, (_, p) => (
          <button
            key={p}
            className="dot"
            aria-label={p === count - 1 ? 'App Library' : `Page ${p + 1}`}
            aria-current={p === page ? 'true' : undefined}
            onClick={() => goTo(p)}
          />
        ))}
      </div>
    </>
  );
}

/** What is left of its cells once the gaps around it are taken off. */
function widgetSize(id: string, w: number, h: number, grid: HomeGrid): CSSProperties {
  const width = w * grid.pitchX - grid.insetX;
  const height = h * grid.pitchY - grid.insetY;
  // A small one is square, however tall the rows of this phone happen to be.
  return { width, height: WIDGETS[id].size === 's' ? Math.min(width, height) : height };
}

function WidgetFrame({ id }: { id: string }) {
  const { Widget, size } = WIDGETS[id];
  return (
    <div className="widget" data-size={size} data-widget={id}>
      <Widget />
    </div>
  );
}

function gridStyle(g: HomeGrid): CSSProperties {
  return {
    left: g.left,
    top: g.top,
    gridTemplateColumns: `repeat(${g.cols}, ${g.pitchX}px)`,
    gridAutoRows: `${g.pitchY}px`,
  };
}
