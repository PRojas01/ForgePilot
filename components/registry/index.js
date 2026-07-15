/**
 * Component Registry — persiste componentes descubiertos de cualquier fuente.
 * Una vez agregado, queda disponible permanentemente.
 */

'use strict';

const fs = require('fs');
const path = require('path');

const baseDir = global.__forgepilot_pkg_base || path.join(__dirname, '..', '..', '..');
const REGISTRY_FILE = path.join(baseDir, '.forgepilot', 'registry.json');
const INSTALLED_DIR = path.join(baseDir, 'components');

function ensureDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function load() {
  ensureDir(path.dirname(REGISTRY_FILE));
  if (!fs.existsSync(REGISTRY_FILE)) {
    return { components: {}, sources: {}, stats: { total: 0, byCategory: {} } };
  }
  try { return JSON.parse(fs.readFileSync(REGISTRY_FILE, 'utf-8')); }
  catch { return { components: {}, sources: {}, stats: { total: 0, byCategory: {} } }; }
}

function save(data) {
  ensureDir(path.dirname(REGISTRY_FILE));
  fs.writeFileSync(REGISTRY_FILE, JSON.stringify(data, null, 2));
}

function updateStats(data) {
  const byCategory = {};
  for (const c of Object.values(data.components)) {
    byCategory[c.category] = (byCategory[c.category] || 0) + 1;
  }
  data.stats = { total: Object.keys(data.components).length, byCategory };
}

function addComponent(component) {
  const data = load();
  const id = component.id || `${component.category}--${component.name}`.replace(/[^a-zA-Z0-9_-]/g, '-').toLowerCase();
  if (data.components[id]) {
    data.components[id] = { ...data.components[id], ...component, id, updatedAt: new Date().toISOString() };
  } else {
    data.components[id] = { ...component, id, addedAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
  }
  if (component.source && !data.sources[component.source]) {
    data.sources[component.source] = { name: component.source, addedAt: new Date().toISOString(), componentCount: 0 };
  }
  if (component.source && data.sources[component.source]) {
    data.sources[component.source].componentCount = Object.values(data.components).filter(c => c.source === component.source).length;
    data.sources[component.source].lastSync = new Date().toISOString();
  }
  updateStats(data);
  save(data);
  return data.components[id];
}

function addComponents(components) {
  for (const c of components) addComponent(c);
  return load();
}

function removeComponent(id) {
  const data = load();
  if (!data.components[id]) return { error: 'Component not found' };
  const comp = data.components[id];
  delete data.components[id];
  updateStats(data);
  save(data);
  return { ok: true, removed: comp };
}

function getComponent(id) {
  const data = load();
  return data.components[id] || null;
}

function getAll(category, source) {
  const data = load();
  let vals = Object.values(data.components);
  if (category) vals = vals.filter(c => c.category === category);
  if (source) vals = vals.filter(c => c.source === source);
  return vals.sort((a, b) => (a.addedAt > b.addedAt ? -1 : 1));
}

function search(query) {
  const data = load();
  const q = query.toLowerCase();
  return Object.values(data.components).filter(c =>
    c.name.toLowerCase().includes(q) ||
    (c.title && c.title.toLowerCase().includes(q)) ||
    c.description.toLowerCase().includes(q) ||
    (c.tools && c.tools.some(t => t.toLowerCase().includes(q)))
  );
}

function getSources() {
  const data = load();
  return Object.values(data.sources).sort((a, b) => b.componentCount - a.componentCount);
}

function getStats() {
  const data = load();
  return data.stats;
}

function clearSource(source) {
  const data = load();
  const toRemove = Object.values(data.components).filter(c => c.source === source).map(c => c.id);
  for (const id of toRemove) delete data.components[id];
  delete data.sources[source];
  updateStats(data);
  save(data);
  return { ok: true, removed: toRemove.length };
}

function syncFromExplorer(explorerResult) {
  const data = load();
  let added = 0, updated = 0;
  for (const [category, components] of Object.entries(explorerResult.components)) {
    for (const comp of components) {
      comp.category = category;
      const id = comp.id || `${category}--${comp.name}`.replace(/[^a-zA-Z0-9_-]/g, '-').toLowerCase();
      if (data.components[id]) updated++;
      else added++;
      data.components[id] = { ...comp, id, updatedAt: new Date().toISOString(), addedAt: data.components[id]?.addedAt || new Date().toISOString() };
    }
  }
  const sourceKey = explorerResult.source || explorerResult.url;
  data.sources[sourceKey] = {
    name: sourceKey,
    url: explorerResult.url,
    type: explorerResult.type,
    addedAt: data.sources[sourceKey]?.addedAt || new Date().toISOString(),
    lastSync: new Date().toISOString(),
    componentCount: Object.values(data.components).filter(c => c.source === sourceKey).length,
  };
  updateStats(data);
  save(data);
  return { ok: true, added, updated, total: Object.keys(data.components).length, source: sourceKey };
}

module.exports = { addComponent, addComponents, removeComponent, getComponent, getAll, search, getSources, getStats, clearSource, syncFromExplorer };