module.exports = {
  name: 'production-tracking',

  trigger: {
    events: ['line.start', 'line.stop', 'batch.complete', 'changeover.start', 'changeover.end'],
    source: 'command.production.*'
  },

  action: async (payload, context) => {
    const { event, data, timestamp } = payload;

    switch (event) {
      case 'line.start':
        await context.metrics.startOeeTimer(data.lineId);
        await context.mes.recordLineStart(data.lineId, timestamp);
        break;

      case 'line.stop':
        const duration = await context.metrics.stopOeeTimer(data.lineId);
        await context.mes.recordLineStop(data.lineId, data.reason, duration);
        break;

      case 'batch.complete':
        await context.mes.finalizeBatch(data.batchId, data.product, data.qty);
        await context.inventory.updateStock(data.product, data.qty);
        await context.notify('batch.complete', data);
        break;

      case 'changeover.start':
        await context.metrics.markChangeover(data.lineId, 'start', timestamp);
        break;

      case 'changeover.end':
        const elapsed = await context.metrics.markChangeover(data.lineId, 'end', timestamp);
        await context.mes.recordChangeover(data.lineId, data.fromProduct, data.toProduct, elapsed);
        break;
    }

    return { processed: true, event, timestamp };
  }
};
