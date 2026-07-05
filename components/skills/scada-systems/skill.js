const logger = require('../../../lib/logger');

const VALID_LAYOUTS = ['grid-4x3', 'grid-6x4', 'freeform', 'single'];
const OPCUA_NODEID_FORMATS = ['ns=i;i=%d', 'ns=s;i=%s', 'ns=%d;i=%d', 'ns=%d;s=%s'];

function validateAddress(address) {
  const patterns = [
    { type: 'OPC UA', regex: /^opc\.tcp:\/\/[^\/]+\/.*/i },
    { type: 'Modbus', regex: /^(?:MB|modbus):\/\/[^\/]+(\/\d+)?$/i },
    { type: 'S7', regex: /^S7:\/\/.*/i },
  ];
  for (const p of patterns) { if (p.regex.test(address)) return { valid: true, protocol: p.type }; }
  return { valid: false, protocol: null };
}

function createScreen(name, layout) {
  if (!name || !layout) return { status: 'error', message: 'name and layout required' };
  if (!VALID_LAYOUTS.includes(layout)) return { status: 'error', message: `Invalid layout "${layout}". Valid: ${VALID_LAYOUTS.join(', ')}` };

  const rows = { 'grid-4x3': 4, 'grid-6x4': 6, 'freeform': 0, 'single': 1 }[layout];
  const cols = { 'grid-4x3': 3, 'grid-6x4': 4, 'freeform': 0, 'single': 1 }[layout];
  const positions = layout === 'single' ? [{ x: 0, y: 0, w: 1, h: 1 }] : layout === 'freeform' ? [] :
    Array.from({ length: rows * cols }, (_, i) => ({ x: i % cols, y: Math.floor(i / cols), w: 1, h: 1 }));

  return {
    status: 'created',
    name,
    layout,
    grid: { rows, cols },
    elements: positions.map((pos, i) => ({
      id: `elem-${i + 1}`,
      type: 'placeholder',
      position: pos,
      visible: true,
      style: { backgroundColor: '#f0f0f0', border: '1px dashed #ccc', borderRadius: 4 },
    })),
    resolution: layout === 'grid-6x4' ? { width: 1920, height: 1080 } : { width: 1280, height: 720 },
    palette: {
      backgroundColor: '#1a1a2e',
      textColor: '#e0e0e0',
      primaryColor: '#0f62fe',
      alarmColor: '#da1e28',
      warnColor: '#f1c21b',
      okColor: '#24a148',
    },
    timestamp: new Date().toISOString(),
  };
}

function addTags(tagList, source) {
  if (!tagList || !Array.isArray(tagList) || tagList.length === 0) return { status: 'error', message: 'tagList must be a non-empty array' };
  const addrValidation = validateAddress(source || 'opc.tcp://localhost:4840');
  if (!addrValidation.valid) return { status: 'error', message: `Invalid source address: ${source} (must be OPC UA, Modbus, or S7 format)` };

  const tags = [];
  const seen = new Set();
  for (const tag of tagList) {
    if (!tag.name) return { status: 'error', message: `Tag at index ${tags.length} missing required field: name` };
    if (seen.has(tag.name)) return { status: 'error', message: `Duplicate tag name: ${tag.name}` };
    seen.add(tag.name);

    const address = tag.address || '';
    const addressParts = address.split('.');
    let opcNodeId = address || `ns=2;s=${tag.name}`;
    if (addrValidation.protocol === 'OPC UA' && !address) opcNodeId = `ns=2;s=${tag.name}`;
    if (addrValidation.protocol === 'Modbus') opcNodeId = address || `MB:${tag.name}`;

    const dataType = tag.dataType || 'Float';
    const deadband = tag.deadband !== undefined ? tag.deadband : 0.1;

    tags.push({
      id: tag.id || `TAG-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: tag.name,
      description: tag.description || '',
      source: source || 'opc.tcp://localhost:4840',
      protocol: addrValidation.protocol,
      address: opcNodeId,
      dataType,
      deadband,
      scanClass: tag.scanClass || 'default',
      scaling: tag.scaling || null,
      alarmEnabled: !!tag.alarmEnabled,
      status: 'imported',
      importedAt: new Date().toISOString(),
    });
  }
  return { status: 'success', tagsImported: tags.length, source, protocol: addrValidation.protocol, tags, tagNames: tags.map(t => t.name) };
}

function configureAlarms(spec) {
  if (!spec || !spec.groups || !Array.isArray(spec.groups)) return { status: 'error', message: 'spec.groups must be an array of alarm groups' };
  const priorities = ['low', 'medium', 'high', 'critical'];
  const priorities_int = { low: 1, medium: 2, high: 3, critical: 4 };
  const alarmTypes = ['absolute', 'deviation', 'rate-of-change', 'bit-alarm', '综合 alarms (multiple conditions)'];
  const groups = spec.groups.map((g, i) => {
    const priority = priorities.includes(g.priority) ? g.priority : 'medium';
    const alarmDefs = (g.alarms || []).map((a, j) => ({
      id: `alm-${i}-${j}`,
      name: a.name || `Alarm ${j + 1}`,
      priority: a.priority || priority,
      priority_int: priorities_int[a.priority || priority],
      type: a.type || 'absolute',
      setpoint: a.setpoint ?? 100,
      deadband: a.deadband ?? 0,
      delay_s: a.delay ?? 1,
      shelvingEnabled: g.shelvingEnabled !== false,
      suppressionEnabled: !!a.suppressed,
    }));
    return {
      name: g.name || `Group ${i + 1}`,
      priority,
      priority_int: priorities_int[priority],
      alarmCount: alarmDefs.length,
      alarms: alarmDefs,
      routeTo: g.routeTo || null,
    };
  });
  return { status: 'configured', groupsConfigured: groups.length, totalAlarms: groups.reduce((s, g) => s + g.alarms.length, 0), groups };
}

function createTrend(tags, duration) {
  if (!tags || !Array.isArray(tags) || tags.length === 0) return { status: 'error', message: 'tags array required' };
  const durationMin = Math.max(1, Math.min(duration || 60, 525600));
  const refreshRateHz = 1;
  const samplesPerTag = durationMin * 60 * refreshRateHz;
  const totalSamples = samplesPerTag * tags.length;

  return {
    status: 'configured',
    trendId: `trend-${Date.now()}`,
    tags: tags.map((t, i) => ({ name: t.name || t, color: `hsl(${i * 60}, 70%, 50%)`, scale: { min: t.min ?? 0, max: t.max ?? 100 } })),
    durationMinutes: durationMin,
    config: {
      refreshRateMs: 1000 / refreshRateHz,
      aggregation: 'average',
      visualization: 'line',
      interpolation: 'linear',
    },
    storageEstimate_mb: +((totalSamples * 12) / (1024 * 1024)).toFixed(3),
    retentionDays: spec?.retentionDays || 30,
  };
}

module.exports = {
  name: 'scada-systems',
  description: 'SCADA configuration — screen layout, tag management with address validation, alarm groups with priority, historian trend setup',
  tools: ['create-screen', 'add-tags', 'config-alarms', 'trend'],
  async execute(tool, args, context) {
    logger.info(`[Skill:scada-systems] ${tool}`);
    switch (tool) {
      case 'create-screen': return createScreen(args.name, args.layout);
      case 'add-tags': return addTags(args.tagList, args.source);
      case 'config-alarms': return configureAlarms(args.spec);
      case 'trend': return createTrend(args.tags, args.duration);
      default: throw new Error(`Unknown tool: ${tool}`);
    }
  }
};