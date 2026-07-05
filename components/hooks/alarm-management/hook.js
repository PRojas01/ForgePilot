/**
 * Alarm Management Hook
 * Reacts to alarm events: routes, escalates, acknowledges.
 * Actions: push to MES, send operator notifications, escalate to on-call.
 */

const mes = require('../../actions/mes/action');
const notif = require('../../actions/notification/action');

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
        const routingTarget = severityScore >= 3 ? 'on-call-engineer' : 'supervisor';
        const escalationDue = new Date(Date.now() + (severityScore >= 4 ? 15 : 60) * 60000).toISOString();

        console.log(`[Hook:alarm-management] [${severity.toUpperCase()}] Alarm ${alarmId}: ${message} (routing to ${routingTarget})`);

        await mes.pushAlarm({ alarmId, severity, message, source, lineId: alarm?.lineId });
        await notif.notifyAlarm({ alarmId, severity, message, source, lineId: alarm?.lineId });

        return {
          processed: true, event, alarmId, severity, severityScore, message, source,
          routingTarget, escalatedAt: severityScore >= 3 ? new Date().toISOString() : null,
          escalationDue, status: 'active', timestamp: new Date().toISOString(),
          result: { escalated: severityScore >= 3, notify: true },
        };
      }

      case 'alarm.acknowledge': {
        const acknowledgedBy = alarm?.acknowledgedBy || 'OPERATOR-A';
        const activeAlarms = context?.getActiveAlarms?.() || [];

        console.log(`[Hook:alarm-management] Alarm ${alarmId} acknowledged by ${acknowledgedBy}. ${activeAlarms.length} active.`);

        await mes.pushAlarm({ alarmId, severity: 'medium', message: `Acknowledged by ${acknowledgedBy}`, source: 'alarm-management' });

        return {
          processed: true, event, alarmId, acknowledgedBy,
          acknowledgedAt: new Date().toISOString(),
          activeAlarmCount: activeAlarms.length, status: 'acknowledged',
        };
      }

      case 'alarm.clear': {
        const clearedBy = alarm?.clearedBy || 'SYSTEM';
        const activeAlarms = context?.getActiveAlarms?.() || [];
        const clearedAlarmCount = activeAlarms.filter(a => a.id === alarmId).length;

        console.log(`[Hook:alarm-management] Alarm ${alarmId} cleared by ${clearedBy}. ${activeAlarms.length - clearedAlarmCount} remaining.`);

        return {
          processed: true, event, alarmId, clearedBy,
          clearedAt: new Date().toISOString(),
          remainingActiveAlarms: Math.max(0, activeAlarms.length - clearedAlarmCount),
          status: 'cleared',
        };
      }

      case 'alarm.escalate': {
        const escalatedTo = alarm?.escalatedTo || 'manager';
        const reason = alarm?.reason || 'No acknowledgment within SLA';
        const activeAlarms = context?.getActiveAlarms?.() || [];
        const escalatedAt = new Date().toISOString();

        console.log(`[Hook:alarm-management] Alarm ${alarmId} escalated to ${escalatedTo}: ${reason}`);

        await notif.notifyAlarm({
          alarmId, severity: 'high',
          message: `Alarm ${alarmId} escalated to ${escalatedTo}. Reason: ${reason}`,
          source: 'alarm-management', lineId: alarm?.lineId,
        });

        return {
          processed: true, event, alarmId, escalatedTo, reason,
          escalatedAt, pendingAcknowledgment: activeAlarms.filter(a => a.severity !== 'low').length,
          status: 'escalated',
          result: { escalated: true, notify: true, escalatedAt, escalatedTo },
        };
      }

      default:
        return { processed: true, event, status: 'no-action' };
    }
  }
};