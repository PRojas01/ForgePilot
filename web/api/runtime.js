/**
 * Runtime API — gives the web catalog the same execution capabilities as the
 * local CLI by reusing the CLI modules in-process: run agents, skill tools,
 * commands, single loop cycles, and drive the discovery engine.
 *
 * Only components shipped in components/ are executable; names are validated
 * against path traversal before any require().
 */

'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const COMPONENTS_DIR = path.join(ROOT, 'components');

const { createContext } = require(path.join(ROOT, 'cli/src/context'));
const { loadCommands, executeCommand } = require(path.join(ROOT, 'cli/src/commands/runner'));
const discovery = require(path.join(ROOT, 'cli/src/discovery'));

function safeName(input) {
  return typeof input === 'string'
    && input.length > 0
    && !input.includes('..')
    && !input.includes('/')
    && !input.includes('\\');
}

function componentPath(category, name, file) {
  if (!safeName(category) || !safeName(name)) return null;
  const p = path.join(COMPONENTS_DIR, category, name, file);
  return fs.existsSync(p) ? p : null;
}

async function runAgent(name, args = {}) {
  const agentPath = componentPath('agents', name, 'agent.js');
  if (!agentPath) throw notFound(`agents/${name}`);
  const agent = require(agentPath);
  return agent.execute(createContext('mock'), args || {});
}

async function runSkill(name, tool, args = {}) {
  const skillPath = componentPath('skills', name, 'skill.js');
  if (!skillPath) throw notFound(`skills/${name}`);
  const skill = require(skillPath);
  return skill.execute(tool, args || {});
}

function runCommand(group, commandName, args = {}) {
  if (!safeName(group)) throw notFound(`commands/${group}`);
  const commands = loadCommands('commands', group);
  const command = commands.find(c => c.name === commandName);
  if (!command) throw notFound(`commands/${group}/${commandName}`);
  return executeCommand(command, args || {}, createContext('mock'));
}

async function runLoopCycle(name) {
  const loopPath = componentPath('loops', name, 'loop.js');
  if (!loopPath) throw notFound(`loops/${name}`);
  const loop = require(loopPath);
  const ctx = createContext('mock');
  const conditionMet = typeof loop.condition === 'function' ? !!loop.condition(ctx) : true;
  let executed = false;
  if (conditionMet && typeof loop.action === 'function') {
    await loop.action(ctx);
    executed = true;
  }
  return { loop: name, conditionMet, executed, interval: loop.interval || null, goal: loop.goal || '' };
}

async function runAction(name, fnName, args = {}) {
  const actionPath = componentPath('actions', name, 'action.js');
  if (!actionPath) throw notFound(`actions/${name}`);
  const action = require(actionPath);
  if (typeof action[fnName] !== 'function') {
    const available = Object.keys(action).filter(k => typeof action[k] === 'function');
    const err = notFound(`actions/${name}/${fnName}`);
    err.message += ` — available: ${available.join(', ')}`;
    throw err;
  }
  return action[fnName](args || {});
}

function applySettings(name) {
  const configPath = componentPath('settings', name, 'config.json');
  if (!configPath) throw notFound(`settings/${name}`);
  const config = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
  const destDir = path.join(process.cwd(), '.forgepilot', 'settings', name);
  fs.mkdirSync(destDir, { recursive: true });
  fs.writeFileSync(path.join(destDir, 'config.json'), JSON.stringify(config, null, 2));
  return { applied: name, config };
}

function notFound(what) {
  const err = new Error(`${what} not found`);
  err.status = 404;
  return err;
}

module.exports = {
  runAgent,
  runSkill,
  runCommand,
  runLoopCycle,
  runAction,
  applySettings,
  discovery,
  safeName
};
