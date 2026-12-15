/**
 * Grade A+ HTTP Security Headers middleware for Node HTTP / Express / Connect servers.
 * Usage: app.use(applySecurityHeaders);
 */
export const GRADE_A_PLUS_HEADERS = {
  'Strict-Transport-Security': 'max-age=63072000; includeSubDomains; preload',
  'Content-Security-Policy':
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'; upgrade-insecure-requests",
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Resource-Policy': 'same-origin',
};

export function applySecurityHeaders(_req, res, next) {
  res.removeHeader?.('X-Powered-By');
  for (const [header, value] of Object.entries(GRADE_A_PLUS_HEADERS)) {
    res.setHeader(header, value);
  }
  if (typeof next === 'function') {
    next();
  }
}
