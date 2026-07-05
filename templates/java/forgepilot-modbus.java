package com.forgepilot.templates;

import com.intelligt.modbus.jlibmodbus.Modbus;
import com.intelligt.modbus.jlibmodbus.exception.ModbusIOException;
import com.intelligt.modbus.jlibmodbus.exception.ModbusNumberException;
import com.intelligt.modbus.jlibmodbus.exception.ModbusProtocolException;
import com.intelligt.modbus.jlibmodbus.master.ModbusMaster;
import com.intelligt.modbus.jlibmodbus.master.ModbusMasterFactory;
import com.intelligt.modbus.jlibmodbus.msg.request.ReadHoldingRegistersRequest;
import com.intelligt.modbus.jlibmodbus.msg.response.ReadHoldingRegistersResponse;
import com.intelligt.modbus.jlibmodbus.net.ModbusTCPParameters;
import com.intelligt.modbus.jlibmodbus.serial.SerialParameters;

import java.util.Arrays;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;
import java.util.logging.Level;
import java.util.logging.Logger;

/**
 * ForgePilot Modbus TCP template.
 * Reads holding registers from a PLC and maps them to process tags.
 */
public class ForgePilotModbus {

    private static final Logger LOG = Logger.getLogger(ForgePilotModbus.class.getName());

    private final ModbusConfig config;
    private ModbusMaster master;
    private ScheduledExecutorService scheduler;
    private volatile boolean running = false;

    /** Describes a process tag mapped to a PLC register. */
    public static class ProcessTag {
        final String name;
        final int slaveId;
        final int address;
        final int quantity;
        final DataType dataType;

        public enum DataType {
            INT16, UINT16, INT32, FLOAT, BOOL
        }

        public ProcessTag(String name, int slaveId, int address, int quantity, DataType dataType) {
            this.name = name;
            this.slaveId = slaveId;
            this.address = address;
            this.quantity = quantity;
            this.dataType = dataType;
        }
    }

    /** Modbus connection configuration. */
    public record ModbusConfig(
        String host,
        int port,
        int timeoutMs,
        int retries,
        boolean keepAlive,
        ProcessTag[] tags
    ) {}

    public ForgePilotModbus(ModbusConfig config) {
        this.config = config;
    }

    /** Initialises Modbus master and connects to the PLC. */
    public void connect() throws Exception {
        ModbusTCPParameters params = new ModbusTCPParameters();
        params.setHost(config.host());
        params.setPort(config.port());
        params.setKeepAlive(config.keepAlive());

        master = ModbusMasterFactory.createModbusMasterTCP(params);
        master.setTimeout(config.timeoutMs());
        master.setRetry(config.retries());
        master.connect();

        LOG.info("Connected to Modbus PLC at %s:%d", config.host(), config.port());
    }

    /** Reads all configured tags from the PLC. */
    public Map<String, Object> readAllTags() throws ModbusProtocolException, ModbusIOException, ModbusNumberException {
        Map<String, Object> values = new HashMap<>();

        for (ProcessTag tag : config.tags()) {
            ReadHoldingRegistersRequest request = new ReadHoldingRegistersRequest();
            request.setServerAddress(tag.slaveId);
            request.setStartAddress(tag.address);
            request.setQuantity(tag.quantity);

            ReadHoldingRegistersResponse response = (ReadHoldingRegistersResponse)
                master.processRequest(request);

            int[] registers = response.getHoldingRegisters();
            Object value = decodeValue(tag, registers);
            values.put(tag.name, value);

            LOG.fine("Tag %s = %s", tag.name, value);
        }
        return values;
    }

    private Object decodeValue(ProcessTag tag, int[] registers) {
        return switch (tag.dataType) {
            case INT16  -> (short) registers[0];
            case UINT16 -> registers[0] & 0xFFFF;
            case INT32  -> (registers[0] << 16) | (registers[1] & 0xFFFF);
            case FLOAT  -> Float.intBitsToFloat(
                (registers[0] << 16) | (registers[1] & 0xFFFF));
            case BOOL   -> (registers[0] & 0xFFFF) != 0;
        };
    }

    /** Starts periodic polling of PLC tags. */
    public void startPolling(long intervalMs) {
        scheduler = Executors.newSingleThreadScheduledExecutor(r -> {
            Thread t = new Thread(r, "modbus-poller");
            t.setDaemon(true);
            return t;
        });
        running = true;
        scheduler.scheduleAtFixedRate(() -> {
            try {
                Map<String, Object> snapshot = readAllTags();
                onData(snapshot);
            } catch (Exception e) {
                LOG.log(Level.SEVERE, "Polling error", e);
                handleReconnect();
            }
        }, 0, intervalMs, TimeUnit.MILLISECONDS);
        LOG.info("Polling started every %d ms", intervalMs);
    }

    /** Callback for each poll cycle — override in subclasses. */
    protected void onData(Map<String, Object> tags) {
        LOG.info("Snapshot: %s", tags);
    }

    /** Attempts to reconnect on failure. */
    private void handleReconnect() {
        try {
            master.connect();
            LOG.info("Reconnected to PLC");
        } catch (Exception e) {
            LOG.log(Level.WARNING, "Reconnect failed, retrying in 5s", e);
        }
    }

    /** Gracefully shuts down the poller and Modbus connection. */
    public void shutdown() {
        running = false;
        if (scheduler != null && !scheduler.isShutdown()) {
            scheduler.shutdown();
        }
        if (master != null && master.isConnected()) {
            master.disconnect();
        }
        LOG.info("Modbus client shutdown complete");
    }

    // ----------------------------------------------------------------
    // Example usage
    // ----------------------------------------------------------------
    public static void main(String[] args) throws Exception {
        ProcessTag[] tags = new ProcessTag[] {
            new ProcessTag("ConveyorSpeed", 1, 0, 1, ProcessTag.DataType.INT16),
            new ProcessTag("OvenTemp",      1, 1, 2, ProcessTag.DataType.FLOAT),
            new ProcessTag("Pressure",      1, 3, 2, ProcessTag.DataType.FLOAT),
            new ProcessTag("EmergencyStop", 1, 5, 1, ProcessTag.DataType.BOOL),
        };

        ModbusConfig cfg = new ModbusConfig(
            "192.168.1.50", 502, 3000, 3, true, tags
        );

        ForgePilotModbus client = new ForgePilotModbus(cfg);
        Runtime.getRuntime().addShutdownHook(new Thread(client::shutdown));

        try {
            client.connect();
            client.startPolling(1000);
            Thread.currentThread().join();
        } catch (Exception e) {
            LOG.log(Level.SEVERE, "Fatal error", e);
            System.exit(1);
        }
    }
}
