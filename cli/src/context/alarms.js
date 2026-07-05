const logger = require('../utils/logger');

const ALARM_TYPES = [
  { type: 'HighTemp', severity: 'critical', description: 'Temperature exceeds threshold' },
  { type: 'LowPressure', severity: 'high', description: 'Pressure drop below minimum' },
  { type: 'VibrationExcess', severity: 'high', description: 'Vibration level above safe limit' },
  { type: 'OverCurrent', severity: 'critical', description: 'Current draw exceeds rated value' },
  { type: 'LevelLow', severity: 'medium', description: 'Tank level below minimum' },
  { type: 'CommunicationLoss', severity: 'critical', description: 'Lost connection to PLC' },
  { type: 'SpeedDeviation', severity: 'medium', description: 'Motor speed outside tolerance' },
  { type: 'QualityDefect', severity: 'high', description: 'Product quality out of spec' }
];

function generateMockAlarms() {
  const count = 2 + Math.floor(Math.random() * 4);
  return Array.from({ length: count }, (_, i) => {
    const alarmType = ALARM_TYPES[Math.floor(Math.random() * ALARM_TYPES.length)];
    return {
      id: `ALM-${Date.now()}-${i}`,
      timestamp: new Date(Date.now() - Math.random() * 86400000).toISOString(),
      source: `LINE-${String(Math.floor(Math.random() * 3) + 1).padStart(2, '0')}`,
      ...alarmType,
      acknowledged: false
    };
  });
}

function createAlarmContext(mode, config) {
  let activeAlarms = generateMockAlarms();
  let alertBuffer = [];

  const context = {
    getActiveAlarms: () => activeAlarms,

    acknowledgeAlarm: (id) => {
      const alarm = activeAlarms.find(a => a.id === id);
      if (alarm) {
        alarm.acknowledged = true;
        logger.info(`[Alarms] Alarm ${id} acknowledged`);
        return true;
      }
      logger.warn(`[Alarms] Alarm ${id} not found`);
      return false;
    },

    raiseAlerts: (alertData) => {
      const alert = {
        ...alertData,
        id: `ALT-${Date.now()}-${alertBuffer.length}`,
        timestamp: new Date().toISOString()
      };
      alertBuffer.push(alert);
      logger.warn(`[Alarms] Alert raised: ${alertData.type}`, alertData);
      return alert;
    },

    clearAlertBuffer: () => {
      alertBuffer = [];
      logger.debug('[Alarms] Alert buffer cleared');
    },

    getAlertBuffer: () => alertBuffer,

    getOverdueWorkOrders: () => {
      return [
        { id: 'WO-101', assetId: 'LINE-01-ST2', overdueHours: 12 },
        { id: 'WO-102', assetId: 'LINE-02-ST4', overdueHours: 4 }
      ].filter(() => Math.random() > 0.3);
    },

    escalate: (workOrderId) => {
      logger.warn(`[Alarms] Escalating work order ${workOrderId} to supervisor`);
    },

    flushPendingOrders: () => {
      logger.debug('[Alarms] Pending orders flushed');
    }
  };

  return context;
}

module.exports = { createAlarmContext };
