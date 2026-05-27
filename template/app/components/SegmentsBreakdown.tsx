import { useEffect, useState } from 'react';
import { api, type Segment } from '../api-client';

const CARD_CLASS = 'rounded-[10px] border border-border bg-surface p-4';

export function SegmentsBreakdown() {
  const [segments, setSegments] = useState<Segment[] | null>(null);
  useEffect(() => { api.segments().then((r) => setSegments(r.segments)); }, []);

  if (!segments) {
    return (
      <div className={CARD_CLASS}>
        <div className="py-3 text-[13px] text-text-muted">Loading…</div>
      </div>
    );
  }

  return (
    <div className={CARD_CLASS}>
      <h2 className="m-0 mb-3 text-sm font-medium text-text">Segments by industry</h2>
      <ul className="m-0 list-none p-0">
        {segments.map((s, i) => (
          <li
            key={s.key}
            className={`py-2 text-[13px] ${i > 0 ? 'border-t border-border' : ''}`}
          >
            <div>
              <div className="flex justify-between gap-2">
                <span>{s.label}</span>
                <span className="text-text-muted tabular-nums">
                  {s.customerCount} · {(s.mrrShare * 100).toFixed(0)}%
                </span>
              </div>
              <div className="mt-1.5 h-1 w-full rounded-full bg-bg">
                <div
                  className="h-full rounded-[inherit] bg-ink-50"
                  style={{ width: `${s.mrrShare * 100}%` }}
                />
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
