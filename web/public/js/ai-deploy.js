/* ForgePilot AI Deploy — Send prompts directly to AI providers */
(function() {
  const PROVIDERS = {
    openai: { name: 'OpenAI', models: ['gpt-4o', 'gpt-4o-mini', 'gpt-4-turbo', 'gpt-3.5-turbo'] },
    anthropic: { name: 'Anthropic', models: ['claude-sonnet-4-20250514', 'claude-3-5-haiku-20241022', 'claude-3-opus-20240229'] },
    deepseek: { name: 'DeepSeek', models: ['deepseek-chat', 'deepseek-reasoner'] },
    groq: { name: 'Groq', models: ['llama-3.3-70b-versatile', 'mixtral-8x7b-32768'] },
    ollama: { name: 'Ollama', models: [] },
    custom: { name: 'Custom (OpenAI-compat)', models: [] },
  };

  let currentPrompt = null;
  let history = JSON.parse(localStorage.getItem('forgepilot_deploy_history') || '[]');

  function formatPrompt(prompt) {
    const sys = prompt.systemPrompt || prompt.content || '';
    const user = prompt.userMessage || prompt.description || '';
    return { system: sys, user: user };
  }

  async function sendToAI(provider, model, systemPrompt, userMessage) {
    const key = window.ForgeAPIKeys?.getKey(provider);
    if (!key && provider !== 'ollama' && provider !== 'custom') {
      return { success: false, error: 'No API key configured. Click 🔑 to add one.' };
    }

    try {
      const response = await fetch('/api/ai/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider, model, systemPrompt, userMessage, apiKey: key }),
      });
      const data = await response.json();
      if (data.success) {
        history.unshift({ provider, model, systemPrompt: systemPrompt.slice(0, 100), timestamp: Date.now() });
        history = history.slice(0, 20);
        localStorage.setItem('forgepilot_deploy_history', JSON.stringify(history));
      }
      return data;
    } catch (e) {
      return { success: false, error: `Network error: ${e.message}` };
    }
  }

  function renderDeployModal(prompt) {
    currentPrompt = prompt;
    const existing = document.getElementById('ai-deploy-modal');
    if (existing) existing.remove();

    const fmt = formatPrompt(prompt);
    const keys = window.ForgeAPIKeys?.listKeys() || [];
    const configuredProviders = keys.filter(k => k.configured || k.id === 'ollama');

    const overlay = document.createElement('div');
    overlay.id = 'ai-deploy-modal';
    overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.85);z-index:9997;display:flex;align-items:center;justify-content:center;backdrop-filter:blur(4px)';

    overlay.innerHTML = `
      <div style="background:#1e293b;border-radius:16px;padding:2rem;width:90%;max-width:640px;max-height:90vh;overflow-y:auto;border:1px solid rgba(255,255,255,.1);box-shadow:0 25px 50px rgba(0,0,0,.5)">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:1.5rem">
          <h2 style="margin:0;font-size:1.2rem">🚀 Send to AI</h2>
          <button class="deploy-close" style="background:none;border:none;color:#64748b;cursor:pointer;font-size:1.2rem">✕</button>
        </div>

        ${configuredProviders.length === 0 ? `
          <div style="text-align:center;padding:2rem;color:#94a3b8">
            <p>No AI providers configured.</p>
            <button class="deploy-config-keys btn btn-primary" style="margin-top:1rem">Configure API Keys</button>
          </div>
        ` : `
          <div style="margin-bottom:1rem">
            <label style="font-size:.8rem;color:#94a3b8;display:block;margin-bottom:.35rem">Provider</label>
            <select id="deploy-provider" style="width:100%;padding:.5rem;border-radius:6px;background:#0f172a;border:1px solid rgba(255,255,255,.1);color:#e2e8f0;font-size:.85rem">
              ${configuredProviders.map(p => `<option value="${p.id}">${PROVIDERS[p.id]?.name || p.id}</option>`).join('')}
            </select>
          </div>
          <div style="margin-bottom:1rem">
            <label style="font-size:.8rem;color:#94a3b8;display:block;margin-bottom:.35rem">Model</label>
            <select id="deploy-model" style="width:100%;padding:.5rem;border-radius:6px;background:#0f172a;border:1px solid rgba(255,255,255,.1);color:#e2e8f0;font-size:.85rem"></select>
          </div>
          <div style="margin-bottom:1rem">
            <label style="font-size:.8rem;color:#94a3b8;display:block;margin-bottom:.35rem">System Prompt</label>
            <textarea id="deploy-sys" rows="3" style="width:100%;padding:.5rem;border-radius:6px;background:#0f172a;border:1px solid rgba(255,255,255,.1);color:#e2e8f0;font-size:.8rem;font-family:monospace;resize:vertical">${escapeHTML(fmt.system)}</textarea>
          </div>
          <div style="margin-bottom:1rem">
            <label style="font-size:.8rem;color:#94a3b8;display:block;margin-bottom:.35rem">User Message</label>
            <textarea id="deploy-user" rows="3" style="width:100%;padding:.5rem;border-radius:6px;background:#0f172a;border:1px solid rgba(255,255,255,.1);color:#e2e8f0;font-size:.8rem;font-family:monospace;resize:vertical">${escapeHTML(fmt.user)}</textarea>
          </div>
          <div style="display:flex;gap:.5rem;margin-bottom:1.5rem">
            <button class="deploy-send btn btn-primary" style="flex:1;padding:.6rem">🚀 Send</button>
            <button class="deploy-copy btn btn-outline" style="padding:.6rem 1rem">📋 Copy</button>
          </div>
          <div id="deploy-response" style="display:none">
            <label style="font-size:.8rem;color:#94a3b8;display:block;margin-bottom:.35rem">Response</label>
            <div id="deploy-response-content" style="background:#0f172a;border-radius:8px;padding:1rem;font-size:.8rem;color:#e2e8f0;font-family:monospace;white-space:pre-wrap;max-height:300px;overflow-y:auto;border:1px solid rgba(255,255,255,.06)"></div>
            <div id="deploy-response-meta" style="font-size:.7rem;color:#64748b;margin-top:.5rem"></div>
          </div>
        `}
      </div>
    `;
    document.body.appendChild(overlay);

    // Event listeners
    overlay.querySelector('.deploy-close')?.addEventListener('click', () => overlay.remove());
    overlay.addEventListener('click', e => { if (e.target === overlay) overlay.remove(); });
    overlay.querySelector('.deploy-config-keys')?.addEventListener('click', () => {
      overlay.remove();
      window.ForgeAPIKeys?.show();
    });

    const providerSelect = overlay.querySelector('#deploy-provider');
    const modelSelect = overlay.querySelector('#deploy-model');

    if (providerSelect) {
      providerSelect.addEventListener('change', () => {
        const pid = providerSelect.value;
        const models = PROVIDERS[pid]?.models || [];
        modelSelect.innerHTML = models.length > 0
          ? models.map(m => `<option value="${m}">${m}</option>`).join('')
          : '<option value="">Enter model name below</option>';
      });
      providerSelect.dispatchEvent(new Event('change'));
    }

    overlay.querySelector('.deploy-send')?.addEventListener('click', async () => {
      const btn = overlay.querySelector('.deploy-send');
      const provider = providerSelect?.value;
      const model = modelSelect?.value || 'default';
      const sys = overlay.querySelector('#deploy-sys')?.value || '';
      const user = overlay.querySelector('#deploy-user')?.value || '';
      if (!user) { showToast('⚠️ User message required'); return; }
      btn.textContent = '⏳ Sending...';
      btn.disabled = true;
      const result = await sendToAI(provider, model, sys, user);
      btn.textContent = '🚀 Send';
      btn.disabled = false;
      const respDiv = overlay.querySelector('#deploy-response');
      const respContent = overlay.querySelector('#deploy-response-content');
      const respMeta = overlay.querySelector('#deploy-response-meta');
      if (respDiv) respDiv.style.display = 'block';
      if (respContent) respContent.textContent = result.success ? result.response : `Error: ${result.error}`;
      if (respMeta) respMeta.textContent = result.success ? `Model: ${result.model || model} | Tokens: ${result.tokens || '?'}` : '';
    });

    overlay.querySelector('.deploy-copy')?.addEventListener('click', () => {
      const sys = overlay.querySelector('#deploy-sys')?.value || '';
      const user = overlay.querySelector('#deploy-user')?.value || '';
      const text = `System: ${sys}\n\nUser: ${user}`;
      navigator.clipboard.writeText(text).then(() => showToast('📋 Copied!'));
    });
  }

  function escapeHTML(str) {
    return (str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function showToast(msg) {
    const existing = document.getElementById('forge-deploy-toast');
    if (existing) existing.remove();
    const toast = document.createElement('div');
    toast.id = 'forge-deploy-toast';
    toast.textContent = msg;
    toast.style.cssText = 'position:fixed;bottom:1rem;left:50%;transform:translateX(-50%);background:#1e293b;color:#e2e8f0;padding:.65rem 1.25rem;border-radius:8px;font-size:.8rem;border:1px solid rgba(255,255,255,.1);z-index:5000;box-shadow:0 4px 20px rgba(0,0,0,.4)';
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 3500);
  }

  window.ForgeDeploy = { show: renderDeployModal, sendToAI };
})();
