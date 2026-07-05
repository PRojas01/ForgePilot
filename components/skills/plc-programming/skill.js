const logger = require('../../../lib/logger');

const IEC61131_LADDER_PATTERNS = [
  { name: 'motor-start', pattern: /---\s*\(\s*\)|\[\s*\]\s*\(|\(I:[^)]*\)|[\[\(]P[OC]?[\]\)]|\(\s*\(?\s*COIL/, desc: 'Motor start circuit' },
  { name: 'timer-on-delay', pattern: /\(TON\)|T[\d]+:|\btimer.*delay\b|TMER.*[\d]{3}/i, desc: 'Timer ON-delay' },
  { name: 'counter', pattern: /\(CTU\)|\(CTD\)|COUNT.*[\d]+|CT[\d]+|cnt/i, desc: 'Counter' },
  { name: 'comparison', pattern: /[\<\>]=?|GE|GT|LE|LT|EQ|NE|CMP/i, desc: 'Comparison' },
  { name: 'latch-unlatch', pattern: /---\[SET\]---\(L\)|---\[RES\]---/i, desc: 'Latch/unlatch' },
];

function parseLadderRungs(code) {
  if (!code) return { error: 'No code provided' };
  const lines = code.split('\n');
  const rungs = [];
  let inRung = false, rungBuffer = [], rungNum = 0;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.trim() === '' && inRung) {
      if (rungBuffer.length) {
        rungNum++;
        rungs.push({ number: rungNum, lines: rungBuffer.join('\n'), contacts: 0, coils: 0, elements: rungBuffer.length });
        rungBuffer = [];
      }
      inRung = false;
    } else if (line.trim() && !line.trim().startsWith('//') && !line.trim().startsWith('(*')) {
      inRung = true;
      rungBuffer.push(line);
    }
  }
  if (rungBuffer.length) { rungNum++; rungs.push({ number: rungNum, lines: rungBuffer.join('\n'), elements: rungBuffer.length }); }
  return rungs;
}

function validateLadder(code) {
  const issues = [];
  if (!code || !code.trim()) {
    issues.push({ line: 0, severity: 'error', message: 'Empty ladder code — at least one rung required' });
    return { valid: false, issues, summary: { totalRungs: 0 } };
  }
  const rungs = parseLadderRungs(code);
  if (rungs.error) issues.push({ line: 0, severity: 'error', message: rungs.error });

  for (const rung of rungs) {
    if (rung.number === 0) continue;
    const rungText = rung.lines;

    const contactCount = (rungText.match(/[\[\(]--|\/?---/g) || []).length;
    const coilCount = (rungText.match(/--[\]\)]/g) || []).length;
    const parallelCount = (rungText.match(/\|/g) || []).length;

    if (coilCount === 0) issues.push({ line: rung.number, severity: 'error', message: `Rung ${rung.number}: No coil — every rung must have at least one output` });
    else if (coilCount > 1) issues.push({ line: rung.number, severity: 'warning', message: `Rung ${rung.number}: Multiple coils (${coilCount}) — verify parallel outputs are intentional` });

    const openContacts = (rungText.match(/--\[/g) || []).length;
    const closeContacts = (rungText.match(/\[--/g) || []).length;
    if (openContacts !== closeContacts) issues.push({ line: rung.number, severity: 'error', message: `Rung ${rung.number}: Unmatched contacts (${openContacts} open, ${closeContacts} close)` });

    if (parallelCount > 5) issues.push({ line: rung.number, severity: 'warning', message: `Rung ${rung.number}: High branch complexity (${parallelCount} branches) — consider simplification` });

    const memoryRefs = rungText.match(/(?:M|Q|I|DB)\d+[\.\:]?\d*/gi) || [];
    if (memoryRefs.length > 20) issues.push({ line: rung.number, severity: 'warning', message: `Rung ${rung.number}: High element count (${memoryRefs.length}) — verify scan time impact` });
  }

  const errors = issues.filter(i => i.severity === 'error').length;
  return {
    valid: errors === 0,
    issues,
    summary: {
      totalRungs: rungs.length,
      totalCoils: rungs.reduce((s, r) => s + (r.coilCount || 0), 0),
      scanTimeEstimate_ms: +(rungs.reduce((s, r) => s + r.elements * 0.05, 0)).toFixed(2),
      memoryUsage_bytes: rungs.reduce((s, r) => s + r.elements * 2, 0),
    },
  };
}

function convertSTtoCFC(code) {
  if (!code) return { error: 'No code provided' };
  const blocks = [];
  const lines = code.split('\n').filter(l => l.trim() && !l.trim().startsWith('//'));
  for (const line of lines) {
    const asgn = line.match(/^\s*(\w+)\s*:=\s*(.+?)\s*;?\s*$/);
    const ifStmt = line.match(/\bIF\s+(.+?)\bTHEN/i);
    const timerCall = line.match(/\b(TON|TOF|R)\s*\(\s*(\w+)/i);
    if (asgn) {
      const rhs = asgn[2].trim();
      const fnCall = rhs.match(/^(\w+)\s*\(/);
      blocks.push({
        type: fnCall ? 'function_block' : 'assignment',
        output: asgn[1],
        input: fnCall ? fnCall[1] : rhs,
        inputs: rhs.split(/[\+\-\*\/]/).map(s => s.trim()).filter(Boolean),
      });
    } else if (ifStmt) {
      blocks.push({ type: 'conditional', condition: ifStmt[1], whenTrue: 'execute', whenFalse: 'skip' });
    } else if (timerCall) {
      blocks.push({ type: 'timer', name: timerCall[1], instance: timerCall[2], inOut: line.trim() });
    }
  }
  return {
    format: 'cfc',
    blocks,
    io: {
      inputs: [...new Set(blocks.filter(b => b.type === 'assignment').flatMap(b => b.inputs || []))],
      outputs: [...new Set(blocks.filter(b => b.type === 'assignment').map(b => b.output))],
    },
  };
}

function generateDB(spec) {
  const dbNumber = spec?.dbNumber || 1;
  const fields = spec?.fields || [];
  const validTypes = ['BOOL', 'BYTE', 'WORD', 'DWORD', 'INT', 'DINT', 'REAL', 'LREAL', 'STRING', 'TIME', 'DATE'];
  const structure = fields.map((f, i) => {
    const type = validTypes.includes(f.type?.toUpperCase()) ? f.type.toUpperCase() : 'WORD';
    let address = `DB${dbNumber}.DBX${i * 2}.${i % 2 === 0 ? 0 : 1}`;
    if (type === 'DWORD' || type === 'DINT' || type === 'REAL') address = `DB${dbNumber}.DBD${i * 4}`;
    if (type === 'STRING') address = `DB${dbNumber}.DBB${i * 256}`;
    return {
      index: i,
      name: f.name || `field_${i}`,
      type,
      address,
      byteOffset: type === 'STRING' ? i * 256 : type === 'DWORD' || type === 'DINT' || type === 'REAL' ? i * 4 : i * 2,
      initialValue: f.default ?? (type === 'REAL' || type === 'LREAL' ? 0.0 : type === 'BOOL' ? false : 0),
      comment: f.comment || '',
    };
  });
  const totalBytes = structure.reduce((s, f) => s + (f.type === 'STRING' ? 256 : f.type === 'DWORD' || f.type === 'DINT' || f.type === 'REAL' ? 4 : 2), 0);
  return { dbNumber, structure, totalBytes, estimatedScanTime_μs: +(totalBytes * 0.02).toFixed(2) };
}

module.exports = {
  name: 'plc-programming',
  description: 'IEC 61131-3 PLC programming — ladder validation, ST-to-CFC conversion, DB generation for Siemens/A-B/Schneider',
  tools: ['validate-ladder', 'convert-st-to-cfc', 'generate-db'],
  async execute(tool, args, context) {
    logger.info(`[Skill:plc-programming] ${tool}`);
    switch (tool) {
      case 'validate-ladder': {
        const result = validateLadder(args.code);
        if (context?.notify) context.notify('skill-result', { skill: 'plc-programming', tool, result });
        return result;
      }
      case 'convert-st-to-cfc': {
        const result = convertSTtoCFC(args.code);
        if (result.error) return { status: 'error', message: result.error };
        if (context?.notify) context.notify('skill-result', { skill: 'plc-programming', tool, result });
        return { status: 'converted', ...result };
      }
      case 'generate-db': {
        const result = generateDB(args.spec);
        if (context?.notify) context.notify('skill-result', { skill: 'plc-programming', tool, result });
        return { status: 'generated', ...result };
      }
      default: throw new Error(`Unknown tool: ${tool}`);
    }
  }
};