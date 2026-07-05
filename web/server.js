const express = require('express');
const path = require('path');
const { scanComponents, getComponent, searchComponents, getStats, CATEGORIES } = require('./api/registry');

const app = express();
const PORT = process.env.PORT || 3000;
const PUBLIC = path.join(__dirname, 'public');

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
