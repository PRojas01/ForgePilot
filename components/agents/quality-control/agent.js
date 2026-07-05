const logger = require('../../../lib/logger');

module.exports = {
  name: 'quality-control',
  description: 'Monitors SPC violations, generates quality reports, interfaces with metrics context',
  tools: ['check-spc', 'generate-report', 'log-defect', 'run-inspection'],
  async execute(context, input) {
    const samples = context.getLatestSamples(20);
    const stations = context.getStations();
    const rules = context.getSpcRules();
    const violations = [];

    for (const station of stations) {
      for (const rule of rules) {
        const result = rule.evaluate(station.chart);
        if (result.violated) {
          violations.push({ stationId: station.id, rule: rule.name, detail: result.detail });
        }
      }
    }

    const defectRate = violations.length > 0
      ? ((violations.length / (stations.length * rules.length)) * 100).toFixed(1)
      : '0.0';

    logger.info(`[Agent:quality-control] Checked ${stations.length} stations, found ${violations.length} violations, defect rate ${defectRate}%`);

    return {
      status: violations.length > 0 ? 'alert' : 'nominal',
      stationsChecked: stations.length,
      violationsFound: violations.length,
      defectRate: defectRate + '%',
      violations: violations.slice(0, 5),
      report: {
        summary: violations.length > 0
          ? `${violations.length} SPC violation(s) detected across ${stations.length} stations`
          : 'All stations in control — no violations detected',
        timestamp: new Date().toISOString()
      }
    };
  },
  async stop() {
    logger.info('[Agent:quality-control] Stopping');
    return { status: 'stopped' };
  }
};
