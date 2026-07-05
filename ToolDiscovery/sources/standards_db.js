/**
 * ToolDiscovery/sources/standards_db.js
 * Curated registry of industrial standards and protocols.
 * Updates weekly — manually maintained by maintainers.
 */
const INDUSTRIAL_STANDARDS = [
  // IEC Standards
  { id: 'iec-61131', name: 'IEC 61131-3', desc: 'PLC programming languages: Ladder Diagram (LD), Function Block (FBD), Structured Text (ST), Instruction List (IL), Sequential Function Chart (SFC)', category: 'skill', keywords: ['plc', 'ladder', 'function block', 'structured text'], org: 'IEC', url: 'https://webstore.iec.ch/publications/standards' },
  { id: 'iec-62264', name: 'IEC 62264 (ISA-95)', desc: 'Enterprise-control integration standard. Defines interfaces between ERP, MES, and control systems', category: 'mcp', keywords: ['mes', 'erp', 'interface', 'integration'], org: 'IEC/ISA', url: 'https://webstore.iec.ch' },
  { id: 'iec-62443', name: 'IEC 62443', desc: 'Industrial automation and control systems security. Network segmentation, asset discovery, vulnerability management', category: 'skill', keywords: ['security', 'cybersecurity', 'network', 'firewall'], org: 'IEC', url: 'https://webstore.iec.ch' },
  { id: 'iec-61850', name: 'IEC 61850', desc: 'Communication protocols for electrical substations. GOOSE, SV, MMS protocols for protection relays', category: 'mcp', keywords: ['substation', 'power', 'protection', 'goose', 'mms'], org: 'IEC', url: 'https://webstore.iec.ch' },
  { id: 'iec-61968', name: 'IEC 61968 (CIM)', desc: 'Common Information Model for electrical distribution. Asset management, outage management integration', category: 'mcp', keywords: ['cim', 'distribution', 'ems', 'gis'], org: 'IEC', url: 'https://webstore.iec.ch' },

  // OPC Foundation
  { id: 'opc-ua', name: 'OPC UA (IEC 62541)', desc: 'Platform-independent industrial communication. Pub/Sub, historian access, Alarms & Conditions, Certificates', category: 'mcp', keywords: ['opc ua', 'pub/sub', 'alarms', 'security'], org: 'OPC Foundation', url: 'https://opcfoundation.org' },
  { id: 'opc-da', name: 'OPC DA', desc: 'Legacy COM-based OPC Data Access — being superseded by OPC UA', category: 'mcp', keywords: ['opc da', 'legacy', 'com'], org: 'OPC Foundation', url: 'https://opcfoundation.org' },

  // ISO Standards
  { id: 'iso-9001', name: 'ISO 9001', desc: 'Quality management systems', category: 'agent', keywords: ['quality', 'qms', 'audit'], org: 'ISO', url: 'https://www.iso.org' },
  { id: 'iso-14001', name: 'ISO 14001', desc: 'Environmental management systems', category: 'agent', keywords: ['environment', 'esg', 'carbon'], org: 'ISO', url: 'https://www.iso.org' },
  { id: 'iso-45001', name: 'ISO 45001', desc: 'Occupational health and safety management', category: 'agent', keywords: ['safety', 'ohsas', 'osha'], org: 'ISO', url: 'https://www.iso.org' },
  { id: 'iso-55000', name: 'ISO 55000', desc: 'Asset management — optimize physical asset lifecycle, reliability, maintenance', category: 'skill', keywords: ['asset', 'maintenance', 'reliability', 'ram'], org: 'ISO', url: 'https://www.iso.org' },

  // ISA Standards
  { id: 'isa-95', name: 'ISA-95 (IEC 62264)', desc: 'Enterprise-control integration — ANSI/ISA-95 is the US version of IEC 62264', category: 'mcp', keywords: ['mes', 'erp', 'interface'], org: 'ISA', url: 'https://www.isa.org' },
  { id: 'isa-18.2', name: 'ISA-18.2', desc: 'Management of alarm systems for process industries. Alarm rationalization, flood analysis, EEMUA 191', category: 'hook', keywords: ['alarm', 'eemua', 'flood', 'rationalization'], org: 'ISA', url: 'https://www.isa.org' },
  { id: 'isa-84', name: 'ISA-84 (IEC 61511)', desc: 'Functional safety — SIL determination, safety instrumented systems (SIS)', category: 'skill', keywords: ['safety', 'sil', 'sis', 'hazard'], org: 'ISA', url: 'https://www.isa.org' },

  // MQTT
  { id: 'mqtt-sparkplug', name: 'MQTT Sparkplug B', desc: 'Industrial IoT messaging standard. Topic payload format for industrial sensors and actuators', category: 'mcp', keywords: ['mqtt', 'sparkplug', 'iot', 'telemetry'], org: 'Eclipse', url: 'https://sparkplug.eclipse.org' },

  // Other
  { id: 'fdi', name: 'FDI (IEC 62769)', desc: 'Field Device Integration — unified EDD, FDT, DTM approach for device configuration', category: 'skill', keywords: ['field device', 'edd', 'fdt', 'dtm'], org: 'IEC/FDIO', url: 'https://www.fdi-cooperation.com' },
  { id: 'mtd', name: 'MTD (IEC 62494-1)', desc: 'Medical device data — if ForgePilot expands to medical manufacturing', category: 'agent', keywords: ['medical', 'fda', '21cfr11'], org: 'IEC', url: 'https://webstore.iec.ch' },
  { id: 'omron', name: 'Omron PLC Integration', desc: 'Omron NJ/NX series PLCs via EtherNet/IP or FINS — common in assembly and packaging', category: 'mcp', keywords: ['omron', 'ethernet/ip', 'fins', 'plc'], org: 'Omron', url: 'https://industrial.omron.com' },
  { id: 'fanuc', name: 'FANUC Robot Interface', desc: 'FANUC robots via Karel API or FOCAS — common in automotive and aerospace welding/assembly', category: 'mcp', keywords: ['fanuc', 'robot', 'karel', 'focas'], org: 'FANUC', url: 'https://www.fanuc.com' },
  { id: 'modbus-tcp', name: 'Modbus TCP/IP', desc: 'Modbus over TCP — most widely deployed industrial protocol', category: 'mcp', keywords: ['modbus', 'tcp', 'ip', 'plc'], org: 'Modbus Org', url: 'https://modbus.org' },
];

async function scan(options = {}) {
  const { limit = 20 } = options;
  console.log(`[Standards DB] Loaded ${INDUSTRIAL_STANDARDS.length} industrial standards`);
  return INDUSTRIAL_STANDARDS.slice(0, limit).map(s => ({
    ...s,
    source: 'standards_db',
    quality: 70, // curated, always reasonable quality
  }));
}

module.exports = { scan, INDUSTRIAL_STANDARDS };