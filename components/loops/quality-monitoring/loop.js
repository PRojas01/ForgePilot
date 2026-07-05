const logger = require('../../../lib/logger');

module.exports = {
  name: 'quality-monitoring',
  goal: 'Detect out-of-control SPC conditions and alert before defect batches are produced',
  interval: 60000,
  condition: (ctx) => {
    const samples = ctx.getLatestSamples(5);
    logger.debug(`[QM] Fetched ${samples.length} sample groups`);
    return samples.length >= 5;
  },
  action: (ctx) => {
    const rules = ctx.getSpcRules();
    const violations = [];
    for (const station of ctx.getStations()) {
      for (const rule of rules) {
        const result = rule.evaluate(station.chart);
        if (result.violated) {
          logger.warn(`[QM] Rule "${rule.name}" violated at ${station.id}`);
          violations.push({ stationId: station.id, rule: rule.name, detail: result.detail });
        }
      }
    }
    if (violations.length > 0) {
      ctx.raiseAlerts({ type: 'spc_violation', violations });
      logger.info(`[QM] ${violations.length} SPC violation(s) alerted`);
    } else {
      logger.info('[QM] All stations in control');
    }
  },
  stop: (ctx) => {
    logger.info('[QM] Loop stopping — no further SPC evaluations');
    ctx.clearAlertBuffer();
  }
};
