import { useEffect, useState } from 'react';
import { api, type ActivityEvent } from '../api-client';

const CARD_CLASS = 'relative z-[1] mb-6 rounded-[10px] border border-border bg-surface p-4';

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.round(diff / 60000);
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.round(h / 24)}d ago`;
}

export function ActivityFeed() {
  const [events, setEvents] = useState<ActivityEvent[] | null>(null);
  useEffect(() => { api.activity().then((r) => setEvents(r.events)); }, []);

  if (!events) {
    return (
      <div className={CARD_CLASS}>
        <div className="py-3 text-[13px] text-text-muted">Loading activity…</div>
      </div>
    );
  }

  return (
    <div className={CARD_CLASS}>
      <h2 className="m-0 mb-3 text-sm font-medium text-text">Recent activity</h2>
      <ul className="m-0 list-none p-0">
        {events.slice(0, 20).map((e) => (
          <li
            key={e.id}
            className="flex items-center justify-between gap-2.5 border-b border-border py-2 text-[13px]"
          >
            <div className="min-w-0">
              <span className="mr-2 inline-block rounded-sm bg-bg px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-text-dim">
                {e.type}
              </span>
              <strong>{e.customerName}</strong>
              {e.detail && <span className="text-text-muted"> · {e.detail}</span>}
            </div>
            <span className="whitespace-nowrap text-[11px] text-text-muted">
              {timeAgo(e.timestamp)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
