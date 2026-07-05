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
  // payloads: { npm: {...}, github: {...} } — returned for every query of that source
  return async (url) => ({
    ok: true,
    status: 200,
    json: async () => (url.includes('registry.npmjs.org') ? payloads.npm : payloads.github)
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
  console.log('4. discover persists scored candidates and registry');
  const r1 = await discovery.discover({ fetcher: mockFetcher({ npm: NPM_PAYLOAD, github: GITHUB_PAYLOAD }), cwd: tmp });
  check(r1.errors.length === 0, 'no source errors');
  check(r1.candidates.length === 2, `2 candidates kept (got ${r1.candidates.length})`);
  check(r1.candidates.every(c => c.score >= 0.35), 'all kept candidates above threshold');
  const candidatesDir = path.join(tmp, '.forgepilot', 'discovery', 'candidates');
  check(fs.existsSync(candidatesDir) && fs.readdirSync(candidatesDir).length === 2, 'candidate files written');
  check(fs.existsSync(path.join(tmp, '.forgepilot', 'discovery', 'report.md')), 'report.md written');

  console.log('5. discover dedupes on second scan');
  const r2 = await discovery.discover({ fetcher: mockFetcher({ npm: NPM_PAYLOAD, github: GITHUB_PAYLOAD }), cwd: tmp });
  check(r2.candidates.length === 0, 'no new candidates on identical rescan');
  check(r2.alreadySeen >= 2, 'previously seen counted');

  console.log('6. listCandidates returns pending items sorted by score');
  const pending = discovery.listCandidates(tmp);
  check(pending.length === 2, 'two pending candidates listed');
  check(pending[0].score >= pending[1].score, 'sorted descending by score');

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
    check(discovery.listCandidates(tmp).length === 1, 'approved candidate removed from queue');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }

  console.log('8. rejectCandidate removes and blocks the candidate');
  const remaining = discovery.listCandidates(tmp)[0];
  discovery.rejectCandidate(remaining.id, tmp);
  check(discovery.listCandidates(tmp).length === 0, 'queue empty after reject');
  const r3 = await discovery.discover({ fetcher: mockFetcher({ npm: NPM_PAYLOAD, github: GITHUB_PAYLOAD }), cwd: tmp });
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
