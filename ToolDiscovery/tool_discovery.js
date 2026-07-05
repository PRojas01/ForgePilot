/**
 * ToolDiscovery/tool_discovery.js
 * Main orchestrator for ForgePilot's continuous tool enrichment system.
 *
 * Usage:
 *   node ToolDiscovery/tool_discovery.js --run              # Run discovery
 *   node ToolDiscovery/tool_discovery.js --review          # Review proposals
 *   node ToolDiscovery/tool_discovery.js --run --source=pypi
 *   node ToolDiscovery/tool_discovery.js --run --source=standards
 */

const fs = require('fs');
const path = require('path');
const { scan: scanPyPI, INDUSTRIAL_KEYWORDS } = require('./sources/pypi_scanner');
const { scan: scanMCPReg } = require('./sources/mcp_registry');
const { scan: scanStandards } = require('./sources/standards_db');
const { generateAgent, generateSkill, generateMCP, generateHook, generateCLAUDE } = require('./generators');
const { policyCheck } = require('./policies');

const ROOT = path.resolve(__dirname, '..');
const PROPOSALS_FILE = path.join(__dirname, 'proposals.json');
const DISCOVERY_LOG = path.join(__dirname, 'discovery_log.json');

const ARGV = process.argv.slice(2);
const COMMAND = ARGV.find(a => a.startsWith('--')) || '--run';
const SOURCE_FILTER = (ARGV.find(a => a.startsWith('--source=')) || '').split('=')[1];
const LIMIT = parseInt((ARGV.find(a => a.startsWith('--limit=')) || '--limit=10').split('=')[1]) || 10;

async function runDiscovery() {
  console.log('\n=== ForgePilot ToolDiscovery v1.0.0 ===\n');

  const sources = [];
  if (!SOURCE_FILTER || SOURCE_FILTER === 'pypi') sources.push({ name: 'pypi', fn: () => scanPyPI({ limit: LIMIT }) });
  if (!SOURCE_FILTER || SOURCE_FILTER === 'mcp_registry') sources.push({ name: 'mcp_registry', fn: () => scanMCPReg({ limit: LIMIT }) });
  if (!SOURCE_FILTER || SOURCE_FILTER === 'standards') sources.push({ name: 'standards', fn: () => scanStandards({ limit: LIMIT }) });

  const allDiscoveries = [];

  for (const src of sources) {
    console.log(`\n[${src.name}] Running discovery...`);
    try {
      const items = await src.fn();
      let added = 0;
      for (const item of items) {
        const policy = policyCheck(item);
        if (!policy.allowed) {
          console.log(`  BLOCKED: ${item.name} — ${policy.issues.join(', ')}`);
          continue;
        }
        const scored = { ...item, score: computeScore(item) };
        allDiscoveries.push(scored);
        added++;
      }
      console.log(`  Added: ${added}/${items.length}`);
    } catch (e) {
      console.error(`  ERROR: ${e.message}`);
    }
  }

  // Sort by score descending
  allDiscoveries.sort((a, b) => b.score - a.score);

  // Take top candidates
  const proposals = allDiscoveries.slice(0, 20).map(item => {
    const componentType = mapToComponentType(item);
    const artifacts = generateArtifacts(item, componentType);
    return {
      ...item,
      componentType,
      artifacts,
      scoreBreakdown: scoreBreakdown(item),
      timestamp: new Date().toISOString(),
    };
  });

  // Log discovery
  const log = fs.existsSync(DISCOVERY_LOG) ? JSON.parse(fs.readFileSync(DISCOVERY_LOG)) : [];
  log.push({ timestamp: new Date().toISOString(), sources: sources.map(s => s.name), found: allDiscoveries.length, proposals: proposals.length });
  fs.writeFileSync(DISCOVERY_LOG, JSON.stringify(log, null, 2));

  // Save proposals
  fs.writeFileSync(PROPOSALS_FILE, JSON.stringify(proposals, null, 2));

  // Print summary
  console.log(`\n=== Discovery Complete ===`);
  console.log(`Total found: ${allDiscoveries.length}`);
  console.log(`Top proposals: ${proposals.length}`);
  console.log(`\nTop 10 by score:`);
  proposals.slice(0, 10).forEach((p, i) => {
    const bd = p.scoreBreakdown;
    console.log(`  ${i+1}. ${p.name} (score: ${p.score}) [${p.componentType}] ${p.sourceUrl || p.source}`);
    console.log(`     R:${bd.relevance} F:${bd.freshness} P:${bd.popularity} Q:${bd.quality}`);
  });

  console.log(`\nFull proposals saved to: ${PROPOSALS_FILE}`);
  console.log(`Run with --review to see details and accept/reject`);
}

function computeScore(item) {
  const bd = scoreBreakdown(item);
  return Math.round(bd.relevance * 0.4 + bd.freshness * 0.2 + bd.popularity * 0.2 + bd.quality * 0.2);
}

function scoreBreakdown(item) {
  // Relevance: keyword match
  const keywords = (item.keywords || []).join(' ').toLowerCase();
  const text = ((item.name || '') + ' ' + (item.description || item.summary || '')).toLowerCase();
  const matches = INDUSTRIAL_KEYWORDS.filter(k => text.includes(k.toLowerCase())).length;
  const relevance = Math.min(100, matches * 15 + 20);

  // Freshness: newer = better (based on version or recency)
  const version = parseFloat(item.version || 1.0);
  const freshness = Math.min(100, 30 + Math.min(version * 10, 50) + (item.stars ? Math.min(item.stars, 20) : 0));

  // Popularity: downloads or stars
  const pop = item.downloads || item.stars || 0;
  const popularity = Math.min(100, Math.log10(pop + 1) * 25);

  // Quality
  const quality = item.quality || 50;

  return { relevance, freshness, popularity, quality };
}

function mapToComponentType(item) {
  if (item.type) return item.type; // already classified by source scanner
  const t = item.category || item.componentType || 'mcp';
  const valid = ['agent', 'skill', 'mcp', 'hook', 'setting', 'loop'];
  return valid.includes(t) ? t : 'mcp';
}

function generateArtifacts(item, componentType) {
  const artifacts = [];
  const genMap = { agent: generateAgent, skill: generateSkill, mcp: generateMCP, hook: generateHook };

  const gen = genMap[componentType];
  if (!gen) return artifacts;

  try {
    const result = gen(item);
    if (Array.isArray(result)) {
      for (const r of result) artifacts.push(r);
    } else {
      artifacts.push(result);
    }
    // Always add CLAUDE.md
    artifacts.push(generateCLAUDE(item, componentType));
  } catch (e) {
    artifacts.push({ error: e.message });
  }

  return artifacts;
}

async function reviewProposals() {
  if (!fs.existsSync(PROPOSALS_FILE)) {
    console.error('No proposals file. Run --run first.');
    return;
  }

  const proposals = JSON.parse(fs.readFileSync(PROPOSALS_FILE));
  console.log(`\n=== ToolDiscovery Review ===`);
  console.log(`${proposals.length} proposals\n`);

  for (let i = 0; i < Math.min(proposals.length, 10); i++) {
    const p = proposals[i];
    console.log(`[${i}] ${p.name} (score: ${p.score}) [${p.componentType}]`);
    console.log(`    ${p.description || p.summary || 'No description'}`);
    console.log(`    Source: ${p.source} | ${p.sourceUrl || p.sourceUrl || 'N/A'}`);
    console.log(`    Score breakdown: R:${p.scoreBreakdown.relevance} F:${p.scoreBreakdown.freshness} P:${p.scoreBreakdown.popularity} Q:${p.scoreBreakdown.quality}`);
    if (p.artifacts?.length) {
      p.artifacts.forEach(a => {
        if (a.file) console.log(`    → ${a.file}`);
      });
    }
    console.log('');
  }

  console.log('To integrate accepted proposals:');
  console.log('  node ToolDiscovery/tool_discovery.js --integrate');
  console.log('\nNote: --integrate is a dry-run by default. Add --confirm to write files.');
}

async function integrateProposals() {
  const confirm = ARGV.includes('--confirm');
  if (!fs.existsSync(PROPOSALS_FILE)) {
    console.error('No proposals file. Run --run first.');
    return;
  }

  const proposals = JSON.parse(fs.readFileSync(PROPOSALS_FILE));
  console.log(`\n=== Integration (${confirm ? 'CONFIRMED' : 'DRY RUN'}) ===\n`);

  let integrated = 0;
  for (const p of proposals) {
    if (!p.artifacts) continue;
    for (const artifact of p.artifacts) {
      if (!artifact.file || artifact.error) continue;
      const target = path.join(ROOT, artifact.file);
      const dir = path.dirname(target);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      if (confirm) fs.writeFileSync(target, artifact.content || artifact.configContent || '');
      console.log(`${confirm ? 'WRITTEN' : 'WOULD WRITE'}: ${artifact.file}`);
    }
    integrated++;
  }

  console.log(`\nIntegrated ${integrated} proposals ${confirm ? '(files written)' : '(dry-run)'}`);
  if (confirm) {
    const log = fs.existsSync(DISCOVERY_LOG) ? JSON.parse(fs.readFileSync(DISCOVERY_LOG)) : [];
    log[log.length - 1].integrated = integrated;
    log[log.length - 1].integratedAt = new Date().toISOString();
    fs.writeFileSync(DISCOVERY_LOG, JSON.stringify(log, null, 2));
  }
}

// ── CLI Routing ──────────────────────────────────────────────────────────────

if (require.main === module) {
  if (COMMAND === '--run') runDiscovery().catch(console.error);
  else if (COMMAND === '--review') reviewProposals().catch(console.error);
  else if (COMMAND === '--integrate') integrateProposals().catch(console.error);
  else console.log(`Unknown command: ${COMMAND}\nUsage:\n  node tool_discovery.js --run [--source=pypi|mcp_registry|standards] [--limit=N]\n  node tool_discovery.js --review\n  node tool_discovery.js --integrate [--confirm]`);
}

module.exports = { runDiscovery, reviewProposals, integrateProposals };