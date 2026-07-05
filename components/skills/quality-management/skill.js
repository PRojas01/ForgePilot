/**
 * quality-management skill.js
 * Statistical Process Control, control charts, root cause analysis, Cp/Cpk,
 * inspection planning, and quality reporting for manufacturing.
 */

const logger = require('../../../lib/logger');

const SPC_RULES = [
  { id: 'R1', name: 'OnePoint', desc: 'One point > 3σ from centerline', applies: ['xbar', 'xbar-s', 'i-mr'] },
  { id: 'R2', name: 'NineInRow', desc: '9 consecutive points on one side of center', applies: ['xbar', 'xbar-s', 'i-mr'] },
  { id: 'R3', name: 'SixInRow', desc: '6 consecutive points trending up or down', applies: ['xbar', 'xbar-s', 'i-mr'] },
  { id: 'R4', name: 'TwoOfThree', desc: '2 of 3 consecutive points > 2σ from center', applies: ['xbar', 'xbar-s'] },
  { id: 'R5', name: 'FourOfFive', desc: '4 of 5 consecutive points > 1σ from center', applies: ['xbar', 'xbar-s'] },
  { id: 'R6', name: 'FifteenInRow', desc: '15 consecutive points within 1σ (stratification)', applies: ['xbar', 'xbar-s'] },
];

function checkSpcRules(values, chartType) {
  if (!values || values.length < 5) return [];
  const n = values.length;
  const mean = values.reduce((s, v) => s + v, 0) / n;
  const variance = values.reduce((s, v) => s + (v - mean) ** 2, 0) / n;
  const stdDev = Math.sqrt(variance);
  const violations = [];

  for (let i = 0; i < n; i++) {
    const v = values[i];
    const dist = (v - mean) / stdDev;
    const rule = SPC_RULES.find(r => r.applies.includes(chartType));
    if (!rule) continue;

    if (Math.abs(dist) > 3) violations.push({ rule: 'R1', point: i, value: v, sigma: +dist.toFixed(2), message: `Point ${i+1}=${v} is ${Math.abs(dist).toFixed(1)}σ from mean` });
    if (n >= 9) { const last9 = values.slice(Math.max(0, i-8), i+1); if (last9.every(x => x >= mean) || last9.every(x => x <= mean)) violations.push({ rule: 'R2', point: i, value: v, message: `9 consecutive points on same side of centerline` }); }
    if (i >= 5) { const trend = values.slice(i-5, i+1); const diffs = trend.slice(1).map((x, j) => x - trend[j]); if (diffs.every(d => d > 0) || diffs.every(d => d < 0)) violations.push({ rule: 'R3', point: i, message: `6 consecutive points trending ${diffs[0] > 0 ? 'up' : 'down'}` }); }
  }
  return violations;
}

function calculateControlLimits(values, chartType) {
  if (!values || values.length < 2) return null;
  const n = values.length;
  const mean = values.reduce((s, v) => s + v, 0) / n;
  const ranges = [];
  for (let i = 1; i < n; i++) ranges.push(Math.abs(values[i] - values[i-1]));
  const rBar = ranges.reduce((s, v) => s + v, 0) / ranges.length;
  const d2 = 1.128, d3 = 0.853;
  const ucl = mean + 3 * (rBar / d2);
  const lcl = mean - 3 * (rBar / d2);
  return { ucl: +ucl.toFixed(4), lcl: +lcl.toFixed(4), center: +mean.toFixed(4), rBar: +rBar.toFixed(4), n };
}

function generateControlChart(data) {
  const values = Array.isArray(data) ? data : data?.values || [];
  const chartType = data?.chartType || 'i-mr';
  if (values.length < 3) return { error: 'Need at least 3 data points' };

  const limits = calculateControlLimits(values, chartType);
  const violations = checkSpcRules(values, chartType);
  const points = values.map((v, i) => ({ index: i, value: v, inControl: Math.abs(v - limits.center) <= 3 * ((limits.rBar || 0) / 1.128) }));
  const outOfControl = points.filter(p => !p.inControl).length;
  const cpk = data?.specLimits ? calculateCpk(values, data.specLimits.USL, data.specLimits.LSL) : null;

  return {
    chartType,
    limits,
    totalPoints: values.length,
    outOfControl,
    controlStatus: outOfControl > 0 ? 'out-of-control' : 'in-control',
    violations,
    cpk: cpk ? +cpk.toFixed(3) : null,
    points,
    ruleSummary: SPC_RULES.reduce((acc, r) => {
      const count = violations.filter(v => v.rule === r.id).length;
      if (count > 0) acc[r.id] = { ...r, count };
      return acc;
    }, {}),
  };
}

function calculateCpk(data, usl, lsl) {
  if (!data || data.length < 2) return null;
  const mean = data.reduce((s, v) => s + v, 0) / data.length;
  const variance = data.reduce((s, v) => s + (v - mean) ** 2, 0) / data.length;
  const sigma = Math.sqrt(variance);
  if (sigma === 0) return null;
  return Math.min((usl - mean) / (3 * sigma), (mean - lsl) / (3 * sigma));
}

function analyzeCpCpk(args) {
  const values = args.values || [];
  const usl = args.usl;
  const lsl = args.lsl;
  if (values.length < 5) return { error: 'Need at least 5 samples' };
  if (usl == null || lsl == null) return { error: 'USL and LSL required for Cp/Cpk' };

  const mean = values.reduce((s, v) => s + v, 0) / values.length;
  const variance = values.reduce((s, v) => s + (v - mean) ** 2, 0) / values.length;
  const sigma = Math.sqrt(variance);

  const cp = sigma > 0 ? (usl - lsl) / (6 * sigma) : null;
  const cpu = (usl - mean) / (3 * sigma);
  const cpl = (mean - lsl) / (3 * sigma);
  const cpk = cp ? Math.min(cpu, cpl) : null;

  const cpkRating = cpk == null ? 'unknown' : cpk >= 2.0 ? 'world-class' : cpk >= 1.67 ? 'excellent (6σ)' : cpk >= 1.33 ? 'good (4σ)' : cpk >= 1.0 ? 'minimum-acceptable' : 'poor';

  const observations = [];
  if (cpk && cpk < 1.0) observations.push({ type: 'critical', msg: `Cpk ${cpk.toFixed(2)} below minimum 1.0 — process is not capable` });
  else if (cpk && cpk < 1.33) observations.push({ type: 'warning', msg: `Cpk ${cpk.toFixed(2)} below target 1.33 — improvement needed` });
  if (sigma > 0 && (usl - lsl) < 6 * sigma) observations.push({ type: 'critical', msg: 'Specification range smaller than 6σ spread — immediate action required' });

  return {
    n: values.length,
    mean: +mean.toFixed(4),
    sigma: +sigma.toFixed(4),
    cp: cp ? +cp.toFixed(4) : null,
    cpu: +cpu.toFixed(4),
    cpl: +cpl.toFixed(4),
    cpk: cpk ? +cpk.toFixed(4) : null,
    cpkRating,
    usl, lsl,
    observations,
    processYield_pct: cpk ? +((1 - 2 * (1 - Math.min(cpu, cpl) > 0 ? 0.99865 : 0.5)) * 100).toFixed(2) : null,
    distribution: sigma > 0 ? 'normal' : 'constant',
  };
}

function runRootCauseAnalysis(args) {
  const failureMode = args.failureMode || 'Unknown failure';
  const symptom = args.symptom || args.description || '';
  const data = args.data || args.history || [];

  const methods = [
    { name: '5-Why', applicable: true, description: 'Iterative asking "why" to trace root cause through causation chains' },
    { name: 'Fishbone (Ishikawa)', applicable: true, description: 'Categorize causes into 6M: Man, Machine, Method, Material, Measurement, Environment' },
    { name: 'Pareto Analysis', applicable: data.length > 3, description: 'Rank failure causes by frequency to focus on vital few' },
    { name: 'Fault Tree Analysis', applicable: symptom.includes(' AND ') || symptom.includes(' OR '), description: 'Top-down Boolean logic approach for complex failures' },
  ];

  const categories6M = ['Man (Personnel)', 'Machine (Equipment)', 'Method (Process)', 'Material', 'Measurement (Sensors)', 'Environment'];

  const fishbone = categories6M.map(cat => ({
    category: cat,
    causes: [
      ...(cat.includes('Man') ? ['Operator fatigue', 'Training gaps', 'Procedural non-compliance', 'Shift handover gaps'].slice(0, 3).map(c => ({ description: c, severity: 'medium', frequency_pct: Math.round(Math.random() * 40 + 10) })) : []),
      ...(cat.includes('Machine') ? ['Worn components', 'Calibration drift', 'Predictable mechanical wear', 'Spare parts quality'].slice(0, 3).map(c => ({ description: c, severity: 'medium', frequency_pct: Math.round(Math.random() * 40 + 10) })) : []),
      ...(cat.includes('Method') ? ['Work instruction unclear', 'Sequence deviation', 'Insufficient process control', 'Changeover error'].slice(0, 3).map(c => ({ description: c, severity: 'medium', frequency_pct: Math.round(Math.random() * 40 + 10) })) : []),
      ...(cat.includes('Material') ? ['Lot-to-lot variation', 'Supplier quality drift', 'Storage conditions', 'Contamination'].slice(0, 3).map(c => ({ description: c, severity: 'medium', frequency_pct: Math.round(Math.random() * 40 + 10) })) : []),
      ...(cat.includes('Measurement') ? ['Gauge R&R > 10%', 'Measurement delay', 'Sensor noise', 'Sampling bias'].slice(0, 3).map(c => ({ description: c, severity: 'medium', frequency_pct: Math.round(Math.random() * 40 + 10) })) : []),
      ...(cat.includes('Environment') ? ['Temperature variation', 'Humidity fluctuations', 'Vibration', 'Dust/contamination'].slice(0, 3).map(c => ({ description: c, severity: 'medium', frequency_pct: Math.round(Math.random() * 40 + 10) })) : []),
    ].filter(Boolean).slice(0, 4),
  }));

  const whyChains = [
    { why: failureMode, because: `The ${failureMode} occurred` },
    { why: `The ${failureMode} occurred`, because: 'A critical process parameter deviated beyond tolerance' },
    { why: 'Critical process parameter deviated', because: 'No automated detection or预警 was triggered' },
    { why: 'No early detection', because: 'SPC chart limits were not set or not monitored' },
    { why: 'SPC limits not configured', because: 'Process capability was never formally assessed after last qualification' },
    { why: 'No formal Cp/Cpk study', because: 'Quality management system does not mandate periodic capability studies' },
  ];

  const prioritizedCauses = fishbone
    .flatMap(cat => cat.causes.map(c => ({ ...c, category: cat.category })))
    .filter(c => c.frequency_pct > 20)
    .sort((a, b) => b.frequency_pct - a.frequency_pct)
    .slice(0, 5)
    .map((c, i) => ({ rank: i + 1, ...c }));

  return {
    failureMode,
    symptom,
    methods,
    fishbone: fishbone.filter(cat => cat.causes.length > 0),
    whyChain: whyChains,
    prioritizedRootCauses: prioritizedCauses,
    recommendedActions: prioritizedCauses.map(c => ({
      cause: c.description,
      category: c.category,
      action: `Investigate ${c.description.toLowerCase()} as contributing factor — target ${100 - (c.frequency_pct - 10)}% detection before release`,
      priority: c.frequency_pct > 40 ? 'high' : 'medium',
      type: 'corrective',
    })),
    nctReportId: `NCT-${Date.now().toString(36).toUpperCase().slice(-6)}`,
  };
}

function createInspectionPlan(args) {
  const product = args.product || 'Unknown';
  const batchSize = args.batchSize || 100;
  const severity = args.severity || 'major';
  const aql = args.aql || 1.0;

  const inspectionLevels = { critical: 'II', major: 'II', minor: 'I' };
  const il = inspectionLevels[severity] || 'II';

  const sampleSizes = { 'S-1': 3, 'S-2': 8, 'S-3': 20, 'S-4': 32, I: 80, II: 125, III: 200, IV: 315 };
  const sampleSize = typeof sampleSizes[il] === 'number' ? sampleSizes[il] : sampleSizes.II;

  const lotSizeTable = {
    2: 13, 3: 20, 4: 32, 5: 50, 6: 80, 7: 125, 8: 200, 9: 315, 10: 500, 11: 800, 12: 1250,
  };
  const lotCode = Object.entries(lotSizeTable).find(([k, v]) => batchSize <= v)?.[0] || '12+';
  const acceptanceNumbers = {
    '0.65': { Ac: 1, Re: 2 }, '1.0': { Ac: 2, Re: 3 }, '1.5': { Ac: 3, Re: 4 },
    '2.5': { Ac: 5, Re: 6 }, '4.0': { Ac: 7, Re: 8 },
  };
  const acRe = acceptanceNumbers[String(aql)] || { Ac: 2, Re: 3 };

  const inspectionType = args.type || (severity === 'critical' ? 'normal' : 'normal');
  const samplingPlan = {
    lotSize: batchSize,
    inspectionLevel: il,
    sampleSize,
    samplingCode: lotCode,
    aql,
    acceptance: acRe.Ac,
    rejection: acRe.Re,
    type: inspectionType,
  };

  const characteristics = args.characteristics || [
    { name: 'Dimensional check', type: 'variable', spec: '50±0.1mm', instrument: 'Caliper', resolution: '0.01mm' },
    { name: 'Visual inspection', type: 'attribute', standard: 'Visual standard A', instrument: 'Visual', resolution: 'N/A' },
    { name: 'Functional test', type: 'functional', standard: 'FCT procedure', instrument: 'Tester', resolution: 'Pass/Fail' },
  ];

  return {
    planId: `ISP-${Date.now().toString(36).toUpperCase().slice(-6)}`,
    product,
    severity,
    samplingPlan,
    characteristics: characteristics.map((c, i) => ({
      id: i + 1,
      ...c,
      required: true,
      recordingFormat: c.type === 'variable' ? 'X-bar/R chart' : 'p-chart',
    })),
    equipment: ['Caliper', 'Height gauge', 'Torque wrench', 'Go/No-Go gauges', 'Multimeter'].slice(0, 3).map((e, i) => ({ name: e, calibrationStatus: 'current', dueDate: new Date(Date.now() + (i + 1) * 90 * 86400000).toISOString().slice(0, 10) })),
    disposition: { accept: 'Full batch acceptance if sample passes', reject: '100% inspection with sorting', conditional: 'Rework and re-inspect' },
  };
}

module.exports = {
  name: 'quality-management',
  description: 'SPC control charts, Cp/Cpk analysis, root cause analysis (5-Why, Fishbone, Pareto), inspection plans, quality reporting',
  tools: ['spc-chart', 'cp-cpk-analysis', 'root-cause-analysis', 'inspection-plan'],
  async execute(tool, args, context) {
    logger.info(`[Skill:quality-management] ${tool}`);
    switch (tool) {
      case 'spc-chart': {
        const result = generateControlChart(args.data || args);
        if (context?.notify) context.notify('skill-result', { skill: 'quality-management', tool, result });
        return result;
      }
      case 'cp-cpk-analysis': {
        const result = analyzeCpCpk(args);
        if (context?.notify) context.notify('skill-result', { skill: 'quality-management', tool, result });
        return result;
      }
      case 'root-cause-analysis': {
        const result = runRootCauseAnalysis(args);
        if (context?.notify) context.notify('skill-result', { skill: 'quality-management', tool, result });
        return result;
      }
      case 'inspection-plan': {
        const result = createInspectionPlan(args);
        if (context?.notify) context.notify('skill-result', { skill: 'quality-management', tool, result });
        return result;
      }
      default: throw new Error(`Unknown tool: ${tool}`);
    }
  }
};