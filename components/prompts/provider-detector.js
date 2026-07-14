const fs = require('fs');
const path = require('path');
const net = require('net');

const DETECTORS_FILE = path.join(__dirname, 'detectors.json');

const DETECTORS = [
  {
    id: 'opencode-cli',
    name: 'opencode',
    label: 'OpenCode CLI',
    test: () => {
      try {
        const pid = process.ppid;
        const cmdline = fs.readFileSync('/proc/' + pid + '/cmdline', 'utf-8');
        if (cmdline.includes('opencode')) return { confidence: 0.9, via: 'process-tree' };
      } catch {}
      try {
        if (process.env.OPENCODE_ENV) return { confidence: 0.8, via: 'env' };
      } catch {}
      return null;
    }
  },
  {
    id: 'opencode-agent',
    name: 'opencode',
    label: 'OpenCode Agent',
    test: () => {
      if (process.env.OPENCODE_API_KEY) return { confidence: 0.7, via: 'api-key' };
      return null;
    }
  },
  {
    id: 'opencode-zen',
    name: 'opencode',
    label: 'OpenCode Zen API',
    test: () => {
      return new Promise((resolve) => {
        const sock = new net.Socket();
        sock.setTimeout(2000);
        sock.on('connect', () => {
          sock.destroy();
          resolve({ confidence: 0.6, via: 'api-zen' });
        });
        sock.on('error', () => resolve(null));
        sock.on('timeout', () => { sock.destroy(); resolve(null); });
        sock.connect(443, 'api.opencode.ai');
      });
    }
  },
  {
    id: 'claude-desktop',
    name: 'claude',
    label: 'Claude Desktop',
    test: () => {
      try {
        const out = require('child_process').execSync('ps aux 2>/dev/null | grep -i "[c]laude" | head -3', { encoding: 'utf-8', timeout: 3000 });
        if (out.length > 0) return { confidence: 0.7, via: 'process' };
      } catch {}
      return null;
    }
  },
  {
    id: 'claude-code',
    name: 'claude',
    label: 'Claude Code CLI',
    test: () => {
      try {
        const pid = process.ppid;
        const cmdline = fs.readFileSync('/proc/' + pid + '/cmdline', 'utf-8');
        if (cmdline.includes('claude')) return { confidence: 0.85, via: 'process-tree' };
      } catch {}
      return null;
    }
  },
  {
    id: 'chatgpt-web',
    name: 'chatgpt',
    label: 'ChatGPT Web',
    test: () => {
      try {
        const out = require('child_process').execSync('ps aux 2>/dev/null | grep -iE "(chrome|firefox|brave|edge).*chatgpt" | head -3', { encoding: 'utf-8', timeout: 3000 });
        if (out.length > 0) return { confidence: 0.5, via: 'browser-tab' };
      } catch {}
      return null;
    }
  },
  {
    id: 'copilot-vscode',
    name: 'copilot',
    label: 'GitHub Copilot (VS Code)',
    test: () => {
      try {
        const out = require('child_process').execSync('ps aux 2>/dev/null | grep -iE "(code|cursor|windsurf).*--extension" | head -3', { encoding: 'utf-8', timeout: 3000 });
        if (out.includes('copilot')) return { confidence: 0.75, via: 'vscode-extension' };
      } catch {}
      try {
        const out = require('child_process').execSync('ps aux 2>/dev/null | grep -i "[c]ode.*serve-web" | head -3', { encoding: 'utf-8', timeout: 3000 });
        if (out.length > 0) return { confidence: 0.4, via: 'vscode-running' };
      } catch {}
      return null;
    }
  },
  {
    id: 'ollama-local',
    name: 'opencode',
    label: 'Ollama (Local)',
    test: () => {
      return new Promise((resolve) => {
        const sock = new net.Socket();
        sock.setTimeout(2000);
        sock.on('connect', () => { sock.destroy(); resolve({ confidence: 0.8, via: 'api-port-11434' }); });
        sock.on('error', () => resolve(null));
        sock.on('timeout', () => { sock.destroy(); resolve(null); });
        sock.connect(11434, '127.0.0.1');
      });
    }
  },
  {
    id: 'llama-server',
    name: 'opencode',
    label: 'llama-server (Local)',
    test: () => {
      return new Promise((resolve) => {
        const sock = new net.Socket();
        sock.setTimeout(2000);
        sock.on('connect', () => { sock.destroy(); resolve({ confidence: 0.7, via: 'api-port-8079' }); });
        sock.on('error', () => resolve(null));
        sock.on('timeout', () => { sock.destroy(); resolve(null); });
        sock.connect(8079, '127.0.0.1');
      });
    }
  },
  {
    id: 'redia-bridge',
    name: 'opencode',
    label: 'RedIA Bridge',
    test: () => {
      return new Promise((resolve) => {
        const sock = new net.Socket();
        sock.setTimeout(2000);
        sock.on('connect', () => { sock.destroy(); resolve({ confidence: 0.85, via: 'api-port-8091' }); });
        sock.on('error', () => resolve(null));
        sock.on('timeout', () => { sock.destroy(); resolve(null); });
        sock.connect(8091, '127.0.0.1');
      });
    }
  },
  {
    id: 'forgepilot-web',
    name: 'forgepilot',
    label: 'ForgePilot Web',
    test: () => {
      if (typeof window !== 'undefined') return { confidence: 0.6, via: 'browser-context' };
      return null;
    }
  }
];

async function detectProvider(skipCache) {
  const cacheFile = DETECTORS_FILE;
  if (!skipCache) {
    try {
      const cached = JSON.parse(fs.readFileSync(cacheFile, 'utf-8'));
      if (Date.now() - (cached.timestamp || 0) < 30000) return cached;
    } catch {}
  }

  const results = [];
  for (const d of DETECTORS) {
    try {
      const result = await Promise.resolve(d.test());
      if (result) {
        results.push({
          id: d.id,
          provider: d.name,
          label: d.label,
          confidence: result.confidence,
          via: result.via
        });
      }
    } catch {}
  }

  results.sort((a, b) => b.confidence - a.confidence);

  const output = {
    timestamp: Date.now(),
    detected: results,
    best: results.length > 0 ? results[0] : null,
    providers: [...new Set(results.map(r => r.provider))]
  };

  try { fs.writeFileSync(cacheFile, JSON.stringify(output)); } catch {}

  return output;
}

function getDetectableProviders() {
  return [...new Set(DETECTORS.map(d => d.name))];
}

function formatDetectionResult(detection) {
  if (!detection.best) {
    return { error: 'No AI provider detected. Is any AI tool open?', providers: [] };
  }
  return {
    provider: detection.best.provider,
    label: detection.best.label,
    confidence: detection.best.confidence,
    via: detection.best.via,
    all: detection.detected.map(d => ({ provider: d.provider, label: d.label, confidence: d.confidence })),
    providers: detection.providers
  };
}

module.exports = {
  detectProvider,
  formatDetectionResult,
  getDetectableProviders,
  DETECTORS
};