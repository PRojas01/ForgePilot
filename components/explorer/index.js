/**
 * URL Explorer — given a URL, discovers AI tools (agents, skills, commands,
 * MCPs, hooks, settings, loops) from that source.
 *
 * Supported source types:
 * - github.com/<org>/<repo>  → explores .claude-plugin/* directories via GitHub API
 * - npm:<package>             → explores npm package for MCP/server exports
 * - aitmpl.com               → uses npx claude-code-templates browse
 * - Generic URL              → scrapes for links to known component patterns
 */

'use strict';

const https = require('https');
const http = require('http');
const { URL } = require('url');
const dns = require('dns');

const MAX_FETCH_SIZE = 5 * 1024 * 1024;
const MAX_REDIRECTS = 5;
const GITHUB_API = 'https://api.github.com';

function isPrivateIP(ip) {
  if (!ip) return true;

  ip = ip.trim().toLowerCase();

  const ipv4 = ip.includes('.') && !ip.includes(':')
    ? ip
    : (ip.startsWith('::ffff:') ? ip.slice(7) : null);

  if (ipv4) {
    const parts = ipv4.split('.');
    if (parts.length === 4) {
      const nums = parts.map(Number);
      if (!nums.some(n => isNaN(n) || n < 0 || n > 255)) {
        if (nums[0] === 10) return true;
        if (nums[0] === 172 && nums[1] >= 16 && nums[1] <= 31) return true;
        if (nums[0] === 192 && nums[1] === 168) return true;
        if (nums[0] === 127) return true;
        if (nums[0] === 0) return true;
        if (nums[0] === 169 && nums[1] === 254) return true;
      }
    }
  }

  if (ip === 'localhost' || ip === '0.0.0.0' || ip === '::' || ip === '::1') return true;
  if (/^fc00:/i.test(ip)) return true;
  if (/^fe80:/i.test(ip)) return true;
  if (/^fd[0-9a-f]{2}/i.test(ip)) return true;
  if (/^::ffff:/i.test(ip)) {
    const embedded = ip.slice(7);
    if (isPrivateIP(embedded)) return true;
  }

  return false;
}

function _resolveAllDNS(hostname) {
  return new Promise((resolve) => {
    const addrs = [];
    let pending = 0;
    const done = () => { if (pending === 0) resolve(addrs.length > 0 ? addrs : null); };

    pending++;
    dns.resolve4(hostname, (err, addresses) => {
      if (!err && Array.isArray(addresses)) addrs.push(...addresses.map(a => a.address || a));
      pending--;
      done();
    });

    pending++;
    dns.resolve6(hostname, (err, addresses) => {
      if (!err && Array.isArray(addresses)) addrs.push(...addresses.map(a => a.address || a));
      pending--;
      done();
    });
  });
}

async function validateURL(url) {
  const parsed = new URL(url);
  const hostname = parsed.hostname.toLowerCase();
  if (isPrivateIP(hostname)) throw new Error('Private IPs not allowed');
  const resolved = await _resolveAllDNS(hostname);
  if (!resolved || resolved.length === 0) throw new Error('DNS resolution failed');
  // Anti-mixed-DNS: rechazar si CUALQUIER IP resuelta es privada.
  let safeIP = null;
  for (const addr of resolved) {
    if (isPrivateIP(addr)) throw new Error('DNS resolves to private IP');
    if (!safeIP) safeIP = addr;
  }
  if (!safeIP) throw new Error('DNS resolves to private IP');
  const blockedPorts = [22, 23, 25, 53, 135, 137, 138, 139, 445, 1433, 1521, 3306, 5432, 6379, 8080, 8443];
  if (blockedPorts.includes(Number(parsed.port))) throw new Error('Port blocked for security');
  return { parsed, safeIP };
}

function fetch(url, options = {}) {
  const depth = options._depth || 0;
  return new Promise((resolve, reject) => {
    if (depth > MAX_REDIRECTS) { reject(new Error('Too many redirects')); return; }
    validateURL(url).then(({ parsed, safeIP }) => {
      const isHTTPS = parsed.protocol === 'https:';
      const mod = isHTTPS ? https : http;
      const headers = { 'User-Agent': 'ForgePilot/1.0', 'Accept': 'application/json, text/plain, */*', 'Host': parsed.host, ...options.headers };
      const connHost = safeIP;
      const connPort = isHTTPS ? (parsed.port || 443) : (parsed.port || 80);
      const connOpts = { host: connHost, port: connPort, hostname: connHost, headers, timeout: 15000 };
      if (isHTTPS) connOpts.servername = parsed.hostname;
      const req = mod.get(connOpts, res => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          let redirectUrl = res.headers.location;
          if (redirectUrl.startsWith('/')) redirectUrl = `${parsed.protocol}//${parsed.host}${redirectUrl}`;
          fetch(redirectUrl, { ...options, _depth: depth + 1 }).then(resolve).catch(reject);
          return;
        }
        if (res.statusCode < 200 || res.statusCode >= 300) {
          reject(new Error('HTTP ' + res.statusCode));
          return;
        }
        let data = '';
        let size = 0;
        res.on('data', chunk => {
          size += chunk.length;
          if (size > MAX_FETCH_SIZE) { req.destroy(); reject(new Error('Response too large')); return; }
          data += chunk;
        });
        res.on('end', () => resolve(data));
      });
      req.on('error', reject);
      req.on('timeout', () => { req.destroy(); reject(new Error('timeout')); });
    }).catch(reject);
  });
}

async function githubListRepo(owner, repo, path = '') {
  const url = `${GITHUB_API}/repos/${owner}/${repo}/contents/${path}`;
  const token = process.env.GITHUB_TOKEN;
  const headers = { 'User-Agent': 'ForgePilot/1.0', 'Accept': 'application/vnd.github+json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const data = await fetch(url, { headers });
  return JSON.parse(data);
}

async function githubGetFile(owner, repo, path) {
  const url = `${GITHUB_API}/repos/${owner}/${repo}/contents/${path}`;
  const token = process.env.GITHUB_TOKEN;
  const headers = { 'User-Agent': 'ForgePilot/1.0', 'Accept': 'application/vnd.github+json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const data = await fetch(url, { headers });
  const entry = JSON.parse(data);
  if (entry.size > 1_000_000) throw new Error('File too large: ' + path);
  if (!entry.content) return entry.content || '';
  return Buffer.from(entry.content, 'base64').toString('utf-8');
}

function detectSourceType(url) {
  const parsed = new URL(url);
  const hostname = parsed.hostname.replace(/^www\./, '');
  if (hostname === 'github.com' || hostname.endsWith('.github.com')) return 'github';
  if (hostname === 'npmjs.com' || hostname === 'www.npmjs.com' || hostname === 'registry.npmjs.org') return 'npm';
  if (hostname === 'aitmpl.com' || hostname === 'www.aitmpl.com') return 'aitmpl';
  return 'web';
}

function parseGitHubURL(url) {
  const match = url.match(/github\.com\/([^/]+)\/([^/]+)/);
  if (!match) return null;
  return { owner: match[1], repo: match[2].replace(/\.git$/, '') };
}

const COMPONENT_DIRS = {
  agents: '.claude-plugin/agents',
  skills: '.claude-plugin/skills',
  commands: '.claude-plugin/commands',
  mcps: '.claude-plugin/mcps',
  hooks: '.claude-plugin/hooks',
  settings: '.claude-plugin/settings',
  loops: '.claude-plugin/loops',
};

async function exploreGitHub(owner, repo) {
  const result = { source: `github:${owner}/${repo}`, url: `https://github.com/${owner}/${repo}`, type: 'github', components: { agents: [], skills: [], commands: [], mcps: [], hooks: [], settings: [], loops: [] }, total: 0 };
  try {
    const root = await githubListRepo(owner, repo);
    const hasClaudePlugin = Array.isArray(root) && root.find(e => e.name === '.claude-plugin');
    if (!hasClaudePlugin) {
      for (const [category, dir] of Object.entries(COMPONENT_DIRS)) {
        try {
          const entries = await githubListRepo(owner, repo, dir);
          if (!Array.isArray(entries)) continue;
          for (const entry of entries) {
            if (entry.type !== 'dir') continue;
            const component = await parseComponentEntry(owner, repo, category, entry.name, dir + '/' + entry.name);
            if (component) {
              result.components[category].push(component);
              result.total++;
            }
          }
        } catch {}
      }
    } else {
      for (const category of Object.keys(COMPONENT_DIRS)) {
        const dir = COMPONENT_DIRS[category];
        try {
          const entries = await githubListRepo(owner, repo, dir);
          if (!Array.isArray(entries)) continue;
          for (const entry of entries) {
            if (entry.type !== 'dir') continue;
            const component = await parseComponentEntry(owner, repo, category, entry.name, dir + '/' + entry.name);
            if (component) {
              result.components[category].push(component);
              result.total++;
            }
          }
        } catch {}
      }
    }
  } catch (e) {
    result.error = e.message;
  }
  return result;
}

async function parseComponentEntry(owner, repo, category, name, dirPath) {
  try {
    const files = await githubListRepo(owner, repo, dirPath);
    if (!Array.isArray(files)) return null;
    const claudeMd = files.find(f => f.name === 'CLAUDE.md' || f.name === 'claude.md');
    const configJson = files.find(f => f.name === 'config.json');
    const readmeMd = files.find(f => f.name === 'README.md' || f.name === 'readme.md');
    let title = name.replace(/-/g, ' ').replace(/_/g, ' ');
    let description = '';
    let tools = [];
    let instructions = '';
    if (claudeMd) {
      const content = await githubGetFile(owner, repo, claudeMd.path);
      const parsed = parseClaudeMd(content);
      title = parsed.title || title;
      description = parsed.description || '';
      tools = parsed.tools || [];
      instructions = parsed.instructions || '';
    } else if (readmeMd) {
      const content = await githubGetFile(owner, repo, readmeMd.path);
      description = content.split('\n').slice(0, 5).join(' ').replace(/[#*`]/g, '').trim().slice(0, 300);
    }
    let config = {};
    if (configJson) {
      try {
        const content = await githubGetFile(owner, repo, configJson.path);
        config = JSON.parse(content);
      } catch {}
    }
    return {
      id: `${category.slice(0, -1)}--${owner}--${repo}--${name}`.replace(/[^a-zA-Z0-9_-]/g, '-').toLowerCase(),
      category,
      name,
      title,
      description,
      tools,
      instructions,
      source: `github:${owner}/${repo}`,
      url: `https://github.com/${owner}/${repo}/tree/main/${dirPath}`,
      installCmd: `npx claude-code-templates@latest --${category.slice(0, -1)} ${name} --yes`,
      config,
      stars: null,
    };
  } catch {
    return null;
  }
}

function parseClaudeMd(content) {
  const lines = content.split('\n');
  const result = { title: '', description: '', tools: [], instructions: '' };
  let inTools = false;
  let inInstructions = false;
  for (const line of lines) {
    if (line.startsWith('# ')) {
      if (!result.title) result.title = line.replace(/^# /, '').trim();
    } else if (line.startsWith('## Description') || line.startsWith('## Summary') || line.startsWith('## Overview')) {
      continue;
    } else if (line.startsWith('## Tools') || line.startsWith('## Capabilities') || line.startsWith('## Commands')) {
      inTools = true; inInstructions = false;
    } else if (line.startsWith('## Instructions') || line.startsWith('## Usage') || line.startsWith('## Prompt')) {
      inInstructions = true; inTools = false;
    } else if (line.startsWith('## ')) {
      inTools = false; inInstructions = false;
    } else if (inTools && (line.startsWith('- `') || line.startsWith('- '))) {
      const tool = line.replace(/^- [`*]/, '').replace(/[`*]$/, '').trim();
      if (tool) result.tools.push(tool.split(' ')[0]);
    } else if (inInstructions) {
      result.instructions += line + '\n';
    } else if (!result.title && line.trim() && !line.startsWith('[') && result.description.length < 300) {
      const cleaned = line.replace(/[#*`>-]/g, '').trim();
      if (cleaned.length > 10) result.description += (result.description ? ' ' : '') + cleaned;
    }
  }
  result.description = result.description.slice(0, 500);
  result.instructions = result.instructions.trim();
  return result;
}

async function exploreNPM(pkgName) {
  const result = { source: `npm:${pkgName}`, url: `https://www.npmjs.com/package/${pkgName}`, type: 'npm', components: { mcps: [], agents: [], skills: [] }, total: 0 };
  try {
    const data = await fetch(`https://registry.npmjs.org/${pkgName}`, { headers: { 'Accept': 'application/json' } });
    const pkg = JSON.parse(data);
    const readme = await fetch(`https://registry.npmjs.org/${pkgName}/latest`, { headers: { 'Accept': 'application/json' } });
    const latest = JSON.parse(readme);
    result.version = latest.version;
    result.description = latest.description || '';
    const keywords = latest.keywords || [];
    if (keywords.includes('mcp') || keywords.includes('mcp-server') || keywords.includes('model-context-protocol')) {
      const mcp = {
        id: `mcp--${pkgName}`.replace(/[^a-zA-Z0-9_-]/g, '-').toLowerCase(),
        category: 'mcps',
        name: pkgName,
        title: latest.name || pkgName,
        description: latest.description || '',
        tools: [],
        instructions: `Install: npm install ${pkgName}\n\nStart: npx ${pkgName}`,
        source: `npm:${pkgName}`,
        url: `https://www.npmjs.com/package/${pkgName}`,
        installCmd: `npm install ${pkgName}`,
        keywords,
      };
      result.components.mcps.push(mcp);
      result.total++;
    }
    if (keywords.includes('agent') || keywords.includes('claude') || keywords.includes('ai-agent')) {
      result.components.agents.push({
        id: `agent--${pkgName}`.replace(/[^a-zA-Z0-9_-]/g, '-').toLowerCase(),
        category: 'agents', name: pkgName, title: latest.name || pkgName,
        description: latest.description || '', tools: [], instructions: '', source: `npm:${pkgName}`,
        url: `https://www.npmjs.com/package/${pkgName}`, installCmd: `npm install ${pkgName}`, keywords,
      });
      result.total++;
    }
  } catch (e) {
    result.error = e.message;
  }
  return result;
}

async function exploreAitmpl() {
  const result = { source: 'aitmpl.com', url: 'https://aitmpl.com', type: 'aitmpl', components: { agents: [], skills: [], commands: [], mcps: [], hooks: [], settings: [], loops: [] }, total: 0 };
  try {
    const info = parseGitHubURL('https://github.com/davila7/claude-code-templates');
    const githubResult = await exploreGitHub(info.owner, info.repo);
    return githubResult;
  } catch (e) {
    result.error = e.message;
  }
  return result;
}

async function exploreWeb(url) {
  const result = { source: url, url, type: 'web', components: { agents: [], skills: [], commands: [], mcps: [], hooks: [], settings: [], loops: [] }, total: 0 };
  try {
    const content = await fetch(url);
    const links = extractLinks(content, url);
    for (const link of links) {
      if (link.includes('github.com/davila7/claude-code-templates') || link.includes('aitmpl.com')) {
        const info = parseGitHubURL(link);
        if (info) {
          const gh = await exploreGitHub(info.owner, info.repo);
          for (const cat of Object.keys(result.components)) {
            result.components[cat].push(...gh.components[cat]);
            result.total += gh.components[cat].length;
          }
        }
      }
      if (link.includes('npmjs.com/package/')) {
        const match = link.match(/npmjs\.com\/package\/([^/?]+)/);
        if (match) {
          const npm = await exploreNPM(match[1]);
          for (const cat of Object.keys(result.components)) {
            result.components[cat].push(...npm.components[cat]);
            result.total += npm.components[cat].length;
          }
        }
      }
    }
    const patterns = extractComponentPatterns(content);
    for (const p of patterns) {
      result.components[p.category].push(p);
      result.total++;
    }
  } catch (e) {
    result.error = e.message;
  }
  return result;
}

function extractLinks(html, baseUrl) {
  const links = [];
  const matches = html.matchAll(/href=["']([^"']+)["']/gi);
  for (const m of matches) {
    let href = m[1];
    if (href.startsWith('/')) href = new URL(baseUrl).origin + href;
    if (href.startsWith('http')) links.push(href);
  }
  return [...new Set(links)];
}

function extractComponentPatterns(content) {
  const components = [];
  const agentMatches = content.matchAll(/(?:agent|AI agent|autonomous)[:\s]+([a-zA-Z0-9_-]+)/gi);
  for (const m of agentMatches) {
    components.push({ id: `agent--web--${m[1]}`, category: 'agents', name: m[1], title: m[1], description: 'Discovered from web content', tools: [], source: 'web', url: '' });
  }
  const mcpMatches = content.matchAll(/(?:MCP|mcp-server|model-context-protocol)[:\s]+([a-zA-Z0-9_-]+)/gi);
  for (const m of mcpMatches) {
    components.push({ id: `mcp--web--${m[1]}`, category: 'mcps', name: m[1], title: m[1], description: 'Discovered from web content', tools: [], source: 'web', url: '' });
  }
  return components;
}

async function exploreURL(url) {
  const type = detectSourceType(url);
  if (type === 'github') {
    const info = parseGitHubURL(url);
    if (!info) return { error: 'Invalid GitHub URL' };
    return exploreGitHub(info.owner, info.repo);
  }
  if (type === 'npm') {
    const match = url.match(/npmjs\.com\/package\/([^/?]+)/);
    if (!match) return { error: 'Invalid npm URL' };
    return exploreNPM(match[1]);
  }
  if (type === 'aitmpl') return exploreAitmpl();
  return exploreWeb(url);
}

module.exports = { exploreURL, detectSourceType, exploreGitHub, exploreNPM, exploreAitmpl, parseGitHubURL };