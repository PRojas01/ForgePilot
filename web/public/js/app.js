/* ForgePilot Web — SPA Router */
function escapeHTML(s) { const d=document.createElement('div'); d.textContent=s; return d.innerHTML; }
const API = '/api';
let state = { stats: null, components: null };

function $(sel, parent) { return (parent||document).querySelector(sel); }
function $$(sel, parent) { return Array.from((parent||document).querySelectorAll(sel)); }

async function fetchJSON(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(r.statusText);
  return r.json();
}

async function postJSON(url, body) {
  const r = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body || {})
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || r.statusText);
  return data;
}

// ── Router ──────────────────────────────────────────────────────────────────

function getRoute() {
  const path = location.pathname;
  const params = Object.fromEntries(new URLSearchParams(location.search));
  if (path === '/' || path === '') return { page: 'home', params };
  if (path === '/catalog') return { page: 'catalog', params };
  if (path.startsWith('/component/')) {
    const parts = path.split('/');
    return { page: 'detail', params: { category: parts[2], name: parts[3] } };
  }
  if (path === '/comparison') return { page: 'comparison', params };
  if (path === '/discovery') return { page: 'discovery', params };
  return { page: 'home', params };
}

function navigate(path) {
  history.pushState(null, '', path);
  render();
}

document.addEventListener('click', e => {
  const link = e.target.closest('[data-nav]');
  if (link) { e.preventDefault(); navigate(link.getAttribute('href')); }
});
document.addEventListener('input', e => {
  if (e.target.id === 'search') filterCatalog();
});
document.addEventListener('change', e => {
  if (e.target.id === 'cat-filter') filterCatalog();
});
window.addEventListener('popstate', render);

// ── Helpers ─────────────────────────────────────────────────────────────────

function plural(n, s) { return n === 1 ? `${n} ${s}` : `${n} ${s}s`; }

function installBtn(category, name) {
  const safeCat = escapeHTML(category);
  const safeName = escapeHTML(name);
  return `<button class="copy-btn" data-cmd="forgepilot ${safeCat} install ${safeName}" title="Click to copy">📋 Copy Install Command</button>`;
}

// ── Pages ───────────────────────────────────────────────────────────────────

function renderHome() {
  const s = state.stats;
  if (!s) return '<div class="loading">Loading...</div>';
  const total = s.totalComponents;
  const tools = s.totalTools;
  const cats = Object.entries(s.categories).filter(([_,n]) => n > 0);

  return `
  <section class="hero">
    <div class="hero-bg"></div>
    <div class="hero-content">
      <span class="hero-badge">v1.1.1</span>
      <h1>AI-Powered <span class="gradient-text">Industrial Automation</span></h1>
      <p class="hero-sub">The open-source framework that brings AI agents, MCP integrations, and autonomous workflows to your factory floor.</p>
      <div class="hero-actions">
        <a class="btn btn-primary" href="/catalog" data-nav>Browse ${total} Components</a>
        <button class="btn btn-secondary copy-btn" data-cmd="npm i -g forgepilot">📦 Install CLI</button>
      </div>
      <div class="hero-stats">
        <div class="stat"><strong>${total}</strong> Components</div>
        <div class="stat"><strong>${tools}</strong> AI Tools</div>
        <div class="stat"><strong>${cats.length}</strong> Categories</div>
      </div>
    </div>
  </section>

  <section class="section">
    <h2 class="section-title">What is ForgePilot?</h2>
    <p class="section-desc">ForgePilot is a CLI framework and component marketplace for AI-powered industrial process automation. It provides ready-to-use agents, skills, commands, MCP integrations, hooks, settings, and loops tailored for manufacturing, process control, and industrial IoT.</p>
    <div class="features">
      <div class="feature-card">
        <div class="feature-icon">🤖</div>
        <h3>7 Agent Teams</h3>
        <p>Specialized AI agents for automation, quality, maintenance, supply chain, energy, safety, and process optimization.</p>
      </div>
      <div class="feature-card">
        <div class="feature-icon">🔌</div>
        <h3>7 MCP Integrations</h3>
        <p>Real protocol adapters for OPC UA, Modbus, MQTT, Siemens S7, InfluxDB, FoundryNet Forge, and PLC Toolkit.</p>
      </div>
      <div class="feature-card">
        <div class="feature-icon">🔄</div>
        <h3>Autonomous Loops</h3>
        <p>Continuous improvement, quality monitoring, and maintenance scheduling loops that run on your plant data.</p>
      </div>
      <div class="feature-card">
        <div class="feature-icon">⚡</div>
        <h3>6 Industrial Skills</h3>
        <p>PLC programming, SCADA systems, industrial IoT, robotics, lean manufacturing, and Industry 4.0 expertise.</p>
      </div>
    </div>
  </section>

  <section class="section dark">
    <h2 class="section-title">One-Click Install</h2>
    <p class="section-desc">Works on any Linux machine. No Docker, Kubernetes, or cloud account required.</p>
    <div class="install-cmd">
      <code>npm install -g forgepilot</code>
      <button class="copy-btn" data-cmd="npm install -g forgepilot">📋</button>
    </div>
    <p class="install-note">Then browse, pick, and install components from any AI assistant.</p>
  </section>

  <section class="section">
    <h2 class="section-title">Browse by Category</h2>
    <div class="cat-grid">
      ${cats.map(([key, count]) => `
        <a class="cat-card" href="/catalog?category=${key}" data-nav>
          <span class="cat-icon">${s.categoryIcons[key]}</span>
          <span class="cat-name">${s.categoryLabels[key]}</span>
          <span class="cat-count">${count} ${plural(count, 'component').split(' ')[1]}</span>
        </a>
      `).join('')}
    </div>
  </section>
  `;
}

function renderCatalog() {
  const params = getRoute().params;
  const filterCat = params.category || '';
  const filterSearch = params.search || '';

  const cats = state.stats ? Object.entries(state.stats.categories).filter(([_,n]) => n > 0) : [];

  return `
  <section class="section catalog-page">
    <h1 class="section-title">Component Catalog</h1>
    <p class="section-desc">Browse, search, and install ForgePilot components for your industrial workflow.</p>

    <div class="catalog-controls">
      <input type="text" id="search" placeholder="Search components..." value="${escapeHTML(filterSearch)}">
      <select id="cat-filter">
        <option value="">All Categories</option>
        ${cats.map(([key, count]) =>
          `<option value="${key}" ${key === filterCat ? 'selected' : ''}>${state.stats.categoryIcons[key]} ${state.stats.categoryLabels[key]} (${count})</option>`
        ).join('')}
      </select>
    </div>

    <div id="results" class="comp-grid"></div>
  </section>
  `;
}

async function renderCatalogResults() {
  const params = getRoute().params;
  const filterCat = params.category || '';
  const filterSearch = params.search || '';
  const qs = new URLSearchParams();
  if (filterCat) qs.set('category', filterCat);
  if (filterSearch) qs.set('search', filterSearch);

  const data = filterSearch
    ? await fetchJSON(`${API}/components?search=${encodeURIComponent(filterSearch)}`)
    : filterCat
      ? await fetchJSON(`${API}/components?category=${filterCat}`)
      : await fetchJSON(`${API}/components`);

  const items = Array.isArray(data) ? data : Object.values(data).flat();
  const grid = $('#results');
  if (!grid) return;

  if (items.length === 0) {
    grid.innerHTML = '<div class="empty">No components found. Try a different search.</div>';
    return;
  }

  grid.innerHTML = items.map(c => `
    <a class="comp-card" href="/component/${c.category}/${c.name}" data-nav>
      <div class="comp-card-header">
        <span class="comp-icon">${c.icon}</span>
        <span class="comp-category">${c.category}</span>
      </div>
      <h3>${escapeHTML(c.title || c.name)}</h3>
      <p>${escapeHTML((c.description || '').slice(0, 120))}</p>
      <div class="comp-card-footer">
        ${c.tools ? `<span class="tag">${c.tools.length} tools</span>` : ''}
        ${c.protocols ? `<span class="tag">${c.protocols.split(',').length} protocols</span>` : ''}
        ${c.toolCount ? `<span class="tag">${c.toolCount} tools</span>` : ''}
        ${c.commands ? `<span class="tag">${c.commands.length} commands</span>` : ''}
      </div>
    </a>
  `).join('');
}

let _debounceTimer;

function filterCatalog() {
  clearTimeout(_debounceTimer);
  _debounceTimer = setTimeout(() => {
    const search = $('#search')?.value || '';
    const cat = $('#cat-filter')?.value || '';
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (cat) params.set('category', cat);
    const qs = params.toString();
    navigate(qs ? `/catalog?${qs}` : '/catalog');
  }, 300);
}

async function renderDetail() {
  const { category, name } = getRoute().params;
  if (!category || !name) return '<div class="error">Component not specified.</div>';

  try {
    const c = await fetchJSON(`${API}/components/${category}/${name}`);
    return `
    <section class="section detail-page">
      <a href="/catalog${category ? '?category='+category : ''}" class="back-link" data-nav>← Back to Catalog</a>
      <div class="detail-header">
        <span class="detail-icon">${c.icon}</span>
        <div>
          <span class="comp-category">${c.categoryLabel || category}</span>
          <h1>${escapeHTML(c.title || c.name)}</h1>
        </div>
      </div>

      <div class="detail-body">
        <div class="detail-main">
          <div class="detail-section">
            <h2>Description</h2>
            <p>${escapeHTML(c.description || 'No description available.')}</p>
          </div>

          ${c.tools ? `
          <div class="detail-section">
            <h2>Tools</h2>
            <ul class="tool-list">
              ${c.tools.map(t => `<li><code>${escapeHTML(t)}</code></li>`).join('')}
            </ul>
          </div>` : ''}

          ${c.protocols ? `
          <div class="detail-section">
            <h2>Protocols</h2>
            <p>${escapeHTML(c.protocols)}</p>
          </div>` : ''}

          ${c.commands ? `
          <div class="detail-section">
            <h2>Commands</h2>
            <ul class="tool-list">
              ${c.commands.map(cmd => `<li><code>${escapeHTML(cmd.name)}</code> — ${escapeHTML(cmd.description || '')}</li>`).join('')}
            </ul>
          </div>` : ''}

          ${c.config ? `
          <div class="detail-section">
            <h2>Configuration</h2>
            <pre class="json-block">${escapeHTML(JSON.stringify(c.config, null, 2))}</pre>
          </div>` : ''}
        </div>

        <div class="detail-sidebar">
          <div class="sidebar-card">
            <h3>Install</h3>
            <div class="install-cmd" style="font-size:0.85rem">
              <code>forgepilot ${category} install ${name}</code>
              <button class="copy-btn" data-cmd="forgepilot ${category} install ${name}">📋</button>
            </div>
            <p class="install-note">Or run without installing:</p>
            <div class="install-cmd" style="font-size:0.85rem">
              <code>npx -y forgepilot ${category} install ${name}</code>
              <button class="copy-btn" data-cmd="npx -y forgepilot ${category} install ${name}">📋</button>
            </div>
          </div>

          ${renderRunPanel(category, name, c)}

          <div class="sidebar-card">
            <h3>Files</h3>
            <ul class="file-list">
              ${(c.files || []).map(f => `<li>${escapeHTML(f)}</li>`).join('')}
            </ul>
          </div>
        </div>
      </div>
    </section>
    `;
  } catch {
    return '<div class="error">Component not found.</div>';
  }
}

// ── Run panel — execute components in the browser (parity with local CLI) ───

function renderRunPanel(category, name, c) {
  const safeCat = escapeHTML(category);
  const safeName = escapeHTML(name);
  let buttons = '';

  if (category === 'agents') {
    buttons = `<button class="btn btn-primary run-btn" data-run="/api/run/agents/${safeName}">▶ Run Agent</button>`;
  } else if (category === 'skills' && Array.isArray(c.tools) && c.tools.length) {
    buttons = c.tools.map(t =>
      `<button class="btn btn-secondary run-btn" data-run="/api/run/skills/${safeName}/${escapeHTML(t)}">▶ ${escapeHTML(t)}</button>`
    ).join(' ');
  } else if (category === 'commands' && Array.isArray(c.commands) && c.commands.length) {
    buttons = c.commands.map(cmd =>
      `<button class="btn btn-secondary run-btn" data-run="/api/run/commands/${safeName}/${escapeHTML(cmd.name)}">▶ ${escapeHTML(cmd.name)}</button>`
    ).join(' ');
  } else if (category === 'loops') {
    buttons = `<button class="btn btn-primary run-btn" data-run="/api/run/loops/${safeName}">▶ Run One Cycle</button>`;
  } else if (category === 'actions' && Array.isArray(c.tools) && c.tools.length) {
    buttons = c.tools.map(t =>
      `<button class="btn btn-secondary run-btn" data-run="/api/run/actions/${safeName}/${escapeHTML(t)}">▶ ${escapeHTML(t)}</button>`
    ).join(' ');
  } else if (category === 'settings') {
    buttons = `<button class="btn btn-primary run-btn" data-run="/api/apply/${safeName}">✓ Apply Settings</button>`;
  }

  if (!buttons) return '';
  return `
    <div class="sidebar-card">
      <h3>Run in Browser</h3>
      <p class="install-note">Executes with mock plant context — same engine as the local CLI.</p>
      <div class="run-actions" style="display:flex;flex-wrap:wrap;gap:0.5rem">${buttons}</div>
      <pre id="run-output" class="json-block" style="display:none;max-height:320px;overflow:auto;margin-top:0.75rem"></pre>
    </div>`;
}

function bindRunButtons() {
  $$('.run-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      const url = btn.dataset.run;
      const out = $('#run-output') || $('#discovery-output');
      if (!url || !out) return;
      const orig = btn.textContent;
      btn.disabled = true;
      btn.textContent = '⏳ Running...';
      out.style.display = 'block';
      out.textContent = 'Executing...';
      try {
        const data = await postJSON(url);
        out.textContent = JSON.stringify(data.result !== undefined ? data.result : data, null, 2);
      } catch (e) {
        out.textContent = `Error: ${e.message}`;
      } finally {
        btn.disabled = false;
        btn.textContent = orig;
        if (btn.dataset.reload === 'discovery') renderDiscoveryList();
      }
    });
  });
}

// ── Discovery page — continuous tool discovery (parity with `forgepilot discover`)

function renderDiscovery() {
  return `
  <section class="section catalog-page">
    <h1 class="section-title">Tool Discovery</h1>
    <p class="section-desc">Continuously scans npm and GitHub for new industrial tools and MCP servers. Candidates are queued here for human review — nothing is auto-installed.</p>
    <div style="display:flex;gap:0.5rem;margin-bottom:1rem">
      <button class="btn btn-primary run-btn" data-run="/api/discover" data-reload="discovery">🔎 Scan Now</button>
    </div>
    <pre id="discovery-output" class="json-block" style="display:none;max-height:200px;overflow:auto"></pre>
    <div id="discovery-list" class="comp-grid"><div class="loading">Loading candidates...</div></div>
  </section>`;
}

async function renderDiscoveryList() {
  const list = $('#discovery-list');
  if (!list) return;
  try {
    const data = await fetchJSON(`${API}/discover/candidates`);
    const items = data.result !== undefined ? data.result : data;
    if (!items.length) {
      list.innerHTML = '<div class="empty">No pending candidates. Click "Scan Now" to search external registries.</div>';
      return;
    }
    list.innerHTML = items.map(c => `
      <div class="comp-card">
        <div class="comp-card-header">
          <span class="comp-category">${escapeHTML(c.source)} · score ${escapeHTML(String(c.score))}</span>
          <span class="comp-category">→ ${escapeHTML(c.suggestedCategory)}</span>
        </div>
        <h3>${escapeHTML(c.name)}</h3>
        <p>${escapeHTML((c.description || '').slice(0, 140))}</p>
        <p><a href="${escapeHTML(c.url)}" target="_blank" rel="noopener noreferrer">${escapeHTML(c.url)}</a></p>
        <div class="comp-card-footer" style="display:flex;gap:0.5rem">
          <button class="btn btn-primary run-btn" data-run="/api/discover/approve/${escapeHTML(c.id)}" data-reload="discovery">✓ Approve</button>
          <button class="btn btn-secondary run-btn" data-run="/api/discover/reject/${escapeHTML(c.id)}" data-reload="discovery">✗ Reject</button>
        </div>
      </div>
    `).join('');
    bindRunButtons();
  } catch (e) {
    list.innerHTML = `<div class="error">Failed to load candidates: ${escapeHTML(e.message)}</div>`;
  }
}

function renderComparison() {
  const competitors = [
    { name: 'Industrial MCP', focus: 'MCP multi-protocol', model: 'OS (Python)', threat: 'Alta', gap: 'Solo MCP, sin marketplace' },
    { name: 'PLCpilot', focus: '7-agent PLC pipeline', model: 'OS (LLaMA3)', threat: 'Alta', gap: 'Solo PLC, sin CLI ni catálogo' },
    { name: 'forge-mcp', focus: '14 tools, 16 OEMs', model: 'SaaS + OS', threat: 'Media', gap: 'Solo telemetría, SaaS-dependente' },
    { name: 'GOPLC', focus: 'IEC 61131-3 runtime', model: 'Comercial ($70K)', threat: 'Alta', gap: 'Comercial cerrado, sin AI nativo' },
    { name: 'TcKit', focus: 'MCP TwinCAT 3', model: 'OS (Python)', threat: 'Media', gap: 'Solo Beckhoff' },
    { name: 'plc-toolkit', focus: 'IEC 61131-3 + MCP', model: 'OS (Rust)', threat: 'Alta', gap: 'Solo compilador, sin ecosistema' },
    { name: 'mcptoolkit-codesys', focus: '82 tools CODESYS', model: 'OS', threat: 'Media', gap: 'Solo CODESYS' },
    { name: 'FrameworX', focus: '3 MCP services', model: 'Comercial', threat: 'Alta', gap: 'Plataforma cerrada' },
  ];

  const features = [
    'Marketplace / Catalog',
    'CLI Installer (no-code)',
    'AI Agent Teams',
    'MCP Integrations',
    'Industrial Skills',
    'Autonomous Loops',
    'Slash Commands',
    'Multi-vendor (Siemens, Rockwell, Beckhoff)',
    'On-premise / Air-gapped',
    'Open Source',
    'Installer for non-technical users',
  ];

  const forgepilotCovers = [true, true, true, true, true, true, true, true, true, true, true];

  // Real coverage data per competitor (manually researched, not random)
  const coverageMatrix = {
    'Industrial MCP':       [false, false, false, true,  false, false, false, true,  true,  true,  false],
    'PLCpilot':             [false, false, true,  false, false, false, false, false, true,  true,  false],
    'forge-mcp':            [false, false, false, true,  false, false, false, true,  true,  false, false],
    'GOPLC':                [false, false, false, false, false, false, true,  true,  true,  false, false],
    'TcKit':                [false, false, false, true,  false, false, false, false, false, true,  false],
    'plc-toolkit':          [false, false, false, true,  false, false, false, true,  true,  true,  false],
    'mcptoolkit-codesys':   [false, false, false, true,  false, false, false, false, true,  true,  false],
    'FrameworX':            [false, false, false, true,  false, false, false, true,  false, false, false],
  };

  return `
  <section class="section comparison-page">
    <h1 class="section-title">ForgePilot vs Competition</h1>
    <p class="section-desc">How ForgePilot compares to other industrial AI and MCP projects.</p>

    <div class="comparison-verdict">
      <div class="verdict-card">
        <h3>🏆 ForgePilot Advantage</h3>
        <p>ForgePilot is the <strong>only</strong> project that combines a <strong>component marketplace</strong>, <strong>no-code CLI installer</strong>, <strong>multi-protocol MCP servers</strong> (OPC UA, Modbus, MQTT, S7), <strong>AI agent teams</strong>, <strong>autonomous loops</strong>, and <strong>multi-vendor support</strong> (Siemens, Rockwell, Beckhoff, CODESYS, AVEVA) under a single open-source framework.</p>
      </div>
    </div>

    <div class="comparison-table-wrap">
      <table class="comparison-table">
        <thead>
          <tr>
            <th>Feature</th>
            <th class="fp-col">ForgePilot</th>
            ${competitors.map(c => `<th>${c.name}</th>`).join('')}
          </tr>
        </thead>
        <tbody>
          ${features.map((feat, i) => `
            <tr>
              <td class="feat-name">${feat}</td>
              <td class="fp-col">${forgepilotCovers[i] ? '✅' : '❌'}</td>
              ${competitors.map(c => {
                const cov = coverageMatrix[c.name] || [];
                return `<td>${cov[i] ? '✅' : '❌'}</td>`;
              }).join('')}
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>

    <div class="detail-section" style="margin-top:3rem">
      <h2>What competitors DON'T cover (and ForgePilot does)</h2>
      <ol class="gap-list">
        <li><strong>Component marketplace</strong> — Nobody has a browseable catalog like aitmpl.com where you search, click, and install.</li>
        <li><strong>Installer for non-technical users</strong> — The <code>installer.sh</code> wizard with TUI menu doesn't exist in any competitor.</li>
        <li><strong>Full-stack unified framework</strong> — Competitors are point solutions (only MCP, only PLC, only SCADA). ForgePilot covers agents + skills + commands + MCPs + hooks + loops + settings.</li>
        <li><strong>Multi-vendor + multi-layer</strong> — Nobody covers Siemens, Rockwell, Beckhoff, CODESYS, AVEVA, OPC UA, Modbus, MQTT, AND S7 under one CLI.</li>
      </ol>
    </div>

    <p style="text-align:center;margin-top:2rem;color:#666">Competitor coverage is estimated. ForgePilot data is current as of v1.0.0.</p>
  </section>
  `;
}

// ── Render ───────────────────────────────────────────────────────────────────

async function render() {
  const route = getRoute();
  const app = $('#app');
  if (!app) return;

  if (!state.stats) {
    try { state.stats = await fetchJSON(`${API}/stats`); } catch {}
  }

  switch (route.page) {
    case 'home':
      app.innerHTML = renderHome();
      bindCopyButtons();
      break;
    case 'catalog':
      app.innerHTML = renderCatalog();
      await renderCatalogResults();
      bindCopyButtons();
      break;
    case 'detail':
      app.innerHTML = '<div class="loading">Loading component...</div>';
      const html = await renderDetail();
      app.innerHTML = html;
      bindCopyButtons();
      bindRunButtons();
      break;
    case 'discovery':
      app.innerHTML = renderDiscovery();
      bindRunButtons();
      await renderDiscoveryList();
      break;
    case 'comparison':
      app.innerHTML = renderComparison();
      bindCopyButtons();
      break;
    case 'prompts':
      renderPromptsPage();
      bindCopyButtons();
      break;
    case 'sources':
      renderSourcesPage();
      bindCopyButtons();
      break;
    default:
      app.innerHTML = '<div class="error">Page not found.</div>';
  }
}

function bindCopyButtons() {
  $$('.copy-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      const cmd = btn.dataset.cmd;
      if (!cmd) return;
      try {
        await navigator.clipboard.writeText(cmd);
        const orig = btn.textContent;
        btn.textContent = '✅ Copied!';
        btn.style.background = '#16a34a33';
        setTimeout(() => { btn.textContent = orig; btn.style.background = ''; }, 1500);
      } catch {}
    });
  });
}

// ── Provider Detection ───────────────────────────────────────────────────────

let detectedProvider = null;
let detectedLabel = '';

async function detectActiveProvider() {
  try {
    const data = await fetchJSON(`${API}/provider/detect?fresh=true`);
    if (data.ok && data.provider) {
      detectedProvider = data.provider;
      detectedLabel = data.label;
      updateProviderIndicator();
      return data;
    }
  } catch {}
  return null;
}

function updateProviderIndicator() {
  const badge = document.getElementById('provider-badge');
  if (!badge) return;
  if (detectedProvider) {
    badge.innerHTML = `<span class="provider-indicator provider-${detectedProvider}">${detectedLabel}</span>`;
    badge.style.display = 'block';
  } else {
    badge.style.display = 'none';
  }
}

function getProviderEmoji(provider) {
  const map = { claude: '\u{1F9D0}', chatgpt: '\u{1F916}', copilot: '\u{1F680}', opencode: '\u{1F50D}', forgepilot: '\u{2699}' };
  return map[provider] || '\u{2753}';
}

// ── Prompt Dock ──────────────────────────────────────────────────────────────

let dockPrompts = [];
let dockVisible = false;

async function loadDockPrompts() {
  try {
    const data = await fetchJSON(`${API}/prompts`);
    dockPrompts = data.prompts || [];
  } catch { dockPrompts = []; }
}

function openDock() {
  dockVisible = true;
  document.getElementById('dock-body').classList.add('open');
  renderDockGrid();
}

function closeDock() {
  dockVisible = false;
  document.getElementById('dock-body').classList.remove('open');
  document.getElementById('dock-detail').style.display = 'none';
}

function renderDockGrid() {
  const grid = document.getElementById('dock-grid');
  const query = document.getElementById('dock-search').value.toLowerCase();
  const phase = document.getElementById('dock-filter').value;
  let items = dockPrompts;
  if (query) items = items.filter(p => p.title.toLowerCase().includes(query) || p.description.toLowerCase().includes(query) || (p.tags && p.tags.some(t => t.toLowerCase().includes(query))));
  if (phase) items = items.filter(p => p.sdlc_phase === phase);
  grid.innerHTML = items.map(p => `<div class="dock-item" data-id="${p.id}" onclick="showDockDetail('${p.id}')">
    <span class="dock-item-icon">${p.icon}</span>
    <div class="dock-item-info">
      <div class="dock-item-title">${escapeHTML(p.title)}</div>
      <div class="dock-item-meta">${p.sdlc_phase} · ${escapeHTML(p.role)}</div>
    </div>
    ${p.providers.includes('any') ? `<span class="dock-item-badge">all</span>` : `<span class="dock-item-badge">${p.providers[0]}</span>`}
  </div>`).join('');
  if (items.length === 0) grid.innerHTML = '<div style="color:#64748b;padding:1rem;text-align:center">No prompts match your search.</div>';
}

function showDockDetail(id) {
  const p = dockPrompts.find(x => x.id === id);
  if (!p) return;
  const detail = document.getElementById('dock-detail');
  detail.style.display = 'block';
  detail.innerHTML = `<span class="dock-close" style="float:right;cursor:pointer;color:#64748b;font-size:1.1rem" onclick="document.getElementById('dock-detail').style.display='none'">✕</span>
    <h3>${p.icon} ${escapeHTML(p.title)}</h3>
    <div class="dock-desc">${escapeHTML(p.description)}</div>
    <div class="dock-meta">
      <span>Phase: ${p.sdlc_phase}</span>
      <span>Role: ${escapeHTML(p.role)}</span>
      <span>Source: ${escapeHTML(p.source)}</span>
      ${p.tags ? p.tags.map(t => `<span>${escapeHTML(t)}</span>`).join('') : ''}
    </div>
    <div class="dock-template">${escapeHTML(p.template)}</div>
    <div class="dock-actions">
      ${detectedProvider && p.providers.includes(detectedProvider) || p.providers.includes('any')
        ? `<button class="btn btn-primary" onclick="deployFromDock('${p.id}','${detectedProvider}')">${getProviderEmoji(detectedProvider)} Deploy to ${detectedLabel}</button>`
        : `<button class="btn btn-primary" onclick="deployFromDock('${p.id}','claude')">\uD83D\uDE80 Deploy to Claude</button>`}
      <button class="btn btn-outline" onclick="copyToClipboard(this)">\uD83D\uDCCB Copy Template</button>
    </div>`;
  if (!detectedProvider) {
    detail.innerHTML += `<div style="margin-top:.5rem;font-size:.72rem;color:#64748b">Tip: run "forgepilot detect" or enable provider detection in sources.</div>`;
  }
}

async function copyToClipboard(btn) {
  try {
    const text = document.querySelector('.dock-template').textContent;
    await navigator.clipboard.writeText(text);
    const orig = btn.textContent;
    btn.textContent = '\u2705 Copied!';
    btn.style.background = '#16a34a33';
    setTimeout(() => { btn.textContent = orig; btn.style.background = ''; }, 2000);
async function deployFromDock(id, provider) {
  try {
    const r = await fetch(`${API}/prompts/deploy/${id}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ provider }) });
    const data = await r.json();
    if (data.ok) {
      showToast(`\u2705 "${data.result.title}" formatted for ${data.result.provider}. Copied to console.`);
      console.log(data.result.formatted);
    } else {
      showToast(`Error: ${data.error}`);
    }
  } catch (e) { showToast(`Error: ${e.message}`); }
}

function showToast(msg) {
  const existing = document.getElementById('forge-toast');
  if (existing) existing.remove();
  const toast = document.createElement('div');
  toast.id = 'forge-toast';
  toast.textContent = msg;
  toast.style.cssText = 'position:fixed;bottom:calc(40vh + 1rem);left:50%;transform:translateX(-50%);background:#1e293b;color:#e2e8f0;padding:.65rem 1.25rem;border-radius:8px;font-size:.8rem;border:1px solid rgba(255,255,255,.1);z-index:500;box-shadow:0 4px 20px rgba(0,0,0,.4);animation:slideUpToast .25s ease';
  document.body.appendChild(toast);
  setTimeout(() => { toast.style.opacity = '0'; toast.style.transition = 'opacity .3s'; setTimeout(() => toast.remove(), 300); }, 3500);
}

const styleSheet = document.createElement('style');
styleSheet.textContent = '@keyframes slideUpToast{from{transform:translateX(-50%) translateY(20px);opacity:0}to{transform:translateX(-50%) translateY(0);opacity:1}}';
document.head.appendChild(styleSheet);

// ── Prompts Page ─────────────────────────────────────────────────────────────

function renderPromptsPage() {
  const app = document.getElementById('app');
  const phases = ['Discover','Design','Build','Ship','Operate','General','Manage'];
  app.innerHTML = `<div class="prompt-page"><h2>📋 Prompt Dock</h2>
    <p style="color:#94a3b8;margin-bottom:1rem">${dockPrompts.length} prompts organized by SDLC phase</p>
    <div class="phase-tabs">${phases.map(p => `<div class="phase-tab" data-phase="${p}" onclick="renderPhase('${p}')">${p}</div>`).join('')}</div>
    <div id="prompt-content"><p style="color:#64748b">Select a phase above to view prompts.</p></div></div>`;
}

function renderPhase(phase) {
  $$('.phase-tab').forEach(t => t.classList.toggle('active', t.dataset.phase === phase));
  const items = dockPrompts.filter(p => p.sdlc_phase === phase);
  const container = document.getElementById('prompt-content');
  if (items.length === 0) { container.innerHTML = '<p style="color:#64748b">No prompts in this phase.</p>'; return; }
  container.innerHTML = `<p style="color:#94a3b8;margin-bottom:1rem;font-size:.85rem">${items.length} prompts</p>
    <div class="prompt-grid">${items.map(p => {
      const providers = p.providers.includes('any') ? ['all'] : p.providers.slice(0,3);
      return `<div class="prompt-card" onclick="showDockDetail('${p.id}')">
      <div class="prompt-card-header">
        <span class="prompt-card-icon">${p.icon}</span>
        <span class="prompt-card-title">${escapeHTML(p.title)}</span>
        <span class="prompt-card-source">${escapeHTML(p.source)}</span>
      </div>
      <div class="prompt-card-desc">${escapeHTML(p.description)}</div>
      <div class="prompt-card-tags">${providers.map(pr => `<span class="prompt-provider-badge provider-${pr}">${pr}</span>`).join('')}</div>
      <div class="prompt-card-footer">
        <span class="prompt-card-role">${escapeHTML(p.role)}</span>
        <button class="prompt-card-deploy" onclick="event.stopPropagation();deployFromDock('${p.id}','claude')">Deploy</button>
      </div>
    </div>`;
    }).join('')}</div>`;
}

// ── Sources Page ─────────────────────────────────────────────────────────────

async function renderSourcesPage() {
  const app = document.getElementById('app');
  app.innerHTML = `<div><h2>📡 Prompt Sources</h2>
    <p style="color:#94a3b8;margin-bottom:1rem">Manage external sources for prompt discovery.</p>
    <div style="display:flex;gap:.75rem;margin-bottom:1.5rem">
      <button class="btn btn-primary" onclick="showAddSourceModal()">+ Add Source</button>
      <button class="btn btn-outline" onclick="showImportModal()">🌐 Import from URL</button>
    </div>
    <div id="sources-list"><div class="loading">Loading sources...</div></div>
    <div id="source-detail" style="display:none"></div></div>`;
  
  try {
    const data = await fetchJSON(`${API}/sources`);
    const list = document.getElementById('sources-list');
    if (data.sources.length === 0) {
      list.innerHTML = '<p style="color:#64748b">No sources registered. Add one above.</p>';
      return;
    }
    list.innerHTML = `<p style="color:#94a3b8;font-size:.85rem;margin-bottom:.75rem">${data.sources.length} sources</p>
      <div style="display:grid;gap:.75rem">${data.sources.map(s => `
        <div style="padding:.75rem 1rem;border-radius:8px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.06);display:flex;align-items:center;gap:1rem">
          <span>${s.enabled ? '✅' : '❌'}</span>
          <div style="flex:1">
            <div style="font-weight:600;font-size:.85rem;color:#e2e8f0">${escapeHTML(s.name)}</div>
            <div style="font-size:.75rem;color:#64748b">${escapeHTML(s.url)}</div>
            <div style="font-size:.7rem;color:#64748b;margin-top:.25rem">
              Type: ${escapeHTML(s.type)} | Prompts: ${s.promptCount} | Last: ${s.lastFetched ? new Date(s.lastFetched).toLocaleDateString() : 'never'}
            </div>
          </div>
          <button class="btn btn-sm btn-primary" onclick="fetchSource('${escapeHTML(s.name)}')">Fetch</button>
          <button class="btn btn-sm btn-outline" onclick="deleteSource('${escapeHTML(s.name)}')">Remove</button>
        </div>
      `).join('')}</div>`;
  } catch (e) {
    document.getElementById('sources-list').innerHTML = '<div class="error">Failed to load sources.</div>';
  }
}

function showAddSourceModal() {
  const overlay = document.createElement('div');
  overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.7);z-index:400;display:flex;align-items:center;justify-content:center';
  overlay.innerHTML = `<div style="background:#1e293b;border-radius:12px;padding:1.5rem;width:90%;max-width:450px;border:1px solid rgba(255,255,255,.1)">
    <h3 style="margin-bottom:1rem;font-size:1.1rem">Add Prompt Source</h3>
    <div style="display:flex;flex-direction:column;gap:.75rem">
      <input id="modal-source-name" placeholder="Source name (e.g., my-prompt-repo)" style="padding:.5rem .75rem;border-radius:6px;background:#0f172a;border:1px solid rgba(255,255,255,.1);color:#e2e8f0;font-size:.85rem;font-family:inherit"/>
      <input id="modal-source-url" placeholder="URL (e.g., https://api.example.com/prompts)" style="padding:.5rem .75rem;border-radius:6px;background:#0f172a;border:1px solid rgba(255,255,255,.1);color:#e2e8f0;font-size:.85rem;font-family:inherit"/>
      <select id="modal-source-type" style="padding:.5rem .75rem;border-radius:6px;background:#0f172a;border:1px solid rgba(255,255,255,.1);color:#e2e8f0;font-size:.85rem;font-family:inherit">
        <option value="json-endpoint">JSON Endpoint</option>
        <option value="github-repo-dir">GitHub Repo Directory</option>
        <option value="markdown-doc">Markdown Document</option>
      </select>
      <div style="display:flex;gap:.5rem;justify-content:flex-end;margin-top:.5rem">
        <button class="btn btn-outline" onclick="this.closest('div[style]').parentElement.parentElement.remove()">Cancel</button>
        <button class="btn btn-primary" onclick="submitAddSource(this)">Add Source</button>
      </div>
    </div>
  </div>`;
  document.body.appendChild(overlay);
}

async function submitAddSource(btn) {
  const overlay = btn.closest('[style]').parentElement.parentElement;
  const name = document.getElementById('modal-source-name').value.trim();
  const url = document.getElementById('modal-source-url').value.trim();
  const type = document.getElementById('modal-source-type').value;
  if (!name || !url) { showToast('Name and URL are required.'); return; }
  try {
    const res = await fetch(`${API}/sources`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, url, type }) });
    const data = await res.json();
    if (data.ok) {
      overlay.remove();
      renderSourcesPage();
    } else { showToast('Error: ' + data.error); }
  } catch (e) { showToast('Error: ' + e.message); }
}

function showImportModal() {
  const overlay = document.createElement('div');
  overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.7);z-index:400;display:flex;align-items:center;justify-content:center';
  overlay.innerHTML = `<div style="background:#1e293b;border-radius:12px;padding:1.5rem;width:90%;max-width:500px;border:1px solid rgba(255,255,255,.1)">
    <h3 style="margin-bottom:1rem;font-size:1.1rem">🌐 Import Prompts from URL</h3>
    <p style="color:#94a3b8;font-size:.8rem;margin-bottom:1rem">Paste any URL to explore and import prompts. Supports JSON APIs, GitHub repos, and markdown files.</p>
    <div style="display:flex;flex-direction:column;gap:.75rem">
      <input id="modal-import-url" placeholder="https://github.com/... or https://api.example.com/prompts" style="padding:.5rem .75rem;border-radius:6px;background:#0f172a;border:1px solid rgba(255,255,255,.1);color:#e2e8f0;font-size:.85rem;font-family:inherit"/>
      <input id="modal-import-name" placeholder="Optional: source name (auto-generated if empty)" style="padding:.5rem .75rem;border-radius:6px;background:#0f172a;border:1px solid rgba(255,255,255,.1);color:#e2e8f0;font-size:.85rem;font-family:inherit"/>
      <div id="explore-preview" style="font-size:.78rem;color:#64748b;max-height:200px;overflow-y:auto"></div>
      <div style="display:flex;gap:.5rem">
        <button class="btn btn-outline" onclick="exploreURL(this)">🔍 Explore</button>
      </div>
      <div style="display:flex;gap:.5rem;justify-content:flex-end;margin-top:.5rem">
        <button class="btn btn-outline" onclick="this.closest('div[style]').parentElement.parentElement.remove()">Cancel</button>
        <button class="btn btn-primary" onclick="submitImport(this)">Import Prompts</button>
      </div>
    </div>
  </div>`;
  document.body.appendChild(overlay);
}

async function exploreURL(btn) {
  const url = document.getElementById('modal-import-url').value.trim();
  if (!url) { showToast('Enter a URL first.'); return; }
  const preview = document.getElementById('explore-preview');
  preview.innerHTML = '<div class="loading">Exploring...</div>';
  try {
    const res = await fetch(`${API}/sources/explore`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url }) });
    const data = await res.json();
    if (data.ok) {
      const r = data.result;
      let html = `<div style="color:#22c55e;margin-bottom:.5rem">✅ Found: ${r.format} | ${r.items ? r.items.length + ' items' : r.sections ? r.totalSections + ' sections' : r.wordCount ? r.wordCount + ' words' : ''}</div>`;
      const items = r.items || r.sections || [];
      items.slice(0, 10).forEach((item, i) => {
        html += `<div style="padding:.25rem 0;border-bottom:1px solid rgba(255,255,255,.04)">
          <span style="color:#e2e8f0">${escapeHTML(item.title || item.type || '#' + i)}</span>
          <span style="color:#64748b;margin-left:.5rem">${escapeHTML((item.preview || item.body || '').replace(/\n/g,' ').slice(0, 80))}</span>
        </div>`;
      });
      if (items.length > 10) html += `<div style="color:#64748b;padding:.25rem 0">... and ${items.length - 10} more</div>`;
      if (r.keys) html += `<div style="color:#64748b;padding:.25rem 0">Object keys: ${r.keys.join(', ')}</div>`;
      preview.innerHTML = html;
    } else {
      preview.innerHTML = `<div style="color:#ef4444">Error: ${escapeHTML(data.error)}</div>`;
    }
  } catch (e) { preview.innerHTML = '<div class="error">Failed to explore URL.</div>'; }
}

async function submitImport(btn) {
  const overlay = btn.closest('[style]').parentElement.parentElement;
  const url = document.getElementById('modal-import-url').value.trim();
  const name = document.getElementById('modal-import-name').value.trim() || null;
  if (!url) { showToast('Enter a URL.'); return; }
  try {
    const res = await fetch(`${API}/sources/import`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url, name }) });
    const data = await res.json();
    if (data.ok) {
      overlay.remove();
      await loadDockPrompts();
      renderSourcesPage();
      showToast('\u2705 Imported ' + data.result.imported + ' prompts from "' + data.result.source + '". Total: ' + data.result.total);
    } else { showToast('Error: ' + data.error); }
  } catch (e) { showToast('Error: ' + e.message); }
}

async function fetchSource(name) {
  try {
    const res = await fetch(`${API}/sources/fetch/${encodeURIComponent(name)}`, { method: 'POST' });
    const data = await res.json();
    if (data.ok) {
      await loadDockPrompts();
      renderSourcesPage();
      showToast('\u2705 Fetched ' + data.result.extracted + ' prompts. Added: ' + data.result.added + ', Updated: ' + data.result.updated);
    } else { showToast('Error: ' + data.error); }
  } catch (e) { showToast('Error: ' + e.message); }
}

async function deleteSource(name) {
  if (!confirm('Remove source "' + name + '"?')) return;
  try {
    const res = await fetch(`${API}/sources/${encodeURIComponent(name)}`, { method: 'DELETE' });
    const data = await res.json();
    if (data.ok) {
      renderSourcesPage();
    } else { showToast('Error: ' + data.error); }
  } catch (e) { showToast('Error: ' + e.message); }
}

// ── Dock Event Setup ─────────────────────────────────────────────────────────

function setupDockEvents() {
  document.getElementById('dock-toggle').addEventListener('click', () => dockVisible ? closeDock() : openDock());
  document.getElementById('dock-close').addEventListener('click', closeDock);
  document.getElementById('dock-search').addEventListener('input', renderDockGrid);
  document.getElementById('dock-filter').addEventListener('change', renderDockGrid);
}

// ── Init ─────────────────────────────────────────────────────────────────────

(async function init() {
  await loadDockPrompts();
  detectActiveProvider();
  setupDockEvents();
  // Re-detect every 60s
  setInterval(detectActiveProvider, 60000);
  render();
})();
