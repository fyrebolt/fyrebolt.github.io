import { useState, type ReactNode } from 'react';
import { Group } from '../ios';
import Alert from '../ios/Alert';
import Glyph from '../ios/Glyph';
import { HOME_APPS } from '../os/apps';
import { setFullScreen } from '../os/fullscreen';
import { useOS } from '../os/hooks';
import { DEFAULTS, setSettings } from '../os/settings';
import { stage } from '../os/stage';

const THANKS = [
  { name: 'Lucide', for: 'Icons', href: 'https://lucide.dev' },
  { name: 'Inter', for: 'Typeface', href: 'https://rsms.me/inter/' },
  { name: 'PDF.js', for: 'Printer', href: 'https://mozilla.github.io/pdf.js/' },
  { name: 'FFmpeg', for: 'Camera and GIF Shop', href: 'https://ffmpegwasm.netlify.app' },
];

export default function AboutPage() {
  const open = useOS((s) => s.running.length);
  const [asking, setAsking] = useState(false);
  const { width, height } = stage.metrics;
  return (
    <>
      <Group flush>
        <Fact name="Name">Hastin’s iPad</Fact>
        <Fact name="Model">A Website</Fact>
        <Fact name="Software">React, TypeScript, Vite</Fact>
        <Fact name="Display">
          {Math.round(width)} × {Math.round(height)}
        </Fact>
        <Fact name="Apps">
          {HOME_APPS.length} installed, {open} open
        </Fact>
        <Away name="Source Code" href="https://github.com/fyrebolt/fyrebolt.github.io">
          GitHub
        </Away>
      </Group>

      <Group title="With Thanks To" flush>
        {THANKS.map((t) => (
          <Away key={t.name} name={t.name} href={t.href}>
            {t.for}
          </Away>
        ))}
      </Group>

      <Group
        flush
        note="Appearance, wallpaper, brightness, sound and motion. Anything made or saved in an app stays."
      >
        <button className="ios-row settings-reset" onClick={() => setAsking(true)}>
          Reset All Settings
        </button>
      </Group>

      {asking && (
        <Alert
          title="Reset All Settings?"
          message="They go back to how they were on your first visit."
          action="Reset"
          danger
          onConfirm={() => {
            setFullScreen(false);
            setSettings(DEFAULTS);
          }}
          onClose={() => setAsking(false)}
        />
      )}
    </>
  );
}

function Fact({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="ios-row">
      <span className="settings-name">{name}</span>
      <span className="settings-value">{children}</span>
    </div>
  );
}

function Away({ name, href, children }: { name: string; href: string; children: ReactNode }) {
  return (
    <a className="ios-row" href={href} target="_blank" rel="noopener noreferrer">
      <span className="settings-name">{name}</span>
      <span className="settings-value">{children}</span>
      <Glyph name="arrow-up-right" size={17} weight={2.2} />
    </a>
  );
}
