// @ts-check

/**
 * GET /api/segments — customer segmentation breakdown.
 *
 * ── SWAP TO REAL ────────────────────────────────────────────────────────────
 * Replace the mock body below with a real data source. The function signature
 * does not change. Example:
 *
 *   import { db } from '../db.mjs';
 *
 *   export async function getSegments() {
 *     const rows = await db.any(`
 *       select key, label, customer_count as "customerCount",
 *              mrr_share as "mrrShare"
 *         from segments_current
 *        order by mrr_share desc
 *     `);
 *     return { segments: rows };
 *   }
 * ────────────────────────────────────────────────────────────────────────────
 *
 * @returns {Promise<import('../types').SegmentsResponse>}
 */
export async function getSegments() {
  return {
    segments: [
      { key: 'industry:saas',       label: 'SaaS',       customerCount: 412, mrrShare: 0.34 },
      { key: 'industry:fintech',    label: 'Fintech',    customerCount: 218, mrrShare: 0.21 },
      { key: 'industry:ecommerce',  label: 'E-commerce', customerCount: 287, mrrShare: 0.18 },
      { key: 'industry:healthcare', label: 'Healthcare', customerCount: 134, mrrShare: 0.12 },
      { key: 'industry:education',  label: 'Education',  customerCount: 96,  mrrShare: 0.08 },
      { key: 'industry:other',      label: 'Other',      customerCount: 100, mrrShare: 0.07 },
    ],
  };
}
