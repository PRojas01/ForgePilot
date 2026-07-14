const logger = require('../utils/logger');

// Handle pkg binary
const baseDir = global.__forgepilot_pkg_base || require('path').join(__dirname, '..', '..', '..');

function sanitizeArg(name, val) {
  if (val === undefined || val === null) return null;
  return String(val).replace(/[<>'"`;]/g, '');
}

function loadCommands(category, name) {
  const { readFileSync, existsSync } = require('fs');
  const path = require('path');
  const cmdPath = path.join(baseDir, 'components', 'commands', name, 'commands.json');
  if (!existsSync(cmdPath)) { logger.warn(`[Runner] No commands.json at ${cmdPath}`); return []; }
  try { const data = JSON.parse(readFileSync(cmdPath, 'utf-8')); return data; }
  catch (e) { logger.error(`[Runner] Failed to parse commands.json: ${e.message}`); return []; }
}

function validateArgs(command, args) {
  const errors = [];
  if (!command?.args) return errors;
  for (const argDef of command.args) {
    if (argDef.required && (args[argDef.name] === undefined || args[argDef.name] === '')) {
      errors.push(`Missing required argument: ${argDef.name}`);
    }
    if (args[argDef.name] !== undefined && argDef.type === 'number' && isNaN(Number(args[argDef.name]))) {
      errors.push(`Argument ${argDef.name} must be a number`);
    }
  }
  return errors;
}

function executeCommand(command, args, context) {
  logger.info(`[Runner] ${command.name}`, args);
  const errors = validateArgs(command, args);
  if (errors.length > 0) return { status: 'error', errors };

  switch (command.category || 'production') {
    case 'production': return handleProductionCommand(command, args, context);
    case 'maintenance': return handleMaintenanceCommand(command, args, context);
    case 'quality': return handleQualityCommand(command, args, context);
    case 'safety': return handleSafetyCommand(command, args, context);
    default: return { status: 'success', command: command.name, args, result: 'executed' };
  }
}

function handleProductionCommand(command, args, context) {
  const lineId = sanitizeArg('lineId', args.lineId) || 'LINE-01';

  switch (command.name) {
    case 'oee-current': {
      const oee = context?.getOEE() ?? (0.75 + Math.random() * 0.15);
      const avail = 0.85 + Math.random() * 0.1;
      const perf = 0.78 + Math.random() * 0.15;
      const qual = 0.92 + Math.random() * 0.06;
      return {
        status: 'success', command: command.name, lineId,
        oee: +(oee * 100).toFixed(1) + '%',
        components: { availability: +(avail * 100).toFixed(1) + '%', performance: +(perf * 100).toFixed(1) + '%', quality: +(qual * 100).toFixed(1) + '%' },
        timestamp: new Date().toISOString(),
        status: oee >= 0.85 ? 'target-met' : oee >= 0.70 ? 'below-target' : 'critical',
      };
    }
    case 'start-line': {
      const targetRate = parseFloat(args.targetRate) || 60;
      return { status: 'success', command: command.name, lineId, result: { started: true, lineId, targetRate_unith: targetRate, actualRate: 0, status: 'starting', estimatedRampUp_min: 5 } };
    }
    case 'stop-line': {
      const reason = sanitizeArg('reason', args.reason) || 'unspecified';
      const duration_min = parseInt(args.duration_min) || 0;
      return { status: 'success', command: command.name, lineId, result: { stopped: true, lineId, reason, duration_min, downtimeCost_eur: duration_min * 450 } };
    }
    case 'changeover': {
      const fromProduct = sanitizeArg('fromProduct', args.fromProduct) || 'Product-A';
      const toProduct = sanitizeArg('toProduct', args.toProduct) || 'Product-B';
      const duration_min = parseInt(args.duration_min) || 45;
      return { status: 'success', command: command.name, result: { fromProduct, toProduct, changeoverDuration_min: duration_min, smedClassification: duration_min <= 10 ? 'single-minute' : 'standard', cost_eur: duration_min * 300, waste_product_kg: Math.round(duration_min * 2.5) } };
    }
    case 'batch-start': {
      const batchId = args.batchId || `BATCH-${Date.now().toString(36).toUpperCase().slice(-6)}`;
      const product = sanitizeArg('product', args.product) || 'Generic-Product';
      const qty = parseInt(args.qty) || 1000;
      return { status: 'success', command: command.name, batchId, result: { batchId, product, quantity: qty, status: 'in-progress', startTime: new Date().toISOString(), expectedYield_pct: 97.5, estimatedDuration_h: Math.round(qty / 60) } };
    }
    case 'batch-report': {
      const batchId = sanitizeArg('batchId', args.batchId) || 'BATCH-001';
      const qtyRun = parseInt(args.qtyRun) || 950;
      const qtyGood = parseInt(args.qtyGood) || Math.floor(qtyRun * 0.975);
      return { status: 'success', batchId, result: { batchId, quantityRun: qtyRun, quantityGood: qtyGood, yield_pct: +((qtyGood / qtyRun) * 100).toFixed(1), scrap_kg: qtyRun - qtyGood, rework_kg: Math.floor((qtyRun - qtyGood) * 0.3), disposition: qtyGood / qtyRun >= 0.97 ? 'release' : qtyGood / qtyRun >= 0.95 ? 'hold' : 'reject' } };
    }
    case 'throughput': {
      const window_h = parseInt(args.window_h) || 1;
      const itemsProduced = parseInt(args.items) || Math.floor(60 * window_h * (0.8 + Math.random() * 0.2));
      const itemsGood = Math.floor(itemsProduced * (0.97 + Math.random() * 0.02));
      return { status: 'success', command: command.name, window_h, result: { itemsProduced, itemsGood, throughput_unit_h: +(itemsProduced / window_h).toFixed(1), firstPassYield_pct: +((itemsGood / itemsProduced) * 100).toFixed(1) } };
    }
    case 'cycle-time': {
      const station = sanitizeArg('station', args.station) || 'ST-01';
      const target_s = parseInt(args.target_s) || 60;
      const actual_s = parseInt(args.actual_s) || Math.round(target_s * (0.9 + Math.random() * 0.3));
      return { status: 'success', station, result: { station, target_s, actual_s, variance_s: actual_s - target_s, variance_pct: +(((actual_s - target_s) / target_s) * 100).toFixed(1) + '%', balanced: Math.abs(actual_s - target_s) <= target_s * 0.1 } };
    }
    default: return { status: 'success', command: command.name, result: 'executed' };
  }
}

function handleMaintenanceCommand(command, args, context) {
  const assetId = sanitizeArg('assetId', args.assetId) || 'PUMP-01';
  const techId = sanitizeArg('technicianId', args.technicianId) || 'TECH-A';
  const now = new Date().toISOString();

  switch (command.name) {
    case 'schedule-inspection': {
      const woId = `WO-${Date.now().toString(36).toUpperCase().slice(-6)}`;
      const dueDate = args.dueDate || new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
      return { status: 'success', command: command.name, result: { workOrderId: woId, assetId, type: 'inspection', priority: args.priority || 'medium', assignedTo: techId, scheduledDate: dueDate, estimatedDuration_h: 2, status: 'scheduled' } };
    }
    case 'log-work-order': {
      const woId = args.woId || `WO-${Date.now().toString(36).toUpperCase().slice(-6)}`;
      const desc = sanitizeArg('description', args.description) || 'Preventive maintenance task';
      const priority = args.priority || 'medium';
      const parts = (args.parts || '').split(',').filter(Boolean).map(p => p.trim());
      return { status: 'success', workOrderId: woId, result: { workOrderId: woId, assetId, description: desc, priority, partsRequired: parts.length > 0 ? parts : [], laborEstimate_h: 3, status: 'created', createdAt: now } };
    }
    case 'check-status': {
      const mtbf_h = parseInt(args.mtbf_h) || 720;
      const mttr_h = parseFloat(args.mttr_h) || 4.5;
      const avail = (mtbf_h / (mtbf_h + mttr_h));
      const failureCount = Math.floor(Math.random() * 3);
      return { status: 'success', assetId, result: { assetId, mtbf_h, mttr_h, availability_pct: +(avail * 100).toFixed(2), failureCount, failures: failureCount > 0 ? Array.from({ length: failureCount }, (_, i) => ({ timestamp: new Date(Date.now() - i * 86400000 * 3).toISOString(), duration_h: Math.round(Math.random() * 8 + 1) })) : [], condition: avail > 0.95 ? 'good' : avail > 0.85 ? 'fair' : 'poor' } };
    }
    case 'part-replace': {
      const partNumber = sanitizeArg('partNumber', args.partNumber) || 'PART-X';
      const serialNumber = sanitizeArg('serialNumber', args.serialNumber) || `SN-${Date.now().toString(36).toUpperCase().slice(-6)}`;
      const nextReplacement = new Date(Date.now() + 90 * 86400000).toISOString().slice(0, 10);
      return { status: 'success', assetId, result: { workOrderId: `WO-${Date.now().toString(36).toUpperCase().slice(-6)}`, assetId, partNumber, serialNumber, replacedAt: now, nextReplacementDue: nextReplacement, cost_eur: Math.round(50 + Math.random() * 500) } };
    }
    case 'calibration': {
      const instrumentId = sanitizeArg('instrumentId', args.instrumentId) || 'CAL-001';
      const asFound = parseFloat(args.asFound) || 100.5;
      const asLeft = parseFloat(args.asLeft) || 100.0;
      const tolerance = 0.5;
      const inTolerance = Math.abs(asFound - asLeft) <= tolerance;
      return { status: 'success', result: { workOrderId: `WO-${Date.now().toString(36).toUpperCase().slice(-6)}`, instrumentId, asFound, asLeft, tolerance, inTolerance, status: inTolerance ? 'passed' : 'adjusted-and-passed', calibrationDate: now, nextDue: new Date(Date.now() + 90 * 86400000).toISOString().slice(0, 10), technician: techId } };
    }
    case 'downtime-report': {
      const startDate = sanitizeArg('startDate', args.startDate) || new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10);
      const endDate = sanitizeArg('endDate', args.endDate) || new Date().toISOString().slice(0, 10);
      const downtimeEvents = [
        { date: new Date(Date.now() - 5 * 86400000).toISOString().slice(0, 10), reason: 'Planned maintenance', duration_h: 3 },
        { date: new Date(Date.now() - 2 * 86400000).toISOString().slice(0, 10), reason: 'Unplanned — part failure', duration_h: 6 },
      ];
      const totalDowntime_h = downtimeEvents.reduce((s, e) => s + e.duration_h, 0);
      const mtbf_h = 168;
      return { status: 'success', assetId, period: { start: startDate, end: endDate }, result: { assetId, totalDowntime_h, mtbf_h, mttr_h: +(totalDowntime_h / downtimeEvents.length).toFixed(1), events: downtimeEvents, unplannedDowntime_h: downtimeEvents.filter(e => e.reason.includes('Unplanned')).reduce((s, e) => s + e.duration_h, 0), availability_pct: +((1 - totalDowntime_h / 168) * 100).toFixed(1) } };
    }
    default: return { status: 'success', command: command.name, result: 'executed' };
  }
}

function handleQualityCommand(command, args, context) {
  const now = new Date().toISOString();

  switch (command.name) {
    case 'sample-measure': {
      const param = sanitizeArg('parameter', args.parameter) || 'temperature';
      const value = parseFloat(args.value);
      const unit = sanitizeArg('unit', args.unit) || '°C';
      const usl = parseFloat(args.usl) || 100;
      const lsl = parseFloat(args.lsl) || 0;
      if (isNaN(value)) return { status: 'error', message: 'value must be a number' };
      return { status: 'success', result: { measurementId: `M-${Date.now().toString(36).toUpperCase().slice(-5)}`, parameter: param, value, unit, usl, lsl, inSpec: value >= lsl && value <= usl, deviation: +((value - (usl + lsl) / 2) / ((usl - lsl) / 2) * 100).toFixed(1) + '%', timestamp: now, recordedBy: args.technician || 'N/A' } };
    }
    case 'spc-chart': {
      const param = sanitizeArg('parameter', args.parameter) || 'diameter';
      const data = args.values ? args.values.split(',').map(Number) : [10.1, 10.3, 9.9, 10.2, 10.0, 10.4, 10.1, 10.2, 9.8, 10.3];
      const mean = data.reduce((s, v) => s + v, 0) / data.length;
      const ranges = data.slice(1).map((v, i) => Math.abs(v - data[i]));
      const rBar = ranges.reduce((s, v) => s + v, 0) / ranges.length;
      const ucl = mean + 3 * (rBar / 1.128);
      const lcl = mean - 3 * (rBar / 1.128);
      const outOfControl = data.filter(v => v > ucl || v < lcl).length;
      return { status: 'success', result: { parameter: param, n: data.length, mean: +mean.toFixed(3), ucl: +ucl.toFixed(3), lcl: +lcl.toFixed(3), rBar: +rBar.toFixed(3), outOfControl, controlStatus: outOfControl === 0 ? 'in-control' : 'out-of-control' } };
    }
    case 'defect-log': {
      const defectType = sanitizeArg('defectType', args.defectType) || 'surface-scratch';
      const severity = args.severity || 'minor';
      const qty = parseInt(args.quantity) || 1;
      const batchId = sanitizeArg('batchId', args.batchId) || 'BATCH-001';
      return { status: 'success', result: { defectId: `DEF-${Date.now().toString(36).toUpperCase().slice(-6)}`, batchId, defectType, severity, quantityAffected: qty, disposition: severity === 'critical' ? 'reject' : severity === 'major' ? 'rework' : 'accept', timestamp: now, containmentRequired: ['critical', 'major'].includes(severity) } };
    }
    case 'capa-create': {
      const source = sanitizeArg('source', args.source) || 'customer-complaint';
      const desc = sanitizeArg('description', args.description) || 'Root cause investigation required';
      const severity = args.severity || 'medium';
      return { status: 'success', result: { capaId: `CAPA-${Date.now().toString(36).toUpperCase().slice(-6)}`, source, description: desc, severity, status: 'open', assignedTo: args.assignee || 'QA-ENGINEER', dueDate: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10), effectivenessReviewDue: new Date(Date.now() + 90 * 86400000).toISOString().slice(0, 10), effectivenessCriteria: 'Zero defects in subsequent 30-day period' } };
    }
    case 'audit-check': {
      const area = sanitizeArg('area', args.area) || 'Assembly';
      const findings = [];
      ['Guards in place', 'Emergency stops functional', 'PPE compliance', 'Housekeeping', 'SDS accessible'].forEach(item => {
        findings.push({ item, status: Math.random() > 0.2 ? 'compliant' : 'non-compliant', evidence: 'Visual inspection' });
      });
      return { status: 'success', result: { auditId: `AUDIT-${Date.now().toString(36).toUpperCase().slice(-6)}`, area, date: now, findings, complianceRate_pct: +((findings.filter(f => f.status === 'compliant').length / findings.length) * 100).toFixed(0), status: findings.some(f => f.status === 'non-compliant') ? 'findings-raised' : 'passed' } };
    }
    case 'non-conformance': {
      const ncId = args.ncId || `NCR-${Date.now().toString(36).toUpperCase().slice(-6)}`;
      const disposition = args.disposition || 'rework';
      return { status: 'success', result: { ncrId: ncId, status: 'open', disposition, rootCauseIdentified: false, correctiveActionDue: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10), materialImpact_kg: Math.floor(Math.random() * 200) } };
    }
    default: return { status: 'success', command: command.name, result: 'executed' };
  }
}

function handleSafetyCommand(command, args, context) {
  const now = new Date().toISOString();

  switch (command.name) {
    case 'near-miss': {
      const location = sanitizeArg('location', args.location) || 'Assembly Line 1';
      const observedBy = sanitizeArg('observedBy', args.observedBy) || 'OPERATOR-A';
      const riskLevel = args.riskLevel || 'medium';
      return { status: 'success', result: { nearMissId: `NM-${Date.now().toString(36).toUpperCase().slice(-6)}`, location, observedBy, riskLevel, reportedAt: now, status: 'under-investigation', recommendedActions: ['Review procedure', 'Brief affected workers', 'Update risk assessment'] } };
    }
    case 'hazard-report': {
      const description = sanitizeArg('description', args.description) || 'Oil spill in aisle — slip hazard';
      const category = args.category || 'chemical';
      const riskLevel = args.riskLevel || 'high';
      return { status: 'success', result: { hazardId: `HZ-${Date.now().toString(36).toUpperCase().slice(-6)}`, description, category, riskLevel, reportedAt: now, status: 'open', controls: ['Barrier posted', 'Cleanup initiated'], priorityScore: { high: 3, medium: 2, low: 1 }[riskLevel] || 2 } };
    }
    case 'permit-work': {
      const workType = sanitizeArg('workType', args.workType) || 'hot-work';
      const location = sanitizeArg('location', args.location) || 'Welding Bay';
      const validTypes = ['hot-work', 'confined-space', 'working-at-height', 'electrical', 'excavation'];
      if (!validTypes.includes(workType)) return { status: 'error', message: `Invalid workType: ${workType}` };
      return { status: 'success', result: { permitId: `PTW-${Date.now().toString(36).toUpperCase().slice(-6)}`, workType, location, issuedAt: now, duration_h: 4, issuedBy: 'SUPERVISOR-A', status: 'active', conditions: ['Fire watch required', 'PPE: welding helmet, gloves, FR clothing'] } };
    }
    case 'safety-walk': {
      const area = sanitizeArg('area', args.area) || 'Production Floor';
      const inspector = sanitizeArg('inspector', args.inspector) || 'SAFETY-A';
      const findings = ['Housekeeping — aisle B needs cleaning', 'PPE: 1 worker without safety glasses', 'Emergency exit blocked'].map(f => ({ observation: f, severity: f.includes('Emergency exit') ? 'critical' : 'minor', status: 'open' }));
      return { status: 'success', result: { walkId: `SW-${Date.now().toString(36).toUpperCase().slice(-6)}`, area, inspector, date: now, findings, criticalFindings: findings.filter(f => f.severity === 'critical').length, status: findings.length > 0 ? 'findings-raised' : 'clear' } };
    }
    case 'incident-log': {
      const incidentId = sanitizeArg('incidentId', args.incidentId) || `INC-${Date.now().toString(36).toUpperCase().slice(-6)}`;
      const newStatus = sanitizeArg('status', args.status) || 'under-investigation';
      return { status: 'success', result: { incidentId, status: newStatus, updatedAt: now, nextReview: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10) } };
    }
    case 'ppe-check': {
      const area = sanitizeArg('area', args.area) || 'Assembly Line 1';
      const checks = [
        { ppe: 'Safety glasses', compliant: true }, { ppe: 'Hard hat', compliant: true },
        { ppe: 'Steel-toe boots', compliant: true }, { ppe: 'Gloves', compliant: Math.random() > 0.1 },
        { ppe: 'Hearing protection', compliant: Math.random() > 0.2 },
      ];
      return { status: 'success', result: { area, date: now, checks, complianceRate_pct: +((checks.filter(c => c.compliant).length / checks.length) * 100).toFixed(0), nonCompliantItems: checks.filter(c => !c.compliant).map(c => c.ppe), correctiveActions: ['Retrain worker on PPE requirements'] } };
    }
    default: return { status: 'success', command: command.name, result: 'executed' };
  }
}

module.exports = { loadCommands, executeCommand };