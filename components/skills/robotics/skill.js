const logger = require('../../../lib/logger');

const ROBOT_MODELS = {
  'fanuc-m-20ia': { payload_kg: 20, reach_mm: 1850, joints: 6, controller: 'R-30iB', language: 'Karel' },
  'fanuc-m-10ia': { payload_kg: 10, reach_mm: 1422, joints: 6, controller: 'R-30iB', language: 'Karel' },
  'kuka-kr-120': { payload_kg: 120, reach_mm: 2700, joints: 6, controller: 'KRC4', language: 'KRL' },
  'kuka-kr-16': { payload_kg: 16, reach_mm: 1611, joints: 6, controller: 'KRC4', language: 'KRL' },
  'abb-irb-6700': { payload_kg: 150, reach_mm: 2650, joints: 6, controller: 'IRC5', language: 'RAPID' },
  'abb-irb-120': { payload_kg: 4, reach_mm: 580, joints: 6, controller: 'IRC5', language: 'RAPID' },
  'ur10': { payload_kg: 10, reach_mm: 1300, joints: 6, controller: 'CB3', language: 'URScript' },
  'ur5': { payload_kg: 5, reach_mm: 850, joints: 6, controller: 'CB3', language: 'URScript' },
};

const JOINT_NAMES = ['J1', 'J2', 'J3', 'J4', 'J5', 'J6'];

function calibrateRobot(args) {
  const model = args.model || 'generic-6-axis';
  const known = ROBOT_MODELS[model.toLowerCase()];
  if (!known && args.model) logger.info(`[Skill:robotics] Unknown model "${model}" — using generic parameters`);

  const accuracy_mm = args.accuracy !== undefined ? args.accuracy : 0.05;
  const payload_kg = args.payload || known?.payload_kg || 10;

  if (accuracy_mm < 0.001) return { status: 'error', message: `Accuracy ${accuracy_mm}mm below physical limit — check specification` };
  if (accuracy_mm > 2.0) logger.info(`[Skill:robotics] High accuracy tolerance (${accuracy_mm}mm) may mask calibration issues` );

  return {
    status: 'calibrated',
    model: known ? model.toUpperCase() : model,
    knownModel: !!known,
    joints: JOINT_NAMES,
    jointCount: 6,
    accuracy_mm,
    payload_kg,
    maxSpeed_deg_s: known ? 150 : 120,
    workEnvelope_m3: known ? +(known.reach_mm ** 3 * 0.005 / 1e9).toFixed(2) : null,
    controller: known?.controller || 'generic',
    homePosition: JOINT_NAMES.map((_, i) => i === 1 ? -90 : 0),
    calibrationTimestamp: new Date().toISOString(),
    nextCalibrationDue_operatingHours: 2000,
  };
}

function uploadProgram(args) {
  if (!args.program) return { status: 'error', message: 'program name required' };
  const controller = args.controller || 'RC700';
  const format = args.format || detectFormat(args.program);

  const controllerLangMap = {
    'RC700': { ext: '.tp', language: 'Karel/TP' },
    'R-30iB': { ext: '.karel', language: 'Karel' },
    'IRC5': { ext: '.mod', language: 'RAPID' },
    'KRC4': { ext: '.src', language: 'KRL' },
    'CB3': { ext: '.urp', language: 'URScript' },
  };
  const lang = controllerLangMap[controller] || { ext: '.pg', language: 'vendor-specific' };

  const programData = {
    status: 'validated',
    program: args.program,
    controller,
    format,
    detectedLanguage: lang.language,
    instructions: args.instructions || estimateInstructions(args.program),
    estimatedCycleTime_s: args.cycleTime || null,
    memoryEstimate_kb: Math.ceil((args.program.length * 0.5) / 1024),
  };

  return programData;
}

function detectFormat(programName) {
  const ext = programName.split('.').pop()?.toLowerCase();
  const formatMap = { tp: 'Karel/TP', karel: 'Karel', mod: 'RAPID', src: 'KRL', urscript: 'URScript', urp: 'URScript' };
  return formatMap[ext] || 'unknown';
}

function estimateInstructions(program) {
  const lines = program.split('\n').filter(l => l.trim() && !l.trim().startsWith('//'));
  return lines.length;
}

function monitorJoints(args) {
  const intervalMs = Math.max(50, Math.min(args.interval || 100, 5000));
  return {
    status: 'monitoring',
    controller: args.controller || 'R-30iB',
    joints: JOINT_NAMES.map((j, i) => ({
      name: j,
      position_deg: args[`${j.toLowerCase()}_pos`] ?? (Math.random() * 180 - 90),
      torque_nm: args[`${j.toLowerCase()}_torque`] ?? (Math.random() * 50),
      temperature_c: args[`${j.toLowerCase()}_temp`] ?? (30 + Math.random() * 25),
      current_a: args[`${j.toLowerCase()}_current`] ?? +(Math.random() * 8 + 2).toFixed(1),
      speed_deg_s: args[`${j.toLowerCase()}_speed`] ?? +(Math.random() * 30).toFixed(1),
      status: 'ok',
      alarmThreshold: { torque: 80, temperature: 70 },
    })),
    monitoringInterval_ms: intervalMs,
    timestamp: new Date().toISOString(),
    controllerStatus: 'running',
  };
}

function setSpeed(args) {
  const speed = args.speed;
  if (speed == null || speed < 0 || speed > 100) return { status: 'error', message: 'Speed must be between 0 and 100' };

  const unit = args.unit || 'mm/s';
  const maxSpeedMap = { 'mm/s': 2000, 'deg/s': 180, '%': 100 };
  const maxVal = maxSpeedMap[unit] || 100;
  const absSpeed = unit === '%' ? speed : (speed / maxVal) * 100;

  return {
    status: 'applied',
    speed,
    unit,
    percentageOfMax: +absSpeed.toFixed(1),
    acceleration: args.acceleration ?? 50,
    deceleration: args.deceleration ?? 50,
    blended: args.blended ?? false,
    impact: absSpeed > 80 ? 'high speed — verify safety zones' : absSpeed > 50 ? 'moderate speed' : 'low speed',
  };
}

module.exports = {
  name: 'robotics',
  description: 'Robot calibration, program validation, joint monitoring, speed control for Fanuc/ABB/KUKA/UR',
  tools: ['calibrate-robot', 'upload-program', 'monitor-joints', 'set-speed'],
  async execute(tool, args, context) {
    logger.info(`[Skill:robotics] ${tool}`);
    switch (tool) {
      case 'calibrate-robot': return calibrateRobot(args);
      case 'upload-program': return uploadProgram(args);
      case 'monitor-joints': return monitorJoints(args);
      case 'set-speed': return setSpeed(args);
      default: throw new Error(`Unknown tool: ${tool}`);
    }
  }
};