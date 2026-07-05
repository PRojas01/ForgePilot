module.exports = {
  name: 'reporting',

  trigger: {
    events: ['report.scheduled', 'report.on_demand'],
    source: 'schedule.reporting'
  },

  action: async (payload, context) => {
    const { reportType, format, period } = payload;

    const oee = context.getOEE?.() || 0;
    const lines = context.getProductionLines?.() || [];
    const alarms = context.alarms?.getActiveAlarms?.() || [];

    const report = {
      type: reportType || 'oee',
      period: period || 'daily',
      oee: (oee * 100).toFixed(1) + '%',
      lines: lines.length,
      activeAlarms: alarms.length,
      generated: new Date().toISOString()
    };

    return { processed: true, report };
  }
};
