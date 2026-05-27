// @ts-check

/**
 * GET /api/kpis — top-line metrics for the dashboard.
 *
 * ── SWAP TO REAL ────────────────────────────────────────────────────────────
 * Replace the mock body below with a real data source. The function signature
 * does not change. Example with a SQL client:
 *
 *   import { db } from '../db.mjs';
 *
 *   export async function getKpis() {
 *     const row = await db.one(`
 *       select mrr, arr, active_customers, churn_rate, nps, as_of
 *         from metrics_current
 *     `);
 *     return {
 *       mrr: row.mrr, arr: row.arr,
 *       activeCustomers: row.active_customers,
 *       churnRate: row.churn_rate, nps: row.nps,
 *       asOf: row.as_of.toISOString(),
 *     };
 *   }
 * ────────────────────────────────────────────────────────────────────────────
 *
 * @returns {Promise<import('../types').Kpis>}
 */
export async function getKpis() {
  return {
    mrr: 482300,
    arr: 5787600,
    activeCustomers: 1247,
    churnRate: 0.024,
    nps: 42,
    asOf: '2026-04-30T00:00:00Z',
  };
}
