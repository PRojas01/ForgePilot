const fs = require('fs');
const path = require('path');
const https = require('https');
const http = require('http');
const dns = require('dns');

// Handle pkg binary
const baseDir = global.__forgepilot_pkg_base || __dirname;
const SOURCES_FILE = path.join(baseDir, 'sources.json');
const PROMPTS_FILE = path.join(baseDir, 'prompts-dock.json');

const DEFAULT_SOURCES = [
  { name: 'claude-prompt-library', url: 'https://github.com/anthropics/anthropic-cookbook/tree/main/prompts', type: 'github-repo-dir', enabled: true, max_items: 0, lastFetched: null },
  { name: 'prompts.chat', url: 'https://prompts.chat/api/prompts', type: 'json-endpoint', enabled: true, max_items: 0, lastFetched: null },
  { name: 'aitmpl.com', url: 'https://aitmpl.com/api/templates', type: 'json-endpoint', enabled: true, max_items: 0, lastFetched: null }
];

function loadSources() {
  if (!fs.existsSync(SOURCES_FILE)) {
    fs.writeFileSync(SOURCES_FILE, JSON.stringify(DEFAULT_SOURCES, null, 2));
    return [...DEFAULT_SOURCES];
  }
  try { return JSON.parse(fs.readFileSync(SOURCES_FILE, 'utf-8')); }
  catch { return [...DEFAULT_SOURCES]; }
}

function saveSources(sources) {
  fs.writeFileSync(SOURCES_FILE, JSON.stringify(sources, null, 2));
}

function loadPrompts() {
  if (!fs.existsSync(PROMPTS_FILE)) return [];
  try { return JSON.parse(fs.readFileSync(PROMPTS_FILE, 'utf-8')); }
  catch { return []; }
}

function savePrompts(prompts) {
  fs.writeFileSync(PROMPTS_FILE, JSON.stringify(prompts, null, 2));
}

const MAX_FETCH_SIZE = 5 * 1024 * 1024; // 5MB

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

function validateURL(url) {
  if (!url.startsWith('http://') && !url.startsWith('https://')) {
    throw new Error('Only http/https URLs are allowed');
  }
  try {
    const parsed = new URL(url);
    const hostname = parsed.hostname.toLowerCase();
    if (isPrivateIP(hostname)) {
      throw new Error('Connections to private IPs are not allowed');
    }
    return _resolveAllDNS(hostname).then(resolved => {
      if (!resolved || resolved.length === 0) {
        throw new Error('DNS resolution failed');
      }
      // Anti-mixed-DNS: rechazar si CUALQUIER IP resuelta es privada.
      let safeIP = null;
      for (const addr of resolved) {
        if (isPrivateIP(addr)) {
          throw new Error('DNS resolves to private IP');
        }
        if (!safeIP) safeIP = addr;
      }
      if (!safeIP) {
        throw new Error('DNS resolves to private IP');
      }
      const blockedPorts = [22, 23, 25, 53, 135, 137, 138, 139, 445, 1433, 1521, 3306, 5432, 6379, 8080, 8443];
      if (blockedPorts.includes(Number(parsed.port))) {
        throw new Error('Port ' + parsed.port + ' is blocked for security');
      }
      return { parsed, safeIP };
    });
  } catch (e) {
    if (e.message.includes('private') || e.message.includes('blocked') || e.message.includes('allowed') || e.message.includes('DNS') || e.message.includes('resolution')) throw e;
    throw new Error('Invalid URL: ' + url);
  }
}

function fetchURL(url) {
  return validateURL(url).then(({ parsed, safeIP }) => {
    return new Promise((resolve, reject) => {
      const isHttps = parsed.protocol === 'https:';
      const mod = isHttps ? https : http;
      // Anti-rebinding: conectar a la IP ya validada, preservando Host/SNI.
      const options = {
        host: safeIP,
        port: parsed.port || (isHttps ? 443 : 80),
        path: parsed.pathname + parsed.search,
        headers: { Host: parsed.hostname },
        timeout: 15000,
      };
      if (isHttps) options.servername = parsed.hostname;
      const req = mod.get(options, (res) => {
        if (res.statusCode < 200 || res.statusCode >= 300) {
          reject(new Error('HTTP ' + res.statusCode + ' for ' + url));
          return;
        }
        let data = '';
        let size = 0;
        res.on('data', chunk => {
          size += chunk.length;
          if (size > MAX_FETCH_SIZE) {
            req.destroy();
            reject(new Error('Response too large (max ' + (MAX_FETCH_SIZE / 1024 / 1024) + 'MB)'));
            return;
          }
          data += chunk;
        });
        res.on('end', () => resolve(data));
      });
      req.on('error', reject);
      req.on('timeout', function () { req.destroy(); reject(new Error('timeout')); });
    });
  });
}

function getGithubContent(url) {
  let rawUrl = url;
  if (url.includes('github.com')) {
    rawUrl = url.replace('github.com', 'raw.githubusercontent.com').replace('/blob/', '/');
  }
  if (url.includes('/tree/')) {
    const apiUrl = url.replace('https://github.com/', 'https://api.github.com/repos/').replace('/tree/', '/contents/');
    const headers = { 'User-Agent': 'ForgePilot/1.0', 'Accept': 'application/vnd.github+json' };
    return new Promise((resolve, reject) => {
      https.get(apiUrl, { headers, timeout: 15000 }, (res) => {
        let data = '';
        res.on('data', chunk => data += chunk);
        res.on('end', () => {
          if (res.statusCode !== 200) return reject(new Error('GitHub API ' + res.statusCode));
          try {
            const entries = JSON.parse(data);
            const codeFiles = entries.filter(e => e.type === 'file' && /\.(md|txt|json|yaml)$/i.test(e.name));
            const subDirs = entries.filter(e => e.type === 'dir');
            resolve({ type: 'directory', files: codeFiles, dirs: subDirs });
          } catch (e) { reject(e); }
        });
        res.on('error', reject);
      });
    });
  }
  return fetchURL(rawUrl);
}

function extractPromptsFromText(text, sourceName) {
  const prompts = [];
  try {
    const data = JSON.parse(text);
    const arr = Array.isArray(data) ? data : (data.prompts || data.data || data.results || []);
    if (Array.isArray(arr)) {
      arr.forEach((item, i) => {
        if (item.template || item.prompt || item.content) {
          const prompt = normalizePromptItem(item, sourceName, i);
          if (prompt) prompts.push(prompt);
        }
      });
      if (prompts.length > 0) return prompts;
    }
  } catch {}
  const lines = text.split('\n');
  let currentTitle = '';
  let currentBody = '';
  let inPrompt = false;
  for (const line of lines) {
    if (line.startsWith('# ') || line.startsWith('## ')) {
      if (currentBody.length > 20) {
        const prompt = generatePromptFromSection(currentTitle, currentBody, sourceName);
        if (prompt) prompts.push(prompt);
      }
      currentTitle = line.replace(/^#+ /, '').trim();
      currentBody = '';
      inPrompt = line.startsWith('# ');
    } else if (line.trim() && (line.match(/^\d+[\.\)]/) || line.startsWith('- '))) {
      currentBody += line + '\n';
    } else if (inPrompt) {
      currentBody += line + '\n';
    }
  }
  if (currentBody.length > 20) {
    const prompt = generatePromptFromSection(currentTitle, currentBody, sourceName);
    if (prompt) prompts.push(prompt);
  }
  return prompts;
}

function normalizePromptItem(item, sourceName, index) {
  const id = (item.id || sourceName + '-' + (item.title || index)).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || (sourceName + '-' + index);
  const title = item.title || item.name || ('Prompt ' + (index + 1));
  const template = item.template || item.prompt || item.content || '';
  const description = item.description || item.desc || item.abstract || ('Prompt from ' + sourceName);
  const category = mapCategory(item.category || item.section || item.phase || 'general');
  const sdlcPhase = mapPhase(item.sdlc_phase || item.phase || item.category || 'General');
  const tags = item.tags || item.keywords || [];
  const role = item.role || mapRole(item.audience || 'developer');
  const variables = extractVariables(template);
  const providers = item.providers || ['any', 'claude', 'chatgpt', 'opencode'];
  const icon = item.icon || getIconForCategory(category);
  const needs = item.needs || [];
  if (!template || template.length < 10) return null;
  return {
    id: ensureUniqueId(id, index),
    source: sourceName, title, description, category, sdlc_phase: sdlcPhase,
    template, variables,
    tags: typeof tags === 'string' ? tags.split(',').map(t => t.trim()) : tags,
    providers, icon, role,
    needs: typeof needs === 'string' ? needs.split(',').map(n => n.trim()) : needs,
    usage_count: 0
  };
}

function ensureUniqueId(id, index) {
  const prompts = loadPrompts();
  const ids = new Set(prompts.map(p => p.id));
  let newId = id;
  let counter = 0;
  while (ids.has(newId)) { counter++; newId = id + '-' + counter; }
  return newId;
}

function extractVariables(template) {
  const regex = /\{(\w+)\}/g;
  const vars = new Set();
  let match;
  while ((match = regex.exec(template)) !== null) vars.add(match[1]);
  return Array.from(vars);
}

function mapCategory(cat) {
  if (!cat) return 'general';
  const c = cat.toLowerCase();
  if (/discover|explor|research|analy/.test(c)) return 'discover';
  if (/design|plan|architect/.test(c)) return 'design';
  if (/build|implement|dev|code|test/.test(c)) return 'build';
  if (/ship|release|deploy|launch/.test(c)) return 'ship';
  if (/operate|run|monitor|maintain/.test(c)) return 'operate';
  if (/manage|admin|business|strateg|crm|erp|hr|financ|budget|sales|market/.test(c)) return 'manage';
  return 'general';
}

function mapPhase(phase) {
  if (!phase) return 'General';
  const p = phase.toString().toLowerCase();
  if (/discover/.test(p)) return 'Discover';
  if (/design|plan/.test(p)) return 'Design';
  if (/build|develop|code/.test(p)) return 'Build';
  if (/ship|release|deploy/.test(p)) return 'Ship';
  if (/operate|run|maintain/.test(p)) return 'Operate';
  if (/manage|admin|business/.test(p)) return 'Manage';
  return 'General';
}

function mapRole(role) {
  if (!role) return 'developer';
  const r = role.toLowerCase();
  if (/architect|lead/.test(r)) return 'architect';
  if (/dev|coder|engineer|programmer/.test(r)) return 'developer';
  if (/reviewer|qa|tester/.test(r)) return 'reviewer';
  if (/devops|admin|sysadmin|operator/.test(r)) return 'devops';
  if (/secur|crypto|hacker/.test(r)) return 'security';
  if (/docs|writer|technical/.test(r)) return 'docs';
  if (/pm|product|manager|stakeholder/.test(r)) return 'pm';
  return 'developer';
}

function getIconForCategory(cat) {
  const icons = { discover: '\uD83D\uDD0E', design: '\uD83D\uDCD0', build: '\u26A1', ship: '\uD83D\uDE80', operate: '\u2699\uFE0F', general: '\uD83D\uDCCB', manage: '\uD83C\uDFAF' };
  return icons[cat] || '\uD83D\uDCCB';
}

function generatePromptFromSection(title, body, source) {
  const template = body.trim();
  if (template.length < 20) return null;
  const id = (source + '-' + title).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  const cat = title.match(/explor|discover/i) ? 'discover' :
    title.match(/design|plan|architect/i) ? 'design' :
    title.match(/build|code|implement|test|debug/i) ? 'build' :
    title.match(/ship|deliver|release|launch/i) ? 'ship' :
    title.match(/operate|monitor|run|maintain/i) ? 'operate' :
    title.match(/manage|business|admin/i) ? 'manage' : 'general';
  return {
    id, source, title, description: 'Auto-extracted from ' + source,
    category: cat,
    sdlc_phase: cat.charAt(0).toUpperCase() + cat.slice(1),
    template, variables: extractVariables(template),
    tags: [cat, source, 'auto-extracted'],
    providers: ['any', 'claude', 'chatgpt', 'opencode'],
    icon: getIconForCategory(cat), role: 'developer', needs: [], usage_count: 0
  };
}

function getSources() { return loadSources(); }

function addSource(name, url, type) {
  if (!type) type = 'json-endpoint';
  const sources = loadSources();
  if (sources.find(s => s.name === name || s.url === url)) {
    return { error: 'Source "' + name + '" or URL already exists.' };
  }
  const newSource = { name, url, type, enabled: true, max_items: 100, lastFetched: null };
  sources.push(newSource);
  saveSources(sources);
  return { ok: true, source: newSource };
}

function removeSource(name) {
  const sources = loadSources();
  const idx = sources.findIndex(s => s.name === name);
  if (idx === -1) return { error: 'Source "' + name + '" not found.' };
  sources.splice(idx, 1);
  saveSources(sources);
  return { ok: true };
}

function updateSource(name, updates) {
  const sources = loadSources();
  const idx = sources.findIndex(s => s.name === name);
  if (idx === -1) return { error: 'Source "' + name + '" not found.' };
  Object.assign(sources[idx], updates);
  saveSources(sources);
  return { ok: true, source: sources[idx] };
}

async function fetchFromSource(name) {
  const sources = loadSources();
  const source = sources.find(s => s.name === name);
  if (!source) return { error: 'Source "' + name + '" not found.' };
  if (!source.enabled) return { error: 'Source "' + name + '" is disabled.' };
  try {
    let itemsToParse = [];
    if (source.type === 'github-repo-dir') {
      const result = await getGithubContent(source.url);
      if (result.type === 'directory') {
        for (const file of result.files) {
          try { itemsToParse.push(await fetchURL(file.download_url)); } catch {}
        }
      } else { itemsToParse.push(result); }
    } else {
      itemsToParse.push(await fetchURL(source.url));
    }
    const newPrompts = [];
    for (const text of itemsToParse) {
      const extracted = extractPromptsFromText(text, source.name);
      newPrompts.push(...extracted);
    }
    const currentPrompts = loadPrompts();
    const existingIds = new Set(currentPrompts.map(p => p.id));
    let added = 0, updated = 0;
    const finalPrompts = [...currentPrompts];
    for (const np of newPrompts) {
      if (np.id && existingIds.has(np.id)) {
        const idx = finalPrompts.findIndex(p => p.id === np.id);
        finalPrompts[idx] = { ...finalPrompts[idx], ...np };
        updated++;
      } else { finalPrompts.push(np); added++; }
    }
    savePrompts(finalPrompts);
    source.lastFetched = new Date().toISOString();
    saveSources(sources);
    return { ok: true, source: source.name, extracted: newPrompts.length, added, updated, total: finalPrompts.length };
  } catch (e) {
    return { error: 'Failed to fetch from "' + name + '": ' + e.message };
  }
}

async function exploreURL(url) {
  try {
    const response = await fetchURL(url);
    let jsonData = null;
    try { jsonData = JSON.parse(response); } catch {}
    if (jsonData) {
      const arr = Array.isArray(jsonData) ? jsonData : (jsonData.data || jsonData.results || jsonData.prompts || []);
      if (Array.isArray(arr)) {
        const extracted = [];
        for (let i = 0; i < arr.length; i++) {
          const item = arr[i];
          if (typeof item === 'string') {
            extracted.push({ index: i, type: 'text', preview: item.slice(0, 100) });
          } else if (item.template || item.prompt || item.content) {
            const sanitized = sanitizeDataForExplore(item);
            extracted.push({ index: i, type: 'prompt', title: sanitized.title, preview: sanitized.preview });
          } else {
            extracted.push({ index: i, type: 'entry', title: (item.title || item.name || ('Entry ' + i)).slice(0, 80), preview: JSON.stringify(sanitizeKeys(item)).slice(0, 100) });
          }
        }
        return { ok: true, url, format: 'json', items: extracted };
      }
      return { ok: true, url, format: 'json-object', keys: Object.keys(jsonData).slice(0, 30), sample: JSON.stringify(sanitizeKeys(jsonData)).slice(0, 200) };
    }
    const lines = response.split('\n');
    const sections = [];
    let current = { title: '', body: '' };
    for (const line of lines) {
      if (line.startsWith('# ') || line.startsWith('## ')) {
        if (current.body) sections.push(current);
        current = { title: line.replace(/^#+ /, '').trim(), body: '' };
      } else { current.body += line + '\n'; }
    }
    if (current.body) sections.push(current);
    return { ok: true, url, format: sections.length > 1 ? 'markdown-sections' : 'plaintext', sections: sections.slice(0, 20).map(s => ({ title: s.title.slice(0, 100), body: s.body.slice(0, 200) })), totalSections: sections.length, wordCount: response.split(/\s+/).length };
  } catch (e) {
    return { error: 'Cannot reach ' + url + ': ' + e.message };
  }
}

function sanitizeDataForExplore(item) {
  const safe = {};
  if (item.id) safe.id = String(item.id).slice(0, 50).replace(/[^a-zA-Z0-9-_]/g, '');
  safe.title = String(item.title || item.name || 'Prompt').slice(0, 100).replace(/[<>&"']/g, '');
  safe.preview = String(item.description || item.template || item.content || '').slice(0, 100).replace(/[<>&"']/g, '');
  return safe;
}

function sanitizeKeys(obj) {
  if (typeof obj !== 'object' || obj === null) return obj;
  if (Array.isArray(obj)) return obj.map(sanitizeKeys).slice(0, 50);
  const safe = {};
  for (const [k, v] of Object.entries(obj)) {
    if (typeof v === 'string') {
      safe[k] = String(v).slice(0, 500).replace(/[<>&"']/g, '');
    } else if (typeof v === 'object' && v !== null) {
      safe[k] = sanitizeKeys(v);
    } else {
      safe[k] = v;
    }
  }
  return safe;
}

async function importFromURL(url, sourceName) {
  const name = sourceName || new URL(url).hostname.replace(/^www\./, '').replace(/\./g, '-').replace(/[^a-z0-9-]/g, '');
  const existingSource = addSource(name, url);
  await fetchFromSource(name);
  const prompts = loadPrompts();
  const imported = prompts.filter(p => p.source === name);
  return { ok: true, source: name, url, imported: imported.length, total: prompts.length };
}

function filterBySource(sourceName) {
  const prompts = loadPrompts();
  return prompts.filter(p => p.source === sourceName);
}

function getPromptSources() {
  const prompts = loadPrompts();
  const sourceMap = {};
  prompts.forEach(p => {
    if (!sourceMap[p.source]) sourceMap[p.source] = 0;
    sourceMap[p.source]++;
  });
  return Object.keys(sourceMap).map(name => ({ name, count: sourceMap[name] }));
}

module.exports = {
  getSources, addSource, removeSource, updateSource, fetchFromSource,
  exploreURL, importFromURL,
  filterBySource, getPromptSources,
  extractPromptsFromText, normalizePromptItem, loadPrompts, savePrompts,
  DEFAULT_SOURCES
};
