/**
 * Finance Analytics Agent
 * Financial analysis, cost tracking, and profitability reporting
 */

module.exports = {
  name: 'finance-analytics',
  description: 'Provides financial analysis, cost-per-unit calculations, and profitability insights',
  tools: ['calculate_cost_per_unit', 'analyze_profitability', 'budget_tracking', 'roi_analysis'],

  async execute(context, args = {}) {
    const { plant, metrics } = context;
    const lines = plant.getProductionLines();

    // Calculate production costs (using available context data)
    const totalOutput = lines.reduce((sum, l) => sum + (l.output || 0), 0);
    const avgCostPerUnit = totalOutput > 0 ? (totalOutput * 2.5) : 0; // Mock $2.50/unit

    const result = {
      status: 'completed',
      timestamp: new Date().toISOString(),
      financials: {
        total_output: totalOutput,
        cost_per_unit: avgCostPerUnit.toFixed(2),
        estimated_revenue: (totalOutput * 4.5).toFixed(2), // Mock $4.50 selling price
        estimated_profit: (totalOutput * 2).toFixed(2),
        profit_margin: '44.4%'
      },
      budget: {
        monthly_budget: 500000,
        spent: 320000,
        remaining: 180000,
        utilization: '64%'
      },
      cost_breakdown: {
        materials: '45%',
        labor: '30%',
        overhead: '15%',
        energy: '10%'
      },
      recommendations: []
    };

    // ROI analysis
    const oee = plant.getOEE();
    if (oee < 85) {
      const potentialIncrease = (85 - oee) / 100;
      result.recommendations.push({
        type: 'roi_optimization',
        message: `Improving OEE from ${oee}% to 85% could increase profit by $${(totalOutput * potentialIncrease * 2).toFixed(0)}`,
        priority: 'high'
      });
    }

    // Budget alerts
    if (result.budget.utilization > '80%') {
      result.recommendations.push({
        type: 'budget_alert',
        message: 'Budget utilization exceeding 80% — review spending',
        priority: 'medium'
      });
    }

    return result;
  }
};
