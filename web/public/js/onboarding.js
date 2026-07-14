/* ForgePilot Onboarding — 3-step overlay for first-time visitors */
(function() {
  const ONBOARDING_KEY = 'forgepilot_onboarded';
  const steps = [
    {
      title: 'Welcome to ForgePilot',
      icon: '🏭',
      content: `
        <p style="font-size:1rem;margin-bottom:1rem">ForgePilot brings AI-powered automation to industrial processes — <strong>no coding required</strong>.</p>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:.75rem;margin-top:1rem">
          <div style="padding:.75rem;border-radius:8px;background:rgba(99,102,241,.1);border:1px solid rgba(99,102,241,.2)">
            <div style="font-size:1.5rem;margin-bottom:.25rem">📋</div>
            <div style="font-weight:600;font-size:.85rem">Prompt Dock</div>
            <div style="font-size:.75rem;color:#94a3b8">Ready-to-use prompts for any AI</div>
          </div>
          <div style="padding:.75rem;border-radius:8px;background:rgba(16,185,129,.1);border:1px solid rgba(16,185,129,.2)">
            <div style="font-size:1.5rem;margin-bottom:.25rem">🔌</div>
            <div style="font-weight:600;font-size:.85rem">MCP Integrations</div>
            <div style="font-size:.75rem;color:#94a3b8">Connect to PLCs, sensors, databases</div>
          </div>
          <div style="padding:.75rem;border-radius:8px;background:rgba(245,158,11,.1);border:1px solid rgba(245,158,11,.2)">
            <div style="font-size:1.5rem;margin-bottom:.25rem">🤖</div>
            <div style="font-weight:600;font-size:.85rem">7 AI Agents</div>
            <div style="font-size:.75rem;color:#94a3b8">Specialized for industrial tasks</div>
          </div>
          <div style="padding:.75rem;border-radius:8px;background:rgba(239,68,68,.1);border:1px solid rgba(239,68,68,.2)">
            <div style="font-size:1.5rem;margin-bottom:.25rem">🔄</div>
            <div style="font-weight:600;font-size:.85rem">Autonomous Loops</div>
            <div style="font-size:.75rem;color:#94a3b8">Continuous improvement workflows</div>
          </div>
        </div>
      `
    },
    {
      title: 'Select Your AI Provider',
      icon: '🤖',
      content: `
        <p style="font-size:.9rem;margin-bottom:1rem">Which AI assistant do you use? We'll tailor prompts for it.</p>
        <div id="onboarding-providers" style="display:grid;grid-template-columns:1fr 1fr;gap:.5rem">
          <button class="onb-provider-btn" data-provider="claude" style="display:flex;align-items:center;gap:.5rem;padding:.75rem;border-radius:8px;background:rgba(255,255,255,.03);border:2px solid rgba(255,255,255,.1);cursor:pointer;text-align:left;transition:all .15s">
            <span style="font-size:1.5rem">🧑‍💻</span>
            <div><div style="font-weight:600;font-size:.85rem">Claude</div><div style="font-size:.7rem;color:#94a3b8">Anthropic</div></div>
          </button>
          <button class="onb-provider-btn" data-provider="chatgpt" style="display:flex;align-items:center;gap:.5rem;padding:.75rem;border-radius:8px;background:rgba(255,255,255,.03);border:2px solid rgba(255,255,255,.1);cursor:pointer;text-align:left;transition:all .15s">
            <span style="font-size:1.5rem">🤖</span>
            <div><div style="font-weight:600;font-size:.85rem">ChatGPT</div><div style="font-size:.7rem;color:#94a3b8">OpenAI</div></div>
          </button>
          <button class="onb-provider-btn" data-provider="copilot" style="display:flex;align-items:center;gap:.5rem;padding:.75rem;border-radius:8px;background:rgba(255,255,255,.03);border:2px solid rgba(255,255,255,.1);cursor:pointer;text-align:left;transition:all .15s">
            <span style="font-size:1.5rem">🚀</span>
            <div><div style="font-weight:600;font-size:.85rem">GitHub Copilot</div><div style="font-size:.7rem;color:#94a3b8">VS Code</div></div>
          </button>
          <button class="onb-provider-btn" data-provider="ollama" style="display:flex;align-items:center;gap:.5rem;padding:.75rem;border-radius:8px;background:rgba(255,255,255,.03);border:2px solid rgba(255,255,255,.1);cursor:pointer;text-align:left;transition:all .15s">
            <span style="font-size:1.5rem">🦙</span>
            <div><div style="font-weight:600;font-size:.85rem">Ollama</div><div style="font-size:.7rem;color:#94a3b8">Local models</div></div>
          </button>
          <button class="onb-provider-btn" data-provider="opencode" style="display:flex;align-items:center;gap:.5rem;padding:.75rem;border-radius:8px;background:rgba(255,255,255,.03);border:2px solid rgba(255,255,255,.1);cursor:pointer;text-align:left;transition:all .15s">
            <span style="font-size:1.5rem">🔍</span>
            <div><div style="font-weight:600;font-size:.85rem">OpenCode</div><div style="font-size:.7rem;color:#94a3b8">CLI agent</div></div>
          </button>
          <button class="onb-provider-btn" data-provider="any" style="display:flex;align-items:center;gap:.5rem;padding:.75rem;border-radius:8px;background:rgba(255,255,255,.03);border:2px solid rgba(255,255,255,.1);cursor:pointer;text-align:left;transition:all .15s">
            <span style="font-size:1.5rem">✨</span>
            <div><div style="font-weight:600;font-size:.85rem">Other / Not sure</div><div style="font-size:.7rem;color:#94a3b8">Universal prompts</div></div>
          </button>
        </div>
      `
    },
    {
      title: 'Explore the Dock',
      icon: '📋',
      content: `
        <p style="font-size:.9rem;margin-bottom:1rem">The <strong>Prompt Dock</strong> is your command center — ready-to-use prompts at the bottom of every page.</p>
        <div style="position:relative;background:#0f172a;border-radius:8px;padding:1rem;margin:1rem 0;border:1px solid rgba(255,255,255,.1)">
          <div style="display:flex;align-items:center;gap:.5rem;margin-bottom:.75rem">
            <span style="font-size:1.2rem">📋</span>
            <span style="font-weight:600;font-size:.85rem">Prompt Dock</span>
            <span style="font-size:.7rem;color:#94a3b8;margin-left:auto">← Click here to open</span>
          </div>
          <div style="display:flex;gap:.5rem;flex-wrap:wrap">
            <div style="padding:.4rem .7rem;border-radius:6px;background:rgba(99,102,241,.15);font-size:.75rem;border:1px solid rgba(99,102,241,.3)">🏗️ Requirements</div>
            <div style="padding:.4rem .7rem;border-radius:6px;background:rgba(16,185,129,.15);font-size:.75rem;border:1px solid rgba(16,185,129,.3)">🔧 Build</div>
            <div style="padding:.4rem .7rem;border-radius:6px;background:rgba(245,158,11,.15);font-size:.75rem;border:1px solid rgba(245,158,11,.3)">🚀 Deploy</div>
            <div style="padding:.4rem .7rem;border-radius:6px;background:rgba(239,68,68,.15);font-size:.75rem;border:1px solid rgba(239,68,68,.3)">🐛 Debug</div>
          </div>
        </div>
        <div style="font-size:.85rem;color:#94a3b8;margin-top:.75rem">
          <strong>How it works:</strong>
          <ol style="margin:.5rem 0 0 1.25rem;padding:0;line-height:1.6">
            <li>Open the dock (click 📋 at bottom)</li>
            <li>Browse or search for a prompt</li>
            <li>Click to preview, then "Deploy" to copy formatted for your AI</li>
          </ol>
        </div>
      `
    }
  ];

  let currentStep = 0;
  let selectedProvider = null;

  function isCompleted() {
    return localStorage.getItem(ONBOARDING_KEY) === 'done';
  }

  function complete() {
    localStorage.setItem(ONBOARDING_KEY, 'done');
    if (selectedProvider) {
      localStorage.setItem('forgepilot_preferred_provider', selectedProvider);
    }
  }

  function renderStep() {
    const step = steps[currentStep];
    const overlay = document.getElementById('onboarding-overlay');
    if (!overlay) return;

    const contentEl = overlay.querySelector('.onb-content');
    const indicator = overlay.querySelector('.onb-indicator');
    const prevBtn = overlay.querySelector('.onb-prev');
    const nextBtn = overlay.querySelector('.onb-next');

    overlay.querySelector('.onb-title').innerHTML = `${step.icon} ${step.title}`;
    contentEl.innerHTML = step.content;
    indicator.innerHTML = steps.map((_, i) =>
      `<div style="width:8px;height:8px;border-radius:50%;background:${i === currentStep ? '#6366f1' : 'rgba(255,255,255,.2)'};transition:background .2s"></div>`
    ).join('');

    prevBtn.style.display = currentStep === 0 ? 'none' : 'block';
    nextBtn.textContent = currentStep === steps.length - 1 ? "Let's Go! 🚀" : 'Next →';

    // Bind provider buttons on step 2
    if (currentStep === 1) {
      setTimeout(() => {
        document.querySelectorAll('.onb-provider-btn').forEach(btn => {
          btn.addEventListener('click', () => {
            document.querySelectorAll('.onb-provider-btn').forEach(b => {
              b.style.borderColor = 'rgba(255,255,255,.1)';
              b.style.background = 'rgba(255,255,255,.03)';
            });
            btn.style.borderColor = '#6366f1';
            btn.style.background = 'rgba(99,102,241,.1)';
            selectedProvider = btn.dataset.provider;
          });
        });
      }, 50);
    }
  }

  function show() {
    const overlay = document.createElement('div');
    overlay.id = 'onboarding-overlay';
    overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.85);z-index:9999;display:flex;align-items:center;justify-content:center;backdrop-filter:blur(4px)';
    overlay.innerHTML = `
      <div style="background:#1e293b;border-radius:16px;padding:2rem;width:90%;max-width:520px;border:1px solid rgba(255,255,255,.1);box-shadow:0 25px 50px rgba(0,0,0,.5)">
        <div class="onb-title" style="font-size:1.3rem;font-weight:700;margin-bottom:1rem;text-align:center"></div>
        <div class="onb-content" style="min-height:200px"></div>
        <div class="onb-indicator" style="display:flex;justify-content:center;gap:6px;margin:1.25rem 0"></div>
        <div style="display:flex;gap:.75rem;justify-content:space-between">
          <button class="onb-prev btn btn-outline" style="visibility:hidden">← Back</button>
          <button class="onb-next btn btn-primary">Next →</button>
        </div>
      </div>
    `;
    document.body.appendChild(overlay);

    overlay.querySelector('.onb-prev').addEventListener('click', () => {
      if (currentStep > 0) { currentStep--; renderStep(); }
    });
    overlay.querySelector('.onb-next').addEventListener('click', () => {
      if (currentStep < steps.length - 1) {
        currentStep++;
        renderStep();
      } else {
        complete();
        overlay.remove();
        currentStep = 0;
      }
    });
    overlay.addEventListener('click', e => {
      if (e.target === overlay) { complete(); overlay.remove(); currentStep = 0; }
    });

    renderStep();
  }

  // Expose globally
  window.ForgeOnboarding = { show, isCompleted };

  // Auto-show on first visit (after small delay)
  document.addEventListener('DOMContentLoaded', () => {
    if (!isCompleted()) {
      setTimeout(show, 800);
    }
  });
})();
