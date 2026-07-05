#!/usr/bin/env node
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const COMPONENTS_DIR = path.join(ROOT, 'components');
const OUT_DIR = path.join(ROOT, 'web-dist');

const CATEGORIES = ['agents', 'skills', 'commands', 'mcps', 'hooks', 'settings', 'loops'];
const CATEGORY_LABELS = {
  agents: 'AI Agent Teams', skills: 'Industrial Skills', commands: 'Slash Commands',
  mcps: 'MCP Integrations', hooks: 'Automation Hooks', settings: 'Configuration Profiles',
  loops: 'Autonomous Loops',
};
const CATEGORY_ICONS = {
  agents: '\u{1F916}', skills: '\u26A1', commands: '\uD83D\uDD27',
  mcps: '\uD83D\uDD0C', hooks: '\u2699\uFE0F', settings: '\uD83D\uDCCB', loops: '\uD83D\uDD04',
};

function parseCLAUDE(filePath) {
  try {
    const content = fs.readFileSync(filePath, 'utf-8');
    const lines = content.split('\n');
    const title = lines[0]?.replace(/^#\s*/, '').trim() || '';
    const description = [];
    let inDesc = false, inTools = false, tools = [], protocols = '';
    for (let i = 1; i < lines.length; i++) {
      const line = lines[i];
      if (line.startsWith('## ')) {
        const section = line.replace('## ', '').trim().toLowerCase();
        inTools = section === 'tools provided' || section === 'tools';
        inDesc = section === 'description' || !section.trim();
        continue;
      }
      if (inDesc && line.trim() && !line.startsWith('#')) description.push(line.trim());
      if (inTools) { const m = line.match(/`([^`]+)`/); if (m) tools.push(m[1]); }
      if (line.includes('Protocols Supported') || line.includes('## Protocols'))
        protocols = line.replace(/^.*?(?:Protocols\s*Supported|##\s*Protocols)\s*:?\s*/i, '').trim();
    }
    return { title, description: description.join(' ').slice(0, 500), tools: tools.length > 0 ? tools : undefined, protocols: protocols || undefined };
  } catch { return { title: path.basename(path.dirname(filePath)), description: '' }; }
}

function readJSON(filePath) { try { return JSON.parse(fs.readFileSync(filePath, 'utf-8')); } catch { return null; } }

function sanitizePath(input) {
  if (!input || typeof input !== 'string') return false;
  if (input.includes('..') || input.includes('/') || input.includes('\\')) return false;
  return true;
}

console.log('=== ForgePilot Web Build ===\n');

// 1. Scan components
console.log('Scanning components...');
const registry = {};
let totalTools = 0;
for (const category of CATEGORIES) {
  const catDir = path.join(COMPONENTS_DIR, category);
  if (!fs.existsSync(catDir)) { registry[category] = []; continue; }
  const items = fs.readdirSync(catDir).filter(f => {
    try { return fs.statSync(path.join(catDir, f)).isDirectory(); } catch { return false; }
  });
  registry[category] = items.map(name => {
    const itemDir = path.join(catDir, name);
    const tools = [];
    const metadata = {
      name, category, categoryLabel: CATEGORY_LABELS[category],
      icon: CATEGORY_ICONS[category], files: []
    };
    try {
      for (const file of fs.readdirSync(itemDir)) {
        const filePath = path.join(itemDir, file);
        metadata.files.push(file);
        if (file === 'CLAUDE.md') Object.assign(metadata, parseCLAUDE(filePath));
        if (file === 'config.json') metadata.config = readJSON(filePath);
        if (file === 'commands.json') metadata.commands = readJSON(filePath);
      }
    } catch {}
    if (metadata.config?.tools_count) metadata.toolCount = metadata.config.tools_count;
    metadata.installCommand = `forgepilot install ${category} ${name}`;
    const toolCount = metadata.tools?.length || metadata.toolCount || 0;
    totalTools += toolCount;
    return metadata;
  });
}

const totalComponents = Object.values(registry).reduce((s, items) => s + items.length, 0);
const stats = {
  totalComponents, totalTools,
  categories: Object.fromEntries(CATEGORIES.map(c => [c, (registry[c] || []).length])),
  categoryLabels: CATEGORY_LABELS, categoryIcons: CATEGORY_ICONS,
};

console.log(`  Found ${totalComponents} components, ${totalTools} tools across ${CATEGORIES.length} categories`);
for (const [c, n] of Object.entries(stats.categories)) {
  if (n > 0) console.log(`    ${CATEGORY_ICONS[c]} ${CATEGORY_LABELS[c]}: ${n}`);
}

// 2. Write data.json
fs.mkdirSync(path.join(OUT_DIR, 'api'), { recursive: true });
fs.writeFileSync(path.join(OUT_DIR, 'api', 'data.json'), JSON.stringify({ registry, stats }, null, 0));
console.log(`\nWritten: web-dist/api/data.json (${(JSON.stringify({ registry, stats }).length / 1024).toFixed(1)}KB)`);

// 3. Write production server.js
console.log('Writing production server.js...');
fs.writeFileSync(path.join(OUT_DIR, 'server.js'), `const express = require('express');
const path = require('path');
const { getStats, scanComponents, getComponent, searchComponents } = require('./api/data');

const app = express();
const PORT = process.env.PORT || 3000;
const PUBLIC = path.join(__dirname, 'public');

// ── In-memory rate limiter with memory leak fix ──────────────────────────────
const rateLimit = {};
setInterval(() => {
  const now = Date.now();
  for (const [ip, times] of Object.entries(rateLimit)) {
    rateLimit[ip] = times.filter(t => now - t < 60000);
    if (rateLimit[ip].length === 0) delete rateLimit[ip];
  }
}, 300000).unref();

function simpleRateLimit(windowMs = 60000, max = 100) {
  return (req, res, next) => {
    const ip = req.ip || req.connection.remoteAddress;
    const now = Date.now();
    if (!rateLimit[ip]) rateLimit[ip] = [];
    rateLimit[ip] = rateLimit[ip].filter(t => now - t < windowMs);
    if (rateLimit[ip].length >= max) return res.status(429).json({ error: 'Too many requests' });
    rateLimit[ip].push(now);
    next();
  };
}

// ── Security headers ─────────────────────────────────────────────────────────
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

app.get('/api/stats', (req, res) => { try { res.json(getStats()); } catch (e) { res.status(500).json({ error: e.message }); } });
app.get('/api/components', (req, res) => {
  try {
    const { category, search } = req.query;
    if (search) return res.json(searchComponents(search));
    if (category) return res.json(scanComponents()[category] || []);
    res.json(scanComponents());
  } catch (e) { res.status(500).json({ error: e.message }); }
});
app.get('/api/components/:category/:name', (req, res) => {
  try { const c = getComponent(req.params.category, req.params.name); if (!c) return res.status(404).json({ error: 'Component not found' }); res.json(c); }
  catch (e) { res.status(500).json({ error: e.message }); }
});
app.get('/api/install/:category/:name', (req, res) => {
  const { category, name } = req.params;
  const c = getComponent(category, name);
  if (!c) return res.status(404).json({ error: 'Component not found' });
  res.json({ command: \`forgepilot install \${category} \${name}\`, oneLiner: \`npx -y forgepilot install \${category} \${name}\`, category, name });
});
app.all('/api/*', (req, res) => { res.status(404).json({ error: 'Not found' }); });
app.get('*', (req, res) => { res.sendFile(path.join(PUBLIC, 'index.html')); });

const stats = getStats();
app.listen(PORT, () => {
  console.log(\`\\n  ForgePilot Web v1.0.0\`);
  console.log(\`  http://localhost:\${PORT}\`);
  console.log(\`  \${stats.totalComponents} components | \${stats.totalTools} tools\\n\`);
});
`);

// Copy registry as data loader
fs.writeFileSync(path.join(OUT_DIR, 'api', 'data.js'), `
// Auto-generated at ${new Date().toISOString()}
// Loads pre-scanned component data from data.json
const fs = require('fs');
const path = require('path');

const DATA_FILE = path.join(__dirname, 'data.json');
let _data = null;

function loadData() {
  if (_data) return _data;
  try {
    _data = JSON.parse(fs.readFileSync(DATA_FILE, 'utf-8'));
  } catch (e) {
    _data = { registry: {}, stats: { totalComponents: 0, categories: {}, categoryLabels: {}, categoryIcons: {}, totalTools: 0 } };
  }
  return _data;
}

function scanComponents() { return loadData().registry; }
function getComponent(category, name) {
  const reg = loadData().registry;
  if (!reg[category]) return null;
  return reg[category].find(i => i.name === name) || null;
}
function searchComponents(query) {
  const reg = loadData().registry;
  const results = [], q = query.toLowerCase();
  for (const cat of Object.keys(reg)) {
    for (const item of reg[cat] || []) {
      if ((item.name || '').toLowerCase().includes(q) ||
          (item.title || '').toLowerCase().includes(q) ||
          (item.description || '').toLowerCase().includes(q) ||
          (item.tools || []).some(t => t.toLowerCase().includes(q))) results.push(item);
    }
  }
  return results;
}
function getStats() { return loadData().stats; }

module.exports = { scanComponents, getComponent, searchComponents, getStats };
`);

// 4. Copy and minify static files
console.log('Copying and minifying static files...');
fs.mkdirSync(path.join(OUT_DIR, 'public', 'js'), { recursive: true });
fs.mkdirSync(path.join(OUT_DIR, 'public', 'css'), { recursive: true });
const appJS = fs.readFileSync(path.join(ROOT, 'web', 'public', 'js', 'app.js'), 'utf-8');
const minJS = appJS
  .replace(/\/\*[\s\S]*?\*\//g, '') // remove comments
  .replace(/\s+/g, ' ')              // collapse whitespace
  .replace(/\s*([{}();,:])\s*/g, '$1') // remove space around
  .trim();
fs.writeFileSync(path.join(OUT_DIR, 'public', 'js', 'app.js'), minJS);

// 5. Minify CSS
console.log('Minifying CSS...');
const css = fs.readFileSync(path.join(ROOT, 'web', 'public', 'css', 'style.css'), 'utf-8');
const minCSS = css
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/\s+/g, ' ')
  .replace(/\s*([{};:,>~+])\s*/g, '$1')
  .replace(/;\}/g, '}')
  .trim();
fs.writeFileSync(path.join(OUT_DIR, 'public', 'css', 'style.css'), minCSS);

// 6. Copy HTML
const html = fs.readFileSync(path.join(ROOT, 'web', 'public', 'index.html'), 'utf-8');
fs.writeFileSync(path.join(OUT_DIR, 'public', 'index.html'), html);

// 7. Copy package.json and install deps
console.log('\nInstalling production dependencies...');
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'web', 'package.json'), 'utf-8'));
fs.writeFileSync(path.join(OUT_DIR, 'package.json'), JSON.stringify(pkg, null, 2));

try {
  execSync('npm install --production', { cwd: OUT_DIR, stdio: 'pipe' });
  console.log('  npm install done');
} catch (e) {
  console.log('  Note: npm install failed in this env (expected on read-only systems)');
  // Copy node_modules from web if available
  const webNodeModules = path.join(ROOT, 'web', 'node_modules');
  if (fs.existsSync(webNodeModules)) {
    console.log('  Copying node_modules from web/...');
    execSync(`cp -r ${webNodeModules} ${OUT_DIR}/node_modules`);
  }
}

// 8. Deployment configs
console.log('\nWriting deployment configs...');

fs.writeFileSync(path.join(OUT_DIR, 'Procfile'), 'web: node server.js\n');
fs.writeFileSync(path.join(OUT_DIR, 'vercel.json'), JSON.stringify({
  version: 2,
  builds: [{ src: 'server.js', use: '@vercel/node' }],
  routes: [{ src: '/(.*)', dest: '/server.js' }]
}, null, 2));
fs.writeFileSync(path.join(OUT_DIR, 'ecosystem.config.js'), `
module.exports = {
  apps: [{
    name: 'forgepilot-web',
    script: 'server.js',
    instances: 1,
    autorestart: true,
    watch: false,
    env: { NODE_ENV: 'production', PORT: 3000 }
  }]
};
`);
fs.writeFileSync(path.join(OUT_DIR, 'Dockerfile'), `
FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install --production
COPY . .
EXPOSE 3000
CMD ["node", "server.js"]
`);
fs.writeFileSync(path.join(OUT_DIR, 'docker-compose.yml'), `
version: '3.8'
services:
  web:
    build: .
    ports: ["3000:3000"]
    restart: unless-stopped
`);
fs.writeFileSync(path.join(OUT_DIR, 'README.md'), `# ForgePilot Web v1.0.0

Production build of the ForgePilot component marketplace.

## Quick Start

\`\`\`bash
npm install
node server.js
# Open http://localhost:3000
\`\`\`

## Deploy

### Docker
\`\`\`bash
docker build -t forgepilot-web .
docker run -p 3000:3000 forgepilot-web
\`\`\`

### Railway / Heroku / Fly.io
\`\`\`bash
git push your-repo
# Set NODE_ENV=production
\`\`\`

### VPS (PM2)
\`\`\`bash
npm install -g pm2
npm install
pm2 start ecosystem.config.js
pm2 save
\`\`\`

### Static Hosting (Vercel, Netlify)
Use vercel.json — deploys as Node.js serverless function.
`);

// 9. Summary
const files = execSync('find . -type f | grep -v node_modules | sort').toString().split('\n').filter(Boolean);
console.log(`\n=== Build Complete ===`);
console.log(`Output: ${OUT_DIR}/`);
console.log(`Files: ${files.length} (+ node_modules)`);
console.log(`Data: ${totalComponents} components, ${totalTools} tools`);
console.log(`\nRun: cd ${OUT_DIR} && npm install && node server.js`);