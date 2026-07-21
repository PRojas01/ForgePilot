/**
 * Procurement Agent
 * Purchasing, vendor management, and contract optimization
 */

const { executeRealOrMock } = require('../../../lib/agent-local-provider');

module.exports = {
  name: 'procurement-agent',
  description: 'Manages purchasing, vendor relationships, and cost optimization',
  tools: ['vendor_evaluation', 'purchase_orders', 'contract_management', 'cost_negotiation'],

  async execute(context, input = {}) {
    const mockExecution = () => {
      const { plant } = context;

      // Generate procurement data
      const vendors = [
        { id: 'V-001', name: 'Steel Corp', rating: 4.5, on_time: 98, quality: 99 },
        { id: 'V-002', name: 'Electronics Plus', rating: 4.2, on_time: 92, quality: 95 },
        { id: 'V-003', name: 'Plastic World', rating: 4.7, on_time: 96, quality: 98 }
      ];

      const purchaseOrders = [
        { id: 'PO-001', vendor: 'V-001', amount: 45000, status: 'approved', delivery: '2026-07-20' },
        { id: 'PO-002', vendor: 'V-002', amount: 28000, status: 'pending', delivery: '2026-07-25' },
        { id: 'PO-003', vendor: 'V-003', amount: 15000, status: 'delivered', delivery: '2026-07-10' }
      ];

      const result = {
        status: 'completed',
        mode: 'mock',
        timestamp: new Date().toISOString(),
        vendors: {
          total: vendors.length,
          avg_rating: (vendors.reduce((sum, v) => sum + v.rating, 0) / vendors.length).toFixed(1),
          top_performer: vendors.reduce((best, v) => v.rating > best.rating ? v : best)
        },
        purchase_orders: {
          total: purchaseOrders.length,
          total_value: purchaseOrders.reduce((sum, p) => sum + p.amount, 0),
          pending: purchaseOrders.filter(p => p.status === 'pending').length,
          approved: purchaseOrders.filter(p => p.status === 'approved').length
        },
        contracts: {
          active: 5,
          expiring_soon: 1,
          total_value: 500000
        },
        recommendations: []
      };

      // Vendor alerts
      const lowRatedVendors = vendors.filter(v => v.rating < 4.0);
      if (lowRatedVendors.length > 0) {
        result.recommendations.push({
          type: 'vendor_review',
          message: `${lowRatedVendors.length} vendors below rating threshold`,
          priority: 'medium'
        });
      }

      // Cost optimization
      const pendingPOs = purchaseOrders.filter(p => p.status === 'pending');
      if (pendingPOs.length > 0) {
        result.recommendations.push({
          type: 'cost_optimization',
          message: `${pendingPOs.length} POs pending approval — review for cost savings`,
          priority: 'low'
        });
      }

      return result;
    };

    return executeRealOrMock(this, context, input, mockExecution);
  }
};
