// @ts-check

/**
 * GET /api/revenue — daily revenue points for the chart.
 *
 * ── SWAP TO REAL ────────────────────────────────────────────────────────────
 * Replace the mock body below with a real data source. The function signature
 * does not change. Example:
 *
 *   import { db } from '../db.mjs';
 *
 *   export async function getRevenue({ range = '30d' }) {
 *     const days = DAYS[range];
 *     const rows = await db.any(`
 *       select day::text as date, revenue
 *         from revenue_daily
 *        where day > now() - $1::interval
 *        order by day
 *     `, [`${days} days`]);
 *     return { range, points: rows };
 *   }
 * ────────────────────────────────────────────────────────────────────────────
 *
 * @param {import('../types').RevenueQuery} [query]
 * @returns {Promise<import('../types').RevenueResponse>}
 */
export async function getRevenue(query) {
  const range = query?.range ?? '30d';
  const days = range === '1y' ? 365 : range === '90d' ? 90 : 30;
  // Deterministic pseudo-random so the chart looks alive but reproducible.
  const points = [];
  const today = new Date('2026-04-30T00:00:00Z');
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setUTCDate(d.getUTCDate() - i);
    const date = d.toISOString().slice(0, 10);
    const seed = (d.getUTCFullYear() * 372 + (d.getUTCMonth() + 1) * 31 + d.getUTCDate()) % 997;
    const noise = (Math.sin(seed) + 1) / 2;
    const trend = (days - i) / days;
    const revenue = Math.round(8000 + 9000 * noise + 5000 * trend);
    points.push({ date, revenue });
  }
  return { range, points };
}
