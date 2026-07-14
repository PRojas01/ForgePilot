/* ForgePilot Extension Popup — Core logic */
(function() {
  const DEFAULT_SERVER = 'http://localhost:3000';
  let serverUrl = DEFAULT_SERVER;
  let selectedProvider = 'chatgpt';
  let allPrompts = [];
  let recentPrompts = [];

  // DOM refs
  const els = {
    status: document.getElementById('status'),
    serverUrl: document.getElementById('server-url'),
    btnTest: document.getElementById('btn-test'),
    search: document.getElementById('search'),
    promptsList: document.getElementById('prompts-list'),
    recentSection: document.getElementById('recent-section'),
    recentList: document.getElementById('recent-list'),
    loading: document.getElementById('loading'),
    toast: document.getElementById('toast'),
  };

  // Init
  async function init() {
    await loadConfig();
    setupEventListeners();
    await testConnection();
    await loadPrompts();
    loadRecent();
  }

  // Config
  async function loadConfig() {
    return new Promise(resolve => {
      chrome.storage.local.get(['serverUrl', 'selectedProvider', 'recentPrompts'], data => {
        serverUrl = data.serverUrl || DEFAULT_SERVER;
        selectedProvider = data.selectedProvider || 'chatgpt';
        recentPrompts = data.recentPrompts || [];
        els.serverUrl.value = serverUrl;
        updateProviderUI();
        resolve();
      });
    });
  }

  function saveConfig() {
    chrome.storage.local.set({ serverUrl, selectedProvider, recentPrompts });
  }

  // Connection test
  async function testConnection() {
    setStatus('checking');
    try {
      const r = await fetch(`${serverUrl}/api/prompts`, { signal: AbortSignal.timeout(5000) });
      if (r.ok) {
        setStatus('connected');
        return true;
      }
    } catch {}
    setStatus('disconnected');
    return false;
  }

  function setStatus(state) {
    const dot = els.status.querySelector('.status-dot');
    const text = els.status.querySelector('.status-text');
    dot.className = 'status-dot ' + state;
    text.textContent = state === 'connected' ? 'Connected' : state === 'checking' ? 'Checking...' : 'Disconnected';
  }

  // Load prompts
  async function loadPrompts() {
    els.loading.style.display = 'flex';
    try {
      const r = await fetch(`${serverUrl}/api/prompts`);
      const data = await r.json();
      allPrompts = data.prompts || data || [];
      renderPrompts(allPrompts);
    } catch (e) {
      els.promptsList.innerHTML = '<div class="empty">Could not load prompts. Check server connection.</div>';
    }
    els.loading.style.display = 'none';
  }

  function renderPrompts(prompts) {
    if (prompts.length === 0) {
      els.promptsList.innerHTML = '<div class="empty">No prompts found</div>';
      return;
    }
    els.promptsList.innerHTML = prompts.slice(0, 20).map(p => `
      <div class="prompt-card" data-id="${p.id}">
        <div class="prompt-card-header">
          <span class="prompt-icon">${p.icon || '📋'}</span>
          <div class="prompt-info">
            <div class="prompt-title">${escapeHTML(p.title)}</div>
            <div class="prompt-meta">
              <span class="phase-badge phase-${(p.sdlc_phase || 'general').toLowerCase()}">${p.sdlc_phase || 'General'}</span>
              <span class="prompt-role">${escapeHTML(p.role || '')}</span>
            </div>
          </div>
        </div>
        <div class="prompt-actions">
          <button class="btn btn-sm btn-primary btn-inject" data-id="${p.id}" title="Inject to ${selectedProvider}">
            🚀 Inject
          </button>
        </div>
      </div>
    `).join('');

    // Bind inject buttons
    els.promptsList.querySelectorAll('.btn-inject').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const id = btn.dataset.id;
        const prompt = allPrompts.find(p => p.id === id);
        if (prompt) await injectPrompt(prompt);
      });
    });
  }

  // Inject prompt
  async function injectPrompt(prompt) {
    const text = prompt.template || prompt.content || '';
    if (!text) { showToast('⚠️ Prompt is empty'); return; }

    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab) { showToast('⚠️ No active tab'); return; }

      // Send to content script
      chrome.tabs.sendMessage(tab.id, {
        action: 'inject',
        text: text,
        title: prompt.title,
        provider: selectedProvider
      }, response => {
        if (response?.success) {
          showToast(`✅ Injected: ${prompt.title}`);
          addToRecent(prompt);
          // Log injection
          fetch(`${serverUrl}/api/extension/inject`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ promptId: prompt.id, provider: selectedProvider, success: true })
          }).catch(() => {});
        } else {
          showToast(`❌ ${response?.error || 'Injection failed'}`);
        }
      });
    } catch (e) {
      showToast(`❌ Error: ${e.message}`);
    }
  }

  // Recent
  function addToRecent(prompt) {
    recentPrompts = recentPrompts.filter(r => r.id !== prompt.id);
    recentPrompts.unshift({ id: prompt.id, title: prompt.title, icon: prompt.icon, timestamp: Date.now() });
    recentPrompts = recentPrompts.slice(0, 10);
    saveConfig();
    loadRecent();
  }

  function loadRecent() {
    if (recentPrompts.length === 0) {
      els.recentSection.style.display = 'none';
      return;
    }
    els.recentSection.style.display = 'block';
    els.recentList.innerHTML = recentPrompts.map(r => `
      <div class="recent-item" data-id="${r.id}">
        <span class="recent-icon">${r.icon || '📋'}</span>
        <span class="recent-title">${escapeHTML(r.title)}</span>
        <button class="btn btn-xs btn-primary btn-inject-recent" data-id="${r.id}">🚀</button>
      </div>
    `).join('');

    els.recentList.querySelectorAll('.btn-inject-recent').forEach(btn => {
      btn.addEventListener('click', async () => {
        const prompt = allPrompts.find(p => p.id === btn.dataset.id);
        if (prompt) await injectPrompt(prompt);
      });
    });
  }

  // Provider toggle
  function updateProviderUI() {
    document.querySelectorAll('.provider-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.provider === selectedProvider);
    });
  }

  // Event listeners
  function setupEventListeners() {
    // Server URL
    els.serverUrl.addEventListener('change', () => {
      serverUrl = els.serverUrl.value.replace(/\/+$/, '');
      saveConfig();
      testConnection();
    });

    // Test button
    els.btnTest.addEventListener('click', () => {
      serverUrl = els.serverUrl.value.replace(/\/+$/, '');
      saveConfig();
      testConnection().then(ok => {
        if (ok) showToast('✅ Connected!');
        else showToast('❌ Cannot connect to server');
      });
    });

    // Provider toggle
    document.querySelectorAll('.provider-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        selectedProvider = btn.dataset.provider;
        updateProviderUI();
        saveConfig();
      });
    });

    // Search
    els.search.addEventListener('input', () => {
      const q = els.search.value.toLowerCase();
      if (!q) { renderPrompts(allPrompts); return; }
      const filtered = allPrompts.filter(p =>
        (p.title || '').toLowerCase().includes(q) ||
        (p.description || '').toLowerCase().includes(q) ||
        (p.role || '').toLowerCase().includes(q)
      );
      renderPrompts(filtered);
    });

    // Refresh
    document.getElementById('btn-refresh').addEventListener('click', loadPrompts);

    // Clear recent
    document.getElementById('btn-clear-recent').addEventListener('click', () => {
      recentPrompts = [];
      saveConfig();
      loadRecent();
    });
  }

  // Toast
  function showToast(msg) {
    els.toast.textContent = msg;
    els.toast.classList.add('show');
    setTimeout(() => els.toast.classList.remove('show'), 3000);
  }

  // Helpers
  function escapeHTML(str) {
    return (str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  document.addEventListener('DOMContentLoaded', init);
})();
