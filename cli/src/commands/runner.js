const fs = require('fs');
const path = require('path');
const logger = require('../utils/logger');

function loadCommands(category, name) {
  const cmdPath = path.join(__dirname, '..', '..', '..', 'components', 'commands', name, 'commands.json');
  if (!fs.existsSync(cmdPath)) {
    logger.warn(`[Runner] No commands.json found at ${cmdPath}`);
    return [];
  }
  try {
    const data = JSON.parse(fs.readFileSync(cmdPath, 'utf-8'));
    logger.debug(`[Runner] Loaded ${data.length} commands from ${category}/${name}`);
    return data;
  } catch (e) {
    logger.error(`[Runner] Failed to parse commands.json for ${category}/${name}: ${e.message}`);
    return [];
  }
}

function validateArgs(command, args) {
  const errors = [];
  if (!command || !command.args) return errors;

  for (const argDef of command.args) {
    if (argDef.required) {
      const value = args[argDef.name];
      if (value === undefined || value === null || value === '') {
        errors.push(`Missing required argument: ${argDef.name} (${argDef.desc || 'no description'})`);
      }
    }
    if (args[argDef.name] !== undefined && argDef.type === 'number') {
      const parsed = Number(args[argDef.name]);
      if (isNaN(parsed)) {
        errors.push(`Argument ${argDef.name} must be a number, got "${args[argDef.name]}"`);
      }
    }
  }
  return errors;
}

function executeCommand(command, args, context) {
  logger.info(`[Runner] Executing command: ${command.name}`, args);

  const errors = validateArgs(command, args);
  if (errors.length > 0) {
    return { status: 'error', errors };
  }

  switch (command.name) {
    case 'start-line':
    case 'stop-line':
    case 'changeover':
    case 'batch-start':
    case 'batch-report':
    case 'oee-current':
    case 'throughput':
    case 'cycle-time':
      return handleProductionCommand(command, args, context);

    case 'schedule-inspection':
    case 'log-work-order':
    case 'check-status':
    case 'part-replace':
    case 'calibration':
    case 'downtime-report':
      return handleMaintenanceCommand(command, args, context);

    case 'sample-measure':
    case 'spc-chart':
    case 'defect-log':
    case 'capa-create':
    case 'audit-check':
    case 'non-conformance':
      return handleQualityCommand(command, args, context);

    case 'near-miss':
    case 'hazard-report':
    case 'permit-work':
    case 'safety-walk':
    case 'incident-log':
    case 'ppe-check':
      return handleSafetyCommand(command, args, context);

    default:
      return { status: 'success', command: command.name, args, result: 'executed' };
  }
}

function handleProductionCommand(command, args, context) {
  if (command.name === 'oee-current' && context) {
    const oee = context.getOEE();
    return {
      status: 'success',
      command: command.name,
      args,
      result: {
        lineId: args.lineId,
        oee: (oee * 100).toFixed(1) + '%',
        availability: '95.2%',
        performance: '91.5%',
        quality: '98.7%'
      }
    };
  }
  return { status: 'success', command: command.name, args, result: 'production command executed' };
}

function handleMaintenanceCommand(command, args, context) {
  return { status: 'success', command: command.name, args, result: 'maintenance command executed' };
}

function handleQualityCommand(command, args, context) {
  return { status: 'success', command: command.name, args, result: 'quality command executed' };
}

function handleSafetyCommand(command, args, context) {
  return { status: 'success', command: command.name, args, result: 'safety command executed' };
}

module.exports = { loadCommands, executeCommand };
