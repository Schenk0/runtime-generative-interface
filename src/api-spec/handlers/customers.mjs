// @ts-check

/**
 * GET /api/customers — recent customer roster with health and ownership.
 *
 * ── SWAP TO REAL ────────────────────────────────────────────────────────────
 * Replace the mock body below with a real data source. The function signature
 * does not change. Example:
 *
 *   import { db } from '../db.mjs';
 *
 *   export async function getCustomers() {
 *     const rows = await db.any(`
 *       select id, name, plan, mrr, health_score as "healthScore",
 *              last_seen as "lastSeen", owner
 *         from customers
 *        order by last_seen desc
 *        limit 200
 *     `);
 *     return { customers: rows };
 *   }
 * ────────────────────────────────────────────────────────────────────────────
 *
 * @returns {Promise<import('../types').CustomersResponse>}
 */
export async function getCustomers() {
  return { customers: CUSTOMERS };
}

/** @type {import('../types').Customer[]} */
const CUSTOMERS = [
  { id: 'cus_1000', name: 'Acme Inc',          plan: 'starter',    mrr: 49,   healthScore: 36, lastSeen: '2026-04-24', owner: 'Peter Voss' },
  { id: 'cus_1001', name: 'Globex Labs',       plan: 'pro',        mrr: 299,  healthScore: 40, lastSeen: '2026-04-22', owner: 'Elena Park' },
  { id: 'cus_1002', name: 'Initech Co',        plan: 'pro',        mrr: 299,  healthScore: 43, lastSeen: '2026-04-21', owner: 'Joon Reyes' },
  { id: 'cus_1003', name: 'Umbrella Ltd',      plan: 'pro',        mrr: 299,  healthScore: 46, lastSeen: '2026-04-20', owner: 'Thandi Mbeki' },
  { id: 'cus_1004', name: 'Stark Group',       plan: 'pro',        mrr: 299,  healthScore: 49, lastSeen: '2026-04-19', owner: 'Will Chen' },
  { id: 'cus_1005', name: 'Wayne Systems',     plan: 'pro',        mrr: 299,  healthScore: 52, lastSeen: '2026-04-18', owner: 'Sara Liu' },
  { id: 'cus_1006', name: 'Wonka Studios',     plan: 'pro',        mrr: 299,  healthScore: 56, lastSeen: '2026-04-17', owner: 'Diego Hart' },
  { id: 'cus_1007', name: 'Cyberdyne Works',   plan: 'pro',        mrr: 299,  healthScore: 59, lastSeen: '2026-04-16', owner: 'Maya Okafor' },
  { id: 'cus_1008', name: 'Tyrell Inc',        plan: 'business',   mrr: 999,  healthScore: 62, lastSeen: '2026-04-15', owner: 'Peter Voss' },
  { id: 'cus_1009', name: 'Soylent Labs',      plan: 'business',   mrr: 999,  healthScore: 65, lastSeen: '2026-04-14', owner: 'Elena Park' },
  { id: 'cus_1010', name: 'Massive Co',        plan: 'business',   mrr: 999,  healthScore: 68, lastSeen: '2026-04-12', owner: 'Joon Reyes' },
  { id: 'cus_1011', name: 'Pied Piper Ltd',    plan: 'business',   mrr: 999,  healthScore: 71, lastSeen: '2026-04-11', owner: 'Thandi Mbeki' },
  { id: 'cus_1012', name: 'Dunder Group',      plan: 'business',   mrr: 999,  healthScore: 75, lastSeen: '2026-04-10', owner: 'Will Chen' },
  { id: 'cus_1013', name: 'Hooli Systems',     plan: 'business',   mrr: 999,  healthScore: 78, lastSeen: '2026-04-09', owner: 'Sara Liu' },
  { id: 'cus_1014', name: 'Vandelay Studios',  plan: 'enterprise', mrr: 4999, healthScore: 81, lastSeen: '2026-04-08', owner: 'Diego Hart' },
  { id: 'cus_1015', name: 'Cogswell Works',    plan: 'enterprise', mrr: 4999, healthScore: 84, lastSeen: '2026-04-07', owner: 'Maya Okafor' },
  { id: 'cus_1016', name: 'Spacely Inc',       plan: 'enterprise', mrr: 4999, healthScore: 87, lastSeen: '2026-04-06', owner: 'Peter Voss' },
  { id: 'cus_1017', name: 'Oscorp Labs',       plan: 'enterprise', mrr: 4999, healthScore: 91, lastSeen: '2026-04-05', owner: 'Elena Park' },
  { id: 'cus_1018', name: 'Gringotts Co',      plan: 'enterprise', mrr: 4999, healthScore: 94, lastSeen: '2026-04-03', owner: 'Joon Reyes' },
  { id: 'cus_1019', name: 'Arasaka Ltd',       plan: 'enterprise', mrr: 4999, healthScore: 97, lastSeen: '2026-04-02', owner: 'Thandi Mbeki' },
  { id: 'cus_1020', name: 'Weyland Group',     plan: 'starter',    mrr: 49,   healthScore: 20, lastSeen: '2026-04-29', owner: 'Will Chen' },
  { id: 'cus_1021', name: 'LexCorp Systems',   plan: 'starter',    mrr: 49,   healthScore: 23, lastSeen: '2026-04-28', owner: 'Sara Liu' },
  { id: 'cus_1022', name: 'Aperture Studios',  plan: 'starter',    mrr: 49,   healthScore: 27, lastSeen: '2026-04-27', owner: 'Diego Hart' },
  { id: 'cus_1023', name: 'Black Mesa Works',  plan: 'starter',    mrr: 49,   healthScore: 30, lastSeen: '2026-04-26', owner: 'Maya Okafor' },
  { id: 'cus_1024', name: 'Buy n Large Inc',   plan: 'starter',    mrr: 49,   healthScore: 33, lastSeen: '2026-04-25', owner: 'Peter Voss' },
  { id: 'cus_1025', name: 'Nakatomi Labs',     plan: 'starter',    mrr: 49,   healthScore: 36, lastSeen: '2026-04-24', owner: 'Elena Park' },
  { id: 'cus_1026', name: 'Krusty Krab Co',    plan: 'starter',    mrr: 49,   healthScore: 39, lastSeen: '2026-04-23', owner: 'Joon Reyes' },
  { id: 'cus_1027', name: 'Planet Express Ltd',plan: 'pro',        mrr: 299,  healthScore: 43, lastSeen: '2026-04-21', owner: 'Thandi Mbeki' },
  { id: 'cus_1028', name: 'Bluth Group',       plan: 'pro',        mrr: 299,  healthScore: 46, lastSeen: '2026-04-20', owner: 'Will Chen' },
  { id: 'cus_1029', name: 'Sterling Cooper Systems', plan: 'pro',  mrr: 299,  healthScore: 49, lastSeen: '2026-04-19', owner: 'Sara Liu' },
  { id: 'cus_1030', name: 'Pendant Studios',   plan: 'pro',        mrr: 299,  healthScore: 52, lastSeen: '2026-04-18', owner: 'Diego Hart' },
  { id: 'cus_1031', name: 'Goliath Works',     plan: 'pro',        mrr: 299,  healthScore: 55, lastSeen: '2026-04-17', owner: 'Maya Okafor' },
  { id: 'cus_1032', name: 'Macrosoft Inc',     plan: 'pro',        mrr: 299,  healthScore: 58, lastSeen: '2026-04-16', owner: 'Peter Voss' },
  { id: 'cus_1033', name: 'Dharma Labs',       plan: 'business',   mrr: 999,  healthScore: 62, lastSeen: '2026-04-15', owner: 'Elena Park' },
  { id: 'cus_1034', name: 'Nakatomi Trading Co', plan: 'business', mrr: 999,  healthScore: 65, lastSeen: '2026-04-14', owner: 'Joon Reyes' },
  { id: 'cus_1035', name: 'Zephyr Ltd',        plan: 'business',   mrr: 999,  healthScore: 68, lastSeen: '2026-04-13', owner: 'Thandi Mbeki' },
  { id: 'cus_1036', name: 'Helix Group',       plan: 'business',   mrr: 999,  healthScore: 71, lastSeen: '2026-04-11', owner: 'Will Chen' },
  { id: 'cus_1037', name: 'Sirius Systems',    plan: 'business',   mrr: 999,  healthScore: 74, lastSeen: '2026-04-10', owner: 'Sara Liu' },
  { id: 'cus_1038', name: 'Pinwheel Studios',  plan: 'business',   mrr: 999,  healthScore: 78, lastSeen: '2026-04-09', owner: 'Diego Hart' },
  { id: 'cus_1039', name: 'Lumon Works',       plan: 'enterprise', mrr: 4999, healthScore: 81, lastSeen: '2026-04-08', owner: 'Maya Okafor' },
  { id: 'cus_1040', name: 'Helios Inc',        plan: 'enterprise', mrr: 4999, healthScore: 84, lastSeen: '2026-04-07', owner: 'Peter Voss' },
  { id: 'cus_1041', name: 'Veridian Labs',     plan: 'enterprise', mrr: 4999, healthScore: 87, lastSeen: '2026-04-06', owner: 'Elena Park' },
  { id: 'cus_1042', name: 'Sagacity Co',       plan: 'enterprise', mrr: 4999, healthScore: 90, lastSeen: '2026-04-05', owner: 'Joon Reyes' },
  { id: 'cus_1043', name: 'Northstar Ltd',     plan: 'enterprise', mrr: 4999, healthScore: 94, lastSeen: '2026-04-04', owner: 'Thandi Mbeki' },
  { id: 'cus_1044', name: 'Cinder Group',      plan: 'enterprise', mrr: 4999, healthScore: 97, lastSeen: '2026-04-02', owner: 'Will Chen' },
];
