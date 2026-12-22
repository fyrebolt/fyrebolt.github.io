import {
  Component,
  createElement,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { focusPage } from '../ios/focus';
import Spinner from '../ios/Spinner';
import { AppArtwork } from './AppArt';
import { appById, type AppDef } from './apps';
import { AppContext, useOS } from './hooks';
import { stage } from './stage';
import { CardHandle } from './Switcher';

/**
 * One app's window. It exists from the moment the app is opened until it is
 * thrown away in the switcher; the stage decides where it is and how big.
 */
export default function AppWindow({ id }: { id: string }) {
  const app = appById(id);
  const root = useRef<HTMLElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const cover = useRef<HTMLDivElement>(null);
  const [overlay, setOverlay] = useState<HTMLElement | null>(null);

  const active = useOS((s) => s.view === 'app' && s.front === id && !s.panel);
  const context = useMemo(() => ({ id, active, overlay }), [id, active, overlay]);

  useLayoutEffect(() => {
    if (!root.current || !frame.current || !content.current || !cover.current) return;
    stage.attachWindow(id, {
      root: root.current,
      frame: frame.current,
      content: content.current,
      cover: cover.current,
    });
    return () => stage.attachWindow(id, null);
  }, [id]);

  // Hand the keyboard over with the screen: once an app is in front, keys go to
  // it, not to the icon that was clicked to open it. Coming back, that means to
  // whatever they were going to before, like a message half written.
  const last = useRef<HTMLElement | null>(null);
  const takeKeys = useCallback(() => {
    const el = content.current;
    if (!el) return;
    const idle = () => document.activeElement === el || !el.contains(document.activeElement);
    if (idle() && last.current && el.contains(last.current)) {
      last.current.focus({ preventScroll: true });
    }
    if (idle()) focusPage(el);
  }, []);
  useEffect(() => {
    if (!active) return;
    takeKeys();
    // Nothing can have the keyboard while it is hidden, and the stage may only be
    // about to show this window. It will have by the time it is done here.
    if (!content.current?.contains(document.activeElement)) queueMicrotask(takeKeys);
  }, [active, takeKeys]);

  if (!app) return null;
  return (
    <section
      ref={root}
      className={app.statusBar === 'light' ? 'win always-dark' : 'win'}
      aria-label={app.label}
      data-app={id}
    >
      <div ref={frame} className="win-frame" style={{ background: app.background }}>
        <div
          ref={content}
          className="win-content"
          tabIndex={-1}
          inert={!active}
          onFocus={(e) => {
            if (e.target !== e.currentTarget) last.current = e.target;
          }}
          // Using an app is what makes it the most recent one.
          onPointerDownCapture={() => stage.commitRecency()}
        >
          <AppContext value={context}>
            <CrashGuard app={app}>
              <AppBody app={app} onReady={takeKeys} />
            </CrashGuard>
            {/* Sheets and dialogs portal into here, so they belong to the window. */}
            <div ref={setOverlay} className="win-overlay" />
          </AppContext>
        </div>
        <div ref={cover} className="win-cover" aria-hidden>
          <AppArtwork id={id} />
        </div>
      </div>
      <CardHandle id={id} />
    </section>
  );
}

/**
 * The app itself, or what stands in for it until its code arrives.
 *
 * If the code is already here the app mounts straight away, before its window
 * starts moving. If it turns up halfway through the opening animation it waits
 * for the landing: mounting is the one thing expensive enough to be seen.
 */
function AppBody({ app, onReady }: { app: AppDef; onReady: () => void }) {
  const App = useOS(() => stage.moduleFor(app.id));
  const failed = useOS(() => stage.failed(app.id));
  const moving = useOS((s) => s.moving);
  const [mounted, setMounted] = useState(App !== undefined);
  const [cold] = useState(App === undefined);

  if (App && !mounted && !moving) setMounted(true);
  useEffect(() => {
    if (mounted) onReady();
  }, [mounted, onReady]);
  if (App && mounted) {
    return (
      <div className={cold ? 'app app-late' : 'app'}>
        {/* Not made here: the stage loads each app's component once and keeps it. */}
        {createElement(App)}
      </div>
    );
  }
  if (failed) {
    return (
      <Trouble
        app={app}
        title={`${app.label} couldn’t be opened`}
        body="It didn’t finish downloading. Check your connection and try again."
        onRetry={() => void stage.load(app.id)}
      />
    );
  }
  return (
    <div className="app-splash">
      {/* Only while there is something to wait for, and not just the landing. */}
      {!App && <Spinner size={34} label={`Opening ${app.label}`} />}
    </div>
  );
}

function Trouble({
  app,
  title,
  body,
  onRetry,
}: {
  app: AppDef;
  title: string;
  body: string;
  onRetry: () => void;
}) {
  return (
    <div className="app-trouble" role="alert" data-tone={app.statusBar}>
      <h2>{title}</h2>
      <p>{body}</p>
      <button className="ios-btn ios-btn-primary" onClick={onRetry}>
        Try Again
      </button>
    </div>
  );
}

/**
 * Every app shares one page now, so one of them throwing must not take the
 * others — or the iPad — down with it.
 */
class CrashGuard extends Component<
  { app: AppDef; children: ReactNode },
  { crashed: boolean }
> {
  state = { crashed: false };

  static getDerivedStateFromError() {
    return { crashed: true };
  }

  componentDidCatch(error: unknown) {
    console.error(`${this.props.app.label} crashed`, error);
  }

  render() {
    if (!this.state.crashed) return this.props.children;
    return (
      <Trouble
        app={this.props.app}
        title={`${this.props.app.label} quit unexpectedly`}
        body="Something went wrong inside the app. The rest of the iPad is fine."
        onRetry={() => this.setState({ crashed: false })}
      />
    );
  }
}
