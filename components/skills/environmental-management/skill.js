/**
 * environmental-management skill.js
 * ISO 14001 compliance, carbon footprint calculation (Scope 1/2/3), waste management,
 * water usage, energy efficiency reporting, and environmental KPI tracking.
 */

const logger = require('../../../lib/logger');

const EMISSION_FACTORS = {
  electricity: { factor_kgCO2_per_kWh: 0.42, source: 'IEA 2023', uncertainty_pct: 10 },
  natural_gas: { factor_kgCO2_per_m3: 2.0, source: 'EPA 2023', uncertainty_pct: 5 },
  diesel: { factor_kgCO2_per_L: 2.68, source: 'EPA 2023', uncertainty_pct: 3 },
  gasoline: { factor_kgCO2_per_L: 2.35, source: 'EPA 2023', uncertainty_pct: 3 },
  propane: { factor_kgCO2_per_L: 1.51, source: 'EPA 2023', uncertainty_pct: 5 },
  biomass: { factor_kgCO2_per_kg: 0, source: 'IPCC', uncertainty_pct: 20 },
  refrigerant_r410a: { factor_kgCO2_per_kg: 2088, source: 'IPCC AR6', uncertainty_pct: 5 },
  refrigerant_r134a: { factor_kgCO2_per_kg: 1430, source: 'IPCC AR6', uncertainty_pct: 5 },
  grid_electricity_by_country: {},
};

function calculateCarbonFootprint(args) {
  const scope = args.scope || 1;
  if (scope === 1) return scope1Emissions(args);
  if (scope === 2) return scope2Emissions(args);
  if (scope === 3) return scope3Emissions(args);
  return { ...scope1Emissions(args), ...scope2Emissions(args), ...scope3Emissions(args), total: 'all-scopes' };
}

function getEmissionFactor(source) {
  const ef = EMISSION_FACTORS[source];
  if (!ef) return null;
  return ef.factor_kgCO2_per_kWh ?? ef.factor_kgCO2_per_m3 ?? ef.factor_kgCO2_per_L ?? ef.factor_kgCO2_per_kg ?? 0;
}

function scope1Emissions(args) {
  const consumption = args.consumption || {};
  const results = {};
  let total = 0;

  for (const [source, amount] of Object.entries(consumption)) {
    const efFactor = getEmissionFactor(source) || 2.0;
    const co2e_kg = amount * efFactor;
    results[source] = { amount, unit: getUnit(source), factor: efFactor, co2e_kg: +co2e_kg.toFixed(2) };
    total += co2e_kg;
  }

  const breakdown = {
    stationaryCombustion: results.natural_gas?.co2e_kg || 0,
    mobileCombustion: (results.diesel?.co2e_kg || 0) + (results.gasoline?.co2e_kg || 0),
    fugitiveEmissions: results.refrigerant_r410a?.co2e_kg || 0 + (results.refrigerant_r134a?.co2e_kg || 0),
  };

  return {
    scope: 1,
    total_kgCO2e: +total.toFixed(2),
    total_tCO2e: +(total / 1000).toFixed(3),
    breakdown,
    sources: results,
    methodology: 'Direct measurement — fuel consumption × emission factor (EPA/IPCC)',
    periodStart: args.periodStart || null,
    periodEnd: args.periodEnd || null,
  };
}

function scope2Emissions(args) {
  const electricity_kWh = args.electricity_kWh || 0;
  const heating_MWh = args.heating_MWh || 0;
  const method = args.calculationMethod || 'location-based';

  const efElectricity = args.emissionFactor || EMISSION_FACTORS.electricity.factor_kgCO2_per_kWh;
  const electricityEmissions_kg = electricity_kWh * efElectricity;
  const heatingEmissions_kg = heating_MWh * 1000 * 0.2;

  const total = electricityEmissions_kg + heatingEmissions_kg;

  return {
    scope: 2,
    total_kgCO2e: +total.toFixed(2),
    total_tCO2e: +(total / 1000).toFixed(3),
    calculationMethod: method,
    breakdown: {
      electricity_kgCO2e: +electricityEmissions_kg.toFixed(2),
      heating_kgCO2e: +heatingEmissions_kg.toFixed(2),
    },
    emissionFactorUsed: efElectricity,
    sources: {
      electricity: { kWh: electricity_kWh, factor_kgCO2_per_kWh: efElectricity },
      heating: { MWh: heating_MWh, factor_kgCO2_per_MWh: 200 },
    },
    marketBased: method === 'market-based' ? {
      total_kgCO2e: +(electricity_kWh * (args.marketFactor || 0.3)).toFixed(2),
      notes: 'Market-based uses supplier-specific emission factor (e.g., PPA or RECs)',
    } : null,
  };
}

function scope3Emissions(args) {
  const categories = [
    { id: 1, name: 'Purchased Goods & Services', unit: 'USD', factor: 0.5 },
    { id: 2, name: 'Capital Goods', unit: 'USD', factor: 0.3 },
    { id: 3, name: 'Fuel & Energy Related Activities', unit: 'MWh', factor: 0.1 },
    { id: 4, name: 'Upstream Transportation', unit: 'tkm', factor: 0.1 },
    { id: 5, name: 'Waste Generated in Operations', unit: 'tonnes', factor: 0.5 },
    { id: 6, name: 'Business Travel', unit: 'km', factor: 0.00014 },
    { id: 7, name: 'Employee Commuting', unit: 'km', factor: 0.00012 },
    { id: 8, name: 'Upstream Leased Assets', unit: 'MWh', factor: 0.1 },
    { id: 9, name: 'Downstream Transportation', unit: 'tkm', factor: 0.08 },
    { id: 10, name: 'Processing of Sold Products', unit: 'USD', factor: 0.2 },
    { id: 11, name: 'Use of Sold Products', unit: 'MWh', factor: 0.05 },
    { id: 12, name: 'End-of-Life Treatment', unit: 'tonnes', factor: 0.3 },
  ];

  const data = args.data || {};
  const results = {};
  let total = 0;

  for (const cat of categories) {
    const amount = data[cat.id] || data[cat.name.toLowerCase().replace(/\s+/g, '_')] || 0;
    const co2e = amount * cat.factor;
    results[cat.name] = { id: cat.id, amount, unit: cat.unit, factor: cat.factor, co2e_kg: +co2e.toFixed(2) };
    total += co2e;
  }

  return {
    scope: 3,
    total_kgCO2e: +total.toFixed(2),
    total_tCO2e: +(total / 1000).toFixed(3),
    categories: results,
    methodology: 'Spend-based and activity-based estimation using GHG Protocol Scope 3 factors',
    coveredCategories: Object.keys(data).length,
    totalPossibleCategories: 15,
    coverage_pct: +((Object.keys(data).length / categories.length) * 100).toFixed(1),
  };
}

function getUnit(source) {
  const units = { electricity: 'kWh', natural_gas: 'm³', diesel: 'L', gasoline: 'L', propane: 'L', biomass: 'kg' };
  return units[source] || 'units';
}

function calculateWaterFootprint(args) {
  const consumption_m3 = args.consumption_m3 || 0;
  const recycled_m3 = args.recycled_m3 || 0;
  const discharged_m3 = args.discharged_m3 || 0;
  const cost_per_m3 = args.cost_per_m3 || 4.0;

  const netFreshwater = consumption_m3 - recycled_m3;
  const efficiency_pct = recycled_m3 > 0 ? +((recycled_m3 / consumption_m3) * 100).toFixed(1) : 0;
  const balance = consumption_m3 - recycled_m3 - discharged_m3;

  return {
    consumption_m3: +consumption_m3.toFixed(2),
    recycled_m3: +recycled_m3.toFixed(2),
    discharged_m3: +discharged_m3.toFixed(2),
    netFreshwater_m3: +netFreshwater.toFixed(2),
    efficiency_pct,
    cost_eur: +(consumption_m3 * cost_per_m3).toFixed(2),
    balanceCheck: { expected: 0, actual: +balance.toFixed(2), balanced: Math.abs(balance) < 0.01 },
    recommendations: efficiency_pct < 20
      ? [{ action: 'Implement water recycling system — target 30%+ reuse', impact: 'high', saving_m3_yr: Math.round(consumption_m3 * 0.3) }]
      : [],
  };
}

function wasteReport(args) {
  const wasteStreams = args.wasteStreams || [
    { type: 'general-waste', amount_kg: 500, disposal: 'landfill' },
    { type: 'cardboard', amount_kg: 200, disposal: 'recycling' },
    { type: 'metal-scraps', amount_kg: 150, disposal: 'recycling' },
    { type: 'oily-rags', amount_kg: 50, disposal: 'hazardous' },
    { type: 'electronic-waste', amount_kg: 20, disposal: 'special' },
  ];

  const disposalMethods = { landfill: { factor_kgCO2_per_kg: 0.6, cost_per_kg: 0.15 }, recycling: { factor_kgCO2_per_kg: 0.1, cost_per_kg: -0.05 }, composting: { factor_kgCO2_per_kg: 0.05, cost_per_kg: 0.10 }, hazardous: { factor_kgCO2_per_kg: 0.8, cost_per_kg: 0.50 }, special: { factor_kgCO2_per_kg: 0.3, cost_per_kg: 0.35 } };

  const total_kg = wasteStreams.reduce((s, w) => s + (w.amount_kg || 0), 0);
  const total_cost_eur = wasteStreams.reduce((s, w) => {
    const cost = (disposalMethods[w.disposal]?.cost_per_kg || 0.15) * w.amount_kg;
    return s + cost;
  }, 0);

  return {
    period: args.period || 'monthly',
    totalWaste_kg: +total_kg.toFixed(1),
    diversionRate_pct: +(((total_kg - (wasteStreams.find(w => w.disposal === 'landfill')?.amount_kg || 0)) / total_kg) * 100).toFixed(1),
    wasteStreams: wasteStreams.map(ws => {
      const dm = disposalMethods[ws.disposal] || disposalMethods.landfill;
      return {
        ...ws,
        co2e_kg: +(ws.amount_kg * dm.factor_kgCO2_per_kg).toFixed(2),
        cost_eur: +(ws.amount_kg * dm.cost_per_kg).toFixed(2),
        compliant: ['recycling', 'composting'].includes(ws.disposal) ? 'diverted' : ws.disposal === 'hazardous' || ws.disposal === 'special' ? 'controlled' : 'landfill',
      };
    }),
    totalCO2e_kg: +wasteStreams.reduce((s, w) => s + (w.amount_kg * (disposalMethods[w.disposal]?.factor_kgCO2_per_kg || 0)), 0).toFixed(2),
    totalCost_eur: +total_cost_eur.toFixed(2),
    recommendations: [
      { waste: 'landfill', action: 'Increase cardboard and metal recycling diversion', potentialSaving_eur_yr: Math.round(wasteStreams.find(w => w.disposal === 'landfill')?.amount_kg * 0.20 * 12) },
    ],
  };
}

function environmentalKPI(args) {
  const production_volume = args.production_volume || 10000;
  const energy_kWh = args.energy_kWh || 500000;
  const co2e_t = args.totalEmissions_tCO2e || 100;
  const waste_kg = args.wasteTotal_kg || 50000;
  const water_m3 = args.water_m3 || 10000;

  const kpis = [
    { name: 'Carbon Intensity', value: +(co2e_t / production_volume * 1000).toFixed(3), unit: 'kg CO2e per unit', trend: 'down', benchmark: 0.05 },
    { name: 'Energy per Unit', value: +(energy_kWh / production_volume).toFixed(2), unit: 'kWh/unit', trend: 'down', benchmark: 50 },
    { name: 'Waste per Unit', value: +(waste_kg / production_volume).toFixed(2), unit: 'kg/unit', trend: 'down', benchmark: 5 },
    { name: 'Water per Unit', value: +(water_m3 / production_volume).toFixed(3), unit: 'm³/unit', trend: 'down', benchmark: 1 },
    { name: 'Waste Diversion Rate', value: args.diversionRate_pct || 65, unit: '% diverted', trend: 'up', benchmark: 80 },
    { name: 'Renewable Energy Share', value: args.renewablePct || 25, unit: '%', trend: 'up', benchmark: 50 },
    { name: 'HHI (Hazardous Handling Index)', value: args.hhi || 0.05, unit: 'ratio', trend: 'down', benchmark: 0.02 },
  ];

  return {
    period: args.period || 'monthly',
    baselineYear: args.baselineYear || 2025,
    scope: args.scope || 1,
    kpis: kpis.map(k => ({ ...k, status: k.benchmark ? (k.value <= k.benchmark ? 'on-target' : 'needs-improvement') : 'unknown' })),
    overall: kpis.filter(k => k.status === 'on-target').length / kpis.length * 100,
    nextAuditDate: new Date(Date.now() + 90 * 86400000).toISOString().slice(0, 10),
  };
}

module.exports = {
  name: 'environmental-management',
  description: 'ISO 14001 compliance — Scope 1/2/3 carbon footprint, waste reporting, water footprint, environmental KPIs',
  tools: ['carbon-footprint', 'water-footprint', 'waste-report', 'env-kpis'],
  async execute(tool, args, context) {
    logger.info(`[Skill:environmental-management] ${tool}`);
    switch (tool) {
      case 'carbon-footprint': return calculateCarbonFootprint(args);
      case 'water-footprint': return calculateWaterFootprint(args);
      case 'waste-report': return wasteReport(args);
      case 'env-kpis': return environmentalKPI(args);
      default: throw new Error(`Unknown tool: ${tool}`);
    }
  }
};