/**
 * Sync Service — sincroniza fuentes de herramientas al arrancar y periódicamente.
 * Se ejecuta en segundo plano cuando el servidor arranca.
 */

'use strict';

const fs = require('fs');
const path = require('path');
const { exploreURL, detectSourceType } = require('../explorer');
const registry = require('../registry');

const SOURCES_FILE = path.join(__dirname, 'sources.json');
const SYNC_LOCK = path.join(__dirname, '.sync-lock');

function loadToolSources() {
  try {
    const data = JSON.parse(fs.readFileSync(SOURCES_FILE, 'utf-8'));
    return (data.toolSources || []).filter(s => s.enabled);
  } catch { return []; }
}

function saveToolSources(sources) {
  try {
    let data = { toolSources: sources };
    if (fs.existsSync(SOURCES_FILE)) {
      const existing = JSON.parse(fs.readFileSync(SOURCES_FILE, 'utf-8'));
      data = { ...existing, toolSources: sources };
    }
    fs.writeFileSync(SOURCES_FILE, JSON.stringify(data, null, 2));
  } catch {}
}

function isLocked() {
  if (!fs.existsSync(SYNC_LOCK)) return false;
  const stat = fs.statSync(SYNC_LOCK);
  const age = Date.now() - stat.mtimeMs;
  if (age > 30 * 60 * 1000) { fs.unlinkSync(SYNC_LOCK); return false; }
  return true;
}

function lock() {
  fs.writeFileSync(SYNC_LOCK, String(Date.now()));
}

function unlock() {
  if (fs.existsSync(SYNC_LOCK)) fs.unlinkSync(SYNC_LOCK);
}

function needsSync(source) {
  if (!source.lastSync) return true;
  const intervalMs = (source.syncIntervalHours || 24) * 60 * 60 * 1000;
  return Date.now() - new Date(source.lastSync).getTime() > intervalMs;
}

async function syncSource(source, onProgress) {
  try {
    if (source.type === 'npm' && source.url.startsWith('npm-search:')) {
      return await syncNPMSearch(source.url.replace('npm-search:', ''), source, onProgress);
    }
    const result = await exploreURL(source.url);
    if (result.error) return { ok: false, error: result.error };
    const syncResult = registry.syncFromExplorer(result);
    source.lastSync = new Date().toISOString();
    if (onProgress) onProgress(source.name, syncResult);
    return { ok: true, result: syncResult };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

async function syncNPMSearch(query, source, onProgress) {
  const https = require('https');
  return new Promise(resolve => {
    const url = `https://registry.npmjs.org/-/v1/search?text=${encodeURIComponent(query)}&size=20`;
    https.get(url, { headers: { 'Accept': 'application/json' } }, res => {
      let data = '';
      res.on('data', c => data += c);
      res.on('end', () => {
        try {
          const json = JSON.parse(data);
          const components = (json.objects || []).map(pkg => ({
            id: `mcp--npm--${pkg.package.name}`.replace(/[^a-zA-Z0-9_-]/g, '-').toLowerCase(),
            category: 'mcps',
            name: pkg.package.name,
            title: pkg.package.name,
            description: pkg.package.description || '',
            tools: [],
            instructions: `npm install ${pkg.package.name}`,
            source: `npm-search:${query}`,
            url: `https://www.npmjs.com/package/${pkg.package.name}`,
            installCmd: `npm install ${pkg.package.name}`,
            keywords: pkg.package.keywords || [],
            version: pkg.package.version,
            stars: pkg.package.score?.detail?.popularity,
          }));
          registry.addComponents(components);
          source.lastSync = new Date().toISOString();
          if (onProgress) onProgress(source.name, { added: components.length, total: components.length });
          resolve({ ok: true, result: { added: components.length } });
        } catch (e) {
          resolve({ ok: false, error: e.message });
        }
      });
    }).on('error', e => resolve({ ok: false, error: e.message }));
  });
}

async function syncAll(onProgress) {
  if (isLocked()) {
    return { ok: false, error: 'Sync already in progress' };
  }
  lock();
  try {
    const sources = loadToolSources();
    const results = [];
    for (const source of sources) {
      if (!needsSync(source)) {
        results.push({ source: source.name, status: 'skipped', reason: 'not due' });
        continue;
      }
      const res = await syncSource(source, onProgress);
      results.push({ source: source.name, status: res.ok ? 'ok' : 'error', ...res.result });
    }
    saveToolSources(sources);
    return { ok: true, results };
  } finally {
    unlock();
  }
}

async function syncOnStartup(onProgress) {
  console.log('[ForgePilot] Sync: checking tool sources...');
  const sources = loadToolSources();
  let synced = 0;
  for (const source of sources) {
    if (needsSync(source)) {
      await syncSource(source, onProgress);
      synced++;
    }
  }
  if (synced > 0) console.log(`[ForgePilot] Sync: ${synced} source(s) synchronized`);
  else console.log('[ForgePilot] Sync: all sources up to date');
}

async function addToolSource(name, url, type, description) {
  const sources = loadToolSources();
  if (sources.find(s => s.name === name || s.url === url)) {
    return { error: 'Source already exists' };
  }
  const newSource = { name, url, type, enabled: true, syncIntervalHours: 24, lastSync: null, description: description || '' };
  sources.push(newSource);
  saveToolSources(sources);
  const result = await syncSource(newSource);
  return { ok: true, source: newSource, sync: result };
}

function removeToolSource(name) {
  const sources = loadToolSources();
  const idx = sources.findIndex(s => s.name === name);
  if (idx === -1) return { error: 'Source not found' };
  sources.splice(idx, 1);
  saveToolSources(sources);
  return { ok: true };
}

function getToolSources() {
  return loadToolSources().map(s => ({ ...s, needsSync: needsSync(s) }));
}

module.exports = { syncAll, syncOnStartup, addToolSource, removeToolSource, getToolSources, needsSync };