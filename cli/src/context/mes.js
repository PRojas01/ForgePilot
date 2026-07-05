const logger = require('../utils/logger');

function createMESContext(mode, config) {
  let workOrderCounter = 200;

  const context = {
    getOrders: () => {
      return [
        { id: 'ORD-1001', product: 'API-100', quantity: 5000, status: 'in_progress', dueDate: '2026-07-10' },
        { id: 'ORD-1002', product: 'Bolt-M8', quantity: 12000, status: 'scheduled', dueDate: '2026-07-15' },
        { id: 'ORD-1003', product: 'Flange-DN50', quantity: 800, status: 'in_progress', dueDate: '2026-07-08' },
        { id: 'ORD-1004', product: 'Seal-Ring-200', quantity: 3000, status: 'planning', dueDate: '2026-07-20' },
        { id: 'ORD-1005', product: 'Actuator-L45', quantity: 150, status: 'completed', dueDate: '2026-07-01' }
      ];
    },

    getBatches: (orderId) => {
      const batches = [];
      const batchCount = 2 + Math.floor(Math.random() * 3);
      for (let i = 0; i < batchCount; i++) {
        batches.push({
          id: `${orderId}-BATCH-${i + 1}`,
          orderId,
          quantity: 500 + Math.floor(Math.random() * 1500),
          status: i === 0 ? 'running' : 'pending',
          startTime: i === 0 ? new Date().toISOString() : null
        });
      }
      return batches;
    },

    getMaterials: () => {
      return [
        { id: 'MAT-001', name: 'Steel Plate A36', stock: 2500, unit: 'kg', reorderPoint: 500 },
        { id: 'MAT-002', name: 'Copper Wire 12AWG', stock: 1500, unit: 'm', reorderPoint: 300 },
        { id: 'MAT-003', name: 'Hydraulic Oil ISO 46', stock: 800, unit: 'L', reorderPoint: 200 },
        { id: 'MAT-004', name: 'Seal Kit DN50', stock: 120, unit: 'pcs', reorderPoint: 50 },
        { id: 'MAT-005', name: 'Bearing 6205-2RS', stock: 45, unit: 'pcs', reorderPoint: 30 },
        { id: 'MAT-006', name: 'Sensor PT100', stock: 28, unit: 'pcs', reorderPoint: 10 }
      ];
    },

    createWorkOrder: (spec) => {
      workOrderCounter++;
      const wo = {
        id: `WO-${workOrderCounter}`,
        ...spec,
        createdAt: new Date().toISOString(),
        status: 'open'
      };
      logger.info(`[MES] Work order created: ${wo.id}`, wo);
      return wo;
    }
  };

  return context;
}

module.exports = { createMESContext };
