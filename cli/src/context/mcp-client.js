/**
 * MCP Client — Spawns MCP servers and routes tool calls over stdio.
 * Used by Context mode to connect to real industrial MCP servers.
 *
 * Usage:
 *   const client = new MCPClient({ server: 'modbus', args: ['--host', '192.168.1.10'] });
 *   const result = await client.callTool('read_holding_registers', { address: 0, count: 10 });
 *   await client.close();
 */

const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');

class MCPClient {
  constructor({ server, args = [], env = {}, cwd = process.cwd() } = {}) {
    this.server = server;
    this.process = null;
    this.requestId = 0;
    this.pending = new Map();
    this.ready = false;
    this.readyPromise = new Promise((resolve, reject) => {
      this._readyResolve = resolve;
      this._readyReject = reject;
    });
    this._start(args, env, cwd);
  }

  _start(args, env, cwd) {
    const serverPath = path.join(__dirname, '..', '..', 'mcps', this.server, 'server.py');
    const python = process.env.PYTHON_BIN || 'python3';

    if (!fs.existsSync(serverPath)) {
      this._readyReject(new Error(`MCP server not found: ${serverPath}`));
      return;
    }

    const childEnv = { ...process.env, ...env };
    this.process = spawn(python, [serverPath, ...args], {
      cwd,
      env: childEnv,
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    let stdoutBuffer = '';

    this.process.stdout.on('data', (data) => {
      stdoutBuffer += data.toString();
      const lines = stdoutBuffer.split('\n');
      stdoutBuffer = lines.pop() || '';
      for (const line of lines) {
        if (line.trim()) this._handleMessage(line);
      }
    });

    this.process.stderr.on('data', (data) => {
      console.error(`[MCP:${this.server}] stderr:`, data.toString().trim());
    });

    this.process.on('error', (err) => {
      console.error(`[MCP:${this.server}] spawn error:`, err.message);
      this._readyReject(err);
    });

    this.process.on('close', (code) => {
      console.log(`[MCP:${this.server}] exited with code ${code}`);
      this.ready = false;
    });

    setTimeout(() => this._readyReject(new Error('MCP server startup timeout')), 15000);
  }

  _handleMessage(raw) {
    let msg;
    try { msg = JSON.parse(raw); } catch { return; }

    if (msg.method === 'tools/list') {
      this.tools = msg.result?.tools || [];
    }

    if (msg.method === 'initialize' && msg.id === 1) {
      this.ready = true;
      this._readyResolve();
      this.send({ jsonrpc: '2.0', method: 'notifications/initialized', params: {} });
    }

    if (msg.result && this.pending.has(msg.id)) {
      const { resolve, reject } = this.pending.get(msg.id);
      this.pending.delete(msg.id);
      if (msg.error) reject(new Error(msg.error.message || 'MCP error'));
      else resolve(msg.result);
    }

    if (msg.method && !msg.id && msg.params?.method) {
      this._handleNotification(msg.params);
    }
  }

  _handleNotification(params) {
    if (params.method === 'notifications/message') {
      console.log(`[MCP:${this.server}]`, params.params?.level || 'info', params.params?.data || '');
    }
  }

  send(msg) {
    return new Promise((resolve, reject) => {
      if (!this.process || this.process.killed) {
        reject(new Error('MCP process not running'));
        return;
      }
      const line = JSON.stringify(msg) + '\n';
      this.process.stdin.write(line, (err) => {
        if (err) reject(err);
        else resolve();
      });
    });
  }

  async initialize() {
    return new Promise((resolve, reject) => {
      const id = ++this.requestId;
      this.pending.set(id, { resolve, reject });
      this.send({ jsonrpc: '2.0', id, method: 'initialize', params: { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'forgepilot-context', version: '1.0.0' } } });
      setTimeout(() => reject(new Error('MCP init timeout')), 15000);
    });
  }

  async callTool(name, args = {}) {
    if (!this.ready) await this.readyPromise.catch(() => {});
    return new Promise((resolve, reject) => {
      const id = ++this.requestId;
      this.pending.set(id, { resolve, reject });
      this.send({ jsonrpc: '2.0', id, method: 'tools/call', params: { name, arguments: args } });
      setTimeout(() => { if (this.pending.has(id)) { this.pending.delete(id); reject(new Error(`MCP call timeout: ${name}`)); } }, 30000);
    });
  }

  async listTools() {
    return new Promise((resolve, reject) => {
      const id = ++this.requestId;
      this.pending.set(id, { resolve, reject });
      this.send({ jsonrpc: '2.0', id, method: 'tools/list', params: {} });
      setTimeout(() => reject(new Error('MCP list-tools timeout')), 10000);
    });
  }

  async ping() {
    return new Promise((resolve, reject) => {
      this.send({ jsonrpc: '2.0', method: 'ping', params: {} }).then(resolve).catch(reject);
    });
  }

  close() {
    if (this.process) {
      this.process.stdin.end();
      this.process.kill();
      this.process = null;
    }
  }
}

async function createMCPClients(config = {}) {
  const mcps = config.mcps || ['modbus', 'opcua', 'mqtt'];
  const clients = {};

  for (const name of mcps) {
    try {
      const client = new MCPClient({ server: name, args: config.args || [] });
      await client.initialize();
      clients[name] = client;
      console.log(`[MCP] Connected to ${name}`);
    } catch (e) {
      console.warn(`[MCP] ${name} unavailable: ${e.message}`);
    }
  }

  return clients;
}

module.exports = { MCPClient, createMCPClients };