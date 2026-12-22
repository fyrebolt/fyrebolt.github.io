import './spinner.css';

const SPOKES = [0, 1, 2, 3, 4, 5, 6, 7];

/** Something is on its way, and there is no telling how long it will be. */
export default function Spinner({ size = 28, label }: { size?: number; label: string }) {
  return (
    <span className="spinner" role="status" aria-label={label}>
      <svg viewBox="0 0 20 20" width={size} height={size} aria-hidden>
        {SPOKES.map((i) => (
          <path
            key={i}
            d="M10 2.1v3.7"
            transform={`rotate(${i * 45} 10 10)`}
            opacity={0.2 + (i / 7) * 0.8}
          />
        ))}
      </svg>
    </span>
  );
}
