/**
 * Production Tracking Hook
 * Reacts to production events and updates MES, inventory, and notifications.
 * Actions: record batch completions, track OEE, push to MES, update inventory.
 */

module.exports = {
  name: 'production-tracking',

  trigger: {
    events: ['line.start', 'line.stop', 'batch.complete', 'changeover.start', 'changeover.end'],
    source: 'command.production.*'
  },

  async action(payload, context) {
    const { event, data, timestamp } = payload;
    const lineId = data?.lineId || 'LINE-01';

    switch (event) {
      case 'line.start': {
        const lines = context?.getProductionLines?.() || [];
        const oee = context?.getOEE?.() || 0;
        logger.info(`[Hook:production-tracking] Line ${lineId} started. OEE=${(oee*100).toFixed(1)}%. ${lines.length} total lines.`);
        return {
          processed: true,
          event,
          lineId,
          status: 'started',
          oeeAtStart: +(oee * 100).toFixed(1) + '%',
          totalLines: lines.length,
          nextCheck: 'in-30min',
          timestamp,
        };
      }

      case 'line.stop': {
        const oee = context?.getOEE?.() || 0;
        const reason = data?.reason || 'unspecified';
        const duration = data?.duration_min || 0;
        const status = duration > 120 ? 'critical-stop' : duration > 30 ? 'significant-stop' : 'normal-stop';

        if (status === 'critical-stop' && context?.raiseAlerts) {
          context.raiseAlerts({ level: 'critical', source: 'production-tracking', message: `Line ${lineId} stopped > 2h. Reason: ${reason}` });
        }

        logger.info(`[Hook:production-tracking] Line ${lineId} stopped. Reason=${reason}, Duration=${duration}min, Status=${status}`);
        return {
          processed: true,
          event,
          lineId,
          reason,
          duration_min: duration,
          status,
          oeeAtStop: +(oee * 100).toFixed(1) + '%',
          timestamp,
        };
      }

      case 'batch.complete': {
        const batchId = data?.batchId || `BATCH-${Date.now().toString(36).toUpperCase().slice(-6)}`;
        const qty = data?.qty || 0;
        const qtyGood = data?.qtyGood ?? Math.floor(qty * 0.975);
        const product = data?.product || 'Product-01';
        const yield_pct = qty > 0 ? +((qtyGood / qty) * 100).toFixed(1) : 0;

        if (context?.mes?.finalizeBatch) {
          context.mes.finalizeBatch(batchId, product, qtyGood);
        }
        if (context?.mes?.updateStock) {
          context.mes.updateStock(product, qtyGood);
        }

        if (yield_pct < 90 && context?.raiseAlerts) {
          context.raiseAlerts({ level: 'warning', source: 'production-tracking', message: `Batch ${batchId} yield ${yield_pct}% below target` });
        }

        return {
          processed: true,
          event,
          batchId,
          quantityProduced: qty,
          quantityGood: qtyGood,
          yield_pct,
          product,
          oeeSnapshot: context?.snapshotOEE?.() || null,
          timestamp,
        };
      }

      case 'changeover.start': {
        const fromProduct = data?.fromProduct || 'A';
        const toProduct = data?.toProduct || 'B';
        const lineIdC = data?.lineId || 'LINE-01';
        return {
          processed: true,
          event,
          lineId: lineIdC,
          fromProduct,
          toProduct,
          estimatedDuration_min: data?.estimatedDuration_min || 45,
          timestamp,
        };
      }

      case 'changeover.end': {
        const fromProduct = data?.fromProduct || 'A';
        const toProduct = data?.toProduct || 'B';
        const actualDuration_min = data?.actualDuration_min || 45;
        const smedRating = actualDuration_min <= 10 ? 'single-minute' : actualDuration_min <= 30 ? 'quick' : 'standard';
        const cost_saved_eur = Math.max(0, (45 - actualDuration_min) * 300);
        return {
          processed: true,
          event,
          fromProduct,
          toProduct,
          actualDuration_min,
          smedRating,
          cost_saved_eur,
          compliant: actualDuration_min <= 60,
          timestamp,
        };
      }

      default:
        return { processed: true, event, status: 'no-action', timestamp };
    }
  }
};

const logger = { info: (...a) => console.log('[Hook]', ...a), warn: (...a) => console.warn('[Hook]', ...a), error: (...a) => console.error('[Hook]', ...a) };