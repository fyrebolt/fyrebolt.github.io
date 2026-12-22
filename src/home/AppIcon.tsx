import AppArt from '../os/AppArt';
import type { AppDef } from '../os/apps';
import { useIcon } from '../os/hooks';
import { isPlainClick } from '../os/links';
import { stage, type IconPlace } from '../os/stage';

/**
 * An app's icon, wherever one is drawn. It is a real link to the app's own
 * address, so it can be opened in a new tab, copied, or middle-clicked like any
 * other; a plain click opens the app in place instead.
 */
export default function AppIcon({
  app,
  place,
  label = true,
}: {
  app: AppDef;
  place: IconPlace;
  label?: boolean;
}) {
  const art = useIcon<HTMLSpanElement>(app.id, place);
  const prefetch = () => void stage.load(app.id);

  return (
    <a
      className="icon"
      href={app.route}
      draggable={false}
      aria-label={app.label}
      title={label ? undefined : app.label}
      onPointerEnter={prefetch}
      onPointerDown={prefetch}
      onFocus={prefetch}
      onClick={(e) => {
        if (!isPlainClick(e)) return;
        e.preventDefault();
        stage.launch(app.id, { from: art.current });
      }}
    >
      <span ref={art} className="icon-art">
        <AppArt id={app.id} />
      </span>
      {label && <span className="icon-label">{app.label}</span>}
    </a>
  );
}
