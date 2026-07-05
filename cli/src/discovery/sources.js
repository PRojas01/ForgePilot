/**
 * Discovery sources — external registries scanned for industrial tools.
 *
 * Each source defines search queries and a parser that converts raw API
 * responses into normalized candidate objects. Network access is injected
 * (fetcher) so sources are testable offline.
 */

'use strict';

const NPM_SEARCH = 'https://registry.npmjs.org/-/v1/search';
const GITHUB_SEARCH = 'https://api.github.com/search/repositories';

const SOURCES = [
  {
    id: 'npm',
    label: 'npm Registry',
    queries: [
      'opcua client',
      'modbus tcp',
      'mqtt industrial',
      'mcp server industrial',
      'scada',
      'iiot gateway',
      'siemens s7',
      'ethernet-ip plc'
    ],
    buildUrl: (query) => `${NPM_SEARCH}?text=${encodeURIComponent(query)}&size=20`,
    parse: (body) => (body.objects || []).map(o => ({
      source: 'npm',
      name: o.package.name,
      description: o.package.description || '',
      version: o.package.version,
      url: (o.package.links && (o.package.links.repository || o.package.links.npm)) || '',
      keywords: o.package.keywords || [],
      license: o.package.license || '',
      updatedAt: o.package.date || null,
      popularity: (o.score && o.score.detail && o.score.detail.popularity) || 0
    }))
  },
  {
    id: 'github',
    label: 'GitHub Repositories',
    queries: [
      'topic:mcp-server industrial',
      'topic:opcua',
      'topic:modbus',
      'industrial automation mcp',
      'topic:scada',
      'topic:industrial-iot'
    ],
    buildUrl: (query) => `${GITHUB_SEARCH}?q=${encodeURIComponent(query)}&sort=stars&order=desc&per_page=20`,
    parse: (body) => (body.items || []).map(r => ({
      source: 'github',
      name: r.full_name,
      description: r.description || '',
      version: null,
      url: r.html_url,
      keywords: r.topics || [],
      license: (r.license && r.license.spdx_id) || '',
      updatedAt: r.pushed_at || null,
      // Normalize stars to 0..1 (log scale, 10k stars ≈ 1.0)
      popularity: Math.min(1, Math.log10(1 + (r.stargazers_count || 0)) / 4)
    }))
  }
];

async function fetchSource(source, fetcher) {
  const results = [];
  const errors = [];
  for (const query of source.queries) {
    try {
      const headers = { 'Accept': 'application/json', 'User-Agent': 'forgepilot-discovery' };
      // Optional token raises GitHub search rate limit from 10 to 30 req/min
      if (source.id === 'github' && process.env.GITHUB_TOKEN) {
        headers['Authorization'] = `Bearer ${process.env.GITHUB_TOKEN}`;
      }
      const res = await fetcher(source.buildUrl(query), { headers });
      if (!res.ok) {
        errors.push(`${source.id} "${query}": HTTP ${res.status}`);
        continue;
      }
      const body = await res.json();
      results.push(...source.parse(body));
    } catch (e) {
      errors.push(`${source.id} "${query}": ${e.message}`);
    }
  }
  return { results, errors };
}

module.exports = { SOURCES, fetchSource };
