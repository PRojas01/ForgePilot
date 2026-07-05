const logger = require('../../../lib/logger');

function createScreen(name, layout) {
  const validLayouts = ['grid-4x3', 'grid-6x4', 'freeform', 'single'];
  if (!validLayouts.includes(layout)) {
    return { status: 'error', message: `Invalid layout: ${layout}. Valid: ${validLayouts.join(', ')}` };
  }
  return {
    status: 'success',
    name,
    layout,
    elements: [],
    timestamp: new Date().toISOString()
  };
}

function addTags(tagList, source) {
  const tags = [];
  if (tagList && Array.isArray(tagList)) {
    for (const tag of tagList) {
      tags.push({
        id: tag.id || `TAG-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: tag.name || 'unnamed',
        source: source || 'opc.tcp://localhost:4840',
        dataType: tag.dataType || 'Float',
        address: tag.address || '',
        status: 'mapped'
      });
    }
  }
  return { status: 'success', tagsImported: tags.length, tags, source };
}

function configureAlarms(spec) {
  const priorities = ['low', 'medium', 'high', 'critical'];
  const groups = [];
  if (spec && Array.isArray(spec.groups)) {
    for (const group of spec.groups) {
      groups.push({
        name: group.name || 'default',
        priority: priorities.includes(group.priority) ? group.priority : 'medium',
        enabled: group.enabled !== false,
        ackRequired: group.ackRequired !== false
      });
    }
  }
  return { status: 'success', groups };
}

function createTrend(tags, duration) {
  return {
    status: 'success',
    tags: tags || [],
    durationMinutes: duration || 60,
    config: {
      refreshRate: 1000,
      aggregation: 'average',
      visualization: 'line'
    }
  };
}

module.exports = {
  name: 'scada-systems',
  description: 'SCADA systems configuration — WinCC, Ignition, Citect, OPC UA integration',
  tools: ['create-screen', 'add-tags', 'config-alarms', 'trend'],
  async execute(tool, args) {
    const input = args || {};
    logger.info(`[Skill:scada-systems] Executing tool: ${tool}`);
    switch (tool) {
      case 'create-screen':
        return createScreen(input.name, input.layout);
      case 'add-tags':
        return addTags(input.tagList, input.source);
      case 'config-alarms':
        return configureAlarms(input.spec);
      case 'trend':
        return createTrend(input.tags, input.duration);
      default:
        throw new Error(`Unknown tool: ${tool}`);
    }
  }
};
