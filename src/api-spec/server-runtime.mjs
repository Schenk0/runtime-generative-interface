// Generic mock HTTP dispatcher mounted into the WebContainer at /server/index.mjs.
//
// This file is hand-written and shipped verbatim. The route → handler wiring
// lives in ./routes.mjs, which is generated from the outer-app's spec.ts.
// Adding endpoints means editing spec.ts, not this file.

import { createServer } from 'node:http';
import { routeTable } from './routes.mjs';

const PORT = 4000;

const server = createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Content-Type', 'application/json');

  const url = new URL(req.url, `http://localhost:${PORT}`);
  const key = `${req.method} ${url.pathname}`;
  const handler = routeTable[key];

  if (!handler) {
    res.statusCode = 404;
    res.end(JSON.stringify({ error: `No route for ${key}` }));
    return;
  }

  try {
    const body = await handler(url);
    res.end(JSON.stringify(body));
  } catch (err) {
    res.statusCode = 500;
    res.end(JSON.stringify({ error: String(err && err.message ? err.message : err) }));
  }
});

server.listen(PORT, () => {
  console.log(`[mock-api] listening on :${PORT}`);
});
