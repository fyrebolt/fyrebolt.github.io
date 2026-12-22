import type { ReactNode } from 'react';
import { gameOfTheDay } from '../home/widgets/scenes';
import AppShell from '../ios/AppShell';
import Glyph, { type GlyphName } from '../ios/Glyph';
import { GLYPHS } from '../ios/glyphs';
import Push from '../ios/Push';
import AppArt from '../os/AppArt';
import { appById, HOME_APPS } from '../os/apps';
import { useAppPage, useNow } from '../os/hooks';
import { stage } from '../os/stage';
import { PROJECTS, projectById, type Project } from './projects';
import './appstore.css';

/** Everything that is built into this iPad, except the shop itself. */
const BUILT_IN = HOME_APPS.filter((a) => a.id !== 'appstore' && a.id !== 'about');

export default function AppStore() {
  const { page, open, close } = useAppPage('/appstore/');
  const project = projectById(page);
  const now = useNow();

  return (
    <Push page={project ? <ProductPage project={project} onBack={close} /> : null} onBack={close}>
      <AppShell
        title="App Store"
        eyebrow={now.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })}
        plain
        maxWidth={1040}
        right={
          <a className="store-me" href="/about/" aria-label="About Hastin Chen">
            HC
          </a>
        }
      >
        <Today now={now} onOpen={open} />

        <Shelf title="Made for This iPad" note="Every one of these runs right here.">
          {BUILT_IN.map((app) => (
            <li key={app.id}>
              <a className="row" href={app.route} onPointerEnter={() => void stage.load(app.id)}>
                <span className="row-icon">
                  <AppArt id={app.id} />
                </span>
                <RowText name={app.label} detail={app.blurb} />
                <span className="get">Open</span>
              </a>
            </li>
          ))}
        </Shelf>

        <Shelf title="Projects" note="Placeholder entries for now.">
          {PROJECTS.map((p) => (
            <li key={p.id}>
              <button className="row" onClick={() => open(p.id)}>
                <ProjectIcon project={p} className="row-icon" />
                <RowText name={p.name} detail={`${p.category} · ${p.tagline}`} />
                <span className="get">Get</span>
              </button>
            </li>
          ))}
        </Shelf>
      </AppShell>
    </Push>
  );
}

/** The two big cards at the top: something to play, and something I made. */
function Today({ now, onOpen }: { now: Date; onOpen: (id: string) => void }) {
  const { id, Scene, pitch } = gameOfTheDay(now);
  const game = appById(id);
  const [featured] = PROJECTS;
  return (
    <div className="today">
      {game && (
        <a className="card ios-press" href={game.route} onPointerEnter={() => void stage.load(id)}>
          <Scene />
          <CardText label="Game of the Day" title={game.label} detail={pitch} />
        </a>
      )}
      <button
        className="card ios-press"
        style={{ background: featured.gradient }}
        onClick={() => onOpen(featured.id)}
      >
        <span className="card-mark">
          <ProjectGlyph glyph={featured.glyph} weight={1.2} />
        </span>
        <CardText label="Featured Project" title={featured.name} detail={featured.tagline} />
      </button>
    </div>
  );
}

function CardText({ label, title, detail }: { label: string; title: string; detail: string }) {
  return (
    <span className="card-text">
      <small>{label}</small>
      <strong>{title}</strong>
      <span>{detail}</span>
    </span>
  );
}

function Shelf({ title, note, children }: { title: string; note: string; children: ReactNode }) {
  return (
    <section className="shelf">
      <h2>{title}</h2>
      <p>{note}</p>
      <ul>{children}</ul>
    </section>
  );
}

function RowText({ name, detail }: { name: string; detail: string }) {
  return (
    <span className="row-text">
      <b>{name}</b>
      <small>{detail}</small>
    </span>
  );
}

function ProductPage({ project, onBack }: { project: Project; onBack: () => void }) {
  const { name, tagline, category, year, tags, url, screens, description } = project;
  return (
    <AppShell
      title={name}
      large={false}
      titleAfter={120}
      plain
      maxWidth={940}
      left={
        <button className="nav-back" onClick={onBack}>
          <Glyph name="chevron-left" size={25} weight={2.2} />
          App Store
        </button>
      }
    >
      <article className="product">
        <header className="product-head">
          <ProjectIcon project={project} className="product-icon" />
          <div>
            <h1>{name}</h1>
            <p>{tagline}</p>
            {url ? (
              <a className="get get-main" href={url} target="_blank" rel="noopener noreferrer">
                Open
              </a>
            ) : (
              <span className="get" data-off>
                Coming Soon
              </span>
            )}
          </div>
        </header>

        <dl className="product-facts">
          <Fact label="Category" value={category} />
          <Fact label="Year" value={year} />
          <Fact label="Built With" value={tags[0]} more={tags.slice(1).join(', ')} />
          <Fact label="Link" value={url ? new URL(url).host : '—'} />
        </dl>

        <div className="product-screens" aria-label="Screenshots">
          {screens.map((background, i) => (
            <span key={i} style={{ background }}>
              <ProjectGlyph glyph={project.glyph} weight={1.4} />
            </span>
          ))}
        </div>

        <p className="product-about">{description}</p>

        <h2>Information</h2>
        <dl className="product-info">
          <div>
            <dt>Developer</dt>
            <dd>Hastin Chen</dd>
          </div>
          <div>
            <dt>Category</dt>
            <dd>{category}</dd>
          </div>
          <div>
            <dt>Built With</dt>
            <dd>{tags.join(', ')}</dd>
          </div>
          <div>
            <dt>Year</dt>
            <dd>{year}</dd>
          </div>
        </dl>
      </article>
    </AppShell>
  );
}

function Fact({ label, value, more }: { label: string; value: string; more?: string }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{value}</dd>
      {more && <dd className="more">{more}</dd>}
    </div>
  );
}

function ProjectIcon({ project, className }: { project: Project; className: string }) {
  return (
    <span className={className}>
      <span className="art project-icon" style={{ background: project.gradient }}>
        <ProjectGlyph glyph={project.glyph} />
      </span>
    </span>
  );
}

/** One of our own line icons if there is one by that name, otherwise whatever was typed. */
function ProjectGlyph({ glyph, weight = 1.8 }: { glyph: string; weight?: number }) {
  if (glyph in GLYPHS) return <Glyph name={glyph as GlyphName} size="1em" weight={weight} />;
  return <span aria-hidden>{glyph}</span>;
}
