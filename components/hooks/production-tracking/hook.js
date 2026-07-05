/**
 * Production Tracking Hook
 * Reacts to production events and updates MES, inventory, and notifications.
 * Actions: record batch completions, track OEE, push to MES, update inventory,
 * send operator alerts, trigger email notifications.
 */

const mes = require('../../actions/mes/action');
const notif = require('../../actions/notification/action');
const email = require('../../actions/email/action');

function sanitize(val) {
  if (val === undefined || val === null) return null;
  return String(val).replace(/[<>'"`;]/g, '');
}

module.exports = {
  name: 'production-tracking',

  trigger: {
    events: ['line.start', 'line.stop', 'batch.complete', 'changeover.start', 'changeover.end'],
    source: 'command.production.*'
  },

  async action(payload, context) {
    const { event, data, timestamp } = payload;
    const lineId = sanitize(data?.lineId) || 'LINE-01';

    switch (event) {
      case 'line.start': {
        const oee = context?.getOEE?.() || 0;
        const lines = context?.getProductionLines?.() || [];
        console.log(`[Hook:production-tracking] Line ${lineId} started. OEE=${(oee*100).toFixed(1)}%. ${lines.length} lines active.`);
        await mes.pushProductionEvent({ event: 'line.start', lineId, data: { oee, lineCount: lines.length }, timestamp });
        return {
          processed: true, event, lineId, status: 'started',
          oeeAtStart: +(oee * 100).toFixed(1) + '%', totalLines: lines.length,
          nextCheck: 'in-30min', timestamp,
        };
      }

      case 'line.stop': {
        const oee = context?.getOEE?.() || 0;
        const reason = sanitize(data?.reason) || 'unspecified';
        const duration_min = parseInt(data?.duration_min) || 0;
        const status = duration_min > 120 ? 'critical-stop' : duration_min > 30 ? 'significant-stop' : 'normal-stop';
        const downtimeCost_eur = duration_min * 450;

        console.log(`[Hook:production-tracking] Line ${lineId} stopped. Reason=${reason}, Duration=${duration_min}min, Cost=€${downtimeCost_eur}`);

        if (status === 'critical-stop') {
          await notif.notifyOEEAlert({ lineId, oee, target: 0.85 });
        }

        await mes.pushProductionEvent({ event: 'line.stop', lineId, data: { reason, duration_min, downtimeCost_eur, status }, timestamp });

        return {
          processed: true, event, lineId, reason, duration_min, status,
          oeeAtStop: +(oee * 100).toFixed(1) + '%',
          downtimeCost_eur, timestamp,
        };
      }

      case 'batch.complete': {
        const batchId = sanitize(data?.batchId) || `BATCH-${Date.now().toString(36).toUpperCase().slice(-6)}`;
        const qty = parseInt(data?.qty) || 0;
        const qtyGood = data?.qtyGood ?? Math.floor(qty * 0.975);
        const product = sanitize(data?.product) || 'Product-01';
        const yield_pct = qty > 0 ? +((qtyGood / qty) * 100).toFixed(1) : 0;
        const disposition = yield_pct >= 97 ? 'release' : yield_pct >= 95 ? 'conditional-release' : yield_pct >= 90 ? 'hold' : 'reject';

        console.log(`[Hook:production-tracking] Batch ${batchId} complete. Product=${product}, Qty=${qtyGood}/${qty}, Yield=${yield_pct}%, Disp=${disposition}`);

        await mes.pushBatchComplete({ batchId, product, quantity: qty, quantityGood: qtyGood, yield_pct, lineId, timestamp });
        await notif.notifyBatchComplete({ batchId, product, yield_pct, lineId });

        if (yield_pct < 90) {
          await email.batchCompleteAlert({ batchId, product, qty: qtyGood, yield_pct, plantId: data?.plantId });
        }

        return {
          processed: true, event, batchId, quantityProduced: qty, quantityGood: qtyGood,
          yield_pct, product, disposition,
          oeeSnapshot: context?.snapshotOEE?.() || null, timestamp,
        };
      }

      case 'changeover.start': {
        const fromProduct = sanitize(data?.fromProduct) || 'A';
        const toProduct = sanitize(data?.toProduct) || 'B';
        const estimatedDuration_min = parseInt(data?.estimatedDuration_min) || 45;
        console.log(`[Hook:production-tracking] Changeover ${fromProduct}→${toProduct} on ${lineId}, est ${estimatedDuration_min}min`);
        return {
          processed: true, event, lineId, fromProduct, toProduct,
          estimatedDuration_min, timestamp,
        };
      }

      case 'changeover.end': {
        const fromProduct = sanitize(data?.fromProduct) || 'A';
        const toProduct = sanitize(data?.toProduct) || 'B';
        const actualDuration_min = parseInt(data?.actualDuration_min) || 45;
        const smedRating = actualDuration_min <= 10 ? 'single-minute' : actualDuration_min <= 30 ? 'quick' : 'standard';
        const cost_saved_eur = Math.max(0, Math.round((45 - actualDuration_min) * 300));

        console.log(`[Hook:production-tracking] Changeover complete. ${fromProduct}→${toProduct}, actual=${actualDuration_min}min, SMED=${smedRating}, saved=€${cost_saved_eur}`);

        if (smedRating === 'standard') {
          await notif.notify({ id: `smed-${Date.now()}`, title: `SMED: Changeover took ${actualDuration_min}min`, message: `Consider SMED improvement for ${lineId} ${fromProduct}→${toProduct}`, severity: 'medium', source: 'production-tracking', timestamp });
        }

        return {
          processed: true, event, fromProduct, toProduct, actualDuration_min,
          smedRating, cost_saved_eur, compliant: actualDuration_min <= 60, timestamp,
        };
      }

      default:
        return { processed: true, event, status: 'no-action', timestamp };
    }
  }
};