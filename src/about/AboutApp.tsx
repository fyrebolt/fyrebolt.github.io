import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Button, Group } from '../ios';
import AppShell from '../ios/AppShell';
import GitHubMark from '../ios/GitHubMark';
import Glyph from '../ios/Glyph';
import AppArt from '../os/AppArt';
import { navigate, normalizePath, onNavigate } from '../os/router';
import { reducedMotion } from '../os/settings';
import { stage } from '../os/stage';
import { BIO, FORMSPREE_ENDPOINT, POSTS, SKILLS, type Post } from './data';
import './about.css';

const ROUTE = '/about/';

type Section = 'skills' | 'writing' | 'contact';

export default function AboutApp() {
  const skills = useRef<HTMLElement>(null);
  const writing = useRef<HTMLElement>(null);
  const contact = useRef<HTMLElement>(null);

  const show = (section: Section) => {
    const el = { skills, writing, contact }[section].current;
    el?.scrollIntoView({
      // Already there by the time the window has finished opening.
      behavior: reducedMotion() || stage.state.moving ? 'auto' : 'smooth',
      block: 'start',
    });
    if (section === 'contact') el?.querySelector('input')?.focus({ preventScroll: true });
  };

  // Links straight to a part of the page: /about/#contact, and what Search finds.
  useEffect(() => {
    const follow = () => {
      const { pathname, hash } = window.location;
      const section = hash.slice(1);
      if (normalizePath(pathname) !== ROUTE || !isSection(section)) return;
      show(section);
      // That was where to go, not where it is. Kept, it would drag the page back
      // there every time the app is opened again.
      navigate(ROUTE, { replace: true });
    };
    follow();
    return onNavigate(follow);
  }, []);

  return (
    <AppShell title="Hastin Chen" large={false} titleAfter={170} maxWidth={980}>
      <div className="about">
        <header className="about-card-who">
          <span className="about-avatar" aria-hidden>
            HC
          </span>
          <h1>Hastin Chen</h1>
          <p>Aspiring Software Developer</p>
          <nav className="about-actions" aria-label="Shortcuts">
            <a href="/printer/">
              <Glyph name="file-text" size={21} weight={1.9} />
              Résumé
            </a>
            <a href="https://github.com/fyrebolt" target="_blank" rel="noopener noreferrer">
              <GitHubMark />
              GitHub
            </a>
            <button onClick={() => show('contact')}>
              <Glyph name="message-square" size={21} weight={1.9} />
              Message
            </button>
          </nav>
        </header>

        <div className="about-groups">
          <Group title="About">
            {BIO.map((p) => (
              <p key={p} className="about-bio">
                {p}
              </p>
            ))}
          </Group>

          <Group title="Skills" ref={skills}>
            <ul className="about-skills">
              {SKILLS.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
          </Group>

          <Group title="Résumé" flush>
            <a className="ios-row about-row" href="/printer/">
              <span className="about-row-icon">
                <AppArt id="printer" />
              </span>
              <span className="about-row-text">
                <b>View My Résumé</b>
                <small>Opens in Printer</small>
              </span>
              <Glyph name="chevron-right" className="about-chevron" />
            </a>
          </Group>

          <Group title="Writing" ref={writing} flush>
            {POSTS.map((post) => (
              <PostRow key={post.id} post={post} />
            ))}
          </Group>

          <Group title="Get in Touch" ref={contact}>
            <ContactForm />
          </Group>
        </div>
      </div>
    </AppShell>
  );
}

const isSection = (id: string): id is Section =>
  id === 'skills' || id === 'writing' || id === 'contact';

function PostRow({ post }: { post: Post }) {
  const { title, date, excerpt, tags, url } = post;
  const body = (
    <span className="about-row-text">
      <b>{title}</b>
      <span>{excerpt}</span>
      <small>{[date, ...tags].join(' · ')}</small>
    </span>
  );
  // Not published anywhere yet: nothing to open, so nothing that looks as if it would.
  if (!url || url === '#') return <div className="ios-row about-row">{body}</div>;
  return (
    <a className="ios-row about-row" href={url} target="_blank" rel="noopener noreferrer">
      {body}
      <Glyph name="chevron-right" className="about-chevron" />
    </a>
  );
}

type SendState = 'idle' | 'sending' | 'sent' | 'failed';
const BLANK = { name: '', email: '', message: '' };

function ContactForm() {
  const [form, setForm] = useState(BLANK);
  const [state, setState] = useState<SendState>('idle');

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setState('sending');
    let ok = false;
    try {
      const res = await fetch(FORMSPREE_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      ok = res.ok;
    } catch {
      /* offline, or blocked: the same thing to whoever wrote the message */
    }
    if (ok) setForm(BLANK);
    setState(ok ? 'sent' : 'failed');
    setTimeout(() => setState('idle'), 5000);
  };

  const set =
    (k: keyof typeof form) => (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <form className="about-form" onSubmit={onSubmit}>
      <label>
        <span>Name</span>
        <input value={form.name} onChange={set('name')} required autoComplete="name" />
      </label>
      <label>
        <span>Email</span>
        <input
          type="email"
          value={form.email}
          onChange={set('email')}
          required
          autoComplete="email"
        />
      </label>
      <label>
        <span>Message</span>
        <textarea rows={4} value={form.message} onChange={set('message')} required />
      </label>
      <div className="about-send">
        <span role="status" data-bad={state === 'failed' || undefined}>
          {state === 'failed' && 'That didn’t go through. Please try again.'}
          {state === 'sent' && 'Thanks! I’ll get back to you soon.'}
        </span>
        <Button type="submit" variant="primary" disabled={state === 'sending'}>
          {state === 'sending' ? 'Sending…' : 'Send'}
        </Button>
      </div>
    </form>
  );
}
