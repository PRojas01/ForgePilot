const express = require('express');
const path = require('path');
const { scanComponents, getComponent, searchComponents, getStats, CATEGORIES } = require('./api/registry');

const app = express();
const PORT = process.env.PORT || 3000;
const PUBLIC = path.join(__dirname, 'public');

// ── Simple in-memory rate limiter ────────────────────────────────────────────
const rateLimit = {};
const RATE_LIMIT_CLEANUP = 300000; // 5 min cleanup interval
setInterval(() => {
  const now = Date.now();
  for (const [ip, times] of Object.entries(rateLimit)) {
    rateLimit[ip] = times.filter(t => now - t < 60000);
    if (rateLimit[ip].length === 0) delete rateLimit[ip];
  }
}, RATE_LIMIT_CLEANUP).unref();

function simpleRateLimit(windowMs = 60000, max = 100) {
  return (req, res, next) => {
    const ip = req.ip || req.connection.remoteAddress;
    const now = Date.now();
    if (!rateLimit[ip]) rateLimit[ip] = [];
    rateLimit[ip] = rateLimit[ip].filter(t => now - t < windowMs);
    if (rateLimit[ip].length >= max) {
      return res.status(429).json({ error: 'Too many requests' });
    }
    rateLimit[ip].push(now);
    next();
  };
}

// ── Security headers middleware ──────────────────────────────────────────────
function securityHeaders(req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'");
  res.setHeader('Referrer-Policy', 'same-origin');
  next();
}

app.use(simpleRateLimit());
app.use(securityHeaders);
app.use(express.static(PUBLIC));
app.use(express.json());

// ── API Routes ──────────────────────────────────────────────────────────────

app.get('/api/stats', (req, res) => {
  try { res.json(getStats()); }
  catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/components', (req, res) => {
  try {
    const { category, search } = req.query;
    if (search) return res.json(searchComponents(search));
    if (category) return res.json(scanComponents()[category] || []);
    res.json(scanComponents());
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/components/:category/:name', (req, res) => {
  try {
    const component = getComponent(req.params.category, req.params.name);
    if (!component) return res.status(404).json({ error: 'Component not found' });
    res.json(component);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/install/:category/:name', (req, res) => {
  const { category, name } = req.params;
  const component = getComponent(category, name);
  if (!component) return res.status(404).json({ error: 'Component not found' });
  res.json({
    command: `forgepilot install ${category} ${name}`,
    oneLiner: `npx -y forgepilot install ${category} ${name}`,
    category, name,
  });
});

// ── API 404 ─────────────────────────────────────────────────────────────────
app.all('/api/*', (req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// ── SPA fallback ────────────────────────────────────────────────────────────
app.get('*', (req, res) => {
  res.sendFile(path.join(PUBLIC, 'index.html'));
});

// ── Start ───────────────────────────────────────────────────────────────────
const stats = getStats();
app.listen(PORT, () => {
  console.log(`\n  ForgePilot Web v1.0.0`);
  console.log(`  http://localhost:${PORT}`);
  console.log(`  ${stats.totalComponents} components | ${stats.totalTools} tools\n`);
});
