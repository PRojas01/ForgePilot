/**
 * ToolDiscovery/sources/mcp_registry.js
 * Fetches latest tools from MCP official registry and community servers.
 * https://github.com/modelcontextprotocol/servers
 */
const https = require('https');

const KNOWN_MCP_SERVERS = [
  { repo: 'modelcontextprotocol/servers', path: 'src/filesystem', name: 'filesystem', category: 'agent' },
  { repo: 'modelcontextprotocol/servers', path: 'src/aws-kb-retrieval', name: 'aws-kb', category: 'agent' },
  { repo: 'modelcontextprotocol/servers', path: 'src/git', name: 'git', category: 'agent' },
  { repo: 'modelcontextprotocol/servers', path: 'src/slack', name: 'slack', category: 'hook' },
  { repo: 'modelcontextprotocol/servers', path: 'src/github', name: 'github', category: 'agent' },
  { repo: 'modelcontextprotocol/servers', path: 'src/brave-search', name: 'brave-search', category: 'agent' },
  { repo: 'modelcontextprotocol/servers', path: 'src/google-maps', name: 'google-maps', category: 'agent' },
  { repo: 'modelcontextprotocol/servers', path: 'src/everything', name: 'everything', category: 'agent' },
  { repo: 'modelcontextprotocol/servers', path: 'src/sequential-thinking', name: 'sequential-thinking', category: 'agent' },
  { repo: 'modelcontextprotocol/servers', path: 'src/memory', name: 'memory', category: 'agent' },
  { repo: 'modelcontextprotocol/servers', path: 'src/postgres', name: 'postgres', category: 'mcp' },
  { repo: 'modelcontextprotocol/servers', path: 'src/sqlite', name: 'sqlite', category: 'mcp' },
  { repo: 'modelcontextprotocol/servers', path: 'src/brave-search', name: 'brave-search', category: 'mcp' },
  { repo: 'w旁观者/s7-communication', name: 's7-mcp', category: 'mcp' },
  { repo: 'alexjcunNI/mcp-modbus', name: 'mcp-modbus-python', category: 'mcp' },
  { repo: 'Fll都市Edge/mcp-opcua', name: 'mcp-opcua-python', category: 'mcp' },
];

async function fetchGitHubAPI(path) {
  return new Promise((resolve) => {
    const options = {
      hostname: 'api.github.com',
      path,
      headers: { 'User-Agent': 'ForgePilot-ToolDiscovery', 'Accept': 'application/vnd.github.v3+json' },
    };
    https.get(options, res => {
      let data = '';
      res.on('data', c => data += c);
      res.on('end', () => { try { resolve(JSON.parse(data)); } catch { resolve([]); } });
    }).on('error', () => resolve([]));
  });
}

async function fetchRepoInfo(repo) {
  const [org, name] = repo.split('/');
  return fetchGitHubAPI(`/repos/${org}/${name}`);
}

async function scan(options = {}) {
  const { limit = 15 } = options;
  const results = [];

  console.log(`[MCP Registry] Checking ${KNOWN_MCP_SERVERS.length} known MCP servers...`);

  for (const server of KNOWN_MCP_SERVERS) {
    const info = await fetchRepoInfo(server.repo);
    if (!info || info.message) continue;

    results.push({
      name: server.name,
      fullName: server.repo,
      description: info.description || '',
      stars: info.stargazers_count || 0,
      language: info.language || 'Unknown',
      category: server.category,
      source: 'mcp_registry',
      sourceUrl: `https://github.com/${server.repo}`,
      quality: Math.min(100, 40 + Math.min(info.stargazers_count || 0, 60)),
      repo,
      lastUpdated: info.pushed_at,
    });
  }

  results.sort((a, b) => b.stars - a.stars);
  console.log(`[MCP Registry] Found ${results.length} MCP servers`);
  return results.slice(0, limit);
}

module.exports = { scan, KNOWN_MCP_SERVERS };