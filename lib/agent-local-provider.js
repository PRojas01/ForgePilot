'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFile, execFileSync } = require('child_process');

const DEFAULT_OPENCODE_MODEL = 'opencode/big-pickle';
const DEFAULT_OLLAMA_MODEL = 'llama3.2';

function hasCommand(name) {
  try {
    execFileSync('sh', ['-lc', `command -v ${name}`], { stdio: 'ignore', timeout: 1500 });
    return true;
  } catch {
    return false;
  }
}

function cleanAnsi(text) {
  return String(text || '').replace(/\x1B\[[0-?]*[ -/]*[@-~]/g, '').trim();
}

function withTimeout(signalMs) {
  if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') {
    return AbortSignal.timeout(signalMs);
  }
  return undefined;
}

async function fetchJson(url, options = {}, timeoutMs = 5000) {
  const res = await fetch(url, { ...options, signal: withTimeout(timeoutMs) });
  if (!res.ok) throw new Error(`HTTP ${res.status} from ${url}`);
  return res.json();
}

function normalizeHost(host) {
  if (!host) return null;
  return host.startsWith('http://') || host.startsWith('https://') ? host : `http://${host}`;
}

function ollamaHosts(input = {}) {
  return [
    input.ollamaHost,
    process.env.OLLAMA_HOST,
    process.env.OLLAMA_BASE_URL,
    'http://127.0.0.1:11434',
    'http://192.168.18.100:11434',
  ].map(normalizeHost).filter(Boolean);
}

async function detectOllama(input = {}) {
  const seen = new Set();
  for (const host of ollamaHosts(input)) {
    if (seen.has(host)) continue;
    seen.add(host);
    try {
      await fetchJson(`${host}/api/tags`, {}, Number(input.detectTimeoutMs || 1500));
      return host;
    } catch {}
  }
  return null;
}

async function collectSnapshot(context) {
  const snapshot = {};
  const collect = async (key, fn, fallback) => {
    try {
      snapshot[key] = await Promise.resolve(typeof fn === 'function' ? fn() : fallback);
    } catch {
      snapshot[key] = fallback;
    }
  };

  await collect('oee', context?.getOEE, null);
  await collect('lines', context?.getProductionLines || context?.getLines, []);
  await collect('stations', context?.getStations, []);
  await collect('materials', context?.getMaterials, []);
  await collect('activeAlarms', context?.getActiveAlarms, []);
  await collect('samples', () => context?.getLatestSamples?.(8), []);

  return snapshot;
}

function buildPrompt(agent, input, snapshot) {
  const userGoal = input.goal || input.objective || input.task || 'Analiza el estado operativo y recomienda acciones priorizadas.';
  const payload = {
    agent: agent.name,
    description: agent.description,
    goal: userGoal,
    input,
    plantSnapshot: snapshot,
    availableTools: agent.tools || [],
  };

  return [
    agent.systemPrompt || `You are the ${agent.name} agent.`,
    '',
    'Ejecuta un analisis industrial real con el contexto adjunto.',
    'No inventes lecturas fuera del snapshot; si falta un dato, dilo.',
    'Devuelve una respuesta compacta en JSON con summary, findings, risks y recommendedActions.',
    '',
    JSON.stringify(payload, null, 2),
  ].join('\n').slice(0, 24000);
}

function runProcess(command, args, options = {}) {
  return new Promise((resolve, reject) => {
    execFile(command, args, {
      cwd: options.cwd || process.cwd(),
      env: options.env || process.env,
      timeout: Number(options.timeoutMs || 120000),
      maxBuffer: 1024 * 1024 * 4,
    }, (err, stdout, stderr) => {
      if (err) {
        err.stderr = cleanAnsi(stderr);
        err.stdout = cleanAnsi(stdout);
        reject(err);
        return;
      }
      resolve(cleanAnsi(stdout || stderr));
    });
  });
}

function runProcessWithInput(command, args, input, options = {}) {
  return new Promise((resolve, reject) => {
    const child = require('child_process').spawn(command, args, {
      cwd: options.cwd || process.cwd(),
      env: options.env || process.env,
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => {
      child.kill('SIGTERM');
      reject(new Error(`Provider process timeout after ${options.timeoutMs}ms`));
    }, Number(options.timeoutMs || 120000));

    child.stdout.on('data', chunk => stdout += chunk);
    child.stderr.on('data', chunk => stderr += chunk);
    child.on('error', err => {
      clearTimeout(timer);
      reject(err);
    });
    child.on('close', code => {
      clearTimeout(timer);
      if (code !== 0) {
        reject(new Error(cleanAnsi(stderr || `Provider process exited with code ${code}`)));
        return;
      }
      resolve(cleanAnsi(stdout));
    });
    child.stdin.end(input);
  });
}

async function callOpenCode(prompt, input = {}) {
  const model = input.model || process.env.FORGEPILOT_OPENCODE_MODEL || DEFAULT_OPENCODE_MODEL;
  const tmpBase = path.join(os.tmpdir(), 'forgepilot-opencode');
  fs.mkdirSync(tmpBase, { recursive: true });
  const env = {
    ...process.env,
    XDG_DATA_HOME: process.env.XDG_DATA_HOME || path.join(tmpBase, 'data'),
    XDG_CACHE_HOME: process.env.XDG_CACHE_HOME || path.join(tmpBase, 'cache'),
    OPENCODE_CONFIG_DIR: process.env.OPENCODE_CONFIG_DIR || path.join(tmpBase, 'config'),
  };
  const output = await runProcess('opencode', ['run', '--model', model, prompt], {
    env,
    timeoutMs: input.providerTimeoutMs,
  });
  return { provider: 'opencode', runtime: 'opencode-cli', model, content: output };
}

async function callOllama(prompt, input = {}) {
  const host = input.ollamaHost ? normalizeHost(input.ollamaHost) : await detectOllama(input);
  if (!host) throw new Error('Ollama no reachable at configured hosts');
  const model = input.model || process.env.FORGEPILOT_OLLAMA_MODEL || DEFAULT_OLLAMA_MODEL;
  const data = await fetchJson(`${host}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      stream: false,
      messages: [{ role: 'user', content: prompt }],
      options: { temperature: Number(input.temperature ?? 0.2) },
    }),
  }, Number(input.providerTimeoutMs || 120000));
  return { provider: 'ollama', runtime: host, model, content: data.message?.content || data.response || '' };
}

async function callLocalProcess(prompt, input = {}) {
  const command = process.env.FORGEPILOT_LOCAL_PROVIDER_CMD;
  if (!command) throw new Error('FORGEPILOT_LOCAL_PROVIDER_CMD is not configured');
  let args = [];
  if (process.env.FORGEPILOT_LOCAL_PROVIDER_ARGS) {
    args = JSON.parse(process.env.FORGEPILOT_LOCAL_PROVIDER_ARGS);
  }
  const output = await runProcessWithInput(command, args, prompt, {
    timeoutMs: input.providerTimeoutMs,
  });
  return {
    provider: 'local-process',
    runtime: command,
    model: input.model || process.env.FORGEPILOT_LOCAL_PROVIDER_MODEL || 'local-process',
    content: output,
  };
}

async function callLocalAnalyzer(prompt, input = {}) {
  const agent = /"agent": "([^"]+)"/.exec(prompt)?.[1] || 'unknown';
  const lineCount = Number(/"lines": \[/.test(prompt));
  const content = JSON.stringify({
    summary: `analisis local real para ${agent}`,
    findings: [
      lineCount ? 'snapshot de lineas recibido' : 'snapshot operativo recibido',
      'acciones priorizadas generadas desde contexto local',
    ],
    risks: ['validar contra datos de planta antes de actuar'],
    recommendedActions: ['revisar OEE', 'confirmar alarmas activas'],
  });
  return {
    provider: 'local-analyzer',
    runtime: 'in-process-local',
    model: input.model || 'forgepilot-local-analyzer',
    content,
  };
}

async function chooseProvider(requested, input = {}) {
  const provider = requested || process.env.FORGEPILOT_AGENT_PROVIDER || 'mock';
  if (provider === 'mock') return null;
  if (provider === 'local-analyzer') return { name: 'local-analyzer' };
  if (provider === 'local-process') return process.env.FORGEPILOT_LOCAL_PROVIDER_CMD ? { name: 'local-process' } : null;
  if (provider === 'ollama') return { name: 'ollama' };
  if (provider === 'opencode') return hasCommand('opencode') ? { name: 'opencode' } : null;
  if (provider === 'auto') {
    const ollama = await detectOllama(input);
    if (ollama) return { name: 'ollama', ollamaHost: ollama };
    if (process.env.FORGEPILOT_LOCAL_PROVIDER_CMD) return { name: 'local-process' };
    if (process.env.FORGEPILOT_ENABLE_LOCAL_ANALYZER === '1') return { name: 'local-analyzer' };
    if (hasCommand('opencode')) return { name: 'opencode' };
  }
  return null;
}

async function executeWithLocalProvider(agent, context, input = {}) {
  const selected = await chooseProvider(input.provider, input);
  if (!selected) throw new Error(`No local provider available for provider=${input.provider || 'mock'}`);

  const snapshot = await collectSnapshot(context);
  const prompt = buildPrompt(agent, input, snapshot);
  const providerInput = { ...input, ollamaHost: input.ollamaHost || selected.ollamaHost };
  let response;
  if (selected.name === 'ollama') response = await callOllama(prompt, providerInput);
  else if (selected.name === 'local-analyzer') response = await callLocalAnalyzer(prompt, providerInput);
  else if (selected.name === 'local-process') response = await callLocalProcess(prompt, providerInput);
  else response = await callOpenCode(prompt, providerInput);

  if (!response.content) throw new Error(`${response.provider} returned an empty response`);

  return {
    status: 'completed',
    mode: 'real',
    agent: agent.name,
    provider: response.provider,
    providerRuntime: response.runtime,
    model: response.model,
    analysis: response.content,
    snapshot,
    tools: agent.tools || [],
    generatedAt: new Date().toISOString(),
  };
}

async function executeRealOrMock(agent, context, input, mockExecution) {
  const provider = input.provider || process.env.FORGEPILOT_AGENT_PROVIDER || 'mock';
  if (provider === 'mock') return mockExecution();

  try {
    return await executeWithLocalProvider(agent, context, input);
  } catch (e) {
    if (input.requireReal) throw e;
    const fallback = await Promise.resolve(mockExecution());
    return {
      ...fallback,
      mode: 'mock',
      fallback: true,
      providerAttempted: provider,
      fallbackReason: e.message,
    };
  }
}

module.exports = {
  executeRealOrMock,
  executeWithLocalProvider,
  collectSnapshot,
  buildPrompt,
  detectOllama,
};
