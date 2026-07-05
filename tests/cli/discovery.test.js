#!/usr/bin/env node

/**
 * Discovery engine tests — fully offline (fetch is mocked).
 */

'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const discovery = require(path.join(ROOT, 'cli/src/discovery'));

let passed = 0;
let failed = 0;

function check(condition, label) {
  if (condition) { passed++; }
  else { failed++; console.error(`  ✗ ${label}`); }
}

function mockFetcher(payloads) {
  // payloads: { npm, github, pypi } — returned for every query of that source
  return async (url) => ({
    ok: true,
    status: 200,
    json: async () => {
      if (url.includes('registry.npmjs.org')) return payloads.npm || { objects: [] };
      if (url.includes('pypi.org')) return payloads.pypi || {};
      return payloads.github || { items: [] };
    }
  });
}

const NPM_PAYLOAD = {
  objects: [
    {
      package: {
        name: 'node-opcua-client',
        description: 'OPC UA client SDK for industrial automation',
        version: '2.120.0',
        links: { repository: 'https://github.com/node-opcua/node-opcua' },
        keywords: ['opcua', 'industrial', 'iiot'],
        license: 'MIT',
        date: new Date().toISOString()
      },
      score: { detail: { popularity: 0.6 } }
    },
    {
      package: {
        name: 'left-pad',
        description: 'String left pad',
        version: '1.3.0',
        links: {},
        keywords: ['string'],
        license: 'WTFPL',
        date: '2016-03-01T00:00:00.000Z'
      },
      score: { detail: { popularity: 0.9 } }
    }
  ]
};

const GITHUB_PAYLOAD = {
  items: [
    {
      full_name: 'acme/modbus-mcp-server',
      description: 'MCP server exposing Modbus TCP devices to AI agents',
      html_url: 'https://github.com/acme/modbus-mcp-server',
      topics: ['mcp', 'modbus', 'industrial'],
      license: { spdx_id: 'Apache-2.0' },
      pushed_at: new Date().toISOString(),
      stargazers_count: 850
    }
  ]
};

const PYPI_PAYLOAD = {
  info: {
    name: 'pycomm3',
    summary: 'A Python Ethernet/IP library for communicating with Allen-Bradley PLCs',
    version: '1.2.14',
    project_url: 'https://pypi.org/project/pycomm3/',
    keywords: 'plc allen-bradley ethernet-ip logix',
    license: 'MIT License'
  },
  releases: { '1.0.0': [], '1.1.0': [], '1.2.0': [], '1.2.14': [] },
  urls: [{ upload_time_iso_8601: new Date().toISOString() }]
};

async function main() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'fp-discovery-'));

  // ── Unit: scoring & categorization ──────────────────────────────────────
  console.log('1. scoreCandidate ranks industrial packages above generic ones');
  const industrial = discovery.scoreCandidate({
    name: 'node-opcua-client', description: 'OPC UA client for industrial automation',
    keywords: ['opcua', 'iiot'], license: 'MIT',
    updatedAt: new Date().toISOString(), popularity: 0.6
  });
  const generic = discovery.scoreCandidate({
    name: 'left-pad', description: 'String left pad', keywords: ['string'],
    license: 'WTFPL', updatedAt: '2016-03-01T00:00:00.000Z', popularity: 0.9
  });
  check(industrial > generic, `industrial (${industrial}) > generic (${generic})`);
  check(industrial >= 0.35, 'industrial package clears default threshold');
  check(generic < 0.35, 'generic package stays below default threshold');

  console.log('2. categorize maps protocols and MCP to mcps, agents to agents');
  check(discovery.categorize({ name: 'x', description: 'modbus gateway', keywords: [] }) === 'mcps', 'modbus → mcps');
  check(discovery.categorize({ name: 'x', description: 'mcp server', keywords: [] }) === 'mcps', 'mcp → mcps');
  check(discovery.categorize({ name: 'x', description: 'autonomous agent framework', keywords: [] }) === 'agents', 'agent → agents');
  check(discovery.categorize({ name: 'x', description: 'lean tooling', keywords: [] }) === 'skills', 'default → skills');

  console.log('3. candidateId is filesystem-safe');
  const id = discovery.candidateId({ source: 'github', name: 'acme/modbus-mcp-server' });
  check(!/[/\\]/.test(id), 'no path separators in id');

  // ── Integration: discover with mocked fetch ─────────────────────────────
  console.log('4. discover persists scored candidates from all four sources');
  const payloads = { npm: NPM_PAYLOAD, github: GITHUB_PAYLOAD, pypi: PYPI_PAYLOAD };
  const r1 = await discovery.discover({ fetcher: mockFetcher(payloads), cwd: tmp, limit: 50 });
  check(r1.errors.length === 0, 'no source errors');
  check(r1.candidates.length >= 4, `candidates from multiple sources (got ${r1.candidates.length})`);
  const sources = new Set(r1.candidates.map(c => c.source));
  check(sources.has('npm'), 'npm source contributed');
  check(sources.has('github'), 'github source contributed');
  check(sources.has('pypi'), 'pypi watchlist contributed');
  check(sources.has('standards'), 'standards registry contributed');
  check(r1.candidates.every(c => c.score >= 0.35), 'all kept candidates above threshold');
  const std = r1.candidates.find(c => c.source === 'standards' && c.name === 'isa-18-2');
  check(!std || std.suggestedCategory === 'hooks', 'standards keep their curated category');
  const candidatesDir = path.join(tmp, '.forgepilot', 'discovery', 'candidates');
  check(fs.existsSync(candidatesDir) && fs.readdirSync(candidatesDir).length === r1.candidates.length,
    'candidate files written');
  check(fs.existsSync(path.join(tmp, '.forgepilot', 'discovery', 'report.md')), 'report.md written');

  console.log('5. discover dedupes on second scan');
  const r2 = await discovery.discover({ fetcher: mockFetcher(payloads), cwd: tmp, limit: 50 });
  check(r2.candidates.length === 0, 'no new candidates on identical rescan');
  check(r2.alreadySeen >= r1.candidates.length, 'previously seen counted');

  console.log('6. listCandidates returns pending items sorted by score');
  const pending = discovery.listCandidates(tmp);
  check(pending.length === r1.candidates.length, 'all pending candidates listed');
  check(pending.every((c, i) => i === 0 || pending[i - 1].score >= c.score), 'sorted descending by score');

  console.log('7. approveCandidate scaffolds a draft component');
  const target = pending[0];
  const { component, dir } = discovery.approveCandidate(target.id, tmp);
  try {
    check(fs.existsSync(path.join(dir, 'component.json')), 'component.json created');
    check(fs.existsSync(path.join(dir, 'CLAUDE.md')), 'CLAUDE.md created');
    const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'component.json'), 'utf-8'));
    check(manifest.status === 'draft', 'component starts as draft');
    check(manifest.origin.url === target.url, 'provenance recorded');
    check(component.includes('/'), 'component path returned');
    const reg = discovery.loadRegistry(tmp);
    check(!!reg.approved[target.id], 'approval recorded in registry');
    check(discovery.listCandidates(tmp).length === pending.length - 1, 'approved candidate removed from queue');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }

  console.log('8. rejectCandidate removes and blocks the candidate');
  const beforeReject = discovery.listCandidates(tmp);
  discovery.rejectCandidate(beforeReject[0].id, tmp);
  check(discovery.listCandidates(tmp).length === beforeReject.length - 1, 'candidate removed from queue');
  const r3 = await discovery.discover({ fetcher: mockFetcher(payloads), cwd: tmp, limit: 50 });
  check(r3.candidates.length === 0, 'rejected candidate never resurfaces');

  console.log('9. discover survives source failures');
  const failing = async () => ({ ok: false, status: 403, json: async () => ({}) });
  const r4 = await discovery.discover({ fetcher: failing, cwd: tmp });
  check(r4.errors.length > 0, 'errors reported');
  check(r4.candidates.length === 0, 'no candidates from failing sources');

  fs.rmSync(tmp, { recursive: true, force: true });

  console.log('\n═══════════════════════════════════════');
  console.log(`  Discovery Passed: ${passed}   Failed: ${failed}`);
  console.log('═══════════════════════════════════════');
  process.exit(failed > 0 ? 1 : 0);
}

main().catch(e => {
  console.error(`Fatal: ${e.stack}`);
  process.exit(1);
});
