const logger = require('../../../lib/logger');

module.exports = {
  name: 'predictive-maintenance',
  description: 'Monitors RUL of equipment, suggests maintenance windows, generates work orders',
  tools: ['check-rul', 'schedule-pm', 'create-work-order', 'analyze-trend'],
  async execute(context, input) {
    const assets = context.getAssets();
    const alerts = [];

    for (const asset of assets) {
      const rul = asset.remainingUsefulLife;
      if (rul < asset.rulThreshold) {
        const priority = rul < asset.rulThreshold * 0.5 ? 'critical' : 'normal';
        const wo = context.createWorkOrder({
          assetId: asset.id,
          type: 'preventive',
          priority,
          dueBy: new Date(Date.now() + rul * 3600000).toISOString(),
          description: `Scheduled PM for ${asset.name} — RUL ${rul.toFixed(0)}h`
        });
        alerts.push({ assetId: asset.id, rul: rul.toFixed(0), priority, workOrderId: wo.id });
      }
    }

    logger.info(`[Agent:predictive-maintenance] Scanned ${assets.length} assets, created ${alerts.length} work orders`);

    return {
      status: alerts.length > 0 ? 'maintenance_needed' : 'nominal',
      assetsScanned: assets.length,
      workOrdersCreated: alerts.length,
      alerts,
      summary: alerts.length > 0
        ? `${alerts.length} asset(s) require maintenance attention`
        : 'All assets within RUL thresholds'
    };
  },
  async stop() {
    logger.info('[Agent:predictive-maintenance] Stopping');
    return { status: 'stopped' };
  }
};
