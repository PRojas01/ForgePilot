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
        context.plant?.getLines() || [];
        break;

      case 'line.stop':
        const oee = context.getOEE?.() || 0;
        break;

      case 'batch.complete':
        const lines = context.getProductionLines?.() || [];
        break;

      case 'changeover.start':
        break;

      case 'changeover.end':
        break;
    }

    return { processed: true, event, timestamp };
  }
};
