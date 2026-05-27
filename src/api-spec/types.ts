/**
 * API contract types — single source of truth for response and query shapes.
 *
 * This file is consumed three ways:
 *   1. Outer-app TypeScript references it directly to render the system-prompt
 *      contract section and to type the codegen output.
 *   2. The same source is shipped verbatim into the WebContainer at
 *      `app/api-types.ts`, where the UI imports it (read-only for the agent).
 *   3. JSDoc in the .mjs handlers references it for type-checking via
 *      `import('../types').Kpis`.
 *
 * If you change a shape here, every consumer recompiles against the new form.
 * That's the property we want.
 */

export interface Kpis {
  mrr: number;
  arr: number;
  activeCustomers: number;
  churnRate: number;
  nps: number;
  asOf: string;
}

export interface RevenuePoint {
  date: string;
  revenue: number;
}

export interface RevenueResponse {
  range: string;
  points: RevenuePoint[];
}

export type RevenueRange = '30d' | '90d' | '1y';

export interface RevenueQuery {
  range?: RevenueRange;
}

export type CustomerPlan = 'starter' | 'pro' | 'business' | 'enterprise';

export interface Customer {
  id: string;
  name: string;
  plan: CustomerPlan;
  mrr: number;
  healthScore: number;
  lastSeen: string;
  owner: string;
}

export interface CustomersResponse {
  customers: Customer[];
}

export type ActivityType =
  | 'signup'
  | 'upgrade'
  | 'downgrade'
  | 'churn'
  | 'feature_used'
  | 'ticket_opened';

export interface ActivityEvent {
  id: string;
  type: ActivityType;
  customerId: string;
  customerName: string;
  timestamp: string;
  detail?: string;
}

export interface ActivityResponse {
  events: ActivityEvent[];
}

export interface Segment {
  key: string;
  label: string;
  customerCount: number;
  mrrShare: number;
}

export interface SegmentsResponse {
  segments: Segment[];
}
