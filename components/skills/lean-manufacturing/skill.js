const logger = require('../../../lib/logger');

function runKaizen(args) {
  const process = args.process;
  if (!process) return { status: 'error', message: 'Missing required: process' };

  const improvements = args.improvements || 5;
  const targetReduction = args.wasteReduction || '15%';
  const reductionNum = parseFloat(targetReduction) / 100;
  const durationDays = args.durationDays || 3;
  const teamSize = args.team?.length || 3;

  const wasteTypes = ['transport', 'inventory', 'motion', 'waiting', 'overproduction', 'overprocessing', 'defects', 'skills'];
  const improvementIdeas = [
    { category: '5S', description: 'Implement Sort-Set-Shine-Standardize-Sustain discipline', impact: 'high', effort: 'medium', wasteTarget: 'motion' },
    { category: 'SMED', description: 'Apply Single-Minute Exchange of Die principles', impact: 'high', effort: 'medium', wasteTarget: 'waiting' },
    { category: 'Kanban', description: 'Introduce pull system to reduce overproduction', impact: 'medium', effort: 'low', wasteTarget: 'overproduction' },
    { category: 'Poka-Yoke', description: 'Add error-proofing fixtures at defect-prone stations', impact: 'high', effort: 'high', wasteTarget: 'defects' },
    { category: 'Takt Alignment', description: 'Balance workstations to takt time', impact: 'medium', effort: 'medium', wasteTarget: 'waiting' },
    { category: 'Visual Management', description: 'Add Andon lights and floor markers', impact: 'medium', effort: 'low', wasteTarget: 'waiting' },
    { category: 'TPM', description: 'Implement Autonomous Maintenance (Jikoda)', impact: 'medium', effort: 'high', wasteTarget: 'inventory' },
    { category: 'Value Stream Mapping', description: 'Draw current and future state VSM', impact: 'low', effort: 'low', wasteTarget: 'transport' },
  ].slice(0, improvements);

  const estimatedImpact = {
    cycleTimeReduction_pct: +(reductionNum * 100 * 0.7).toFixed(1),
    costSavings_eur_yr: Math.round(teamSize * durationDays * 800 * reductionNum),
    payback_weeks: Math.round((durationDays * teamSize * 800) / (teamSize * durationDays * 800 * reductionNum)),
  };

  return {
    status: 'planned',
    process,
    eventDuration_days: durationDays,
    team: args.team || ['operator', 'engineer', 'manager'],
    wasteTarget_pct: targetReduction,
    wasteTypesTargeted: wasteTypes,
    ideas: improvementIdeas,
    metrics: {
      baselineCycleTime_min: args.baselineCycleTime || 30,
      targetCycleTime_min: args.baselineCycleTime ? +(args.baselineCycleTime * (1 - reductionNum)).toFixed(1) : null,
      ...estimatedImpact,
    },
    timeline: {
      day1: ['Define scope', 'Form team', 'Gemba walk'],
      day2: ['Collect data', 'Root cause analysis', 'Generate ideas'],
      day3: ['Implement quick wins', 'Document standard work', 'Present results'],
    },
  };
}

function calculateTaktTime(args) {
  const available = args.availableMinutes;
  const demand = args.customerDemand;
  if (available == null || demand == null) return { status: 'error', message: 'Missing required: availableMinutes, customerDemand' };
  if (available <= 0 || demand <= 0) return { status: 'error', message: 'availableMinutes and customerDemand must be positive' };

  const taktSeconds = (available * 60) / demand;
  if (taktSeconds < 1) logger.info(`[Skill:lean] Takt time very low (${taktSeconds.toFixed(1)}s) — demand exceeds capacity`);
  if (taktSeconds > 3600) logger.info(`[Skill:lean] Takt time very high (${(taktSeconds/3600).toFixed(1)}h) — demand is very low`);

  const cycleTime_sec = args.cycleTime || null;
  const cycleTimeValid = cycleTime_sec && cycleTime_sec <= taktSeconds;
  const utilization_pct = cycleTime_sec ? +((cycleTime_sec / taktSeconds) * 100).toFixed(1) : null;

  return {
    status: 'calculated',
    availableMinutes: available,
    customerDemand_daily: demand,
    taktTimeSeconds: +taktSeconds.toFixed(2),
    taktTimeFormatted: `${Math.floor(taktSeconds / 3600)}h ${Math.floor((taktSeconds % 3600) / 60)}m ${Math.round(taktSeconds % 60)}s`,
    cycleTimeSeconds: cycleTime_sec,
    cycleTime_vs_takt: cycleTime_sec ? (cycleTimeValid ? 'within-takt' : 'exceeds-takt') : 'unknown',
    utilizationAtCurrentDemand_pct: utilization_pct,
    linesNeeded: cycleTime_sec ? Math.ceil(cycleTime_sec / taktSeconds) : null,
    recommendation: utilization_pct && utilization_pct > 85
      ? 'Warning: utilization above 85% — add capacity or reduce demand for buffer'
      : utilization_pct && utilization_pct < 50
        ? 'Low utilization — consider increasing demand or reducing shifts'
        : 'Takt is achievable — capacity is balanced',
  };
}

function createValueStreamMap(args) {
  if (!args.product) return { status: 'error', message: 'Missing required: product' };
  const stages = args.stages || [
    { name: 'inbound', cycleTime_s: 120, changeover_min: 0, operators: 1, valueAdd: false },
    { name: 'production', cycleTime_s: 300, changeover_min: 45, operators: 3, valueAdd: true },
    { name: 'assembly', cycleTime_s: 180, changeover_min: 15, operators: 2, valueAdd: true },
    { name: 'packaging', cycleTime_s: 60, changeover_min: 5, operators: 1, valueAdd: true },
    { name: 'outbound', cycleTime_s: 90, changeover_min: 0, operators: 1, valueAdd: false },
  ];

  const totalLeadTime_s = stages.reduce((s, st) => s + st.cycleTime_s + (st.changeover_min || 0) * 60, 0);
  const totalVATime_s = stages.filter(st => st.valueAdd).reduce((s, st) => s + st.cycleTime_s, 0);
  const va_pct = +((totalVATime_s / totalLeadTime_s) * 100).toFixed(1);

  const vsm = {
    product: args.product,
    version: '1.0',
    totalLeadTime_formatted: `${Math.floor(totalLeadTime_s / 3600)}h ${Math.floor((totalLeadTime_s % 3600) / 60)}m`,
    totalVATime_formatted: `${Math.floor(totalVATime_s / 60)}m`,
    va_ratio: `${va_pct}%`,
    stages: stages.map(st => ({
      ...st,
      leadTime_s: st.cycleTime_s + (st.changeover_min || 0) * 60,
      percentVA: st.valueAdd ? 100 : 0,
      status: st.valueAdd ? 'value-add' : 'non-value-add',
      improvement: st.valueAdd ? null : 'eliminate or combine',
    })),
    metrics: {
      leadTimeReductionPotential_pct: +(100 - va_pct).toFixed(1),
      inventoryWIP_d: args.inventoryWIP_days || 2,
      daysOfInventory: args.inventoryWIP_days || 2,
    },
    createdAt: new Date().toISOString(),
  };

  return vsm;
}

function smedAnalysis(args) {
  if (!args.machine) return { status: 'error', message: 'Missing required: machine' };
  const internal_min = args.internalSetupMinutes || 45;
  const external_min = args.externalSetupMinutes || 15;

  if (internal_min < 0 || external_min < 0) return { status: 'error', message: 'Setup times must be non-negative' };

  const total_min = internal_min + external_min;
  const external_pct = +((external_min / total_min) * 100).toFixed(1);
  const currentClassification = external_pct > 30 ? 'good (external >30%)' : external_pct > 15 ? 'average (15-30%)' : 'needs improvement (<15%)';

  const recommendations = [];
  if (external_pct < 30) {
    recommendations.push({ action: 'Move tooling pre-setup to external', potentialSaving_min: Math.round(internal_min * 0.4), type: 'externalize' });
    recommendations.push({ action: 'Pre-stage materials and tools during production run', potentialSaving_min: Math.round(internal_min * 0.2), type: 'parallel' });
  }
  if (internal_min > 30) {
    recommendations.push({ action: 'Install quick-change fixtures (collet chucks,一键 set)', potentialSaving_min: Math.round(internal_min * 0.35), type: 'eliminate' });
    recommendations.push({ action: 'Standardize tooling across similar products', potentialSaving_min: Math.round(internal_min * 0.15), type: 'simplify' });
  }
  if (total_min > 60) {
    recommendations.push({ action: 'Implement 5S at machine to reduce search time', potentialSaving_min: Math.round(internal_min * 0.1), type: 'eliminate' });
  }

  const estimatedTarget = Math.round(total_min * (1 - 0.5));
  return {
    status: 'analyzed',
    machine: args.machine,
    breakdown: {
      internalMinutes: internal_min,
      externalMinutes: external_min,
      totalMinutes: total_min,
      externalPercentage: external_pct,
      classification: currentClassification,
    },
    target: { totalMinutes: estimatedTarget, reduction_pct: 50 },
    recommendations,
    smedStage: external_pct > 30 ? 'level-3-optimized' : external_pct > 15 ? 'level-2-improving' : 'level-1-initial',
    nextSteps: ['Map each internal step', 'Time study each external step', 'Convert internal to external'],
  };
}

module.exports = {
  name: 'lean-manufacturing',
  description: 'Lean tools — Kaizen event planning, takt time calculation with capacity analysis, VSM generation, SMED analysis',
  tools: ['run-kaizen', 'calculate-takt-time', 'create-value-stream-map', 'smed-analysis'],
  async execute(tool, args, context) {
    logger.info(`[Skill:lean-manufacturing] ${tool}`);
    switch (tool) {
      case 'run-kaizen': return runKaizen(args);
      case 'calculate-takt-time': return calculateTaktTime(args);
      case 'create-value-stream-map': return createValueStreamMap(args);
      case 'smed-analysis': return smedAnalysis(args);
      default: throw new Error(`Unknown tool: ${tool}`);
    }
  }
};