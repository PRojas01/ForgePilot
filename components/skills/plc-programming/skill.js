const logger = require('../../../lib/logger');

function validateLadder(code) {
  const issues = [];
  if (!code || code.trim().length === 0) {
    issues.push({ line: 0, severity: 'error', message: 'Empty ladder code' });
  }
  if (code && code.length > 10000) {
    issues.push({ line: 0, severity: 'warning', message: 'Ladder code exceeds recommended length' });
  }
  return { valid: issues.filter(i => i.severity === 'error').length === 0, issues };
}

function convertSTtoCFC(code) {
  const blocks = [];
  if (code) {
    const lines = code.split('\n').filter(l => l.trim());
    for (const line of lines) {
      const match = line.match(/(\w+)\s*:=\s*(.+);/);
      if (match) {
        blocks.push({ type: 'assignment', output: match[1], expression: match[2] });
      }
    }
  }
  return { format: 'cfc', blocks };
}

function generateDB(spec) {
  const dbNumber = (spec && spec.dbNumber) || 1;
  const fields = (spec && spec.fields) || [];
  return {
    dbNumber,
    structure: fields.map((f, i) => ({
      index: i,
      name: f.name || `field_${i}`,
      type: f.type || 'WORD',
      defaultValue: f.default || 0
    }))
  };
}

module.exports = {
  name: 'plc-programming',
  description: 'PLC programming utilities — Ladder Logic, ST, FBD patterns',
  tools: ['validate-ladder', 'convert-st-to-cfc', 'generate-db'],
  async execute(tool, args) {
    const input = args || {};
    logger.info(`[Skill:plc-programming] Executing tool: ${tool}`);
    switch (tool) {
      case 'validate-ladder':
        return validateLadder(input.code);
      case 'convert-st-to-cfc':
        return convertSTtoCFC(input.code);
      case 'generate-db':
        return generateDB(input.spec);
      default:
        throw new Error(`Unknown tool: ${tool}`);
    }
  }
};
