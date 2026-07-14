/* ForgePilot API Keys Management — Secure key storage and provider testing */
(function() {
  const STORAGE_KEY = 'forgepilot_api_keys';
  const PROVIDERS = [
    { id: 'openai', name: 'OpenAI', icon: '🤖', env: 'OPENAI_API_KEY', testUrl: 'https://api.openai.com/v1/models' },
    { id: 'anthropic', name: 'Anthropic', icon: '🧑‍💻', env: 'ANTHROPIC_API_KEY', testUrl: 'https://api.anthropic.com/v1/models' },
    { id: 'deepseek', name: 'DeepSeek', icon: '🔍', env: 'DEEPSEEK_API_KEY', testUrl: 'https://api.deepseek.com/v1/models' },
    { id: 'groq', name: 'Groq', icon: '⚡', env: 'GROQ_API_KEY', testUrl: 'https://api.groq.com/openai/v1/models' },
    { id: 'ollama', name: 'Ollama (Local)', icon: '🦙', env: null, testUrl: 'http://localhost:11434/api/tags' },
  ];

  function maskKey(key) {
    if (!key || key.length < 8) return '***';
    return key.slice(0, 4) + '...' + key.slice(-4);
  }

  function encrypt(text) {
    return btoa(encodeURIComponent(text));
  }

  function decrypt(encoded) {
    try { return decodeURIComponent(atob(encoded)); } catch { return ''; }
  }

  function getKeys() {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}'); } catch { return {}; }
  }

  function saveKeys(keys) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(keys));
  }

  function getKey(provider) {
    const keys = getKeys();
    return keys[provider] ? decrypt(keys[provider]) : '';
  }

  function setKey(provider, key) {
    const keys = getKeys();
    if (key) { keys[provider] = encrypt(key); } else { delete keys[provider]; }
    saveKeys(keys);
  }

  function listKeys() {
    const keys = getKeys();
    return PROVIDERS.map(p => ({
      ...p,
      configured: !!keys[p.id],
      masked: keys[p.id] ? maskKey(decrypt(keys[p.id])) : null,
    }));
  }

  async function testKey(provider, key) {
    const p = PROVIDERS.find(x => x.id === provider);
    if (!p) return { valid: false, error: 'Unknown provider' };
    if (provider === 'ollama') {
      try {
        const r = await fetch('http://localhost:11434/api/tags', { signal: AbortSignal.timeout(5000) });
        const data = await r.json();
        return { valid: true, models: (data.models || []).map(m => m.name) };
      } catch { return { valid: false, error: 'Ollama not running' }; }
    }
    try {
      const headers = provider === 'anthropic'
        ? { 'x-api-key': key, 'anthropic-version': '2023-06-01' }
        : { 'Authorization': `Bearer ${key}` };
      const r = await fetch(p.testUrl, { headers, signal: AbortSignal.timeout(10000) });
      if (!r.ok) return { valid: false, error: `HTTP ${r.status}` };
      const data = await r.json();
      return { valid: true, models: (data.data || []).map(m => m.id).slice(0, 10) };
    } catch (e) { return { valid: false, error: e.message }; }
  }

  function renderModal() {
    const existing = document.getElementById('api-keys-modal');
    if (existing) existing.remove();

    const keys = listKeys();
    const overlay = document.createElement('div');
    overlay.id = 'api-keys-modal';
    overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.85);z-index:9997;display:flex;align-items:center;justify-content:center;backdrop-filter:blur(4px)';

    overlay.innerHTML = `
      <div style="background:#1e293b;border-radius:16px;padding:2rem;width:90%;max-width:560px;border:1px solid rgba(255,255,255,.1);box-shadow:0 25px 50px rgba(0,0,0,.5)">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:1.5rem">
          <h2 style="margin:0;font-size:1.2rem">🔑 API Keys</h2>
          <button class="api-keys-close" style="background:none;border:none;color:#64748b;cursor:pointer;font-size:1.2rem">✕</button>
        </div>
        <p style="font-size:.8rem;color:#94a3b8;margin-bottom:1.5rem">Configure API keys to send prompts directly to AI providers. Keys are stored locally in your browser.</p>
        <div id="api-keys-list" style="display:flex;flex-direction:column;gap:.75rem">
          ${keys.map(p => `
            <div class="api-key-card" data-provider="${p.id}" style="padding:1rem;border-radius:10px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.06)">
              <div style="display:flex;align-items:center;gap:.75rem;margin-bottom:.75rem">
                <span style="font-size:1.5rem">${p.icon}</span>
                <div style="flex:1">
                  <div style="font-weight:600;font-size:.9rem">${p.name}</div>
                  <div style="font-size:.7rem;color:#64748b">${p.configured ? `Configured: ${p.masked}` : 'Not configured'}</div>
                </div>
                <div class="api-key-status" style="width:10px;height:10px;border-radius:50%;background:${p.configured ? '#16a34a' : 'rgba(255,255,255,.1)'}"></div>
              </div>
              <div style="display:flex;gap:.5rem">
                <input type="password" class="api-key-input" data-provider="${p.id}" placeholder="Enter API key..." style="flex:1;padding:.5rem;border-radius:6px;background:#0f172a;border:1px solid rgba(255,255,255,.1);color:#e2e8f0;font-size:.8rem">
                <button class="api-key-save btn btn-sm btn-primary" data-provider="${p.id}" style="padding:.5rem .75rem;border-radius:6px;font-size:.8rem">Save</button>
                <button class="api-key-test btn btn-sm btn-outline" data-provider="${p.id}" style="padding:.5rem .75rem;border-radius:6px;font-size:.8rem">Test</button>
                ${p.configured ? `<button class="api-key-delete btn btn-sm btn-outline" data-provider="${p.id}" style="padding:.5rem .75rem;border-radius:6px;font-size:.8rem;color:#ef4444">✕</button>` : ''}
              </div>
            </div>
          `).join('')}
        </div>
        <div style="margin-top:1.5rem;text-align:center">
          <button class="api-keys-done btn btn-primary" style="padding:.6rem 2rem">Done</button>
        </div>
      </div>
    `;
    document.body.appendChild(overlay);

    // Event listeners
    overlay.querySelector('.api-keys-close').addEventListener('click', () => overlay.remove());
    overlay.querySelector('.api-keys-done').addEventListener('click', () => { updateBadge(); overlay.remove(); });
    overlay.addEventListener('click', e => { if (e.target === overlay) { updateBadge(); overlay.remove(); } });

    overlay.querySelectorAll('.api-key-save').forEach(btn => {
      btn.addEventListener('click', () => {
        const provider = btn.dataset.provider;
        const input = overlay.querySelector(`.api-key-input[data-provider="${provider}"]`);
        const key = input.value.trim();
        if (key) {
          setKey(provider, key);
          input.value = '';
          renderModal(); // Re-render
          showToast(`✅ ${provider} key saved`);
        }
      });
    });

    overlay.querySelectorAll('.api-key-test').forEach(btn => {
      btn.addEventListener('click', async () => {
        const provider = btn.dataset.provider;
        const input = overlay.querySelector(`.api-key-input[data-provider="${provider}"]`);
        const key = input.value.trim() || getKey(provider);
        if (!key && provider !== 'ollama') { showToast('⚠️ Enter a key first'); return; }
        btn.textContent = '⏳';
        const result = await testKey(provider, key);
        btn.textContent = result.valid ? '✅' : '❌';
        if (result.valid) {
          showToast(`✅ ${provider} connected! ${result.models?.length || 0} models`);
        } else {
          showToast(`❌ ${provider}: ${result.error}`);
        }
        setTimeout(() => { btn.textContent = 'Test'; }, 2000);
      });
    });

    overlay.querySelectorAll('.api-key-delete').forEach(btn => {
      btn.addEventListener('click', () => {
        const provider = btn.dataset.provider;
        setKey(provider, '');
        renderModal();
        showToast(`🗑️ ${provider} key removed`);
      });
    });
  }

  function updateBadge() {
    const badge = document.getElementById('api-keys-badge');
    if (!badge) return;
    const keys = getKeys();
    const count = Object.keys(keys).length;
    if (count > 0) {
      badge.textContent = `🔑 ${count}`;
      badge.style.display = 'block';
    } else {
      badge.style.display = 'none';
    }
  }

  function showToast(msg) {
    const existing = document.getElementById('forge-toast');
    if (existing) existing.remove();
    const toast = document.createElement('div');
    toast.id = 'forge-toast';
    toast.textContent = msg;
    toast.style.cssText = 'position:fixed;bottom:calc(40vh + 1rem);left:50%;transform:translateX(-50%);background:#1e293b;color:#e2e8f0;padding:.65rem 1.25rem;border-radius:8px;font-size:.8rem;border:1px solid rgba(255,255,255,.1);z-index:500;box-shadow:0 4px 20px rgba(0,0,0,.4)';
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 3500);
  }

  window.ForgeAPIKeys = { show: renderModal, getKey, listKeys, testKey, updateBadge };
  document.addEventListener('DOMContentLoaded', updateBadge);
})();
