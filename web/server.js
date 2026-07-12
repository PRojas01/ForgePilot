const express = require('express');
const path = require('path');
const { scanComponents, getComponent, searchComponents, getStats, CATEGORIES } = require('./api/registry');
const runtime = require('./api/runtime');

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
  res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'");
  res.setHeader('Referrer-Policy', 'same-origin');
  next();
}

// Execution endpoints can reach the network (actions: email, MES, webhooks),
// so on a public deployment they are SSRF surface. Off in production unless
// explicitly enabled; optionally protected with a bearer token.
const RUN_ENABLED = process.env.NODE_ENV !== 'production' || process.env.FORGEPILOT_ENABLE_RUN === '1';
const RUN_TOKEN = process.env.FORGEPILOT_RUN_TOKEN || '';
function runGuard(req, res, next) {
  if (!RUN_ENABLED) {
    return res.status(403).json({ ok: false, error: 'Execution API disabled. Set FORGEPILOT_ENABLE_RUN=1 to enable.' });
  }
  if (RUN_TOKEN && req.get('authorization') !== `Bearer ${RUN_TOKEN}`) {
    return res.status(401).json({ ok: false, error: 'Missing or invalid token' });
  }
  next();
}

app.use(simpleRateLimit());
app.use(securityHeaders);
app.use(express.static(PUBLIC));
app.use(express.json({ limit: '100kb' }));

// ── API Routes ──────────────────────────────────────────────────────────────

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', version: '1.1.1', uptime_s: Math.round(process.uptime()), runApi: RUN_ENABLED });
});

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

// ── Runtime API — parity with the local CLI ─────────────────────────────────
// Execution endpoints are rate-limited harder than the read-only catalog.
const execLimit = simpleRateLimit(60000, 20);

function handle(fn) {
  return async (req, res) => {
    try {
      res.json({ ok: true, result: await fn(req) });
    } catch (e) {
      res.status(e.status || 500).json({ ok: false, error: e.message });
    }
  };
}

app.post('/api/run/agents/:name', runGuard, execLimit, handle(
  (req) => runtime.runAgent(req.params.name, req.body && req.body.args)
));

app.post('/api/run/skills/:name/:tool', runGuard, execLimit, handle(
  (req) => runtime.runSkill(req.params.name, req.params.tool, req.body && req.body.args)
));

app.post('/api/run/commands/:group/:name', runGuard, execLimit, handle(
  (req) => runtime.runCommand(req.params.group, req.params.name, req.body && req.body.args)
));

app.post('/api/run/loops/:name', runGuard, execLimit, handle(
  (req) => runtime.runLoopCycle(req.params.name)
));

app.post('/api/run/actions/:name/:fn', runGuard, execLimit, handle(
  (req) => runtime.runAction(req.params.name, req.params.fn, req.body && req.body.args)
));

app.post('/api/apply/:name', runGuard, execLimit, handle(
  (req) => runtime.applySettings(req.params.name)
));

// ── Discovery API ────────────────────────────────────────────────────────────
app.post('/api/discover', runGuard, execLimit, handle(
  () => runtime.discovery.discover()
));

app.get('/api/discover/candidates', handle(
  () => runtime.discovery.listCandidates()
));

app.post('/api/discover/approve/:id', runGuard, execLimit, handle(
  (req) => runtime.discovery.approveCandidate(req.params.id)
));

app.post('/api/discover/reject/:id', runGuard, execLimit, handle(
  (req) => { runtime.discovery.rejectCandidate(req.params.id); return { rejected: req.params.id }; }
));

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
  console.log(`\n  ForgePilot Web v1.1.1`);
  console.log(`  http://localhost:${PORT}`);
  console.log(`  ${stats.totalComponents} components | ${stats.totalTools} tools\n`);
});
