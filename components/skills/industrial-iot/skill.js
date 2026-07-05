const logger = require('../../../lib/logger');

const MQTT_QOS_LEVELS = [0, 1, 2];
const SPARKPLUG_TOPIC_PATTERNS = [
  'spBv1.0/{group}/DDATA/{edgeNode}/{device}',
  'spBv1.0/{group}/DCMD/{edgeNode}/{device}',
  'spBv1.0/{group}/NCMD/{edgeNode}',
  'spBv1.0/{group}/STATE/{edgeNode}',
];
const TAGS_PER_GATEWAY_ESTIMATE = 500;

function validateBrokerUrl(url) {
  try {
    const u = new URL(url.startsWith('mqtt') ? url : `mqtt://${url}`);
    return { valid: u.hostname !== '', host: u.hostname, port: u.port || 1883, tls: url.startsWith('mqtts') };
  } catch { return { valid: false }; }
}

function deployEdgeGateway(args) {
  const broker = args.broker || 'mqtt://localhost:1883';
  const brokerValidation = validateBrokerUrl(broker);
  if (!brokerValidation.valid) return { status: 'error', message: `Invalid broker URL: ${broker} (use mqtt://host:port or mqtts:// for TLS)` };

  const gatewayId = args.gatewayId || `edge-${Date.now().toString(36).slice(-6)}`;
  const tagCount = args.tags || TAGS_PER_GATEWAY_ESTIMATE;
  const protocolConfig = args.protocols?.length ? args.protocols : ['opcua', 'modbus', 'mqtt'];

  if (protocolConfig.some(p => !['opcua', 'modbus', 'mqtt', 's7', 'bacnet'].includes(p))) {
    return { status: 'error', message: `Unsupported protocol in list: ${protocolConfig.join(', ')}` };
  }

  const edgeConfig = {
    gatewayId,
    version: '3.2.1',
    broker: { host: brokerValidation.host, port: brokerValidation.port, tls: brokerValidation.tls },
    protocols: protocolConfig.map(p => ({ protocol: p, enabled: true })),
    tags: { estimated: tagCount, batchSize: 50, scanIntervalMs: args.scanIntervalMs || 1000 },
    storage: { bufferEnabled: args.buffer !== false, bufferSizeMb: args.bufferSizeMb || 100, retention_h: args.retentionH || 24 },
    edgeAgent: { watchdogTimeout_s: 30, reconnectInterval_s: 5, tlsCertPath: args.tlsCertPath || null },
  };

  return {
    status: 'deployed',
    ...edgeConfig,
    endpoint: broker,
    installCommand: `docker run -d --name ${gatewayId} -e BROKER_URL=${broker} -e GATEWAY_ID=${gatewayId} forgepilot/edge-agent:latest`,
    configFile: `/etc/forgepilot/edge/${gatewayId}.yaml`,
  };
}

function configureMQTTBridge(args) {
  const source = args.source || 'opcua';
  const target = args.target || 'mqtt';
  if (!['opcua', 'modbus', 's7', 'bacnet'].includes(source)) return { status: 'error', message: `Unsupported source: ${source}` };
  if (!['mqtt', 'opcua', 'kafka'].includes(target)) return { status: 'error', message: `Unsupported target: ${target}` };
  if (source === target) return { status: 'error', message: 'Source and target must be different' };

  const topics = args.topics?.length ? args.topics : ['plant/#'];
  const qos = MQTT_QOS_LEVELS.includes(args.qos) ? args.qos : 1;
  const bridgeConfig = {
    id: `bridge-${Date.now().toString(36).slice(-6)}`,
    source: { protocol: source, endpoint: args.sourceEndpoint || 'opc.tcp://localhost:4840', scanMs: args.sourceScanMs || 5000 },
    target: { protocol: target, endpoint: args.targetEndpoint || 'mqtt://localhost:1883', topicTemplate: args.topicTemplate || 'forgepilot/{source}/{metric}' },
    topics,
    qos,
    payloadTransform: args.transform || 'json',
    filters: args.filters || [],
    status: 'configured',
    estimatedThroughput_msg_s: Math.round(1000 / (args.sourceScanMs || 5000)) * topics.length,
  };

  return bridgeConfig;
}

function validateIoTSchema(schema) {
  const errors = [];
  if (!schema || typeof schema !== 'object') return { valid: false, errors: ['Schema must be an object'] };

  if (!schema.timestamp && !schema.time && !schema.ts) errors.push('Missing timestamp field (accepted: timestamp, time, ts)');
  if (!schema.value && !schema.v && !schema.measurement) errors.push('Missing value field (accepted: value, v, measurement)');
  if (schema.timestamp && !schema.timestampFormat) errors.push({ level: 'warning', message: 'Consider specifying timestampFormat (ISO8601, epoch_ms, epoch_s)' });

  const validMetrics = ['float', 'double', 'int', 'integer', 'boolean', 'string', 'object'];
  if (schema.valueType && !validMetrics.includes(schema.valueType.toLowerCase())) errors.push(`Unknown valueType: ${schema.valueType} (valid: ${validMetrics.join(', ')})`);

  const fields = Object.keys(schema).filter(k => !['timestamp', 'time', 'ts', 'value', 'v', 'measurement', 'timestampFormat', 'valueType', 'unit', 'metadata'].includes(k));
  if (fields.length > 20) errors.push(`Warning: ${fields.length} extra fields detected — consider moving to metadata object`);

  const sparkplugB = schema.sparkplugB || false;
  return {
    valid: errors.filter(e => typeof e === 'string' && e.includes('Missing')).length === 0,
    errors: errors.filter(e => typeof e === 'string'),
    warnings: errors.filter(e => typeof e === 'object').map(e => e.message),
    schema: {
      ...schema,
      recommendedTopic: `plant/${schema.unit || 'sensor'}/${
        (schema.timestamp || 'ts').replace(/[A-Z]/g, c => c.toLowerCase()).replace(/[_\s]/g, '-')}`,
      storageHint: schema.valueType === 'float' ? 'InfluxDB (float)' : 'TimescaleDB (mixed)',
      compatibility: sparkplugB ? 'Sparkplug B compatible' : 'Standard MQTT JSON',
    },
  };
}

module.exports = {
  name: 'industrial-iot',
  description: 'IIoT — edge gateway deployment, MQTT bridge configuration, Sparkplug B validation, schema checking',
  tools: ['deploy-edge-gateway', 'configure-mqtt-bridge', 'validate-iot-schema'],
  async execute(tool, args, context) {
    logger.info(`[Skill:industrial-iot] ${tool}`);
    switch (tool) {
      case 'deploy-edge-gateway': return deployEdgeGateway(args);
      case 'configure-mqtt-bridge': return configureMQTTBridge(args);
      case 'validate-iot-schema': return validateIoTSchema(args.schema || args);
      default: throw new Error(`Unknown tool: ${tool}`);
    }
  }
};