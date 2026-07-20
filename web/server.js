const express = require('express');
const path = require('path');
const fs = require('fs');
const { exec } = require('child_process');
const { scanComponents, getComponent, searchComponents, getStats, CATEGORIES } = require('./api/registry');
const runtime = require('./api/runtime');
const prompts = require('../cli/src/commands/prompts');
const sources = require('../components/prompts/source-manager');
const providerDetector = require('../components/prompts/provider-detector');
const explorer = require('../components/explorer');
const registry = require('../components/registry');
const syncService = require('../components/sync');
const discoveryScheduler = require('../components/sync/scheduler');

const app = express();
const PORT = process.env.PORT || 3000;
const PUBLIC = path.join(__dirname, 'public');
const EXTENSION_DIR = path.join(__dirname, 'extension');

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
  // connect-src must be explicit: it falls back to default-src ('self')
  // otherwise, which silently blocks every fetch() the dock makes to the
  // AI providers (chat + compose) — Ollama runs on an arbitrary local
  // port the user configures, so localhost/127.0.0.1 are allowed on any
  // port rather than pinning one.
  res.setHeader('Content-Security-Policy',
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; " +
    "connect-src 'self' http://localhost:* http://127.0.0.1:* " +
    "https://api.openai.com https://api.anthropic.com https://api.groq.com");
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
  if (!RUN_TOKEN) {
    return res.status(403).json({ ok: false, error: 'FORGEPILOT_RUN_TOKEN not configured. Mutations require a token.' });
  }
  if (req.get('authorization') !== `Bearer ${RUN_TOKEN}`) {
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
  res.json({ status: 'ok', version: '1.2.0', uptime_s: Math.round(process.uptime()), runApi: RUN_ENABLED });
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

// ── Prompts API ──────────────────────────────────────────────────────────────

app.get('/api/prompts/stats', (req, res) => {
  try {
    res.json({ ok: true, stats: prompts.showStats() });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/prompts', (req, res) => {
  try {
    const { category, provider, search, phase, role } = req.query;
    const filter = {};
    if (category) filter.category = category;
    if (provider) filter.provider = provider;
    if (search) filter.search = search;
    if (phase) filter.phase = phase;
    if (role) filter.role = role;
    const items = prompts.listPrompts(filter);
    res.json({ ok: true, total: items.length, prompts: items });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/prompts/:id', (req, res) => {
  try {
    const p = prompts.getPrompt(req.params.id);
    if (!p) return res.status(404).json({ error: 'Prompt not found' });
    res.json({ ok: true, prompt: p });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/prompts/deploy/:id', runGuard, execLimit, (req, res) => {
  try {
    const provider = (req.body && req.body.provider) || 'claude';
    const result = prompts.deployPrompt(req.params.id, provider);
    if (result.error) return res.status(400).json({ ok: false, error: result.error });
    res.json({ ok: true, result });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ── Sources API ──────────────────────────────────────────────────────────────

app.get('/api/sources', (req, res) => {
  try {
    const sourceList = sources.getSources();
    const promptSources = sources.getPromptSources();
    const enriched = sourceList.map(s => {
      const stats = promptSources.find(ps => ps.name === s.name) || {};
      return { ...s, promptCount: stats.count || 0 };
    });
    res.json({ ok: true, sources: enriched });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/sources', runGuard, execLimit, (req, res) => {
  try {
    const { name, url, type } = req.body || {};
    if (!name || !url) return res.status(400).json({ error: 'name and url required' });
    const result = sources.addSource(name, url, type || 'json-endpoint');
    if (result.error) return res.status(409).json({ error: result.error });
    res.json({ ok: true, source: result.source });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/sources/:name', runGuard, execLimit, (req, res) => {
  try {
    const result = sources.removeSource(req.params.name);
    if (result.error) return res.status(404).json({ error: result.error });
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/sources/fetch/:name', runGuard, execLimit, async (req, res) => {
  try {
    const result = await sources.fetchFromSource(req.params.name);
    if (result.error) return res.status(400).json({ error: result.error });
    res.json({ ok: true, result });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/sources/explore', runGuard, execLimit, async (req, res) => {
  try {
    const { url } = req.body || {};
    if (!url) return res.status(400).json({ error: 'url required' });
    const result = await sources.exploreURL(url);
    if (result.error) return res.status(400).json({ error: result.error });
    res.json({ ok: true, result });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/sources/import', runGuard, execLimit, async (req, res) => {
  try {
    const { url, name } = req.body || {};
    if (!url) return res.status(400).json({ error: 'url required' });
    const result = await sources.importFromURL(url, name || null);
    if (result.error) return res.status(400).json({ error: result.error });
    res.json({ ok: true, result });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ── Provider Detection API ──────────────────────────────────────────────────

app.get('/api/provider/detect', async (req, res) => {
  try {
    const fresh = req.query.fresh === 'true';
    const detection = await providerDetector.detectProvider(fresh);
    const info = providerDetector.formatDetectionResult(detection);
    res.json({ ok: true, ...info });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/provider/detectable', (req, res) => {
  try {
    res.json({ ok: true, providers: providerDetector.getDetectableProviders() });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ── Ollama first-run setup ──────────────────────────────────────────────────
// So the app has a working provider out of the box: check for local
// Ollama models on first load, and if Ollama is reachable but empty,
// offer to pull a small default. Never runs unattended past the initial
// pull the user sees progress for — no other install/exec path here.
const ollamaSetup = require('../components/sync/ollama-setup');

app.get('/api/provider/ollama-status', async (req, res) => {
  const status = await ollamaSetup.checkStatus(req.query.url);
  res.json({ ok: true, ...status, defaultModel: ollamaSetup.DEFAULT_MODEL });
});

app.post('/api/provider/ollama-pull', runGuard, execLimit, (req, res) => {
  const { model, url } = req.body || {};
  const job = ollamaSetup.startPull(model, url);
  res.json({ ok: job.status !== 'error', job });
});

app.get('/api/provider/ollama-pull-status/:jobId', (req, res) => {
  const job = ollamaSetup.getJob(req.params.jobId);
  if (!job) return res.status(404).json({ ok: false, error: 'Job not found' });
  res.json({ ok: true, job });
});

// ── Install Check API ─────────────────────────────────────────────────────

app.get('/api/install/check', (req, res) => {
  const checks = { node: false, npm: false, forgepilot: false, nodeVersion: '' };
  let pending = 3;

  exec('node --version', { timeout: 5000 }, (err, stdout) => {
    if (!err && stdout) {
      checks.node = true;
      checks.nodeVersion = stdout.trim().replace(/^v/, '');
    }
    if (--pending === 0) res.json(checks);
  });

  exec('npm --version', { timeout: 5000 }, (err, stdout) => {
    if (!err && stdout) checks.npm = true;
    if (--pending === 0) res.json(checks);
  });

  exec('forgepilot --version', { timeout: 5000 }, (err, stdout) => {
    if (!err && stdout) checks.forgepilot = true;
    if (--pending === 0) res.json(checks);
  });
});

// ── Registry API — componentes descubiertos permanentemente ───────────────────

app.get('/api/registry', (req, res) => {
  try {
    const { category, source, search } = req.query;
    if (search) return res.json({ ok: true, results: registry.search(search), total: registry.getStats().total });
    const items = registry.getAll(category, source);
    res.json({ ok: true, components: items, total: items.length, stats: registry.getStats() });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/registry/sources', (req, res) => {
  try { res.json({ ok: true, sources: registry.getSources() }); }
  catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/registry/stats', (req, res) => {
  try { res.json({ ok: true, stats: registry.getStats() }); }
  catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/registry/:id', (req, res) => {
  try {
    const comp = registry.getComponent(req.params.id);
    if (!comp) return res.status(404).json({ error: 'Not found' });
    res.json({ ok: true, component: comp });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/registry/:id', runGuard, execLimit, (req, res) => {
  try {
    const result = registry.removeComponent(req.params.id);
    if (result.error) return res.status(404).json(result);
    res.json({ ok: true, removed: result.removed });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/registry/source/:name', runGuard, execLimit, (req, res) => {
  try {
    const result = registry.clearSource(req.params.name);
    res.json({ ok: true, ...result });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ── Explorer API — explora URL y extrae componentes ───────────────────────────

app.post('/api/explorer', runGuard, execLimit, async (req, res) => {
  try {
    const { url } = req.body || {};
    if (!url) return res.status(400).json({ error: 'url required' });
    const result = await explorer.exploreURL(url);
    if (result.error) return res.status(400).json({ ok: false, error: result.error });
    const syncResult = registry.syncFromExplorer(result);
    res.json({ ok: true, explored: result, synced: syncResult });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/explorer/preview', async (req, res) => {
  try {
    const { url } = req.query || {};
    if (!url) return res.status(400).json({ error: 'url required' });
    const type = explorer.detectSourceType(url);
    res.json({ ok: true, url, type });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ── Sync API — sincroniza fuentes al arrancar y bajo demanda ──────────────────

app.get('/api/sync/status', (req, res) => {
  try {
    const toolSources = syncService.getToolSources();
    res.json({ ok: true, sources: toolSources, registryStats: registry.getStats() });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/sync', runGuard, execLimit, async (req, res) => {
  try {
    const result = await syncService.syncAll((name, syncResult) => {
      console.log(`[Sync] ${name}: ${syncResult.added || 0} added, ${syncResult.updated || 0} updated`);
    });
    if (result.error) return res.status(409).json({ ok: false, error: result.error });
    res.json({ ok: true, ...result, registryStats: registry.getStats() });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/sources-tool', runGuard, execLimit, async (req, res) => {
  try {
    const { name, url, type, description } = req.body || {};
    if (!name || !url) return res.status(400).json({ error: 'name and url required' });
    const result = await syncService.addToolSource(name, url, type || 'github', description);
    if (result.error) return res.status(409).json({ ok: false, error: result.error });
    res.json({ ok: true, ...result, registryStats: registry.getStats() });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/sources-tool/:name', runGuard, execLimit, (req, res) => {
  try {
    const result = syncService.removeToolSource(req.params.name);
    if (result.error) return res.status(404).json(result);
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ── Injection API — one-click deploy to any AI provider ───────────────────────

const { inject } = require('../components/injector');
const { installComponent, listInstalled } = require('../components/installer');
const bridge = require('../components/bridge');
const { SOURCES: DISCOVERY_SOURCES } = require('../cli/src/discovery/sources');

app.post('/api/inject', runGuard, execLimit, handle(async (req) => {
  const { componentId, provider, model } = req.body || {};
  let comp;
  if (componentId) {
    const all = registry.getAll();
    comp = all.find(c => c.id === componentId || c.name === componentId);
  } else if (req.body.component) {
    comp = req.body.component;
  }
  if (!comp) throw Object.assign(new Error('Component not found'), { status: 404 });
  return inject(comp, { provider, model });
}));

app.post('/api/inject/auto', runGuard, execLimit, handle(async (req) => {
  const { componentId } = req.body || {};
  const all = registry.getAll();
  const comp = all.find(c => c.id === componentId || c.name === componentId);
  if (!comp) throw Object.assign(new Error('Component not found'), { status: 404 });
  return inject(comp, { provider: 'auto' });
}));

app.post('/api/install/auto', runGuard, execLimit, handle(async (req) => {
  const { componentId, targetDir } = req.body || {};
  const all = registry.getAll();
  const comp = all.find(c => c.id === componentId || c.name === componentId);
  if (!comp) throw Object.assign(new Error('Component not found'), { status: 404 });
  return installComponent(comp, targetDir);
}));

// Opens a real, visible terminal on the machine running this server with
// the component's install command pre-typed — the user sees and runs it
// themselves, unlike /api/install/auto's silent execFileSync. Cross-platform
// (Linux/macOS/Windows); see components/installer/terminal.js.
const terminal = require('../components/installer/terminal');

app.post('/api/install/terminal', runGuard, execLimit, handle(async (req) => {
  const { componentId, command } = req.body || {};
  let cmd = command;
  if (!cmd && componentId) {
    const all = registry.getAll();
    const comp = all.find(c => c.id === componentId || c.name === componentId);
    if (!comp) throw Object.assign(new Error('Component not found'), { status: 404 });
    cmd = comp.installCmd || `npm install ${comp.name}`;
  }
  if (!cmd) throw Object.assign(new Error('No install command available for this component'), { status: 400 });
  return terminal.openTerminalWithCommand(cmd);
}));

app.get('/api/installed', (req, res) => {
  res.json({ ok: true, installed: listInstalled() });
});

app.post('/api/session/create', runGuard, execLimit, handle(async (req) => {
  const { componentId, provider, model } = req.body || {};
  const all = registry.getAll();
  const comp = all.find(c => c.id === componentId || c.name === componentId);
  if (!comp) throw Object.assign(new Error('Component not found'), { status: 404 });
  const injected = await inject(comp, { provider, model });
  const session = bridge.createSession(comp, injected.provider, { model });
  return { session, injection: injected };
}));

app.get('/api/sessions', (req, res) => {
  res.json({ ok: true, sessions: bridge.listSessions() });
});

app.post('/api/session/:id/close', runGuard, (req, res) => {
  const closed = bridge.closeSession(req.params.id);
  if (!closed) return res.status(404).json({ error: 'Session not found' });
  res.json({ ok: true, session: closed });
});

// /api/scan is now an alias for a manual discovery tick — kept for backward
// compatibility with the dock/CLI. Candidates always land in the same
// review queue as /api/discover (never auto-installed).
app.post('/api/scan', runGuard, execLimit, handle(async () => {
  return runtime.discovery.discover();
}));

app.get('/api/scan/status', (req, res) => {
  res.json({ ok: true, sources: DISCOVERY_SOURCES.map(s => ({ id: s.id, label: s.label })), scheduler: discoveryScheduler.getStatus() });
});

app.post('/api/discover/approve-and-install/:id', runGuard, execLimit, handle(async (req) => {
  const candidates = runtime.discovery.listCandidates();
  const candidate = candidates.find(c => c.id === req.params.id);
  if (!candidate) throw Object.assign(new Error('Candidate not found'), { status: 404 });

  const licenseOk = ['MIT', 'Apache-2.0', 'BSD-2-Clause', 'BSD-3-Clause', 'ISC'].includes(candidate.license);
  const lowRisk = ['mcps', 'skills', 'prompts'].includes(candidate.suggestedCategory);
  if (!licenseOk || !lowRisk) {
    throw Object.assign(new Error(
      'This candidate needs manual review (unverified license or executable-agent category) — use approve + install separately.'
    ), { status: 409 });
  }

  const approval = runtime.discovery.approveCandidate(req.params.id);
  const componentJsonPath = path.join(approval.dir, 'component.json');
  const componentMeta = JSON.parse(fs.readFileSync(componentJsonPath, 'utf-8'));
  const installResult = await installComponent({
    name: componentMeta.name,
    category: componentMeta.category,
    source: componentMeta.origin?.source,
    url: componentMeta.origin?.url,
    installCmd: componentMeta.origin?.package ? `npm install ${componentMeta.origin.package}` : undefined,
  });
  return { approval, install: installResult };
}));

// ── Chrome Extension Support ─────────────────────────────────────────────────
// CORS for Chrome extension origins — allowlisted by extension ID, not by
// wildcard scheme/port, to avoid any locally-installed extension or dev
// server reaching mutating endpoints. Set FORGEPILOT_EXTENSION_IDS
// (comma-separated) once the extension is packaged (see Fase 4); the
// unpacked dev ID can be added there too during development.
const ALLOWED_EXTENSION_IDS = (process.env.FORGEPILOT_EXTENSION_IDS || '')
  .split(',').map(s => s.trim()).filter(Boolean);
app.use((req, res, next) => {
  const origin = req.headers.origin;
  const isAllowedExtension = origin && origin.startsWith('chrome-extension://') &&
    ALLOWED_EXTENSION_IDS.includes(origin.replace('chrome-extension://', ''));
  if (isAllowedExtension) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  }
  if (req.method === 'OPTIONS') return res.sendStatus(200);
  next();
});

app.get('/api/extension/info', (req, res) => {
  res.json({ ok: true, path: EXTENSION_DIR, browserSupport: 'chrome' });
});

app.get('/api/extension/prompts', (req, res) => {
  try {
    const allPrompts = prompts.loadPrompts ? prompts.loadPrompts() : [];
    const formatted = allPrompts.map(p => ({
      id: p.id || p.name,
      title: p.title || p.name || 'Untitled',
      description: p.description || '',
      icon: p.icon || '📋',
      phase: p.sdlc_phase || p.phase || 'General',
      role: p.role || '',
      template: p.template || p.content || p.prompt || '',
      providers: p.providers || ['any'],
      tags: p.tags || [],
    }));
    res.json({ prompts: formatted, total: formatted.length });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get('/api/extension/config', (req, res) => {
  res.json({
    defaultProvider: 'chatgpt',
    providers: ['chatgpt', 'claude'],
    version: '1.0.0',
  });
});

app.post('/api/extension/inject', simpleRateLimit(60000, 30), (req, res) => {
  const { promptId, provider, success } = req.body || {};
  console.log(`[Extension] Inject: prompt=${promptId} provider=${provider} success=${success}`);
  res.json({ ok: true });
});

// ── API 404 ─────────────────────────────────────────────────────────────────
app.all('/api/*', (req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// ── Dock Mode (alternative minimal interface) ─────────────────────────────
app.get('/dock', (req, res) => {
  res.sendFile(path.join(PUBLIC, 'dock.html'));
});

// ── SPA fallback ────────────────────────────────────────────────────────────
app.get('*', (req, res) => {
  res.sendFile(path.join(PUBLIC, 'index.html'));
});

// ── Start ───────────────────────────────────────────────────────────────────
const stats = getStats();
const server = app.listen(PORT);

server.on('listening', () => {
  console.log(`\n  ForgePilot Web v1.2.0`);
  console.log(`  http://localhost:${PORT}`);
  console.log(`  ${stats.totalComponents} components | ${stats.totalTools} tools\n`);

  // Sync tool sources on startup (async, non-blocking)
  syncService.syncOnStartup((name, result) => {
    console.log(`[Startup] Synced ${name}: ${result.added || 0} added, ${result.updated || 0} updated`);
  }).catch(err => {
    console.log('[Startup] Sync skipped:', err.message);
  });

  // Periodic discovery scan — queues new candidates for approval, never
  // auto-installs. Interval configurable for testing (FORGEPILOT_DISCOVERY_INTERVAL_H).
  const discoveryIntervalH = Number(process.env.FORGEPILOT_DISCOVERY_INTERVAL_H) || 6;
  discoveryScheduler.startScheduler({ intervalHours: discoveryIntervalH });
});

server.on('error', (err) => {
  console.error(`[Startup] Could not listen on port ${PORT}: ${err.message}`);
  process.exitCode = 1;
});
