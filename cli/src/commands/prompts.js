const fs = require('fs');
const path = require('path');

// Handle pkg binary
const baseDir = global.__forgepilot_pkg_base || path.join(__dirname, '..', '..', '..');
const PROMPTS_FILE = path.join(baseDir, 'components', 'prompts', 'prompts-dock.json');
const PROVIDERS = ['any', 'claude', 'chatgpt', 'copilot', 'opencode'];
const SDLC_PHASES = ['Discover', 'Design', 'Build', 'Ship', 'Operate', 'General', 'Manage'];
const CATEGORIES = ['discover', 'design', 'build', 'ship', 'operate', 'general', 'manage'];

function loadPrompts() {
  if (!fs.existsSync(PROMPTS_FILE)) {
    return [];
  }
  try {
    return JSON.parse(fs.readFileSync(PROMPTS_FILE, 'utf-8'));
  } catch (e) {
    console.error(`Error loading prompts dock: ${e.message}`);
    return [];
  }
}

function listPrompts(filter = {}) {
  let prompts = loadPrompts();
  if (filter.category) {
    prompts = prompts.filter(p => p.category === filter.category);
  }
  if (filter.provider) {
    prompts = prompts.filter(p => p.providers.includes(filter.provider));
  }
  if (filter.search) {
    const q = filter.search.toLowerCase();
    prompts = prompts.filter(p =>
      p.title.toLowerCase().includes(q) ||
      p.description.toLowerCase().includes(q) ||
      p.tags.some(t => t.toLowerCase().includes(q))
    );
  }
  if (filter.phase) {
    prompts = prompts.filter(p => p.sdlc_phase === filter.phase);
  }
  if (filter.role) {
    prompts = prompts.filter(p => p.role === filter.role);
  }
  return prompts;
}

function getPrompt(id) {
  const prompts = loadPrompts();
  return prompts.find(p => p.id === id) || null;
}

function deployPrompt(id, provider) {
  const prompt = getPrompt(id);
  if (!prompt) {
    return { error: `Prompt "${id}" not found` };
  }
  if (!PROVIDERS.includes(provider)) {
    return { error: `Unsupported provider: ${provider}. Supported: ${PROVIDERS.join(', ')}` };
  }
  if (!prompt.providers.includes('any') && !prompt.providers.includes(provider)) {
    return { error: `Prompt "${id}" is not compatible with "${provider}". Compatible: ${prompt.providers.join(', ')}` };
  }

  let formatted = prompt.template;

  const header = `# ${prompt.title}\n\n${prompt.description}\n\n`;
  const footer = `\n\n---\nSource: ${prompt.source} | Tags: ${prompt.tags.join(', ')}`;

  switch (provider) {
    case 'claude':
      formatted = header + formatted + `\n\n${prompt.variables.length > 0 ? 'Variables to fill: ' + prompt.variables.map(v => '`{' + v + '}`').join(', ') : ''}` + footer;
      break;
    case 'chatgpt':
      formatted = `[System: You are an AI assistant specialized in ${prompt.tags[0] || 'general tasks'}]\n\n[User Request]\n${formatted}` + footer;
      break;
    case 'copilot':
      formatted = `// GitHub Copilot: ${prompt.title}\n// ${prompt.description}\n\n${formatted}`;
      break;
    case 'opencode':
      formatted = `# ${prompt.title}\n${prompt.description}\n\n${formatted}\n\n---\n#metadata\n# source: ${prompt.source}\n# role: ${prompt.role}\n# tags: ${prompt.tags.join(', ')}`;
      break;
    default:
      formatted = header + formatted + footer;
  }

  const prompts = loadPrompts();
  const idx = prompts.findIndex(p => p.id === id);
  if (idx !== -1) {
    prompts[idx].usage_count = (prompts[idx].usage_count || 0) + 1;
    fs.writeFileSync(PROMPTS_FILE, JSON.stringify(prompts, null, 2));
  }

  return {
    id,
    title: prompt.title,
    provider,
    formatted,
    variables: prompt.variables,
    source: prompt.source,
  };
}

function validatePrompts() {
  const prompts = loadPrompts();
  const errors = [];
  prompts.forEach((p, i) => {
    if (!p.id) errors.push(`Entry ${i}: missing id`);
    if (!p.title) errors.push(`Entry ${i} (${p.id || '?'}): missing title`);
    if (!p.template) errors.push(`${p.id}: missing template`);
    if (!p.source) errors.push(`${p.id}: missing source`);
    if (!p.category || !CATEGORIES.includes(p.category)) {
      errors.push(`${p.id}: invalid category "${p.category}"`);
    }
    if (!p.sdlc_phase || !SDLC_PHASES.includes(p.sdlc_phase)) {
      errors.push(`${p.id}: invalid sdlc_phase "${p.sdlc_phase}"`);
    }
    if (!p.providers || p.providers.length === 0) {
      errors.push(`${p.id}: no providers specified`);
    }
  });
  return { total: prompts.length, errors };
}

function showPromptDetail(id) {
  const p = getPrompt(id);
  if (!p) return null;
  return p;
}

function searchPrompts(query) {
  return listPrompts({ search: query });
}

function showStats() {
  const prompts = loadPrompts();
  const bySource = {};
  const byPhase = {};
  const byProvider = {};
  const byRole = {};
  prompts.forEach(p => {
    bySource[p.source] = (bySource[p.source] || 0) + 1;
    byPhase[p.sdlc_phase] = (byPhase[p.sdlc_phase] || 0) + 1;
    p.providers.forEach(pr => { byProvider[pr] = (byProvider[pr] || 0) + 1; });
    byRole[p.role] = (byRole[p.role] || 0) + 1;
  });
  return { total: prompts.length, bySource, byPhase, byProvider, byRole };
}

module.exports = {
  loadPrompts,
  listPrompts,
  getPrompt,
  deployPrompt,
  validatePrompts,
  showPromptDetail,
  searchPrompts,
  showStats,
  PROVIDERS,
  SDLC_PHASES,
  CATEGORIES,
};
