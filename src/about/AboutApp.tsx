import { useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from 'react';
import { Button } from '../ios';
import AppShell from '../ios/AppShell';
import Glyph from '../ios/Glyph';
import AppArt from '../os/AppArt';
import { reducedMotion } from '../os/settings';
import { BIO, FORMSPREE_ENDPOINT, POSTS, SKILLS, type Post } from './data';
import './about.css';

export default function AboutApp() {
  const contact = useRef<HTMLElement>(null);
  const write = () => {
    contact.current?.scrollIntoView({
      behavior: reducedMotion() ? 'auto' : 'smooth',
      block: 'start',
    });
    contact.current?.querySelector('input')?.focus({ preventScroll: true });
  };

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
            <button onClick={write}>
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

          <Group title="Skills">
            <ul className="about-skills">
              {SKILLS.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
          </Group>

          <Group title="Résumé" flush>
            <a className="about-row" href="/printer/">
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

          <Group title="Writing" flush>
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

function Group({
  title,
  flush = false,
  ref,
  children,
}: {
  title: string;
  /** Rows that run edge to edge, rather than a padded card. */
  flush?: boolean;
  ref?: React.Ref<HTMLElement>;
  children: ReactNode;
}) {
  return (
    <section className="about-group" ref={ref}>
      <h2>{title}</h2>
      <div className="ios-card" data-flush={flush || undefined}>
        {children}
      </div>
    </section>
  );
}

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
  if (!url || url === '#') return <div className="about-row">{body}</div>;
  return (
    <a className="about-row" href={url} target="_blank" rel="noopener noreferrer">
      {body}
      <Glyph name="chevron-right" className="about-chevron" />
    </a>
  );
}

function GitHubMark() {
  return (
    <svg width="21" height="21" viewBox="0 0 16 16" fill="currentColor" aria-hidden>
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z" />
    </svg>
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
