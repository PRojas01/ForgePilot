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
  { id: 'iso-9001', name: 'ISO 9001', desc: 'Quality management systems', category: 'agent', keywords: ['quality', 'qms', 'audit'], org: 'ISO', url: 'https://www.iso.org' },
  { id: 'iso-14001', name: 'ISO 14001', desc: 'Environmental management systems', category: 'agent', keywords: ['environment', 'esg', 'carbon'], org: 'ISO', url: 'https://www.iso.org' },
  { id: 'iso-45001', name: 'ISO 45001', desc: 'Occupational health and safety management', category: 'agent', keywords: ['safety', 'ohsas', 'osha'], org: 'ISO', url: 'https://www.iso.org' },
  { id: 'pmbok', name: 'PMBOK Guide', desc: 'Project Management Body of Knowledge — project planning, execution, monitoring', category: 'skill', keywords: ['project', 'pmp', 'planning', 'gantt'], org: 'PMI', url: 'https://www.pmi.org' },
  { id: 'six-sigma', name: 'Six Sigma', desc: 'DMAIC methodology for process improvement, statistical quality control', category: 'skill', keywords: ['six-sigma', 'dmaic', 'quality', 'lean'], org: 'ASQ', url: 'https://asq.org' },
  { id: 'bpmn', name: 'BPMN 2.0', desc: 'Business Process Model and Notation — process modeling and automation', category: 'skill', keywords: ['bpmn', 'process', 'workflow', 'automation'], org: 'OMG', url: 'https://www.omg.org' },
  { id: 'cmmi', name: 'CMMI', desc: 'Capability Maturity Model Integration — organizational maturity assessment', category: 'agent', keywords: ['cmmi', 'maturity', 'process', 'capability'], org: 'CMMI Institute', url: 'https://cmmiinstitute.org' },
  { id: 'cobit', name: 'COBIT', desc: 'IT governance framework aligning business with IT', category: 'agent', keywords: ['itil', 'it governance', 'cobit', 'sox'], org: 'ISACA', url: 'https://isaca.org' },
  { id: 'itil', name: 'ITIL 4', desc: 'IT Service Management — service value system, practices', category: 'skill', keywords: ['itil', 'itsm', 'service desk', 'incident'], org: 'AXELOS', url: 'https://www.axelos.com' },
  { id: 'scrum', name: 'Scrum Framework', desc: 'Agile framework for product development with sprints, roles, ceremonies', category: 'skill', keywords: ['scrum', 'agile', 'sprint', 'backlog'], org: 'Scrum.org', url: 'https://www.scrum.org' }
];

const BUSINESS_STANDARDS = [
  { id: 'bpmn-2', name: 'BPMN 2.0', desc: 'Business Process Model and Notation — process modeling, swimlanes, gateways', category: 'skill', keywords: ['bpmn', 'process', 'workflow', 'diagram'], org: 'OMG', url: 'https://www.omg.org/bpmn/' },
  { id: 'crm-frameworks', name: 'CRM Best Practices', desc: 'Customer lifecycle management, lead scoring, segmentation', category: 'agent', keywords: ['crm', 'lead', 'pipeline', 'sales'], org: 'Salesforce', url: 'https://www.salesforce.com' },
  { id: 'erp-sap', name: 'SAP S/4HANA', desc: 'Enterprise resource planning — FI, CO, MM, SD, PP modules', category: 'agent', keywords: ['sap', 'erp', 'finance', 'logistics'], org: 'SAP', url: 'https://www.sap.com' },
  { id: 'marketing-hub', name: 'Marketing Technology Stack', desc: 'Marketing automation, lead nurturing, campaign management', category: 'skill', keywords: ['marketing', 'automation', 'hubspot', 'mailchimp'], org: 'HubSpot', url: 'https://hubspot.com' },
  { id: 'analytics-bi', name: 'BI & Analytics', desc: 'Data warehousing, OLAP, dashboards, KPI tracking', category: 'skill', keywords: ['bi', 'tableau', 'powerbi', 'looker', 'kpi'], org: 'Gartner', url: 'https://www.gartner.com' },
  { id: 'hr-sap-successfactors', name: 'HR Management', desc: 'Talent acquisition, onboarding, performance management, succession', category: 'agent', keywords: ['hr', 'talent', 'performance', 'succession'], org: 'SAP SuccessFactors', url: 'https://www.successfactors.com' },
  { id: 'legal-gdpr', name: 'GDPR Compliance', desc: 'General Data Protection Regulation — consent, data subject rights, DPO', category: 'agent', keywords: ['gdpr', 'privacy', 'data protection', 'consent'], org: 'EU', url: 'https://gdpr.eu' },
  { id: 'legal-ccpa', name: 'CCPA Compliance', desc: 'California Consumer Privacy Act — opt-out, data deletion rights', category: 'agent', keywords: ['ccpa', 'privacy', 'california', 'opt-out'], org: 'State of CA', url: 'https://oag.ca.gov' },
  { id: 'fin-ifrs', name: 'IFRS Accounting', desc: 'International Financial Reporting Standards — IFRS 15 revenue, IFRS 16 leases', category: 'skill', keywords: ['ifrs', 'accounting', 'revenue', 'leases'], org: 'IASB', url: 'https://www.ifrs.org' },
  { id: 'product-frameworks', name: 'Product Management', desc: 'Product discovery, roadmapping, PRDs, OKRs, Aha moments', category: 'skill', keywords: ['product', 'roadmap', 'prd', 'okr', 'discovery'], org: 'Product Coalition', url: 'https://productcoalition.com' },
  { id: 'agile-lean', name: 'Agile & Lean', desc: 'Lean startup, Design Thinking, Kanban, SAFe scaling', category: 'skill', keywords: ['agile', 'lean', 'kanban', 'safe', 'design thinking'], org: 'Scaled Agile', url: 'https://scaledagileframework.com' },
  { id: 'supply-chain-scorp', name: 'Supply Chain Management', desc: 'SCOR model, demand forecasting, inventory optimization', category: 'agent', keywords: ['scor', 'supply chain', 'logistics', 'inventory'], org: 'APICS', url: 'https://ascm.org' }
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
      'ethernet-ip plc',
      'erp crm npm',
      'business intelligence',
      'marketing automation npm',
      'project management npm',
      'analytics dashboard npm',
      'accounting invoicing',
      'hr人力资源 npm',
      'customer service ticketing',
      'salesforce npm',
      'hubspot npm'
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
      'topic:industrial-iot',
      'erp-system nodejs',
      'crm-platform github',
      'business-dashboard',
      'marketing-automation',
      'project-management-tool',
      'analytics-reporting',
      'human-resources-hr',
      'customer-support-system',
      'salesforce-integration'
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
  },
  {
    id: 'business-standards',
    label: 'Business & Management Standards (curated)',
    local: true,
    items: BUSINESS_STANDARDS,
    parse: (items) => items.map(s => ({
      source: 'business-standards',
      name: s.id,
      title: s.name,
      description: `${s.name} — ${s.desc} (${s.org})`,
      version: null,
      url: s.url,
      keywords: s.keywords,
      license: '',
      updatedAt: null,
      popularity: 0.75,
      suggestedCategory: CATEGORY_ALIASES[s.category] || 'skills',
      isBusiness: true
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
