const logger = require('../../../lib/logger');

module.exports = {
  name: 'continuous-improvement',
  goal: 'Identify bottlenecks and suggest Kaizen improvements to raise OEE above 85%',
  interval: 300000,
  condition: (ctx) => {
    const oee = ctx.getOEE();
    logger.info(`[CI] Current OEE: ${(oee * 100).toFixed(1)}%`);
    return oee < 0.85;
  },
  action: (ctx) => {
    const lines = ctx.getProductionLines();
    for (const line of lines) {
      const bottleneck = line.stations
        .map(s => ({ ...s, score: s.availability * s.performance * s.quality }))
        .sort((a, b) => a.score - b.score)[0];
      if (bottleneck && bottleneck.score < 0.85) {
        logger.warn(`[CI] Bottleneck detected: ${line.id} / ${bottleneck.name} (score=${(bottleneck.score * 100).toFixed(1)}%)`);
        ctx.suggestImprovement({
          lineId: line.id,
          station: bottleneck.name,
          currentScore: bottleneck.score,
          suggestions: bottleneck.generateKaizenIdeas()
        });
      }
    }
  },
  stop: (ctx) => {
    logger.info('[CI] Loop stopping — final OEE snapshot logged');
    ctx.snapshotOEE();
  }
};
