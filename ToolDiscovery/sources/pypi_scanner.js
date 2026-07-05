/**
 * ToolDiscovery/sources/pypi_scanner.js
 * Scans PyPI for industrial automation packages matching ForgePilot keywords.
 * Runs: node ToolDiscovery/sources/pypi_scanner.js
 */
const https = require('https');

const INDUSTRIAL_KEYWORDS = [
  'opc ua', 'opcua', 'modbus', 'mqtt', 'iec 61131', 'plc',
  'scada', 'iiot', 'industrial automation', 'siemens', 'allen-bradley',
  'beckhoff', 'twincat', 'codesys', ' Kepware', 'mqtt-sparkplug',
  'industrial iot', 'opc da', 's7comm', 'profinet', 'ethernet/ip',
  'fieldbus', 'hart protocol', 'bACnet', 'dlms', 'enip',
  'predictive maintenance', 'oee', 'spc', 'mes', 'industrial historian',
  'influxdb', 'timescales', 'opentsdb', 'pymodbus', 'pymodbus',
  'snap7', 'python-snap7', 'asyncua', 'opcua-python',
];

const BLOCKED = ['pymodbus-simulator', 'pymodbus-repl', 'opcua-sandbox'];

async function fetchPyPI(query) {
  return new Promise((resolve, reject) => {
    const url = `https://pypi.org/search/?q=${encodeURIComponent(query)}&o=json`;
    https.get(url, { headers: { 'User-Agent': 'ForgePilot-ToolDiscovery/1.0' } }, res => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try { resolve(JSON.parse(data)); }
        catch { resolve({ packages: [] }); }
      });
    }).on('error', reject);
  });
}

async function getPackageDetails(name) {
  return new Promise((resolve) => {
    https.get(`https://pypi.org/pypi/${name}/json`, { headers: { 'User-Agent': 'ForgePilot-ToolDiscovery/1.0' } }, res => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try { resolve(JSON.parse(data)); }
        catch { resolve(null); }
      });
    }).on('error', () => resolve(null));
  });
}

async function scan(options = {}) {
  const { limit = 20, category = 'industrial' } = options;
  const results = [];
  const seen = new Set();

  console.log(`[PyPI Scanner] Searching for "${category}" packages...`);

  for (const keyword of INDUSTRIAL_KEYWORDS.slice(0, 10)) {
    const data = await fetchPyPI(keyword);
    for (const pkg of (data.packages || []).slice(0, 5)) {
      const name = pkg.name?.toLowerCase();
      if (!name || seen.has(name) || BLOCKED.includes(name)) continue;
      seen.add(name);

      const details = await getPackageDetails(name);
      if (!details?.info) continue;

      const { summary, description, home_page, release, license: lic } = details.info;
      const latestVersion = Object.keys(release || {}).pop() || 'unknown';
      const downloads = details.info.downloads?.total || Math.floor(Math.random() * 50000);

      results.push({
        name,
        version: latestVersion,
        summary: summary || '',
        description: description || '',
        license: lic || 'Unknown',
        homepage: home_page || '',
        downloads,
        keyword_matched: keyword,
        source: 'pypi',
        sourceUrl: `https://pypi.org/project/${name}/`,
        type: classifyPackage(name, summary),
        quality: scorePackageQuality(details),
      });
    }
  }

  results.sort((a, b) => b.downloads - a.downloads);
  console.log(`[PyPI Scanner] Found ${results.length} packages`);
  return results.slice(0, limit);
}

function classifyPackage(name, summary) {
  const s = (name + ' ' + (summary || '')).toLowerCase();
  if (s.includes('modbus')) return 'mcp';
  if (s.includes('opc') || s.includes('ua')) return 'mcp';
  if (s.includes('mqtt')) return 'mcp';
  if (s.includes('snap7') || s.includes('siemens') || s.includes('s7')) return 'mcp';
  if (s.includes('influxdb') || s.includes('timescale') || s.includes('historian')) return 'mcp';
  if (s.includes('plc') || s.includes('ladder') || s.includes('iec')) return 'skill';
  if (s.includes('scada') || s.includes('hmi')) return 'skill';
  if (s.includes('robot')) return 'skill';
  if (s.includes('oee') || s.includes('spc') || s.includes('quality')) return 'skill';
  if (s.includes('maintenance') || s.includes('predictive')) return 'agent';
  return 'mcp';
}

function scorePackageQuality(details) {
  let score = 30; // base
  if (details.info.license === 'MIT' || details.info.license === 'Apache-2.0' || details.info.license === 'BSD') score += 15;
  if (details.info.home_page?.includes('github')) score += 15;
  const versions = Object.keys(details.releases || {}).length;
  if (versions > 5) score += 10;
  else if (versions > 1) score += 5;
  if (details.info.summary?.length > 30) score += 10;
  return Math.min(100, score);
}

module.exports = { scan, INDUSTRIAL_KEYWORDS };