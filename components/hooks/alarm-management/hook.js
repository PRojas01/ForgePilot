module.exports = {
  name: 'alarm-management',

  trigger: {
    events: ['alarm.raise', 'alarm.acknowledge', 'alarm.clear', 'alarm.escalate'],
    source: 'monitoring.alarms'
  },

  action: async (payload, context) => {
    const { event, alarm } = payload;

    const activeAlarms = context.alarms?.getActiveAlarms?.() || [];
    const lines = context.getProductionLines?.() || [];

    let result;
    switch (event) {
      case 'alarm.raise':
        result = { acknowledged: false, escalated: false };
        break;
      case 'alarm.acknowledge':
        result = { acknowledged: true };
        break;
      case 'alarm.clear':
        result = { cleared: true };
        break;
      case 'alarm.escalate':
        result = { escalated: true, notify: true };
        break;
      default:
        result = { processed: true };
    }

    return {
      processed: true,
      event,
      activeAlarms: activeAlarms.length,
      lines: lines.length,
      result
    };
  }
};
