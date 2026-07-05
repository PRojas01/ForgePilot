const logger = require('../../../lib/logger');
const discovery = require('../../../cli/src/discovery');

module.exports = {
  name: 'tool-discovery',
  goal: 'Continuously scan external registries (npm, GitHub) for new industrial tools and MCP servers, and queue them as candidates for the component catalog',
  interval: 86400000, // 24h — external registries change slowly and GitHub rate-limits unauthenticated search
  condition: () => typeof globalThis.fetch === 'function',
  action: async () => {
    logger.info('[Discovery] Scanning external sources...');
    try {
      const { candidates, alreadySeen, errors } = await discovery.discover();
      for (const err of errors) logger.warn(`[Discovery] Source error: ${err}`);
      logger.info(`[Discovery] ${candidates.length} new candidates queued (${alreadySeen} already known)`);
      for (const c of candidates) {
        logger.info(`[Discovery]   [${c.score}] ${c.id} → ${c.suggestedCategory}`);
      }
      if (candidates.length > 0) {
        logger.info('[Discovery] Review with: forgepilot discover review');
      }
    } catch (e) {
      logger.error(`[Discovery] Scan failed: ${e.message}`);
    }
  },
  stop: () => {
    logger.info('[Discovery] Loop stopped');
  }
};
