import { useEffect, useState } from 'react';
import { api, type Kpis } from '../api-client';

const fmt = {
  money: (n: number) => '$' + n.toLocaleString(undefined, { maximumFractionDigits: 0 }),
  pct: (n: number) => (n * 100).toFixed(1) + '%',
  int: (n: number) => n.toLocaleString(),
};

const ROW_CLASS =
  'relative z-[1] my-6 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5';
const CARD_CLASS = 'rounded-[10px] border border-border bg-surface p-3.5';
const LABEL_CLASS =
  'text-[10px] font-semibold uppercase tracking-[0.14em] text-text-muted';
const VALUE_CLASS = 'mt-1.5 text-2xl font-normal tracking-tight text-text';

export function KpiCards() {
  const [data, setData] = useState<Kpis | null>(null);
  useEffect(() => { api.kpis().then(setData); }, []);

  if (!data) {
    return (
      <div className={ROW_CLASS}>
        <div className="py-3 text-[13px] text-text-muted">Loading…</div>
      </div>
    );
  }

  return (
    <div className={ROW_CLASS}>
      <div className={CARD_CLASS}>
        <div className={LABEL_CLASS}>MRR</div>
        <div className={VALUE_CLASS}>{fmt.money(data.mrr)}</div>
      </div>
      <div className={CARD_CLASS}>
        <div className={LABEL_CLASS}>ARR</div>
        <div className={VALUE_CLASS}>{fmt.money(data.arr)}</div>
      </div>
      <div className={CARD_CLASS}>
        <div className={LABEL_CLASS}>Active customers</div>
        <div className={VALUE_CLASS}>{fmt.int(data.activeCustomers)}</div>
      </div>
      <div className={CARD_CLASS}>
        <div className={LABEL_CLASS}>Churn (monthly)</div>
        <div className={VALUE_CLASS}>{fmt.pct(data.churnRate)}</div>
      </div>
      <div className={CARD_CLASS}>
        <div className={LABEL_CLASS}>NPS</div>
        <div className={VALUE_CLASS}>{data.nps}</div>
      </div>
    </div>
  );
}
