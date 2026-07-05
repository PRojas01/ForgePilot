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
const PYPI_JSON = 'https://pypi.org/pypi';

// PyPI has no JSON search API, so we track a curated watchlist of real
// industrial packages and pull their live metadata from /pypi/<name>/json.
const PYPI_WATCHLIST = [
  'pycomm3',        // Allen-Bradley Logix/SLC via EtherNet/IP
  'pyads',          // Beckhoff TwinCAT ADS
  'bacpypes3',      // BACnet building/industrial automation
  'minimalmodbus',  // Modbus RTU instruments
  'python-can',     // CAN bus / CANopen
  'cpppo',          // EtherNet/IP CIP
  'mqtt-spb-wrapper', // MQTT Sparkplug B
  'opcua-webclient' // OPC UA web gateway
];

const CATEGORY_ALIASES = { mcp: 'mcps', skill: 'skills', agent: 'agents', hook: 'hooks' };

// Curated industrial standards registry (from the former ToolDiscovery/
// standards_db) — offline source, maintained by hand.
const INDUSTRIAL_STANDARDS = [
  { id: 'iec-61131', name: 'IEC 61131-3', desc: 'PLC programming languages: Ladder Diagram (LD), Function Block (FBD), Structured Text (ST), Instruction List (IL), Sequential Function Chart (SFC)', category: 'skill', keywords: ['plc', 'ladder', 'function block', 'structured text'], org: 'IEC', url: 'https://webstore.iec.ch/publications/standards' },
  { id: 'iec-62264', name: 'IEC 62264 (ISA-95)', desc: 'Enterprise-control integration standard. Defines interfaces between ERP, MES, and control systems', category: 'mcp', keywords: ['mes', 'erp', 'interface', 'integration'], org: 'IEC/ISA', url: 'https://webstore.iec.ch' },
  { id: 'iec-62443', name: 'IEC 62443', desc: 'Industrial automation and control systems security. Network segmentation, asset discovery, vulnerability management', category: 'skill', keywords: ['security', 'cybersecurity', 'network', 'firewall'], org: 'IEC', url: 'https://webstore.iec.ch' },
  { id: 'iec-61850', name: 'IEC 61850', desc: 'Communication protocols for electrical substations. GOOSE, SV, MMS protocols for protection relays', category: 'mcp', keywords: ['substation', 'power', 'protection', 'goose', 'mms'], org: 'IEC', url: 'https://webstore.iec.ch' },
  { id: 'iec-61968', name: 'IEC 61968 (CIM)', desc: 'Common Information Model for electrical distribution. Asset management, outage management integration', category: 'mcp', keywords: ['cim', 'distribution', 'ems', 'gis'], org: 'IEC', url: 'https://webstore.iec.ch' },
  { id: 'opc-ua', name: 'OPC UA (IEC 62541)', desc: 'Platform-independent industrial communication. Pub/Sub, historian access, Alarms & Conditions, Certificates', category: 'mcp', keywords: ['opc ua', 'pub/sub', 'alarms', 'security'], org: 'OPC Foundation', url: 'https://opcfoundation.org' },
  { id: 'opc-da', name: 'OPC DA', desc: 'Legacy COM-based OPC Data Access — being superseded by OPC UA', category: 'mcp', keywords: ['opc da', 'legacy', 'com'], org: 'OPC Foundation', url: 'https://opcfoundation.org' },
  { id: 'iso-9001', name: 'ISO 9001', desc: 'Quality management systems', category: 'agent', keywords: ['quality', 'qms', 'audit'], org: 'ISO', url: 'https://www.iso.org' },
  { id: 'iso-14001', name: 'ISO 14001', desc: 'Environmental management systems', category: 'agent', keywords: ['environment', 'esg', 'carbon'], org: 'ISO', url: 'https://www.iso.org' },
  { id: 'iso-45001', name: 'ISO 45001', desc: 'Occupational health and safety management', category: 'agent', keywords: ['safety', 'ohsas', 'osha'], org: 'ISO', url: 'https://www.iso.org' },
  { id: 'iso-55000', name: 'ISO 55000', desc: 'Asset management — optimize physical asset lifecycle, reliability, maintenance', category: 'skill', keywords: ['asset', 'maintenance', 'reliability', 'ram'], org: 'ISO', url: 'https://www.iso.org' },
  { id: 'isa-18-2', name: 'ISA-18.2', desc: 'Management of alarm systems for process industries. Alarm rationalization, flood analysis, EEMUA 191', category: 'hook', keywords: ['alarm', 'eemua', 'flood', 'rationalization'], org: 'ISA', url: 'https://www.isa.org' },
  { id: 'isa-84', name: 'ISA-84 (IEC 61511)', desc: 'Functional safety — SIL determination, safety instrumented systems (SIS)', category: 'skill', keywords: ['safety', 'sil', 'sis', 'hazard'], org: 'ISA', url: 'https://www.isa.org' },
  { id: 'mqtt-sparkplug', name: 'MQTT Sparkplug B', desc: 'Industrial IoT messaging standard. Topic payload format for industrial sensors and actuators', category: 'mcp', keywords: ['mqtt', 'sparkplug', 'iot', 'telemetry'], org: 'Eclipse', url: 'https://sparkplug.eclipse.org' },
  { id: 'fdi', name: 'FDI (IEC 62769)', desc: 'Field Device Integration — unified EDD, FDT, DTM approach for device configuration', category: 'skill', keywords: ['field device', 'edd', 'fdt', 'dtm'], org: 'IEC/FDIO', url: 'https://www.fdi-cooperation.com' },
  { id: 'omron-fins', name: 'Omron PLC Integration', desc: 'Omron NJ/NX series PLCs via EtherNet/IP or FINS — common in assembly and packaging', category: 'mcp', keywords: ['omron', 'ethernet/ip', 'fins', 'plc'], org: 'Omron', url: 'https://industrial.omron.com' },
  { id: 'fanuc-focas', name: 'FANUC Robot Interface', desc: 'FANUC robots via Karel API or FOCAS — common in automotive and aerospace welding/assembly', category: 'mcp', keywords: ['fanuc', 'robot', 'karel', 'focas'], org: 'FANUC', url: 'https://www.fanuc.com' },
  { id: 'modbus-tcp', name: 'Modbus TCP/IP', desc: 'Modbus over TCP — most widely deployed industrial protocol', category: 'mcp', keywords: ['modbus', 'tcp', 'ip', 'plc'], org: 'Modbus Org', url: 'https://modbus.org' }
];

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
  },
  {
    id: 'pypi',
    label: 'PyPI Watchlist',
    queries: PYPI_WATCHLIST,
    buildUrl: (pkg) => `${PYPI_JSON}/${encodeURIComponent(pkg)}/json`,
    parse: (body) => {
      if (!body || !body.info) return [];
      const info = body.info;
      const releases = Object.keys(body.releases || {});
      const latestFiles = (body.urls || []);
      const lastUpload = latestFiles.length
        ? latestFiles[latestFiles.length - 1].upload_time_iso_8601
        : null;
      return [{
        source: 'pypi',
        name: info.name,
        description: info.summary || '',
        version: info.version,
        url: info.project_url || `https://pypi.org/project/${info.name}/`,
        keywords: typeof info.keywords === 'string'
          ? info.keywords.split(/[\s,]+/).filter(Boolean)
          : (info.keywords || []),
        license: normalizePypiLicense(info.license),
        updatedAt: lastUpload,
        // Maturity proxy: release count (20 releases ≈ 0.65)
        popularity: Math.min(1, Math.log10(1 + releases.length) / 2)
      }];
    }
  },
  {
    id: 'standards',
    label: 'Industrial Standards Registry (curated)',
    local: true,
    items: INDUSTRIAL_STANDARDS,
    parse: (items) => items.map(s => ({
      source: 'standards',
      name: s.id,
      title: s.name,
      description: `${s.name} — ${s.desc} (${s.org})`,
      version: null,
      url: s.url,
      keywords: s.keywords,
      license: '',
      updatedAt: null,
      popularity: 0.7, // curated registry — consistently relevant
      suggestedCategory: CATEGORY_ALIASES[s.category] || 'skills'
    }))
  }
];

function normalizePypiLicense(license) {
  if (!license) return '';
  const l = license.toLowerCase();
  if (l.includes('mit')) return 'MIT';
  if (l.includes('apache')) return 'Apache-2.0';
  if (l.includes('bsd')) return license.includes('2') ? 'BSD-2-Clause' : 'BSD-3-Clause';
  if (l.includes('isc')) return 'ISC';
  return license.length > 30 ? license.slice(0, 30) : license;
}

async function fetchSource(source, fetcher) {
  const results = [];
  const errors = [];
  if (source.local) {
    return { results: source.parse(source.items), errors };
  }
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
