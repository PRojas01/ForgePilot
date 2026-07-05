const { createPlantContext } = require('./plant');
const { createMetricsContext } = require('./metrics');
const { createAlarmContext } = require('./alarms');
const { createMESContext } = require('./mes');

function createContext(mode = 'mock', config = {}) {
  const plant = createPlantContext(mode, config.plant);
  const metrics = createMetricsContext(mode, config.metrics);
  const alarms = createAlarmContext(mode, config.alarms);
  const mes = createMESContext(mode, config.mes);

  return {
    plant,
    metrics,
    alarms,
    mes,
    getOEE: function () { return plant.getOEE(); },
    getProductionLines: function () { return plant.getProductionLines(); },
    getLines: function () { return plant.getLines(); },
    getStations: function () { return plant.getStations(); },
    getLatestSamples: function (...args) { return metrics.getLatestSamples(...args); },
    getRUL: function (lineId) { return metrics.getRUL(lineId); },
    getSpcRules: function () { return plant.getSpcRules(); },
    getAssets: function () { return plant.getAssets(); },
    getActiveAlarms: function () { return alarms.getActiveAlarms(); },
    acknowledgeAlarm: function (id) { return alarms.acknowledgeAlarm(id); },
    raiseAlerts: function (data) { return alarms.raiseAlerts(data); },
    clearAlertBuffer: function () { return alarms.clearAlertBuffer(); },
    getOverdueWorkOrders: function () { return alarms.getOverdueWorkOrders(); },
    escalate: function (id) { return alarms.escalate(id); },
    flushPendingOrders: function () { return alarms.flushPendingOrders(); },
    createWorkOrder: function (spec) { return mes.createWorkOrder(spec); },
    getOrders: function () { return mes.getOrders(); },
    getBatches: function (orderId) { return mes.getBatches(orderId); },
    getMaterials: function () { return mes.getMaterials(); },
    snapshotOEE: function () { return plant.snapshotOEE(); },
    suggestImprovement: function (suggestion) {
      console.log('[Context] Improvement suggested:', JSON.stringify(suggestion));
      return true;
    }
  };
}

module.exports = { createContext };
