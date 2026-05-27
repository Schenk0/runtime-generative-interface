import { useEffect, useState } from 'react';
import { api, type RevenueResponse } from '../api-client';

const CARD_CLASS = 'rounded-[10px] border border-border bg-surface p-4';

export function RevenueChart() {
  const [data, setData] = useState<RevenueResponse | null>(null);
  const [range, setRange] = useState<'30d' | '90d' | '1y'>('30d');

  useEffect(() => { api.revenue({range}).then(setData); }, [range]);

  if (!data) {
    return (
      <div className={CARD_CLASS}>
        <div className="py-3 text-[13px] text-text-muted">Loading…</div>
      </div>
    );
  }

  const points = data.points;
  const max = Math.max(...points.map((p) => p.revenue));
  const min = Math.min(...points.map((p) => p.revenue));
  const W = 600;
  const H = 180;
  const xs = (i: number) => (i / Math.max(1, points.length - 1)) * W;
  const ys = (v: number) => H - ((v - min) / Math.max(1, max - min)) * (H - 20) - 10;
  const path = points.map((p, i) => `${xs(i)},${ys(p.revenue)}`).join(' ');
  const area = `0,${H} ${path} ${W},${H}`;

  return (
    <div className={CARD_CLASS}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="m-0 text-sm font-medium text-text">Revenue</h2>
        <div className="flex gap-1">
          {(['30d', '90d', '1y'] as const).map((r) => {
            const active = range === r;
            return (
              <button
                key={r}
                className={
                  'cursor-pointer rounded border px-2.5 py-[3px] text-[11px] font-medium uppercase tracking-wider ' +
                  (active
                    ? 'border-ink-50 bg-ink-50 text-ink-950'
                    : 'border-border bg-surface text-text-muted hover:text-text')
                }
                onClick={() => setRange(r)}
              >
                {r}
              </button>
            );
          })}
        </div>
      </div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        className="mt-3 h-[180px] w-full"
      >
        <polygon points={area} className="fill-ink-600" />
        <polyline
          points={path}
          className="fill-none stroke-ink-50 stroke-2"
        />
      </svg>
    </div>
  );
}
