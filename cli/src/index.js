#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

const VERSION = '1.1.0';
const COMPONENTS_DIR = path.join(__dirname, '..', '..', 'components');
const { createContext } = require('./context');
const { loadCommands, executeCommand } = require('./commands/runner');

function listCategory(category) {
  const dir = path.join(COMPONENTS_DIR, category);
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter(f => {
    try { return fs.statSync(path.join(dir, f)).isDirectory(); }
    catch { return false; }
  });
}

function showHelp() {
  console.log(`
ForgePilot v${VERSION} - AI-Powered Industrial Process Automation

Usage:
  forgepilot <command> [options]

Commands:
  init [name]               Initialize ForgePilot in current directory
  list <category>            List available components (agents|skills|commands|mcps|hooks|settings|loops|actions)
  install <category> <name>  Install a component
  uninstall <category> <name> Remove an installed component
  start <loop-name>          Start an autonomous workflow loop
  apply <settings-name>      Apply a configuration profile
  agents run <name>          Execute an agent with context
  skills run <name> <tool>   Execute a skill tool
  commands run <name> <cmd>  Execute a component command
  actions run <name> <fn>    Execute an action function (email, mes, notification)
  discover                   Scan external registries for new industrial tools
  discover review            List pending discovery candidates
  discover approve <id>      Scaffold an approved candidate as a component
  discover reject <id>       Discard a candidate
  version                    Show version
  help                       Show this help

Examples:
  forgepilot init my-factory
  forgepilot list agents
  forgepilot install mcps opcua
`);
}

function sanitizePath(input) {
  if (!input || typeof input !== 'string') return false;
  if (input.includes('..') || input.includes('/') || input.includes('\\')) return false;
  return true;
}

function runCLI(args) {
  if (args.length === 0 || args[0] === 'help' || args[0] === '--help') {
    showHelp();
    return;
  }

  if (args[0] === 'version' || args[0] === '--version' || args[0] === '-v') {
    console.log(`ForgePilot v${VERSION}`);
    return;
  }

  const [cmd, sub, ...rest] = args;

  if (cmd === 'init') {
    const name = sub || 'unnamed-plant';
    console.log(`Initializing ForgePilot for "${name}"...`);
    const cwd = process.cwd();
    const fpDir = path.join(cwd, '.forgepilot');
    try {
      if (!fs.existsSync(fpDir)) fs.mkdirSync(fpDir, { recursive: true });
      fs.writeFileSync(path.join(fpDir, 'config.json'), JSON.stringify({
        plant: { name, location: '' },
        protocols: { opcua: false, modbus: false, mqtt: false, s7: false },
        agents: [],
        loops: []
      }, null, 2));
      console.log(`ForgePilot initialized for "${name}". Edit .forgepilot/config.json to configure.`);
    } catch (e) {
      console.error(`Error: Cannot write to ${cwd} — ${e.message}`);
      process.exit(1);
    }
    return;
  }

  if (cmd === 'list') {
    const categoryMap = { agents:'agents', skills:'skills', commands:'commands', mcps:'mcps', hooks:'hooks', settings:'settings', loops:'loops', actions:'actions' };
    const category = categoryMap[sub];
    if (!category) {
      console.error('Usage: forgepilot list <agents|skills|commands|mcps|hooks|settings|loops|actions>');
      process.exit(1);
    }
    const items = listCategory(category);
    if (items.length === 0) {
      console.log(`No ${category} available.`);
      return;
    }
    console.log(`\nAvailable ${category}:`);
    items.forEach(item => console.log(`  - ${item}`));
    return;
  }

  if (cmd === 'install') {
    const category = sub;
    const name = rest[0];
    const categoryMap = { agents:'agents', skills:'skills', commands:'commands', mcps:'mcps', hooks:'hooks', settings:'settings', loops:'loops', actions:'actions' };
    if (!categoryMap[category] || !name) {
      console.error('Usage: forgepilot install <category> <name>');
      console.error('Categories: agents, skills, commands, mcps, hooks, settings, loops, actions');
      process.exit(1);
    }
    if (!sanitizePath(category) || !sanitizePath(name)) {
      console.error('Error: Invalid category or name — path traversal detected.');
      process.exit(1);
    }
    const srcDir = path.join(COMPONENTS_DIR, category, name);
    if (!fs.existsSync(srcDir)) {
      console.error(`Error: ${category}/${name} not found.`);
      console.error(`Run "forgepilot list ${category}" to see available components.`);
      process.exit(1);
    }
    const cwd = process.cwd();
    const destDir = path.join(cwd, '.forgepilot', category, name);
    if (fs.existsSync(destDir)) {
      console.error(`Error: ${category}/${name} is already installed at ${destDir}`);
      console.error('Run "forgepilot uninstall" first, or manually remove .forgepilot/' + category + '/' + name);
      process.exit(1);
    }
    try {
      fs.mkdirSync(destDir, { recursive: true });
      const entries = fs.readdirSync(srcDir, { withFileTypes: true });
      for (const entry of entries) {
        const srcPath = path.join(srcDir, entry.name);
        const destPath = path.join(destDir, entry.name);
        if (entry.isDirectory()) {
          fs.cpSync(srcPath, destPath, { recursive: true });
        } else {
          fs.copyFileSync(srcPath, destPath);
        }
      }
      console.log(`Installed ${category}/${name} to ${destDir}`);
    } catch (e) {
      console.error(`Error installing: ${e.message}`);
      process.exit(1);
    }
    return;
  }

  if (cmd === 'uninstall') {
    const category = sub;
    const name = rest[0];
    if (!category || !name) {
      console.error('Usage: forgepilot uninstall <category> <name>');
      process.exit(1);
    }
    if (!sanitizePath(category) || !sanitizePath(name)) {
      console.error('Error: Invalid category or name — path traversal detected.');
      process.exit(1);
    }
    const destDir = path.join(process.cwd(), '.forgepilot', category, name);
    if (!fs.existsSync(destDir)) {
      console.error(`Error: ${category}/${name} is not installed.`);
      process.exit(1);
    }
    try {
      fs.rmSync(destDir, { recursive: true, force: true });
      console.log(`Uninstalled ${category}/${name}`);
    } catch (e) {
      console.error(`Error uninstalling: ${e.message}`);
      process.exit(1);
    }
    return;
  }

  if (cmd === 'start' && sub) {
    if (!sanitizePath(sub)) {
      console.error('Error: Invalid loop name');
      process.exit(1);
    }
    const loopDir = path.join(COMPONENTS_DIR, 'loops', sub);
    if (!fs.existsSync(loopDir)) {
      console.error(`Error: loops/${sub} not found.`);
      process.exit(1);
    }
    const loopPath = path.join(loopDir, 'loop.js');
    if (fs.existsSync(loopPath)) {
      try {
        const loop = require(loopPath);
        const context = createContext('mock');
        if (typeof loop.start === 'function') {
          loop.start(context).catch(e => {
            console.error(`Loop "${sub}" error: ${e.message}`);
            process.exit(1);
          });
          return;
        }
        if (typeof loop.action === 'function') {
          const interval = loop.interval || 60000;
          console.log(`Loop "${sub}" started (interval: ${interval}ms)`);
          const run = () => {
            if (typeof loop.condition === 'function' && !loop.condition(context)) {
              console.log(`Loop "${sub}" condition not met, skipping cycle.`);
            } else if (typeof loop.action === 'function') {
              loop.action(context);
            }
          };
          run();
          if (rest.includes('--watch')) {
            const timer = setInterval(run, interval);
            process.on('SIGINT', () => {
              clearInterval(timer);
              if (typeof loop.stop === 'function') loop.stop(context);
              console.log(`\nLoop "${sub}" stopped.`);
              process.exit(0);
            });
          }
          return;
        }
      } catch (e) {
        console.error(`Error starting loop "${sub}": ${e.message}`);
        process.exit(1);
      }
    }
    console.log(`Starting loop: ${sub}`);
    console.log(`Loop "${sub}" is now running. Press Ctrl+C to stop.`);
    return;
  }

  if (cmd === 'agents' && sub === 'run' && rest.length > 0) {
    const name = rest[0];
    if (!sanitizePath(name)) {
      console.error('Error: Invalid agent name');
      process.exit(1);
    }
    const agentPath = path.join(COMPONENTS_DIR, 'agents', name, 'agent.js');
    if (!fs.existsSync(agentPath)) {
      console.error(`Error: Agent "${name}" not found at components/agents/${name}/agent.js`);
      process.exit(1);
    }
    try {
      const agent = require(agentPath);
      const context = createContext('mock');
      const agentArgs = rest.slice(1).reduce((acc, arg) => {
        const [k, v] = arg.split('=');
        if (k) acc[k] = v || true;
        return acc;
      }, {});
      agent.execute(context, agentArgs).then(result => {
        console.log(JSON.stringify(result, null, 2));
      }).catch(e => {
        console.error(`Agent "${name}" execution error: ${e.message}`);
        process.exit(1);
      });
      return;
    } catch (e) {
      console.error(`Error loading agent "${name}": ${e.message}`);
      process.exit(1);
    }
  }

  if (cmd === 'skills' && sub === 'run' && rest.length > 0) {
    const name = rest[0];
    if (!sanitizePath(name)) {
      console.error('Error: Invalid skill name');
      process.exit(1);
    }
    const tool = rest[1] || '';
    const skillPath = path.join(COMPONENTS_DIR, 'skills', name, 'skill.js');
    if (!fs.existsSync(skillPath)) {
      console.error(`Error: Skill "${name}" not found at components/skills/${name}/skill.js`);
      process.exit(1);
    }
    try {
      const skill = require(skillPath);
      const skillArgs = rest.slice(2).reduce((acc, arg) => {
        const [k, v] = arg.split('=');
        if (k) acc[k] = v || true;
        return acc;
      }, {});
      skill.execute(tool, skillArgs).then(result => {
        console.log(JSON.stringify(result, null, 2));
      }).catch(e => {
        console.error(`Skill "${name}" tool "${tool}" error: ${e.message}`);
        process.exit(1);
      });
      return;
    } catch (e) {
      console.error(`Error loading skill "${name}": ${e.message}`);
      process.exit(1);
    }
  }

  if (cmd === 'commands' && sub === 'run' && rest.length > 0) {
    const name = rest[0];
    if (!sanitizePath(name)) {
      console.error('Error: Invalid command name');
      process.exit(1);
    }
    const commandName = rest[1] || '';
    const commands = loadCommands('commands', name);
    const command = commands.find(c => c.name === commandName);
    if (!command) {
      console.error(`Error: Command "${commandName}" not found in commands/${name}`);
      process.exit(1);
    }
    const args = rest.slice(2).reduce((acc, arg) => {
      const [k, v] = arg.split('=');
      if (k) acc[k] = v || true;
      return acc;
    }, {});
    const context = createContext('mock');
    const result = executeCommand(command, args, context);
    console.log(JSON.stringify(result, null, 2));
    return;
  }

  if (cmd === 'actions' && sub === 'run' && rest.length > 0) {
    const name = rest[0];
    if (!sanitizePath(name)) {
      console.error('Error: Invalid action name');
      process.exit(1);
    }
    const fnName = rest[1] || '';
    const actionPath = path.join(COMPONENTS_DIR, 'actions', name, 'action.js');
    if (!fs.existsSync(actionPath)) {
      console.error(`Error: Action "${name}" not found at components/actions/${name}/action.js`);
      process.exit(1);
    }
    try {
      const action = require(actionPath);
      const available = Object.keys(action).filter(k => typeof action[k] === 'function');
      if (typeof action[fnName] !== 'function') {
        console.error(`Error: Function "${fnName}" not found in actions/${name}`);
        console.error(`Available: ${available.join(', ')}`);
        process.exit(1);
      }
      const actionArgs = rest.slice(2).reduce((acc, arg) => {
        const [k, ...v] = arg.split('=');
        if (k) acc[k] = v.length ? v.join('=') : true;
        return acc;
      }, {});
      Promise.resolve(action[fnName](actionArgs)).then(result => {
        console.log(JSON.stringify(result, null, 2));
      }).catch(e => {
        console.error(`Action "${name}" function "${fnName}" error: ${e.message}`);
        process.exit(1);
      });
      return;
    } catch (e) {
      console.error(`Error loading action "${name}": ${e.message}`);
      process.exit(1);
    }
  }

  if (cmd === 'apply' && sub) {
    if (!sanitizePath(sub)) {
      console.error('Error: Invalid settings name');
      process.exit(1);
    }
    const settingsDir = path.join(COMPONENTS_DIR, 'settings', sub);
    if (!fs.existsSync(settingsDir)) {
      console.error(`Error: settings/${sub} not found.`);
      process.exit(1);
    }
    const configPath = path.join(settingsDir, 'config.json');
    if (fs.existsSync(configPath)) {
      try {
        const config = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
        const cwd = process.cwd();
        const destDir = path.join(cwd, '.forgepilot', 'settings', sub);
        if (!fs.existsSync(destDir)) fs.mkdirSync(destDir, { recursive: true });
        fs.writeFileSync(path.join(destDir, 'config.json'), JSON.stringify(config, null, 2));
        console.log(`Applied settings profile: ${sub}`);
        return;
      } catch (e) {
        console.error(`Error applying settings: ${e.message}`);
        process.exit(1);
      }
    }
    console.log(`Applied settings profile: ${sub} (no config.json found, using defaults)`);
    return;
  }

  if (cmd === 'discover') {
    const discovery = require('./discovery');
    if (!sub) {
      console.log('Scanning external registries for industrial tools...');
      discovery.discover().then(({ candidates, alreadySeen, errors }) => {
        if (errors.length) errors.forEach(e => console.error(`  ! ${e}`));
        console.log(`\nNew candidates: ${candidates.length} (already known: ${alreadySeen})`);
        for (const c of candidates) {
          console.log(`  [${c.score}] ${c.id} → ${c.suggestedCategory}`);
          console.log(`      ${(c.description || '').slice(0, 100)}`);
        }
        if (candidates.length) {
          console.log('\nReview details in .forgepilot/discovery/report.md');
          console.log('Approve with: forgepilot discover approve <id>');
        }
      }).catch(e => {
        console.error(`Discovery failed: ${e.message}`);
        process.exit(1);
      });
      return;
    }
    if (sub === 'review') {
      const items = discovery.listCandidates();
      if (items.length === 0) {
        console.log('No pending candidates. Run "forgepilot discover" to scan.');
        return;
      }
      console.log(`\nPending candidates (${items.length}):`);
      for (const c of items) {
        console.log(`  [${c.score}] ${c.id} → ${c.suggestedCategory}`);
        console.log(`      ${(c.description || '').slice(0, 100)}`);
        console.log(`      ${c.url}`);
      }
      return;
    }
    if ((sub === 'approve' || sub === 'reject') && rest[0]) {
      try {
        if (sub === 'approve') {
          const { component, dir, licenseWarning } = discovery.approveCandidate(rest[0]);
          console.log(`Approved → scaffolded ${component} at ${dir}`);
          if (licenseWarning) console.warn(`Warning: ${licenseWarning}`);
          console.log('Complete the integration checklist in its CLAUDE.md.');
        } else {
          discovery.rejectCandidate(rest[0]);
          console.log(`Rejected candidate: ${rest[0]}`);
        }
      } catch (e) {
        console.error(`Error: ${e.message}`);
        process.exit(1);
      }
      return;
    }
    console.error('Usage: forgepilot discover [review|approve <id>|reject <id>]');
    process.exit(1);
  }

  console.error(`Unknown command: ${cmd}`);
  showHelp();
  process.exit(1);
}

module.exports = { runCLI };

if (require.main === module) {
  runCLI(process.argv.slice(2));
}
