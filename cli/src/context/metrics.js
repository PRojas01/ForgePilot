const logger = require('../utils/logger');

function rand(min, max) {
  return parseFloat((Math.random() * (max - min) + min).toFixed(3));
}

function gaussianRand(mean, std) {
  const u1 = Math.random();
  const u2 = Math.random();
  const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  return parseFloat((mean + z * std).toFixed(3));
}

const SAMPLE_PARAMS = [
  { name: 'temperature', unit: '°C', mean: 85, std: 2 },
  { name: 'pressure', unit: 'bar', mean: 4.5, std: 0.3 },
  { name: 'flow_rate', unit: 'L/min', mean: 120, std: 5 },
  { name: 'vibration', unit: 'mm/s', mean: 2.1, std: 0.4 },
  { name: 'torque', unit: 'Nm', mean: 45, std: 3 }
];

function createMetricsContext(mode, config) {
  const paramConfig = (config && config.params) || SAMPLE_PARAMS;

  const context = {
    getLatestSamples: (...args) => {
      const [lineId, stationId] = args;
      if (args.length === 1 && typeof lineId === 'number') {
        const count = lineId;
        return Array.from({ length: count }, () => {
          const param = paramConfig[Math.floor(Math.random() * paramConfig.length)];
          return {
            id: `SMP-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            timestamp: new Date().toISOString(),
            param: param.name,
            value: gaussianRand(param.mean, param.std),
            unit: param.unit
          };
        });
      }

      const lineIdx = lineId ? parseInt(lineId.replace('LINE-', '')) - 1 : 0;
      const stIdx = stationId ? parseInt(stationId.split('ST')[1]) - 1 : 0;
      const baseTemp = 80 + lineIdx * 5 + stIdx * 2;

      return Array.from({ length: 20 }, (_, i) => {
        const param = paramConfig[i % paramConfig.length];
        return {
          id: `SMP-${lineId || 'LINE-01'}-${stationId || 'ST1'}-${i + 1}`,
          timestamp: new Date(Date.now() - (20 - i) * 60000).toISOString(),
          param: param.name,
          value: gaussianRand(baseTemp + Math.random() * 10, param.std),
          unit: param.unit,
          lineId,
          stationId
        };
      });
    },

    getRUL: (lineId) => {
      const base = 100 + Math.floor(Math.random() * 400);
      logger.debug(`[Metrics] RUL for ${lineId || 'all'}: ${base}h`);
      return base;
    }
  };

  return context;
}

module.exports = { createMetricsContext };
