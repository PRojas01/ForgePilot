/**
 * Alarm Management Hook
 * Reacts to alarm events and routes, escalates, or acknowledges them.
 * Actions: incident creation, on-call routing, escalations.
 */

module.exports = {
  name: 'alarm-management',

  trigger: {
    events: ['alarm.raise', 'alarm.acknowledge', 'alarm.clear', 'alarm.escalate'],
    source: 'monitoring.alarms'
  },

  async action(payload, context) {
    const { event, alarm } = payload;
    const alarmId = alarm?.id || `ALM-${Date.now().toString(36).toUpperCase().slice(-6)}`;

    switch (event) {
      case 'alarm.raise': {
        const severity = alarm?.severity || 'medium';
        const message = alarm?.message || 'Unknown alarm';
        const source = alarm?.source || 'PLANT';
        const severityScore = { low: 1, medium: 2, high: 3, critical: 4 }[severity] || 2;

        if (context?.raiseAlerts && severityScore >= 3) {
          context.raiseAlerts({ level: severity === 'critical' ? 'critical' : 'warning', source: 'alarm-management', message: `[${severity.toUpperCase()}] ${message}` });
        }

        const routingTarget = severityScore >= 3 ? 'on-call-engineer' : 'supervisor';
        const escalationDue = severityScore >= 4 ? new Date(Date.now() + 15 * 60000).toISOString() : new Date(Date.now() + 60 * 60000).toISOString();

        return {
          processed: true,
          event,
          alarmId,
          severity,
          severityScore,
          message,
          source,
          routingTarget,
          escalatedAt: severityScore >= 3 ? new Date().toISOString() : null,
          escalationDue,
          status: 'active',
          timestamp: new Date().toISOString(),
        };
      }

      case 'alarm.acknowledge': {
        const acknowledgedBy = alarm?.acknowledgedBy || 'OPERATOR-A';
        const activeAlarms = context?.getActiveAlarms?.() || [];
        return {
          processed: true,
          event,
          alarmId,
          acknowledgedBy,
          acknowledgedAt: new Date().toISOString(),
          activeAlarmCount: activeAlarms.length,
          status: 'acknowledged',
        };
      }

      case 'alarm.clear': {
        const clearedBy = alarm?.clearedBy || 'SYSTEM';
        const activeAlarms = context?.getActiveAlarms?.() || [];
        const clearedAlarmCount = activeAlarms.filter(a => a.id === alarmId).length;
        return {
          processed: true,
          event,
          alarmId,
          clearedBy,
          clearedAt: new Date().toISOString(),
          remainingActiveAlarms: activeAlarms.length - clearedAlarmCount,
          status: 'cleared',
        };
      }

      case 'alarm.escalate': {
        const escalatedTo = alarm?.escalatedTo || 'manager';
        const reason = alarm?.reason || 'No acknowledgment within SLA';
        const activeAlarms = context?.getActiveAlarms?.() || [];
        const escalatedAt = new Date().toISOString();
        return {
          processed: true,
          event,
          alarmId,
          escalatedTo,
          reason,
          escalatedAt,
          pendingAcknowledgment: activeAlarms.filter(a => a.severity !== 'low').length,
          status: 'escalated',
          result: { escalated: true, notify: true, escalatedAt, escalatedTo },
        };
      }

      default:
        return { processed: true, event, status: 'no-action' };
    }
  }
};