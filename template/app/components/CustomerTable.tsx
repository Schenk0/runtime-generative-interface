import { useEffect, useState } from 'react';
import { api, type Customer } from '../api-client';

const CARD_CLASS = 'relative z-[1] mb-6 rounded-[10px] border border-border bg-surface p-4';
const HEALTH_BASE =
  'inline-block min-w-[40px] rounded px-1.5 py-0.5 text-center text-[10px] font-semibold uppercase tracking-wider';

function healthClass(score: number) {
  if (score >= 70) return `${HEALTH_BASE} bg-ink-50 text-ink-950`;
  if (score >= 40) return `${HEALTH_BASE} bg-ink-600 text-ink-100`;
  return `${HEALTH_BASE} border border-dashed border-ink-400 bg-ink-800 text-ink-200`;
}

export function CustomerTable() {
  const [customers, setCustomers] = useState<Customer[] | null>(null);
  useEffect(() => { api.customers().then((r) => setCustomers(r.customers)); }, []);

  if (!customers) {
    return (
      <div className={CARD_CLASS}>
        <div className="py-3 text-[13px] text-text-muted">Loading customers…</div>
      </div>
    );
  }

  return (
    <div className={CARD_CLASS}>
      <h2 className="m-0 mb-3 text-sm font-medium text-text">Customers</h2>
      <table className="w-full border-collapse text-[13px]">
        <thead>
          <tr>
            {['Customer', 'Plan', 'MRR', 'Health', 'Owner', 'Last seen'].map((h) => (
              <th
                key={h}
                className="border-b border-border px-2.5 py-2 text-left text-[10px] font-semibold uppercase tracking-[0.14em] text-text-muted"
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {customers.slice(0, 25).map((c) => (
            <tr key={c.id}>
              <td className="border-b border-border px-2.5 py-2">{c.name}</td>
              <td className="border-b border-border px-2.5 py-2">{c.plan}</td>
              <td className="border-b border-border px-2.5 py-2">${c.mrr.toLocaleString()}</td>
              <td className="border-b border-border px-2.5 py-2">
                <span className={healthClass(c.healthScore)}>{c.healthScore}</span>
              </td>
              <td className="border-b border-border px-2.5 py-2">{c.owner}</td>
              <td className="border-b border-border px-2.5 py-2">{c.lastSeen}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
