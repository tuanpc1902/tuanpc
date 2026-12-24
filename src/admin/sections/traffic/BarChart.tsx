import { useEffect, useRef, useState } from 'react';

export interface BarDatum {
  /** Short axis label */
  label: string;
  /** Full text for the hover tip */
  tip: string;
  value: number;
}

const HEIGHT = 220;
const PAD = { top: 12, right: 8, bottom: 28, left: 34 };

/** Round the top of a bar by 4px, flat on the baseline (marks-and-anatomy: rounded data end). */
const barPath = (x: number, y: number, w: number, h: number) => {
  const r = Math.min(4, w / 2, h);
  return `M${x},${y + h} V${y + r} Q${x},${y} ${x + r},${y} H${x + w - r} Q${x + w},${y} ${x + w},${y + r} V${y + h} Z`;
};

const niceMax = (max: number) => {
  if (max <= 4) return 4;
  const step = 10 ** Math.floor(Math.log10(max));
  return Math.ceil(max / step) * step;
};

/**
 * One series of columns. Self-drawn SVG, sized to its container so text keeps its size on a phone.
 * Hover or tap a column for its number; the same numbers are in the table under the chart.
 */
export default function BarChart({ data, ariaLabel }: { data: BarDatum[]; ariaLabel: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(600);
  const [active, setActive] = useState<number | null>(null);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const update = () => setWidth(Math.max(240, el.clientWidth));
    update();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const max = niceMax(Math.max(0, ...data.map((d) => d.value)));
  const plotW = width - PAD.left - PAD.right;
  const plotH = HEIGHT - PAD.top - PAD.bottom;
  const step = plotW / Math.max(1, data.length);
  const barW = Math.max(2, Math.min(28, step - 2));
  const y = (v: number) => PAD.top + plotH - (v / max) * plotH;
  const every = Math.max(1, Math.ceil(64 / step));
  const ticks = [0, max / 2, max];
  const tipX = active === null ? 0 : PAD.left + step * active + step / 2;
  const tipSide = tipX > width * 0.6 ? 'left' : 'right';

  return (
    <div className="traffic-chart" ref={box} onPointerLeave={() => setActive(null)}>
      <svg width={width} height={HEIGHT} role="img" aria-label={ariaLabel}>
        {ticks.map((t) => (
          <g key={t}>
            <line className="traffic-grid" x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} />
            <text className="traffic-axis" x={PAD.left - 8} y={y(t) + 4} textAnchor="end">
              {Number.isInteger(t) ? t : ''}
            </text>
          </g>
        ))}
        {data.map((d, i) => {
          const cx = PAD.left + step * i + step / 2;
          const h = (d.value / max) * plotH;
          return (
            <g key={i}>
              {d.value > 0 && (
                <path
                  className={`traffic-bar${active === i ? ' is-active' : ''}`}
                  d={barPath(cx - barW / 2, y(d.value), barW, h)}
                />
              )}
              {i % every === 0 && (
                <text className="traffic-axis" x={cx} y={HEIGHT - 8} textAnchor="middle">
                  {d.label}
                </text>
              )}
              <rect
                className="traffic-hit"
                x={PAD.left + step * i}
                y={PAD.top}
                width={step}
                height={plotH}
                onPointerEnter={() => setActive(i)}
                onPointerDown={() => setActive(i)}
              />
            </g>
          );
        })}
      </svg>
      {active !== null && (
        <div className={`traffic-tip traffic-tip-${tipSide}`} style={{ left: tipX }} aria-hidden="true">
          <strong>{data[active].value}</strong>
          <span>{data[active].tip}</span>
        </div>
      )}
    </div>
  );
}
