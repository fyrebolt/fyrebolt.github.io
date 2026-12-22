import { BIO } from '../../about/data';

/** The opening line of About Me. */
const HELLO = BIO[0]?.match(/^.*?[.!?](?=\s|$)/)?.[0];

/** Whose iPad this is. The one thing on the Home Screen every visitor came for. */
export default function ProfileWidget() {
  return (
    <div className="w-profile">
      <a className="w-profile-who" href="/about/">
        <span className="w-avatar" aria-hidden>
          HC
        </span>
        <span>
          <h1>Hastin Chen</h1>
          <p>Aspiring Software Developer</p>
        </span>
      </a>
      {HELLO && <p className="w-profile-hello">{HELLO}</p>}
      <div className="w-profile-links">
        <a href="/about/">About</a>
        <a href="/printer/">Résumé</a>
        <a href="https://github.com/fyrebolt" target="_blank" rel="noopener noreferrer">
          GitHub
        </a>
      </div>
    </div>
  );
}
