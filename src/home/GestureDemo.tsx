import type { Gesture } from './gestures';
import './gesture-demo.css';

/** A thumbnail iPad with a finger on it, doing the thing. */
export default function GestureDemo({ id }: { id: Gesture['id'] }) {
  return (
    <span className="demo" data-demo={id} aria-hidden key={id}>
      <span className="demo-screen">
        <i className="demo-card prev" />
        <i className="demo-card front">
          <i className="demo-bar" />
        </i>
        <i className="demo-panel" />
      </span>
      <i className="demo-finger" />
    </span>
  );
}
