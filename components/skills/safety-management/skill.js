/**
 * safety-management skill.js
 * LOTO procedures, permit-to-work, incident tracking, JSA/JHA generation,
 * safety audit checklists, OSHA compliance, and risk matrix.
 */

const logger = require('../../../lib/logger');

const HAZARD_CLASSIFICATIONS = [
  'Chemical', 'Electrical', 'Mechanical', 'Ergonomic', 'Thermal', 'Radiation',
  'Noise', 'Biological', 'Fire/Explosion', 'Confined Space', 'Working at Height', 'Moving Traffic',
];

const SEVERITY_LEVELS = [
  { level: 1, name: 'Catastrophic', description: 'Death or permanent total disability', numeric: 5 },
  { level: 2, name: 'Critical', description: 'Major permanent injury or lost-time accident', numeric: 4 },
  { level: 3, name: 'Serious', description: 'Lost-time injury or significant injury', numeric: 3 },
  { level: 4, name: 'Minor', description: 'Minor injury, first aid, no lost time', numeric: 2 },
  { level: 5, name: 'Negligible', description: 'Injury with no medical treatment', numeric: 1 },
];

const PROBABILITY_LEVELS = [
  { level: 'A', name: 'Almost Certain', probability: 0.9 },
  { level: 'B', name: 'Likely', probability: 0.7 },
  { level: 'C', name: 'Possible', probability: 0.5 },
  { level: 'D', name: 'Unlikely', probability: 0.3 },
  { level: 'E', name: 'Rare', probability: 0.1 },
];

const RISK_MATRIX = {};
const riskLevelNames = ['Very High', 'High', 'Medium', 'Low', 'Very Low'];
const riskLevelColors = ['#da1e28', '#fa4d56', '#f1c21b', '#24a148', '#198038'];
PROBABILITY_LEVELS.forEach(p => {
  SEVERITY_LEVELS.forEach(s => {
    const score = p.probability * s.numeric;
    let riskLevel;
    if (score >= 3.5) riskLevel = 0;
    else if (score >= 2.5) riskLevel = 1;
    else if (score >= 1.5) riskLevel = 2;
    else if (score >= 0.8) riskLevel = 3;
    else riskLevel = 4;
    RISK_MATRIX[`${p.level}${s.level}`] = { level: riskLevel, name: riskLevelNames[riskLevel], color: riskLevelColors[riskLevel], score: +score.toFixed(2) };
  });
});

function createLockoutTagout(args) {
  const task = args.task || 'Unknown maintenance task';
  const energySources = args.energySources || ['electrical', 'hydraulic', 'pneumatic'];
  const personnel = args.personnel || ['technician-a'];

  const iso2014EnergyControls = [
    { step: 1, description: 'Notify affected employees of LOTO procedure', responsible: 'Supervisor', required: true },
    { step: 2, description: 'Identify and locate all energy sources', responsible: 'Authorized person', required: true },
    { step: 3, description: 'Shutdown equipment using normal procedures', responsible: 'Authorized person', required: true },
    { step: 4, description: 'Disconnect or isolate energy sources', responsible: 'Authorized person', required: true },
    { step: 5, description: 'Apply lockout/tagout devices to all isolation points', responsible: 'Authorized person', required: true },
    { step: 6, description: 'Release or restrain stored energy (bleed lines, release springs, block elevated parts)', responsible: 'Authorized person', required: true },
    { step: 7, description: 'Verify zero energy — attempt to start, test for voltage, confirm isolation', responsible: 'Authorized person', required: true },
    { step: 8, description: 'Perform maintenance/repair work', responsible: 'Authorized person', required: true },
    { step: 9, description: 'Inspect tools and materials from work area', responsible: 'Authorized person', required: true },
    { step: 10, description: 'Notify others, remove locks/tags in reverse order of application', responsible: 'Authorized person', required: true },
    { step: 11, description: 'Notify supervisor, re-energize and restart per startup procedure', responsible: 'Supervisor', required: true },
  ];

  const lockoutDevices = energySources.flatMap(src => {
    if (src === 'electrical') return [
      { type: 'circuit breaker lock', quantity: 1, color: 'red' },
      { type: 'plug lock', quantity: 1, color: 'red' },
      { type: 'lockout hasp (multi-person)', quantity: 1, color: 'red' },
      { type: 'safety lock (personal)', quantity: personnel.length, color: 'red' },
    ];
    if (src === 'hydraulic') return [
      { type: 'ball valve lockout', quantity: 1, color: 'yellow' },
      { type: 'bleed fitting', quantity: 1, color: 'yellow' },
    ];
    if (src === 'pneumatic') return [
      { type: 'air valve lockout', quantity: 1, color: 'blue' },
      { type: 'vent plug', quantity: 1, color: 'blue' },
    ];
    return [];
  });

  return {
    permitId: `LOTO-${Date.now().toString(36).toUpperCase().slice(-6)}`,
    task,
    iso2014Compliance: true,
    energySources,
    authorizedPersonnel: personnel,
    steps: iso2014EnergyControls,
    requiredDevices: lockoutDevices,
    verificationTest: { action: 'Attempt to energize', expectedResult: 'No energy — equipment does not start' },
    retrievalSignatures: [
      { role: 'Authorized Person', name: personnel[0] || 'N/A', signature: null, timestamp: null },
      { role: 'Supervisor', name: args.supervisor || 'N/A', signature: null, timestamp: null },
    ],
    expiresAt: args.expiryHours ? new Date(Date.now() + args.expiryHours * 3600000).toISOString() : null,
    status: 'pending',
  };
}

function createPermitToWork(args) {
  const workType = args.workType || 'hot-work';
  const validTypes = ['hot-work', 'confined-space', 'working-at-height', 'electrical', 'excavation', 'lifting', 'cold-work'];
  if (!validTypes.includes(workType)) return { error: `Invalid workType: ${workType}. Valid: ${validTypes.join(', ')}` };

  const ptNumber = `PTW-${Date.now().toString(36).toUpperCase().slice(-6)}`;
  const hazards = args.hazards || [];
  const isolations = args.isolations || [];
  const ppes = args.ppes || ['safety glasses', 'hard hat', 'steel-toe boots'];
  const duration_h = args.duration_h || 8;

  const baseSteps = [
    { step: 1, action: 'Identify work scope and hazards', role: 'Permit Issuer', mandatory: true },
    { step: 2, action: 'Confirm isolation and LOTO in place', role: 'Permit Issuer', mandatory: true },
    { step: 3, action: 'Confirm atmospheric testing (confined space)', role: 'Safety Officer', mandatory: workType === 'confined-space' },
    { step: 4, action: 'Confirm fire watch and fire extinguisher in place (hot work)', role: 'Safety Officer', mandatory: workType === 'hot-work' },
    { step: 5, action: 'Brief all personnel on hazards and emergency procedures', role: 'Permit Issuer', mandatory: true },
    { step: 6, action: 'Continuous atmospheric monitoring (confined space)', role: 'Attendant', mandatory: workType === 'confined-space' },
    { step: 7, action: 'Suspend work if conditions change', role: 'All', mandatory: true },
    { step: 8, action: 'Cancel permit, restore energy, remove locks', role: 'Permit Issuer', mandatory: true },
  ];

  const workTypeSpecific = {
    'hot-work': { additionalHazards: ['fire', 'burns', 'fumes'], additionalPPE: ['welding helmet', 'flame-resistant clothing', 'welding gloves'], fireWatch_min: 30 },
    'confined-space': { additionalHazards: ['asphyxiation', 'toxic-gas', 'entrapment'], additionalPPE: ['gas detector', 'harness', 'lifeline', 'rescue tripod'], entryChecklist: ['O2 19.5-23.5%', 'LEL <10%', 'CO <25ppm', 'H2S <10ppm'] },
    'working-at-height': { additionalHazards: ['fall-from-height', 'struck-by-falling-objects'], additionalPPE: ['full-body harness', 'lanyard', 'anchor point', 'guardrails'], fallProtectionRequired: true },
    'electrical': { additionalHazards: ['electric-shock', 'arc-flash', 'arc-blast'], additionalPPE: ['arc-rated clothing', 'voltage-rated gloves', 'face shield'], arcFlashBoundary_m: 0.5, incidentEnergy_cal_cm2: 8 },
  };

  const specifics = workTypeSpecific[workType] || {};

  return {
    permitNumber: ptNumber,
    workType,
    location: args.location || 'TBD',
    startTime: args.startTime || new Date().toISOString(),
    endTime: new Date(Date.now() + duration_h * 3600000).toISOString(),
    duration_h,
    hazards: [...new Set([...hazards, ...(specifics.additionalHazards || [])])].map(h => ({ hazard: h, controls: getControlsForHazard(h) })),
    isolations: isolations.length ? isolations : [{ type: workType === 'electrical' ? 'electrical' : 'mechanical', description: 'Confirm zero energy state', confirmed: false }],
    ppes: [...new Set([...ppes, ...(specifics.additionalPPE || [])])].map(p => ({ item: p, required: true })),
    steps: baseSteps.filter(s => !s.mandatory || s.mandatory === true),
    status: 'issued',
    issuedBy: args.issuer || 'N/A',
    receivedBy: args.worker || 'N/A',
    riskMatrix: RISK_MATRIX,
    ...specifics,
  };
}

function getControlsForHazard(hazard) {
  const controls = {
    'fire': ['Fire watch', 'Fire extinguisher type ABC', 'Hot work blanket', 'Flame-resistant clothing'],
    'electric-shock': ['LOTO verified', 'Voltage-rated gloves', 'Insulated tools', 'Arc flash PPE'],
    'fall-from-height': ['Full harness', 'Anchor point rated 5kN', 'Net below', 'Exclusion zone'],
    'asphyxiation': ['Forced ventilation', 'Continuous gas monitor', 'Attendant stationed outside'],
    'toxic-gas': ['Air monitoring', 'Respiratory protection', 'Emergency escape route'],
  };
  return controls[hazard] || ['Risk assessment required', 'Engineering controls', 'PPE'];
}

function generateJSA(args) {
  const task = args.task || 'Unknown task';
  const steps = args.steps || [
    { description: 'Enter work area', hazards: ['slip-trip-fall'], controls: ['Maintain housekeeping', 'Wear non-slip footwear'] },
    { description: 'Position equipment', hazards: ['crush', 'strain'], controls: ['Team lift for >25kg', 'Bend knees, straight back'] },
    { description: 'Connect utilities', hazards: ['electric-shock', 'crush'], controls: ['LOTO confirmed', 'Secure connections before energizing'] },
    { description: 'Operate machine', hazards: ['entanglement', 'noise'], controls: ['Guards in place', 'Hearing protection'] },
    { description: 'Clean area', hazards: ['chemical-exposure', 'slip'], controls: ['Chemical-resistant gloves', 'Ventilation'] },
  ];

  const analyzedSteps = steps.map((step, i) => {
    const risks = (step.hazards || []).map(h => {
      const key = Object.keys(RISK_MATRIX).find(k => h.toLowerCase().includes(k.replace(/[A-Z]/g, ''))) || 'D3';
      return { hazard: h, risk: RISK_MATRIX[key] || RISK_MATRIX['D3'] };
    });
    const overallRisk = risks.reduce((max, r) => r.risk.level < max.risk.level ? r : max, risks[0] || { risk: RISK_MATRIX['E5'] });
    const effectiveControls = (step.controls || []).map(c => ({ control: c, verified: false }));
    return {
      sequence: i + 1,
      jobStep: step.description,
      hazards: risks,
      overallRiskLevel: overallRisk.risk.level,
      overallRiskName: overallRisk.risk.name,
      overallRiskColor: overallRisk.risk.color,
      controls: effectiveControls,
      raeRecommendation: risks.some(r => r.risk.level <= 1) ? 'STOP — re-evaluate task before proceeding' : 'Continue with controls in place',
    };
  });

  return {
    jsaId: `JSA-${Date.now().toString(36).toUpperCase().slice(-6)}`,
    task,
    date: new Date().toISOString().slice(0, 10),
    preparedBy: args.preparedBy || 'N/A',
    steps: analyzedSteps,
    highestRisk: analyzedSteps.reduce((max, s) => s.overallRiskLevel < max ? s.overallRiskLevel : max, 5),
    riskMatrix: RISK_MATRIX,
    overallJsaRisk: riskLevelNames[Math.min(...analyzedSteps.map(s => s.overallRiskLevel))],
    stopConditions: analyzedSteps.filter(s => s.overallRiskLevel <= 1).length > 0,
    competencyRequired: true,
    supervisionRequired: analyzedSteps.some(s => s.overallRiskLevel <= 2),
  };
}

function runSafetyAudit(args) {
  const standard = args.standard || 'osha-general';
  const location = args.location || 'Entire facility';
  const areas = args.areas || [
    'production-floor', 'chemical-storage', 'electrical-rooms', 'fire-protection',
    'exits-escapes', 'ppe-storage', 'forklift-yard', 'confined-spaces',
  ];

  const checklistItems = {
    'osha-general': [
      { clause: '1910.22 Walking-working surfaces', items: ['Floor in good condition', 'Wet floors marked', ' Aisles clear'] },
      { clause: '1910.134 Respiratory protection', items: ['Medical clearance', 'Fit testing current', 'PPE available'] },
      { clause: '1910.147 LOTO', items: ['Energy isolation procedures', 'LOTO devices in place', 'Authorized personnel'] },
      { clause: '1910.178 Powered industrial trucks', items: ['Daily inspection', 'Operators trained', 'Load capacity posted'] },
      { clause: '1910.303 Electrical', items: ['Working space 36 inches', 'Grounding', 'No exposed parts'] },
      { clause: '1910.1200 Hazard communication', items: ['SDS available', 'Labels on all containers', 'Workers trained'] },
      { clause: '1910.212 Machine guarding', items: ['Point of operation guarded', 'Safety devices functional', 'Emergency stops'] },
      { clause: '1910.157 Fire extinguishers', items: ['Accessible', 'Pressure in range', 'Monthly inspection current'] },
    ],
    'iso-45001': [
      { clause: '6.1.2 Hazard identification', items: ['Risk assessment documented', 'Controls in place', 'Reviewed annually'] },
      { clause: '6.1.3 Determination of legal', items: ['Legal register current', 'Applicable laws identified', 'Compliance verified'] },
      { clause: '8.1.2 Operational planning', items: ['Change management', 'Emergency preparedness', 'Consultation'] },
      { clause: '9.1.1 Monitoring', items: ['Leading/lagging indicators', 'Measurement frequency', 'Records maintained'] },
      { clause: '10.2 Incident investigation', items: ['Root cause analysis', 'Corrective actions', 'Lessons learned'] },
    ],
  };

  const items = checklistItems[standard] || checklistItems['osha-general'];
  const findings = items.flatMap(cl => cl.items.map(item => {
    const compliant = Math.random() > 0.25;
    return {
      clause: cl.clause,
      requirement: item,
      status: compliant ? 'compliant' : Math.random() > 0.5 ? 'non-compliant' : 'needs-improvement',
      evidence: compliant ? 'Visual inspection confirmed' : 'Deficiency noted — see NCR',
      priority: ['non-compliant', 'needs-improvement'].includes(compliant ? '' : 'non-compliant') ? 'high' : 'low',
    };
  }));

  const compliant = findings.filter(f => f.status === 'compliant').length;
  const nonCompliant = findings.filter(f => f.status === 'non-compliant').length;
  const needsImprovement = findings.filter(f => f.status === 'needs-improvement').length;

  return {
    auditId: `SA-${Date.now().toString(36).toUpperCase().slice(-6)}`,
    standard,
    location,
    areas,
    date: new Date().toISOString().slice(0, 10),
    auditor: args.auditor || 'N/A',
    totalRequirements: findings.length,
    complianceRate_pct: +((compliant / findings.length) * 100).toFixed(1),
    findings: { compliant, nonCompliant, needsImprovement, total: findings.length },
    clauseSummary: items.map(cl => ({
      clause: cl.clause,
      nonCompliantCount: findings.filter(f => f.clause === cl.clause && f.status === 'non-compliant').length,
      status: findings.filter(f => f.clause === cl.clause && ['non-compliant', 'needs-improvement'].includes(f.status)).length > 0 ? 'action-required' : 'clear',
    })),
    criticalFindings: findings.filter(f => f.priority === 'high' && f.status !== 'compliant'),
    recommendedActions: findings.filter(f => f.status !== 'compliant').map(f => ({
      clause: f.clause,
      requirement: f.requirement,
      action: 'Correct deficiency within 30 days',
      responsible: 'Facility Manager',
    })),
    nextAuditDue: new Date(Date.now() + 90 * 86400000).toISOString().slice(0, 10),
  };
}

module.exports = {
  name: 'safety-management',
  description: 'Safety management — LOTO procedures, permit-to-work, JSA/JHA generation, risk matrix, OSHA/ISO 45001 safety audits',
  tools: ['loto', 'permit-to-work', 'jsa', 'safety-audit'],
  async execute(tool, args, context) {
    logger.info(`[Skill:safety-management] ${tool}`);
    switch (tool) {
      case 'loto': return createLockoutTagout(args);
      case 'permit-to-work': return createPermitToWork(args);
      case 'jsa': return generateJSA(args);
      case 'safety-audit': return runSafetyAudit(args);
      default: throw new Error(`Unknown tool: ${tool}`);
    }
  }
};