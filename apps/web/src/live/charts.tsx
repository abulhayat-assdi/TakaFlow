// Small, dependency-free charts drawn as SVG. Colours come from CSS variables so
// the charts follow the app's palette.

export const chartColors = [
  'var(--c1)',
  'var(--c2)',
  'var(--c3)',
  'var(--c4)',
  'var(--c5)',
  'var(--c6)',
];

/** A ring split into parts; `parts` are shares of the whole, 0..1. */
export function Donut({
  parts,
  size = 168,
  thickness = 20,
  children,
  label,
}: {
  parts: { share: number; color: string }[];
  size?: number;
  thickness?: number;
  children?: React.ReactNode;
  label?: string;
}) {
  const r = (size - thickness) / 2;
  const circumference = 2 * Math.PI * r;
  const gap = parts.length > 1 ? 3 : 0;
  let offset = 0;
  return (
    <figure
      className="tf-donut"
      style={{ width: size, height: size }}
      aria-label={label}
      role={label ? 'img' : undefined}
    >
      <svg viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--track)"
          strokeWidth={thickness}
        />
        {parts.map((part, i) => {
          const length = Math.max(part.share * circumference - gap, 0.5);
          const dash = `${length} ${circumference - length}`;
          const circle = (
            <circle
              key={i}
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              stroke={part.color}
              strokeWidth={thickness}
              strokeDasharray={dash}
              strokeDashoffset={-offset}
              strokeLinecap={parts.length === 1 ? 'round' : 'butt'}
              transform={`rotate(-90 ${size / 2} ${size / 2})`}
            />
          );
          offset += part.share * circumference;
          return circle;
        })}
      </svg>
      {children && <figcaption>{children}</figcaption>}
    </figure>
  );
}

/** A progress ring for one share, 0..1 (values over 1 show as full, in the alert colour). */
export function Ring({
  share,
  size = 52,
  thickness = 6,
  children,
}: {
  share: number;
  size?: number;
  thickness?: number;
  children?: React.ReactNode;
}) {
  const over = share > 1;
  return (
    <Donut
      size={size}
      thickness={thickness}
      parts={[
        {
          share: Math.min(Math.max(share, 0), 1),
          color: over
            ? 'var(--coral)'
            : share > 0.85
              ? 'var(--marigold)'
              : 'var(--jade)',
        },
      ]}
    >
      {children}
    </Donut>
  );
}

/** Columns for a short run of values, the last one highlighted. */
export function Columns({
  values,
  labels,
  height = 64,
}: {
  values: number[];
  labels: string[];
  height?: number;
}) {
  const max = Math.max(...values, 1);
  return (
    <div className="tf-columns" style={{ height: height + 22 }}>
      {values.map((v, i) => (
        <div key={i} className="tf-column" data-last={i === values.length - 1}>
          <span style={{ height: Math.max((v / max) * height, v ? 6 : 3) }} />
          <small>{labels[i]}</small>
        </div>
      ))}
    </div>
  );
}
