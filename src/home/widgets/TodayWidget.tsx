import { appById } from '../../os/apps';
import { useNow } from '../../os/hooks';
import { stage } from '../../os/stage';
import { gameOfTheDay } from './scenes';

/** One of the site's own games each day, in rotation. */
export default function TodayWidget() {
  const { id, Scene, pitch } = gameOfTheDay(useNow());
  const app = appById(id);
  if (!app) return null;

  return (
    <a
      className="w-today"
      href={app.route}
      data-scene={id}
      onPointerEnter={() => void stage.load(id)}
    >
      <Scene />
      <span className="w-today-text">
        <span className="w-label">Game of the Day</span>
        <strong>{app.label}</strong>
        <span>{pitch}</span>
      </span>
      <span className="w-today-play">Play</span>
    </a>
  );
}
