#!/usr/bin/env node

/**
 * ForgePilot Edge Gateway — bridges OPC UA to MQTT with caching and reconnection.
 *
 * Features:
 *   - Reads variables from an OPC UA server
 *   - Publishes values to MQTT topics
 *   - In-memory LRU cache for last-known values
 *   - Exponential backoff reconnection for both OPC UA and MQTT
 */

"use strict";

const mqtt = require("mqtt");
const { OPCUAClient, DataType, AttributeIds } = require("node-opcua");

// ---------------------------------------------------------------------------
// Configuration
// ---------------------------------------------------------------------------
const CONFIG = {
  opcua: {
    endpoint: "opc.tcp://192.168.1.10:4840",
    timeout: 10000,
    variables: [
      { name: "Temperature", nodeId: "ns=2;s=PLC.Temperature" },
      { name: "Pressure", nodeId: "ns=2;s=PLC.Pressure" },
      { name: "FlowRate", nodeId: "ns=2;s=PLC.FlowRate" },
    ],
  },
  mqtt: {
    broker: "mqtt://192.168.1.20:1883",
    topicPrefix: "forgepilot/edge/",
    qos: 1,
    retain: false,
  },
  cache: {
    maxEntries: 100,
    ttlMs: 60000,
  },
  pollIntervalMs: 1000,
  maxReconnectDelay: 30000,
};

// ---------------------------------------------------------------------------
// LRU Cache
// ---------------------------------------------------------------------------
class LruCache {
  constructor(maxEntries, ttlMs) {
    this._map = new Map();
    this._max = maxEntries;
    this._ttl = ttlMs;
  }

  get(key) {
    const entry = this._map.get(key);
    if (!entry) return undefined;
    if (Date.now() - entry.ts > this._ttl) {
      this._map.delete(key);
      return undefined;
    }
    // LRU bump
    this._map.delete(key);
    this._map.set(key, entry);
    return entry.value;
  }

  set(key, value) {
    if (this._map.has(key)) this._map.delete(key);
    else if (this._map.size >= this._max) {
      const eldest = this._map.keys().next().value;
      this._map.delete(eldest);
    }
    this._map.set(key, { value, ts: Date.now() });
  }

  get size() {
    return this._map.size;
  }
}

// ---------------------------------------------------------------------------
// Edge Gateway
// ---------------------------------------------------------------------------
class EdgeGateway {
  constructor(config) {
    this.config = config;
    this.cache = new LruCache(config.cache.maxEntries, config.cache.ttlMs);
    this._running = false;
    this._opcuaClient = null;
    this._mqttClient = null;
    this._pollTimer = null;
    this._reconnectAttempts = { opcua: 0, mqtt: 0 };
  }

  // ---- MQTT ---------------------------------------------------------------
  async connectMqtt() {
    return new Promise((resolve, reject) => {
      this._mqttClient = mqtt.connect(this.config.mqtt.broker, {
        clientId: `forgepilot_${Math.random().toString(36).slice(2, 10)}`,
        clean: true,
        reconnectPeriod: 5000,
      });

      this._mqttClient.on("connect", () => {
        console.log("[MQTT] Connected to", this.config.mqtt.broker);
        this._reconnectAttempts.mqtt = 0;
        resolve();
      });

      this._mqttClient.on("error", (err) => {
        console.error("[MQTT] Error:", err.message);
        reject(err);
      });

      this._mqttClient.on("close", () => {
        console.warn("[MQTT] Connection closed");
        this._scheduleMqttReconnect();
      });
    });
  }

  _scheduleMqttReconnect() {
    const delay = Math.min(
      1000 * 2 ** this._reconnectAttempts.mqtt,
      this.config.maxReconnectDelay
    );
    this._reconnectAttempts.mqtt++;
    console.log(`[MQTT] Reconnecting in ${delay}ms (attempt ${this._reconnectAttempts.mqtt})`);
    setTimeout(() => this.connectMqtt().catch(() => {}), delay);
  }

  // ---- OPC UA -------------------------------------------------------------
  async connectOpcua() {
    this._opcuaClient = OPCUAClient.create({
      endpoint: this.config.opcua.endpoint,
      connectionStrategy: {
        initialDelay: 1000,
        maxRetry: Infinity,
        maxDelay: this.config.maxReconnectDelay,
      },
    });

    this._opcuaClient.on("connection_lost", () => {
      console.warn("[OPC UA] Connection lost");
    });

    this._opcuaClient.on("connection_reestablished", () => {
      console.log("[OPC UA] Connection re-established");
      this._reconnectAttempts.opcua = 0;
    });

    await this._opcuaClient.connect(this.config.opcua.endpoint);
    console.log("[OPC UA] Connected to", this.config.opcua.endpoint);

    const session = await this._opcuaClient.createSession();
    console.log("[OPC UA] Session created");
    return session;
  }

  async readVariables(session) {
    const nodesToRead = this.config.opcua.variables.map((v) => ({
      nodeId: v.nodeId,
      attributeId: AttributeIds.Value,
    }));

    const dataValues = await session.read(nodesToRead, 0);
    const results = {};

    for (let i = 0; i < dataValues.length; i++) {
      const dv = dataValues[i];
      const varConfig = this.config.opcua.variables[i];

      if (dv.statusCode.isGood()) {
        const value = dv.value.value;
        results[varConfig.name] = value;
        this.cache.set(varConfig.name, value);
      } else {
        const cached = this.cache.get(varConfig.name);
        if (cached !== undefined) {
          results[varConfig.name] = cached;
          console.warn(`[OPC UA] Using cached value for ${varConfig.name}`);
        }
      }
    }
    return results;
  }

  publishToMqtt(values) {
    for (const [name, value] of Object.entries(values)) {
      const topic = `${this.config.mqtt.topicPrefix}${name}`;
      const payload = JSON.stringify({
        value,
        timestamp: new Date().toISOString(),
        source: "opcua",
      });
      this._mqttClient.publish(topic, payload, {
        qos: this.config.mqtt.qos,
        retain: this.config.mqtt.retain,
      });
    }
    console.log("[Gateway] Published", Object.keys(values).length, "tags");
  }

  // ---- Lifecycle ----------------------------------------------------------
  async start() {
    this._running = true;
    console.log("[Gateway] Starting ForgePilot Edge Gateway ...");

    await this.connectMqtt();
    const session = await this.connectOpcua();

    const poll = async () => {
      if (!this._running) return;
      try {
        const values = await this.readVariables(session);
        this.publishToMqtt(values);
      } catch (err) {
        console.error("[Gateway] Poll cycle error:", err.message);
      }
      this._pollTimer = setTimeout(poll, this.config.pollIntervalMs);
    };

    this._pollTimer = setTimeout(poll, this.config.pollIntervalMs);
    console.log("[Gateway] Edge gateway is running");
  }

  async shutdown() {
    this._running = false;
    clearTimeout(this._pollTimer);

    if (this._opcuaClient) {
      try {
        await this._opcuaClient.disconnect();
        console.log("[OPC UA] Disconnected");
      } catch (e) {
        console.error("[OPC UA] Disconnect error:", e.message);
      }
    }

    if (this._mqttClient) {
      this._mqttClient.end(true);
      console.log("[MQTT] Disconnected");
    }
    console.log("[Gateway] Shutdown complete");
  }
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------
async function main() {
  const gateway = new EdgeGateway(CONFIG);

  process.on("SIGINT", async () => {
    await gateway.shutdown();
    process.exit(0);
  });
  process.on("SIGTERM", async () => {
    await gateway.shutdown();
    process.exit(0);
  });

  process.on("uncaughtException", (err) => {
    console.error("Uncaught exception:", err);
    gateway.shutdown().then(() => process.exit(1));
  });

  await gateway.start();
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
