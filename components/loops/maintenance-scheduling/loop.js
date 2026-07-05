const logger = require('../../../lib/logger');

module.exports = {
  name: 'maintenance-scheduling',
  goal: 'Predict equipment failures and schedule preventive maintenance to maximize MTBF',
  interval: 600000,
  condition: (ctx) => {
    const assets = ctx.getAssets();
    logger.debug(`[MNT] Monitoring ${assets.length} assets`);
    return assets.some(a => a.remainingUsefulLife < a.rulThreshold);
  },
  action: (ctx) => {
    const assets = ctx.getAssets();
    for (const asset of assets) {
      if (asset.remainingUsefulLife < asset.rulThreshold) {
        logger.warn(`[MNT] ${asset.id} RUL=${asset.remainingUsefulLife}h below threshold ${asset.rulThreshold}h`);
        const order = ctx.createWorkOrder({
          assetId: asset.id,
          type: 'preventive',
          priority: asset.remainingUsefulLife < asset.rulThreshold * 0.5 ? 'critical' : 'normal',
          dueBy: new Date(Date.now() + asset.rulThreshold * 3600000).toISOString(),
          description: `Scheduled PM for ${asset.name} — RUL ${asset.remainingUsefulLife.toFixed(0)}h`
        });
        logger.info(`[MNT] Work order ${order.id} created for ${asset.id}`);
      }
    }
    const overdue = ctx.getOverdueWorkOrders();
    for (const wo of overdue) {
      logger.error(`[MNT] Work order ${wo.id} is OVERDUE by ${wo.overdueHours}h`);
      ctx.escalate(wo.id);
    }
  },
  stop: (ctx) => {
    logger.info('[MNT] Loop stopping — open work orders remain in CMMS');
    ctx.flushPendingOrders();
  }
};
