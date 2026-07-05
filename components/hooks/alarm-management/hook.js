module.exports = {
  name: 'alarm-management',

  trigger: {
    events: ['alarm.raised', 'alarm.acknowledged', 'alarm.cleared', 'alarm.escalate'],
    source: 'device.alarm.*'
  },

  action: async (payload, context) => {
    const { event, data, timestamp } = payload;

    switch (event) {
      case 'alarm.raised':
        const severity = context.classifySeverity(data);
        const suppressed = context.suppressionRules.shouldSuppress(data);
        if (!suppressed) {
          await context.alarmDb.insert({ ...data, severity, raisedAt: timestamp, status: 'open' });
          await context.notify(severity, data);
        }
        break;

      case 'alarm.acknowledged':
        await context.alarmDb.update(data.alarmId, { acknowledgedAt: timestamp, status: 'acknowledged' });
        const ackTime = timestamp - data.raisedAt;
        await context.metrics.recordAckTime(data.alarmId, ackTime);
        break;

      case 'alarm.cleared':
        await context.alarmDb.update(data.alarmId, { clearedAt: timestamp, status: 'cleared' });
        await context.metrics.recordAlarmDuration(data.alarmId, timestamp - data.raisedAt);
        break;

      case 'alarm.escalate':
        await context.alarmDb.update(data.alarmId, { escalatedAt: timestamp, status: 'escalated' });
        await context.alertViaPager(data.onCallGroup, data);
        break;
    }

    return { processed: true, event, timestamp };
  }
};
