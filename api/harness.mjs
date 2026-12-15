import { createHarnessMiddleware } from '../harness/web/middleware.mjs';

const middleware = createHarnessMiddleware();

export default function handler(req, res) {
  return middleware(req, res, () => {
    res.statusCode = 404;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: 'Endpoint Harness tidak ditemukan.' }));
  });
}
