/* ForgePilot Install Wizard — Web-based installation without terminal */
(function() {
  const WIZARD_KEY = 'forgepilot_install_wizard_done';

  function isCompleted() {
    return localStorage.getItem(WIZARD_KEY) === 'done';
  }

  function detectOS() {
    const ua = navigator.userAgent.toLowerCase();
    if (ua.includes('win')) return 'windows';
    if (ua.includes('mac')) return 'macos';
    return 'linux';
  }

  function getCommands(os) {
    const cmds = {
      linux: [
        { step: 'Install Node.js', cmd: 'curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash - && sudo apt-get install -y nodejs', desc: 'Installs Node.js 20 LTS' },
        { step: 'Install ForgePilot', cmd: 'npm install -g forgepilot', desc: 'Installs the ForgePilot CLI globally' },
        { step: 'Verify Installation', cmd: 'forgepilot --version', desc: 'Should print the version number' }
      ],
      macos: [
        { step: 'Install Node.js', cmd: 'brew install node@20', desc: 'Using Homebrew (install brew first if needed)' },
        { step: 'Install ForgePilot', cmd: 'npm install -g forgepilot', desc: 'Installs the ForgePilot CLI globally' },
        { step: 'Verify Installation', cmd: 'forgepilot --version', desc: 'Should print the version number' }
      ],
      windows: [
        { step: 'Install Node.js', cmd: 'winget install OpenJS.NodeJS.LTS', desc: 'Using Windows Package Manager' },
        { step: 'Install ForgePilot', cmd: 'npm install -g forgepilot', desc: 'Open PowerShell as Admin first' },
        { step: 'Verify Installation', cmd: 'forgepilot --version', desc: 'Should print the version number' }
      ]
    };
    return cmds[os] || cmds.linux;
  }

  async function checkPrerequisites() {
    try {
      const r = await fetch('/api/install/check');
      return await r.json();
    } catch {
      return { node: false, npm: false, forgepilot: false };
    }
  }

  function render(overlay, step, status) {
    const os = detectOS();
    const commands = getCommands(os);
    const content = overlay.querySelector('.wiz-content');
    const indicator = overlay.querySelector('.wiz-indicator');
    const prevBtn = overlay.querySelector('.wiz-prev');
    const nextBtn = overlay.querySelector('.wiz-next');

    if (step === 0) {
      content.innerHTML = `
        <div style="text-align:center;margin-bottom:1.5rem">
          <div style="font-size:3rem;margin-bottom:.5rem">🧙</div>
          <p style="color:#94a3b8;font-size:.9rem">Let's get ForgePilot running on your machine. This wizard will guide you through each step.</p>
        </div>
        <div style="background:#0f172a;border-radius:8px;padding:1rem;margin-bottom:1rem;border:1px solid rgba(255,255,255,.1)">
          <div style="font-size:.8rem;color:#64748b;margin-bottom:.5rem">Detected OS:</div>
          <div style="font-weight:600;font-size:1rem">${os === 'windows' ? '🪟 Windows' : os === 'macos' ? '🍎 macOS' : '🐧 Linux'}</div>
        </div>
        <div style="display:grid;gap:.5rem">
          ${commands.map((c, i) => `
            <div style="display:flex;align-items:center;gap:.75rem;padding:.6rem;border-radius:6px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.06)">
              <div style="width:24px;height:24px;border-radius:50%;background:${status[i] ? '#16a34a' : 'rgba(255,255,255,.1)'};display:flex;align-items:center;justify-content:center;font-size:.7rem;flex-shrink:0">
                ${status[i] ? '✓' : i + 1}
              </div>
              <div style="flex:1">
                <div style="font-weight:600;font-size:.85rem">${c.step}</div>
                <div style="font-size:.75rem;color:#64748b">${c.desc}</div>
              </div>
            </div>
          `).join('')}
        </div>
      `;
      prevBtn.style.display = 'none';
      nextBtn.textContent = 'Start Setup →';
    } else if (step <= commands.length) {
      const cmd = commands[step - 1];
      content.innerHTML = `
        <div style="text-align:center;margin-bottom:1rem">
          <div style="font-size:1.5rem;margin-bottom:.25rem">Step ${step}/${commands.length}</div>
          <h3 style="margin:0;font-size:1.1rem">${cmd.step}</h3>
        </div>
        <div style="background:#0f172a;border-radius:8px;padding:1rem;margin-bottom:1rem;border:1px solid rgba(255,255,255,.1)">
          <div style="font-size:.75rem;color:#64748b;margin-bottom:.5rem">Run this command:</div>
          <div style="display:flex;align-items:center;gap:.5rem">
            <code style="flex:1;font-size:.85rem;color:#a5f3fc;word-break:break-all;background:rgba(0,0,0,.3);padding:.5rem;border-radius:4px">$ ${cmd.cmd}</code>
            <button class="wiz-copy-btn" style="padding:.5rem;border-radius:6px;background:rgba(99,102,241,.2);border:1px solid rgba(99,102,241,.3);color:#a5b4fc;cursor:pointer;white-space:nowrap;font-size:.8rem">📋 Copy</button>
          </div>
        </div>
        <p style="font-size:.8rem;color:#64748b;text-align:center">${cmd.desc}</p>
        <div style="margin-top:1rem;display:flex;gap:.5rem">
          <button class="wiz-check-btn" style="flex:1;padding:.6rem;border-radius:8px;background:rgba(16,185,129,.15);border:1px solid rgba(16,185,129,.3);color:#6ee7b7;cursor:pointer;font-weight:600;font-size:.85rem">✓ I've run this</button>
        </div>
      `;
      prevBtn.style.display = 'block';
      nextBtn.textContent = step === commands.length ? 'Finish 🎉' : 'Next →';

      // Bind copy button
      content.querySelector('.wiz-copy-btn').addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(cmd.cmd);
          content.querySelector('.wiz-copy-btn').textContent = '✅ Copied!';
          setTimeout(() => {
            content.querySelector('.wiz-copy-btn').textContent = '📋 Copy';
          }, 2000);
        } catch {}
      });

      // Bind check button
      content.querySelector('.wiz-check-btn').addEventListener('click', async () => {
        status[step - 1] = true;
        const btn = content.querySelector('.wiz-check-btn');
        btn.textContent = '✅ Done!';
        btn.style.background = 'rgba(16,185,129,.3)';
        // Re-render to update indicators
        render(overlay, step, status);
      });
    } else {
      content.innerHTML = `
        <div style="text-align:center">
          <div style="font-size:4rem;margin-bottom:1rem">🎉</div>
          <h3 style="margin-bottom:.5rem">You're All Set!</h3>
          <p style="color:#94a3b8;font-size:.9rem;margin-bottom:1.5rem">ForgePilot is installed. You can now browse components and deploy prompts.</p>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:.75rem;text-align:left">
            <button class="wiz-action-btn" data-action="catalog" style="padding:.75rem;border-radius:8px;background:rgba(99,102,241,.15);border:1px solid rgba(99,102,241,.3);color:#a5b4fc;cursor:pointer;text-align:left">
              <div style="font-size:1.2rem;margin-bottom:.25rem">📦</div>
              <div style="font-weight:600;font-size:.85rem">Browse Components</div>
              <div style="font-size:.7rem;color:#94a3b8">Explore 37+ ready-to-use tools</div>
            </button>
            <button class="wiz-action-btn" data-action="dock" style="padding:.75rem;border-radius:8px;background:rgba(16,185,129,.15);border:1px solid rgba(16,185,129,.3);color:#6ee7b7;cursor:pointer;text-align:left">
              <div style="font-size:1.2rem;margin-bottom:.25rem">📋</div>
              <div style="font-weight:600;font-size:.85rem">Open Prompt Dock</div>
              <div style="font-size:.7rem;color:#94a3b8">Ready-to-use AI prompts</div>
            </button>
          </div>
        </div>
      `;
      prevBtn.style.display = 'block';
      nextBtn.style.display = 'none';

      content.querySelectorAll('.wiz-action-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const action = btn.dataset.action;
          overlay.remove();
          if (action === 'catalog') window.location.href = '/catalog';
          if (action === 'dock' && window.ForgeOnboarding) window.ForgeOnboarding.show();
        });
      });
    }

    indicator.innerHTML = Array(commands.length + 1).fill(0).map((_, i) =>
      `<div style="width:8px;height:8px;border-radius:50%;background:${i === step ? '#6366f1' : i < step || status[i] ? '#16a34a' : 'rgba(255,255,255,.2)'};transition:all .2s"></div>`
    ).join('');
  }

  async function show() {
    const overlay = document.createElement('div');
    overlay.id = 'install-wizard-overlay';
    overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.85);z-index:9998;display:flex;align-items:center;justify-content:center;backdrop-filter:blur(4px)';
    overlay.innerHTML = `
      <div style="background:#1e293b;border-radius:16px;padding:2rem;width:90%;max-width:520px;border:1px solid rgba(255,255,255,.1);box-shadow:0 25px 50px rgba(0,0,0,.5)">
        <div class="wiz-title" style="font-size:1.3rem;font-weight:700;margin-bottom:1rem;text-align:center">Setup Wizard</div>
        <div class="wiz-content" style="min-height:280px"></div>
        <div class="wiz-indicator" style="display:flex;justify-content:center;gap:6px;margin:1.25rem 0"></div>
        <div style="display:flex;gap:.75rem;justify-content:space-between">
          <button class="wiz-prev btn btn-outline" style="visibility:hidden">← Back</button>
          <button class="wiz-next btn btn-primary">Next →</button>
        </div>
      </div>
    `;
    document.body.appendChild(overlay);

    let step = 0;
    const status = [false, false, false];

    // Check current status
    const check = await checkPrerequisites();
    if (check.node) status[0] = true;
    if (check.npm) status[1] = true;
    if (check.forgepilot) status[2] = true;

    render(overlay, step, status);

    overlay.querySelector('.wiz-prev').addEventListener('click', () => {
      if (step > 0) { step--; render(overlay, step, status); }
    });
    overlay.querySelector('.wiz-next').addEventListener('click', () => {
      const commands = getCommands(detectOS());
      if (step <= commands.length) {
        step++;
        render(overlay, step, status);
      } else {
        localStorage.setItem(WIZARD_KEY, 'done');
        overlay.remove();
      }
    });
    overlay.addEventListener('click', e => {
      if (e.target === overlay) { overlay.remove(); }
    });
  }

  window.ForgeInstallWizard = { show, isCompleted };
})();
