// @ts-check

/**
 * GET /api/activity — recent product events feed.
 *
 * ── SWAP TO REAL ────────────────────────────────────────────────────────────
 * Replace the mock body below with a real data source. The function signature
 * does not change. Example:
 *
 *   import { db } from '../db.mjs';
 *
 *   export async function getActivity() {
 *     const rows = await db.any(`
 *       select id, type, customer_id as "customerId",
 *              customer_name as "customerName", timestamp, detail
 *         from activity_events
 *        order by timestamp desc
 *        limit 100
 *     `);
 *     return { events: rows };
 *   }
 * ────────────────────────────────────────────────────────────────────────────
 *
 * @returns {Promise<import('../types').ActivityResponse>}
 */
export async function getActivity() {
  return { events: EVENTS };
}

/** @type {import('../types').ActivityEvent[]} */
const EVENTS = [
  { id: 'evt_10000', type: 'signup',         customerId: 'cus_1000', customerName: 'Acme Inc',          timestamp: '2026-04-30T21:00:00.000Z' },
  { id: 'evt_10001', type: 'feature_used',   customerId: 'cus_1014', customerName: 'Vandelay Studios',  timestamp: '2026-04-30T20:31:00.000Z', detail: 'cohort export' },
  { id: 'evt_10002', type: 'upgrade',        customerId: 'cus_1010', customerName: 'Massive Co',        timestamp: '2026-04-30T20:10:00.000Z', detail: 'pro→business' },
  { id: 'evt_10003', type: 'signup',         customerId: 'cus_1051', customerName: 'Globex Ltd',        timestamp: '2026-04-30T19:45:00.000Z' },
  { id: 'evt_10004', type: 'ticket_opened',  customerId: 'cus_1020', customerName: 'Weyland Group',     timestamp: '2026-04-30T18:21:00.000Z', detail: 'login flow broken' },
  { id: 'evt_10005', type: 'feature_used',   customerId: 'cus_1017', customerName: 'Oscorp Labs',       timestamp: '2026-04-30T17:55:00.000Z', detail: 'segment builder' },
  { id: 'evt_10006', type: 'churn',          customerId: 'cus_1021', customerName: 'LexCorp Systems',   timestamp: '2026-04-30T17:10:00.000Z' },
  { id: 'evt_10007', type: 'upgrade',        customerId: 'cus_1011', customerName: 'Pied Piper Ltd',    timestamp: '2026-04-30T16:30:00.000Z', detail: 'business→enterprise' },
  { id: 'evt_10008', type: 'feature_used',   customerId: 'cus_1018', customerName: 'Gringotts Co',      timestamp: '2026-04-30T15:42:00.000Z', detail: 'webhook delivery' },
  { id: 'evt_10009', type: 'signup',         customerId: 'cus_1052', customerName: 'Initech Group',     timestamp: '2026-04-30T15:00:00.000Z' },
  { id: 'evt_10010', type: 'downgrade',      customerId: 'cus_1023', customerName: 'Black Mesa Works',  timestamp: '2026-04-30T14:18:00.000Z', detail: 'pro→starter' },
  { id: 'evt_10011', type: 'ticket_opened',  customerId: 'cus_1004', customerName: 'Stark Group',       timestamp: '2026-04-30T13:45:00.000Z', detail: 'rate-limit on /api/export' },
  { id: 'evt_10012', type: 'feature_used',   customerId: 'cus_1019', customerName: 'Arasaka Ltd',       timestamp: '2026-04-30T13:00:00.000Z', detail: 'sso config' },
  { id: 'evt_10013', type: 'signup',         customerId: 'cus_1053', customerName: 'Umbrella Systems',  timestamp: '2026-04-30T12:33:00.000Z' },
  { id: 'evt_10014', type: 'upgrade',        customerId: 'cus_1006', customerName: 'Wonka Studios',     timestamp: '2026-04-30T11:55:00.000Z', detail: 'starter→pro' },
  { id: 'evt_10015', type: 'feature_used',   customerId: 'cus_1015', customerName: 'Cogswell Works',    timestamp: '2026-04-30T11:10:00.000Z', detail: 'cohort export' },
  { id: 'evt_10016', type: 'ticket_opened',  customerId: 'cus_1045', customerName: 'Beacon Systems',    timestamp: '2026-04-30T10:30:00.000Z', detail: 'cannot invite teammates' },
  { id: 'evt_10017', type: 'signup',         customerId: 'cus_1054', customerName: 'Stark Studios',     timestamp: '2026-04-30T09:55:00.000Z' },
  { id: 'evt_10018', type: 'feature_used',   customerId: 'cus_1043', customerName: 'Northstar Ltd',     timestamp: '2026-04-30T09:12:00.000Z', detail: 'audit log' },
  { id: 'evt_10019', type: 'churn',          customerId: 'cus_1046', customerName: 'Lattice Studios',   timestamp: '2026-04-30T08:40:00.000Z' },
  { id: 'evt_10020', type: 'upgrade',        customerId: 'cus_1027', customerName: 'Planet Express Ltd', timestamp: '2026-04-30T08:00:00.000Z', detail: 'starter→pro' },
  { id: 'evt_10021', type: 'feature_used',   customerId: 'cus_1042', customerName: 'Sagacity Co',       timestamp: '2026-04-30T07:25:00.000Z', detail: 'segment builder' },
  { id: 'evt_10022', type: 'ticket_opened',  customerId: 'cus_1031', customerName: 'Goliath Works',     timestamp: '2026-04-30T06:50:00.000Z', detail: 'data export stalled' },
  { id: 'evt_10023', type: 'signup',         customerId: 'cus_1055', customerName: 'Wayne Works',       timestamp: '2026-04-30T06:10:00.000Z' },
];
