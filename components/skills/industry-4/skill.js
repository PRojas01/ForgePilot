const logger = require('../../../lib/logger');

const AAS_SUBMODELS = ['Nameplate', 'TechnicalData', 'OperationData', 'MaintenanceHistory', 'Documentation', 'EnergyEfficiency'];
const GS1_KEY_FIELDS = ['gtin', 'lot', 'expiry', 'serial', 'gln', 'shipment', 'location'];

function validateTwinAddress(address) {
  const valid = /^opc\.tcp:\/\/.+/i.test(address) || /^mqtt:\/\/.+/i.test(address) || /^[a-z0-9-]+\.[a-z0-9-]+/i.test(address);
  return { valid: !!valid, address };
}

function createDigitalTwin(args) {
  const asset = args.asset;
  if (!asset) return { status: 'error', message: 'Missing required: asset' };

  const twinId = `DT-${asset.toUpperCase().replace(/[^A-Z0-9]/g, '-').slice(0, 12)}-${Date.now().toString(36).toUpperCase().slice(-6)}`;
  const model = args.model || 'parametric';
  const protocols = args.protocols?.length ? args.protocols : ['opcua', 'mqtt'];

  const addressValidation = validateTwinAddress(args.endpoint || 'opc.tcp://localhost:4840');
  if (!addressValidation.valid) return { status: 'error', message: `Invalid twin endpoint: ${args.endpoint}. Use opc.tcp://... or mqtt://...` };

  const syncMs = Math.max(100, Math.min(args.syncIntervalMs || 1000, 60000));

  return {
    status: 'created',
    twinId,
    asset,
    modelType: model,
    protocolBindings: protocols.map(p => ({ protocol: p, enabled: true, status: 'disconnected' })),
    syncInterval_ms: syncMs,
    endpoints: {
      opcua: args.opcEndpoint || 'opc.tcp://localhost:4840/UA/ForgePilotNode',
      mqtt: args.mqttEndpoint || `mqtt://localhost:1883/dt/${twinId}`,
      rest: args.restEndpoint || `http://localhost:8080/api/v1/digitaltwins/${twinId}`,
    },
    submodels: ['Nameplate', 'TechnicalData', 'OperationData'].map(sm => ({
      id: `sm-${sm.toLowerCase().replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase()}`,
      name: sm,
      elements: 0,
    })),
    installCommand: `forgepilot i40 bind "${twinId}" --asset ${asset} --endpoint ${addressValidation.address}`,
  };
}

function analyticsRule(args) {
  const name = args.name;
  const condition = args.condition;
  if (!name || !condition) return { status: 'error', message: 'Missing required: name, condition' };

  const validConditions = ['>', '<', '>=', '<=', '==', '!=', 'rate-change', 'deviation', 'stuck', 'drift'];
  const condMatch = condition.match(/^(\w+)\s*([><!=]+|[a-z_]+)\s*([0-9.\-]+)?$/i);
  let conditionType = condMatch ? condMatch[2].toLowerCase() : null;
  if (!validConditions.includes(conditionType) && !condition.includes('AND') && !condition.includes('OR')) {
    logger.info(`[Skill:industry-4] Condition "${condition}" — unknown pattern, treating as custom expression`);
    conditionType = 'custom';
  }

  const severity = args.severity || 'warning';
  const validSeverities = ['info', 'warning', 'error', 'critical'];
  if (!validSeverities.includes(severity)) return { status: 'error', message: `Invalid severity: ${severity}. Valid: ${validSeverities.join(', ')}` };

  const ruleId = `rule-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
  const window_s = args.windowSeconds || 60;
  const threshold = parseFloat(condMatch?.[3]) || null;

  return {
    status: 'created',
    ruleId,
    name,
    description: args.description || `Analytics rule for ${name}`,
    condition,
    conditionType: conditionType || 'custom',
    threshold,
    severity,
    severity_int: { info: 1, warning: 2, error: 3, critical: 4 }[severity],
    action: args.action || 'alert',
    actions: [
      { type: 'log', destination: 'system' },
      { type: args.action || 'alert', destination: args.notifyTo || 'operator-dashboard' },
    ],
    window: { seconds: window_s, samples: window_s * (args.samplesPerSecond || 1) },
    evaluation: {
      frequency_s: args.evalFrequency_s || 10,
      mode: conditionType === 'rate-change' ? 'time-series' : 'threshold',
      mlEnabled: args.mlEnabled || false,
    },
    enabled: args.enabled !== false,
    createdAt: new Date().toISOString(),
  };
}

function traceabilityChain(args) {
  const product = args.product;
  if (!product) return { status: 'error', message: 'Missing required: product' };

  const chainId = `TRACE-${product.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10)}-${Date.now().toISOString().slice(0, 10).replace(/-/g, '')}`;
  const standard = args.standard || 'gs1';
  const steps = args.steps || [
    { station: 'raw-material-receipt', operation: 'Incoming QC', idPrefix: 'RCV' },
    { station: 'injection-molding', operation: 'Molding', idPrefix: 'MLD' },
    { station: 'assembly', operation: 'Assembly', idPrefix: 'ASM' },
    { station: 'quality-control', operation: 'Final QC', idPrefix: 'QC' },
    { station: 'packaging', operation: 'Packing', idPrefix: 'PKG' },
    { station: 'dispatch', operation: 'Shipping', idPrefix: 'SHP' },
  ];

  const gtin = args.gtin || `${Math.floor(Math.random() * 9999999999999).toString().padStart(13, '0')}`;

  return {
    status: 'created',
    chainId,
    standard,
    product,
    gtin,
    batchId: args.batchId || `BATCH-${Date.now().toString(36).toUpperCase().slice(-8)}`,
    manufacturedDate: new Date().toISOString(),
    expiryDate: args.expiryDate || null,
    stations: steps.map((s, i) => ({
      index: i + 1,
      station: s.station,
      operation: s.operation,
      idPrefix: s.idPrefix,
      completedAt: s.completedAt || null,
      operator: s.operator || null,
      parameters: s.parameters || null,
      status: s.completedAt ? 'completed' : 'pending',
      traceabilityData: `${s.idPrefix || 'STA'}-${Date.now().toString(36).toUpperCase().slice(-6)}`,
    })),
    data: {
      rawMaterial: { supplier: args.supplier || 'Supplier-A', lot: args.lot || `LOT-${Date.now().toString(36).slice(-6)}`, certAvailable: true },
      processParameters: steps.reduce((acc, s, i) => ({ ...acc, [s.station]: s.parameters || null }), {}),
      qualityRecords: steps.map(s => ({ station: s.station, passed: true, inspector: 'auto', timestamp: new Date().toISOString() })),
    },
    gs1Keys: { gtin, lot: args.lot || `LOT-${Date.now().toString(36).slice(-6)}`, expiry: args.expiryDate || null },
    blockchainHash: null,
  };
}

function assetAdminShell(args) {
  const asset = args.asset;
  if (!asset) return { status: 'error', message: 'Missing required: asset' };

  const aasId = `AAS_${asset.toUpperCase().replace(/[^A-Z0-9]/g, '_')}_${Date.now().toString(36).toUpperCase().slice(-6)}`;
  const submodels = (args.submodels || ['Nameplate', 'TechnicalData', 'OperationData']).map(sm => ({
    id: sm.toLowerCase().replace(/([a-z])([A-Z])/g, '$1-$2'),
    name: sm,
    elements: sm === 'Nameplate' ? { manufacturer: 'Unknown', modelNumber: 'N/A', serialNumber: 'N/A', yearOfConstruction: new Date().getFullYear() } : null,
    protocol: args.protocol || 'opcua',
  }));

  return {
    status: 'created',
    aasId,
    asset,
    assetType: args.assetType || 'machine',
    descriptorVersion: '1.0',
    idShort: asset.slice(0, 32),
    category: args.category || 'Component',
    submodels,
    endpoints: {
      opcua: args.opcEndpoint || `opc.tcp://localhost:4840/UA/ForgePilotServer/AssetAdministrationShell/${aasId}`,
      mqtt: args.mqttEndpoint || `mqtt://localhost:1883/aas/${aasId}`,
    },
    identification: {
      manufacturer: args.manufacturer || 'Unknown',
      model: args.model || 'N/A',
      serialNumber: args.serialNumber || `SN-${Date.now().toString(36).toUpperCase()}`,
      revision: args.revision || '1.0',
    },
  };
}

module.exports = {
  name: 'industry-4',
  description: 'Industry 4.0 — digital twin creation with protocol binding, analytics rules, GS1 traceability, Asset Administration Shell',
  tools: ['create-digital-twin', 'analytics-rule', 'traceability-chain', 'asset-admin-shell'],
  async execute(tool, args, context) {
    logger.info(`[Skill:industry-4] ${tool}`);
    switch (tool) {
      case 'create-digital-twin': return createDigitalTwin(args);
      case 'analytics-rule': return analyticsRule(args);
      case 'traceability-chain': return traceabilityChain(args);
      case 'asset-admin-shell': return assetAdminShell(args);
      default: throw new Error(`Unknown tool: ${tool}`);
    }
  }
};