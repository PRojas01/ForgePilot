const logger = require('../utils/logger');

function rand(min, max) {
  return parseFloat((Math.random() * (max - min) + min).toFixed(2));
}

function buildLines(count) {
  const lines = [];
  const lineNames = ['Assembly', 'Packaging', 'Machining'];
  for (let i = 0; i < count; i++) {
    const lineId = `LINE-${String(i + 1).padStart(2, '0')}`;
    const stations = [];
    for (let j = 0; j < 4; j++) {
      const avail = rand(0.90, 0.99);
      const perf = rand(0.85, 0.95);
      const qual = rand(0.95, 1.00);
      stations.push({
        id: `${lineId}-ST${j + 1}`,
        name: `Station ${j + 1}`,
        availability: avail,
        performance: perf,
        quality: qual,
        score: parseFloat((avail * perf * qual).toFixed(4)),
        generateKaizenIdeas: function () {
          const ideas = [
            'Reduce changeover time by implementing SMED',
            'Add visual inspection station',
            'Increase preventive maintenance frequency',
            'Upgrade pneumatic actuators to servo drives',
            'Install real-time monitoring dashboard'
          ];
          const shuffled = ideas.sort(() => Math.random() - 0.5);
          return shuffled.slice(0, 3);
        }
      });
    }
    lines.push({
      id: lineId,
      name: `${lineNames[i % lineNames.length]} Line ${i + 1}`,
      stations
    });
  }
  return lines;
}

function createPlantContext(mode, config) {
  const lineCount = (config && config.lineCount) || 3;
  const lines = buildLines(lineCount);

  const context = {
    getLines: () => lines,

    getProductionLines: () => lines,

    getStations: () => lines.flatMap(l =>
      l.stations.map(s => ({
        ...s,
        lineId: l.id,
        chart: {
          mean: s.performance,
          ucl: Math.min(s.performance + 0.05, 1),
          lcl: Math.max(s.performance - 0.05, 0),
          values: Array.from({ length: 20 }, () => rand(s.performance - 0.02, s.performance + 0.02))
        }
      }))
    ),

    getOEE: () => {
      const lineOEEs = lines.map(line => {
        const stationOEEs = line.stations.map(s => s.availability * s.performance * s.quality);
        return stationOEEs.reduce((a, b) => a + b, 0) / stationOEEs.length;
      });
      return lineOEEs.reduce((a, b) => a + b, 0) / lineOEEs.length;
    },

    snapshotOEE: () => {
      const oee = context.getOEE();
      logger.info(`[Plant] OEE Snapshot: ${(oee * 100).toFixed(1)}%`);
      for (const line of lines) {
        const lineOEE = line.stations
          .map(s => s.availability * s.performance * s.quality)
          .reduce((a, b) => a + b, 0) / line.stations.length;
        logger.info(`[Plant]   ${line.id}: ${(lineOEE * 100).toFixed(1)}%`);
      }
      return oee;
    },

    getAssets: () => {
      return lines.flatMap(line =>
        line.stations.map(s => ({
          id: s.id,
          name: `${line.name} - ${s.name}`,
          remainingUsefulLife: rand(100, 500),
          rulThreshold: 200
        }))
      );
    },

    getSpcRules: () => {
      return [
        {
          name: 'Rule 1 — Point beyond 3σ',
          evaluate: (chart) => {
            const latest = chart.values[chart.values.length - 1];
            const violated = latest > chart.ucl || latest < chart.lcl;
            return { violated, detail: violated ? `Value ${latest.toFixed(3)} outside limits` : 'In control' };
          }
        },
        {
          name: 'Rule 2 — 2 of 3 beyond 2σ',
          evaluate: (chart) => {
            const tail = chart.values.slice(-3);
            const beyond2s = tail.filter(v => Math.abs(v - chart.mean) > 2 * (chart.ucl - chart.mean) / 3);
            const violated = beyond2s.length >= 2;
            return { violated, detail: violated ? '2 of last 3 beyond 2σ' : 'In control' };
          }
        },
        {
          name: 'Rule 3 — 4 of 5 beyond 1σ',
          evaluate: (chart) => {
            const tail = chart.values.slice(-5);
            const beyond1s = tail.filter(v => Math.abs(v - chart.mean) > 1 * (chart.ucl - chart.mean) / 3);
            const violated = beyond1s.length >= 4;
            return { violated, detail: violated ? '4 of last 5 beyond 1σ' : 'In control' };
          }
        },
        {
          name: 'Rule 4 — 8 points one side',
          evaluate: (chart) => {
            const tail = chart.values.slice(-8);
            const above = tail.filter(v => v > chart.mean).length;
            const violated = above === 8 || above === 0;
            return { violated, detail: violated ? '8 consecutive points on one side of center' : 'In control' };
          }
        }
      ];
    }
  };

  return context;
}

module.exports = { createPlantContext };
