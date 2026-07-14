/**
 * Discovery engine — continuously finds external tools (MCP servers, protocol
 * libraries, industrial integrations) and proposes them as ForgePilot
 * components.
 *
 * Pipeline: scan sources → normalize → score → dedupe against catalog and
 * previously-seen candidates → persist to .forgepilot/discovery/ for human
 * review. Candidates are NEVER auto-installed; `approve` scaffolds a component
 * skeleton that a maintainer then completes.
 */

'use strict';

const fs = require('fs');
const path = require('path');
const { SOURCES, fetchSource } = require('./sources');

// Handle pkg binary
const baseDir = global.__forgepilot_pkg_base || path.join(__dirname, '..', '..', '..');
const COMPONENTS_DIR = path.join(baseDir, 'components');

// Terms that signal industrial relevance; weight is added per match.
const RELEVANCE_TERMS = {
  // Industrial
  'opc ua': 0.3, opcua: 0.3, modbus: 0.3, mqtt: 0.2, 's7': 0.25, snap7: 0.25,
  scada: 0.3, plc: 0.25, iiot: 0.25, 'industrial': 0.2, mes: 0.15,
  'mcp': 0.25, bacnet: 0.25, 'ethernet/ip': 0.25, 'ethernet-ip': 0.25,
  robot: 0.15, sensor: 0.1, automation: 0.15, manufacturing: 0.15,
  influxdb: 0.15, 'time series': 0.1, historian: 0.2,
  // Business/Enterprise
  erp: 0.3, crm: 0.3, sap: 0.25, salesforce: 0.25,
  marketing: 0.25, 'lead generation': 0.2, analytics: 0.2, bi: 0.2,
  project: 0.2, agile: 0.2, scrum: 0.2, 'okr': 0.2,
  hr: 0.25, human: 0.15, resources: 0.15,
  accounting: 0.25, finance: 0.2, budget: 0.2,
  legal: 0.25, compliance: 0.25, gdpr: 0.25, privacy: 0.2,
  customer: 0.2, support: 0.2, service: 0.2, ticketing: 0.2,
  product: 0.2, roadmap: 0.2, 'user story': 0.2,
  strategy: 0.2, competitive: 0.2, market: 0.2,
  inventory: 0.2, logistics: 0.2, supply: 0.2, chain: 0.15,
  workflow: 0.15, bpmn: 0.2, process: 0.15
};

const PERMISSIVE_LICENSES = ['MIT', 'Apache-2.0', 'BSD-2-Clause', 'BSD-3-Clause', 'ISC'];

function scoreCandidate(candidate, now = Date.now()) {
  const haystack = [
    candidate.name,
    candidate.description,
    ...(candidate.keywords || [])
  ].join(' ').toLowerCase();

  let relevance = 0;
  for (const [term, weight] of Object.entries(RELEVANCE_TERMS)) {
    if (haystack.includes(term)) relevance += weight;
  }
  relevance = Math.min(1, relevance);

  // Recency: full credit under 6 months, linear decay to 0 at 3 years.
  let recency = 0.5;
  if (candidate.updatedAt) {
    const ageDays = (now - Date.parse(candidate.updatedAt)) / 86400000;
    if (ageDays <= 180) recency = 1;
    else recency = Math.max(0, 1 - (ageDays - 180) / 915);
  }

  const licenseBonus = PERMISSIVE_LICENSES.includes(candidate.license) ? 0.1 : 0;

  const score = relevance * 0.5 + (candidate.popularity || 0) * 0.25 + recency * 0.15 + licenseBonus;
  return Math.round(score * 1000) / 1000;
}

function categorize(candidate) {
  const haystack = [
    candidate.name,
    candidate.description,
    ...(candidate.keywords || [])
  ].join(' ').toLowerCase();

  if (haystack.includes('mcp')) return 'mcps';
  if (/opcua|opc ua|modbus|mqtt|s7|snap7|bacnet|ethernet.?ip|historian|influxdb/.test(haystack)) return 'mcps';
  if (/agent|autonomous|orchestrat/.test(haystack)) return 'agents';
  return 'skills';
}

function candidateId(candidate) {
  return `${candidate.source}--${candidate.name}`.replace(/[^a-zA-Z0-9._-]/g, '-').toLowerCase();
}

function loadCatalogNames() {
  const names = new Set();
  if (!fs.existsSync(COMPONENTS_DIR)) return names;
  for (const category of fs.readdirSync(COMPONENTS_DIR)) {
    const dir = path.join(COMPONENTS_DIR, category);
    try {
      if (!fs.statSync(dir).isDirectory()) continue;
      for (const name of fs.readdirSync(dir)) names.add(name.toLowerCase());
    } catch { /* unreadable entry — skip */ }
  }
  return names;
}

function stateDir(cwd) {
  return path.join(cwd || process.cwd(), '.forgepilot', 'discovery');
}

function loadRegistry(cwd) {
  const file = path.join(stateDir(cwd), 'registry.json');
  if (!fs.existsSync(file)) return { seen: {}, approved: {}, rejected: {} };
  try {
    return JSON.parse(fs.readFileSync(file, 'utf-8'));
  } catch {
    return { seen: {}, approved: {}, rejected: {} };
  }
}

function saveRegistry(registry, cwd) {
  const dir = stateDir(cwd);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'registry.json'), JSON.stringify(registry, null, 2));
}

/**
 * Run one discovery scan.
 *
 * @param {object} opts
 * @param {function} opts.fetcher  fetch-compatible function (injectable for tests)
 * @param {string}   opts.cwd      project root holding .forgepilot/
 * @param {number}   opts.minScore candidates below this are dropped (default 0.35)
 * @param {number}   opts.limit    max new candidates persisted per scan (default 50)
 */
async function discover(opts = {}) {
  const fetcher = opts.fetcher || globalThis.fetch;
  const cwd = opts.cwd || process.cwd();
  const minScore = opts.minScore ?? 0.35;
  const limit = opts.limit ?? 50;

  if (typeof fetcher !== 'function') {
    throw new Error('No fetch implementation available (Node 18+ required)');
  }

  const registry = loadRegistry(cwd);
  const catalogNames = loadCatalogNames();
  const allErrors = [];
  const byId = new Map();

  for (const source of SOURCES) {
    const { results, errors } = await fetchSource(source, fetcher);
    allErrors.push(...errors);
    for (const raw of results) {
      const id = candidateId(raw);
      if (byId.has(id)) continue;
      byId.set(id, raw);
    }
  }

  const now = Date.now();
  const fresh = [];
  let alreadySeen = 0;

  for (const [id, raw] of byId) {
    const shortName = raw.name.split('/').pop().toLowerCase();
    if (registry.seen[id] || registry.rejected[id] || catalogNames.has(shortName)) {
      alreadySeen++;
      continue;
    }
    const score = scoreCandidate(raw, now);
    if (score < minScore) continue;
    fresh.push({
      id,
      ...raw,
      score,
      suggestedCategory: raw.suggestedCategory || categorize(raw),
      discoveredAt: new Date(now).toISOString()
    });
  }

  fresh.sort((a, b) => b.score - a.score);
  const kept = fresh.slice(0, limit);

  const candidatesDir = path.join(stateDir(cwd), 'candidates');
  fs.mkdirSync(candidatesDir, { recursive: true });
  for (const c of kept) {
    registry.seen[c.id] = { at: c.discoveredAt, score: c.score };
    fs.writeFileSync(path.join(candidatesDir, `${c.id}.json`), JSON.stringify(c, null, 2));
  }
  saveRegistry(registry, cwd);
  writeReport(kept, allErrors, cwd);

  return { candidates: kept, alreadySeen, errors: allErrors };
}

function writeReport(candidates, errors, cwd) {
  const lines = [
    `# Discovery Report — ${new Date().toISOString()}`,
    '',
    `New candidates: ${candidates.length}`,
    ''
  ];
  for (const c of candidates) {
    lines.push(`- **${c.name}** (${c.source}, score ${c.score}) → \`${c.suggestedCategory}\``);
    lines.push(`  ${c.description || '(no description)'}`);
    lines.push(`  ${c.url}`);
  }
  if (errors.length) {
    lines.push('', '## Source errors', '');
    errors.forEach(e => lines.push(`- ${e}`));
  }
  fs.writeFileSync(path.join(stateDir(cwd), 'report.md'), lines.join('\n') + '\n');
}

function listCandidates(cwd) {
  const dir = path.join(stateDir(cwd), 'candidates');
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir)
    .filter(f => f.endsWith('.json'))
    .map(f => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf-8')))
    .sort((a, b) => b.score - a.score);
}

/**
 * Approve a candidate: scaffold a component skeleton in components/<category>/
 * and record the approval. The maintainer completes the implementation.
 */
function approveCandidate(id, cwd) {
  const file = path.join(stateDir(cwd), 'candidates', `${id}.json`);
  if (!fs.existsSync(file)) {
    throw new Error(`Candidate "${id}" not found. Run "forgepilot discover" first.`);
  }
  const c = JSON.parse(fs.readFileSync(file, 'utf-8'));
  const shortName = c.name.split('/').pop().toLowerCase().replace(/[^a-z0-9-]/g, '-');
  const destDir = path.join(COMPONENTS_DIR, c.suggestedCategory, shortName);
  if (fs.existsSync(destDir)) {
    throw new Error(`components/${c.suggestedCategory}/${shortName} already exists.`);
  }

  const licenseOk = PERMISSIVE_LICENSES.includes(c.license);
  fs.mkdirSync(destDir, { recursive: true });
  fs.writeFileSync(path.join(destDir, 'component.json'), JSON.stringify({
    name: shortName,
    category: c.suggestedCategory,
    status: 'draft',
    origin: { source: c.source, package: c.name, url: c.url, license: c.license },
    licenseReview: licenseOk ? 'permissive' : 'REQUIRED — license unknown or non-permissive',
    discoveredAt: c.discoveredAt,
    approvedAt: new Date().toISOString()
  }, null, 2));
  fs.writeFileSync(path.join(destDir, 'CLAUDE.md'), [
    `# ${shortName}`,
    '',
    c.description || '(pending description)',
    '',
    `**Origin:** [${c.name}](${c.url}) via ${c.source} discovery`,
    `**License:** ${c.license || 'unknown — verify before shipping'}`,
    `**Status:** draft — integration pending`,
    '',
    '## Integration checklist',
    '- [ ] Review upstream code and license compatibility',
    '- [ ] Implement adapter/wrapper following components/ conventions',
    '- [ ] Add tests',
    '- [ ] Update web catalog metadata',
    ''
  ].join('\n'));

  const registry = loadRegistry(cwd);
  registry.approved[id] = { at: new Date().toISOString(), component: `${c.suggestedCategory}/${shortName}` };
  saveRegistry(registry, cwd);
  fs.rmSync(file);

  return {
    component: `${c.suggestedCategory}/${shortName}`,
    dir: destDir,
    licenseWarning: licenseOk ? null : `License "${c.license || 'unknown'}" is not verified as permissive — review before shipping`
  };
}

function rejectCandidate(id, cwd) {
  const file = path.join(stateDir(cwd), 'candidates', `${id}.json`);
  if (!fs.existsSync(file)) throw new Error(`Candidate "${id}" not found.`);
  const registry = loadRegistry(cwd);
  registry.rejected[id] = { at: new Date().toISOString() };
  saveRegistry(registry, cwd);
  fs.rmSync(file);
}

module.exports = {
  discover,
  listCandidates,
  approveCandidate,
  rejectCandidate,
  scoreCandidate,
  categorize,
  candidateId,
  loadRegistry
};
