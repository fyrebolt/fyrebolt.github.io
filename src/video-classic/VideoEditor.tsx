import { useEffect, useRef } from 'react';
import Glyph from '../ios/Glyph';
import Scroll from '../ios/Scroll';
import { useAppPage } from '../os/hooks';
import { navigate } from '../os/router';
import { TOOLS, toolById } from './tools/registry';

/**
 * The first editor, one tool to a page. The tools are kept as they were; this is
 * the frame around them: a list down the side, or along the top of a narrow
 * window, and the chosen one next to it. Which one that is stays in the address
 * (/video-classic/#<id>), so a tool can be linked to.
 */
export default function VideoEditor() {
  const { page } = useAppPage('/video-classic/');
  const tool = toolById(page);
  const Tool = tool.component;

  // Along the top, the list is wider than the window: keep the chosen one in it.
  const list = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = list.current;
    const on = el?.querySelector<HTMLElement>('[aria-current]');
    if (el && on) el.scrollLeft = on.offsetLeft - (el.clientWidth - on.offsetWidth) / 2;
  }, [tool.id]);

  return (
    <div className="classic">
      <aside className="classic-side">
        <a className="nav-back" href="/video/">
          <Glyph name="chevron-left" size={25} weight={2.2} />
          Camera
        </a>
        <h1>Classic</h1>
        <nav aria-label="Editing tools" ref={list}>
          {TOOLS.map((t) => (
            <button
              key={t.id}
              className="classic-link"
              data-tint={t.tint}
              aria-current={t.id === tool.id ? 'page' : undefined}
              onClick={() => navigate(`/video-classic/#${t.id}`, { replace: true })}
            >
              <Glyph name={t.icon} size={21} />
              {t.label}
            </button>
          ))}
        </nav>
        <p>Runs entirely in your browser.</p>
      </aside>

      {/* A tool is a page of its own, so each one opens at the top. */}
      <Scroll className="classic-page" role="main" key={tool.id}>
        <h2>{tool.label}</h2>
        <p className="classic-blurb">{tool.blurb}</p>
        <div className="classic-tool">
          <Tool />
        </div>
      </Scroll>
    </div>
  );
}
