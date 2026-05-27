/**
 * Route metadata — single source of truth for HTTP shape and wiring.
 *
 * Adding an endpoint is a five-step ritual:
 *   1. Add the response/query types to ./types.ts
 *   2. Add a handler module under ./handlers/
 *   3. Add a row to the `routes` array below
 *   4. The codegen layer produces api-client.ts + server/routes.mjs from this file
 *   5. The contract renderer surfaces it in the agent's system prompt
 *
 * The agent never sees this file — it only sees the generated client and the
 * resulting `/api/...` HTTP surface inside the WebContainer.
 */

export interface RouteSpec {
  /** camelCase identifier used as the method name on the typed client (e.g. `api.kpis()`). */
  name: string;
  method: 'GET';
  path: string;
  /** Module name under handlers/ (e.g. 'kpis' → handlers/kpis.mjs). */
  handlerModule: string;
  /** Exported function name within the handler module. */
  handlerExport: string;
  /** TypeScript identifier for the response type, declared in types.ts. */
  responseType: string;
  /**
   * Query parameter spec, if any. The runtime parses these from the URL and
   * passes a single typed object to the handler. The codegen layer emits a
   * matching parameter on the client method.
   */
  query?: {
    /** TypeScript identifier for the query type, declared in types.ts. */
    typeName: string;
    /** Per-parameter parsing rules used by the generated server routes. */
    params: Array<{ name: string; kind: 'string' | 'number'; default?: string }>;
    /** True if the client method should make this argument optional. */
    optional?: boolean;
  };
  /** Short docstring rendered into the system prompt API contract. */
  doc: string;
}

export const routes: RouteSpec[] = [
  {
    name: 'kpis',
    method: 'GET',
    path: '/api/kpis',
    handlerModule: 'kpis',
    handlerExport: 'getKpis',
    responseType: 'Kpis',
    doc: 'Top-line metrics: MRR, ARR, active customer count, monthly churn rate, NPS.',
  },
  {
    name: 'revenue',
    method: 'GET',
    path: '/api/revenue',
    handlerModule: 'revenue',
    handlerExport: 'getRevenue',
    responseType: 'RevenueResponse',
    query: {
      typeName: 'RevenueQuery',
      params: [{ name: 'range', kind: 'string', default: "'30d'" }],
      optional: true,
    },
    doc: 'Daily revenue points for the chart. range ∈ "30d" | "90d" | "1y" (default "30d").',
  },
  {
    name: 'customers',
    method: 'GET',
    path: '/api/customers',
    handlerModule: 'customers',
    handlerExport: 'getCustomers',
    responseType: 'CustomersResponse',
    doc: 'Recent customer roster with health scores and ownership.',
  },
  {
    name: 'activity',
    method: 'GET',
    path: '/api/activity',
    handlerModule: 'activity',
    handlerExport: 'getActivity',
    responseType: 'ActivityResponse',
    doc: 'Recent product events: signups, upgrades, downgrades, churn, feature use, tickets.',
  },
  {
    name: 'segments',
    method: 'GET',
    path: '/api/segments',
    handlerModule: 'segments',
    handlerExport: 'getSegments',
    responseType: 'SegmentsResponse',
    doc: 'Customer segmentation by industry — count and MRR share per segment.',
  },
];
