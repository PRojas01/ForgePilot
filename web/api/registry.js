const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const COMPONENTS_DIR = path.join(ROOT, 'components');

const CATEGORIES = ['agents', 'skills', 'commands', 'mcps', 'hooks', 'settings', 'loops', 'actions'];
const VALID_CATEGORIES = CATEGORIES;
const CATEGORY_LABELS = {
  agents: 'AI Agent Teams', skills: 'Industrial Skills', commands: 'Slash Commands',
  mcps: 'MCP Integrations', hooks: 'Automation Hooks', settings: 'Configuration Profiles',
  loops: 'Autonomous Loops', actions: 'Integration Actions',
};
const CATEGORY_ICONS = {
  agents: '\u{1F916}', skills: '\u26A1', commands: '\uD83D\uDD27',
  mcps: '\uD83D\uDD0C', hooks: '\u2699\uFE0F', settings: '\uD83D\uDCCB', loops: '\uD83D\uDD04',
  actions: '\uD83D\uDCE4',
};

// Cache rebuild on first call, then every 60s
let _cache = null;
let _cacheTime = 0;
const CACHE_TTL = 60_000;

function parseCLAUDE(filePath) {
  try {
    const content = fs.readFileSync(filePath, 'utf-8');
    const lines = content.split('\n');
    const title = lines[0]?.replace(/^#\s*/, '').trim() || '';
    const description = [];
    let inDesc = false;
    let tools = [];
    let inTools = false;
    let protocols = '';

    for (let i = 1; i < lines.length; i++) {
      const line = lines[i];
      if (line.startsWith('## ')) {
        const section = line.replace('## ', '').trim().toLowerCase();
        inTools = section === 'tools provided' || section === 'tools';
        inDesc = section === 'description' || !section.trim();
        continue;
      }
      if (inDesc && line.trim() && !line.startsWith('#')) {
        description.push(line.trim());
      }
      if (inTools) {
        const m = line.match(/`([^`]+)`/);
        if (m) tools.push(m[1]);
      }
      if (line.includes('Protocols Supported') || line.includes('## Protocols')) {
        protocols = line.replace(/^.*?(?:Protocols\s*Supported|##\s*Protocols)\s*:?\s*/i, '').trim();
      }
    }

    return {
      title,
      description: description.join(' ').slice(0, 500),
      tools: tools.length > 0 ? tools : undefined,
      protocols: protocols || undefined,
    };
  } catch {
    return { title: path.basename(path.dirname(filePath)), description: '' };
  }
}

function readJSON(filePath) {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  } catch { return null; }
}

function sanitizePath(input) {
  if (!input || typeof input !== 'string') return false;
  if (input.includes('..') || input.includes('/') || input.includes('\\')) return false;
  return true;
}

function scanComponents() {
  const now = Date.now();
  if (_cache && (now - _cacheTime) < CACHE_TTL) return _cache;

  const registry = {};
  for (const category of CATEGORIES) {
    const catDir = path.join(COMPONENTS_DIR, category);
    if (!fs.existsSync(catDir)) { registry[category] = []; continue; }
    const items = fs.readdirSync(catDir).filter(f => {
      try { return fs.statSync(path.join(catDir, f)).isDirectory(); } catch { return false; }
    });
    registry[category] = items.map(name => {
      const itemDir = path.join(catDir, name);
      const metadata = { name, category, categoryLabel: CATEGORY_LABELS[category], icon: CATEGORY_ICONS[category], files: [] };
      try {
        for (const file of fs.readdirSync(itemDir)) {
          const filePath = path.join(itemDir, file);
          metadata.files.push(file);
          if (file === 'CLAUDE.md') Object.assign(metadata, parseCLAUDE(filePath));
          if (file === 'config.json') metadata.config = readJSON(filePath);
          if (file === 'commands.json') metadata.commands = readJSON(filePath);
        }
      } catch { /* skip problematic entries */ }
      if (metadata.config?.tools_count) metadata.toolCount = metadata.config.tools_count;
      metadata.installCommand = `forgepilot install ${category} ${name}`;
      return metadata;
    });
  }
  _cache = registry;
  _cacheTime = now;
  return registry;
}

function getComponent(category, name) {
  if (!VALID_CATEGORIES.includes(category) || !sanitizePath(category) || !sanitizePath(name)) return null;
  const registry = scanComponents();
  return (registry[category] || []).find(i => i.name === name) || null;
}

function searchComponents(query) {
  const registry = scanComponents();
  const results = [];
  const q = query.toLowerCase();
  for (const category of CATEGORIES) {
    for (const item of registry[category] || []) {
      if (item.name.toLowerCase().includes(q) ||
          (item.title || '').toLowerCase().includes(q) ||
          (item.description || '').toLowerCase().includes(q) ||
          (item.tools || []).some(t => t.toLowerCase().includes(q)) ||
          (item.protocols || '').toLowerCase().includes(q)) {
        results.push(item);
      }
    }
  }
  return results;
}

function getStats() {
  const registry = scanComponents();
  const total = Object.values(registry).reduce((s, items) => s + items.length, 0);
  const totalTools = Object.values(registry).reduce((s, items) =>
    s + items.reduce((a, i) => a + (i.tools?.length || i.toolCount || 0), 0), 0);
  return {
    totalComponents: total,
    categories: Object.fromEntries(CATEGORIES.map(c => [c, (registry[c] || []).length])),
    categoryLabels: CATEGORY_LABELS,
    categoryIcons: CATEGORY_ICONS,
    totalTools,
  };
}

module.exports = { scanComponents, getComponent, searchComponents, getStats, CATEGORIES, CATEGORY_LABELS, CATEGORY_ICONS };
