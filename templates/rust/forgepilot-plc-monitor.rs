//! ForgePilot PLC Monitor — high-performance PLC monitoring with OEE computation.
//!
//! Connects via the S7 protocol, collects cycle times, and computes
//! Overall Equipment Effectiveness (OEE) in real-time.

use std::collections::VecDeque;
use std::sync::Arc;
use std::sync::atomic::{AtomicBool, Ordering};
use std::thread;
use std::time::{Duration, Instant};

use log::{error, info, warn};
use s7::client::{Client, ConnectionParam, Param};
use s7::protocol::area::Area;
use s7::protocol::word::WordLen;

/// OEE tracking window size (number of cycles to keep).
const OEE_WINDOW: usize = 1000;

/// Configuration for a single PLC tag.
#[derive(Debug, Clone)]
pub struct PlcTag {
    pub name: String,
    pub area: Area,
    pub db_number: u16,
    pub start: usize,
    pub len: WordLen,
    pub unit: String,
}

/// OEE metrics computed from collected cycle data.
#[derive(Debug, Default, Clone)]
pub struct OeeMetrics {
    pub availability: f64,
    pub performance: f64,
    pub quality: f64,
    pub oee: f64,
    pub total_cycles: u64,
    pub good_cycles: u64,
    pub cycle_time_avg_ms: f64,
    pub cycle_time_min_ms: f64,
    pub cycle_time_max_ms: f64,
}

/// High-performance PLC monitor.
pub struct PlcMonitor {
    client: Client,
    tags: Vec<PlcTag>,
    running: Arc<AtomicBool>,
    cycle_times: VecDeque<u64>,
    total_cycles: u64,
    good_cycles: u64,
    ideal_cycle_time_ms: u64,
    planned_runtime: Duration,
    runtime: Duration,
    last_cycle_start: Option<Instant>,
}

impl PlcMonitor {
    /// Creates a new PLC monitor and connects to the S7 device.
    pub fn new(
        host: &str,
        rack: i16,
        slot: i16,
        tags: Vec<PlcTag>,
        ideal_cycle_time_ms: u64,
    ) -> Result<Self, String> {
        let mut client = Client::new()
            .map_err(|e| format!("Failed to create S7 client: {}", e))?;

        let param = ConnectionParam {
            host: host.to_string(),
            rack,
            slot,
            ..Default::default()
        };
        client
            .connect(param)
            .map_err(|e| format!("S7 connection failed: {}", e))?;

        info!("Connected to PLC at {} (rack={}, slot={})", host, rack, slot);

        Ok(Self {
            client,
            tags,
            running: Arc::new(AtomicBool::new(true)),
            cycle_times: VecDeque::with_capacity(OEE_WINDOW),
            total_cycles: 0,
            good_cycles: 0,
            ideal_cycle_time_ms,
            planned_runtime: Duration::default(),
            runtime: Duration::default(),
            last_cycle_start: None,
        })
    }

    /// Reads all configured tags from the PLC.
    pub fn read_tags(&mut self) -> Result<Vec<(PlcTag, Vec<u8>)>, String> {
        self.tags
            .iter()
            .map(|tag| {
                let mut buf = vec![0u8; tag.len.byte_size()];
                self.client
                    .read(tag.area, tag.db_number, tag.start, tag.len, &mut buf)
                    .map_err(|e| format!("Read error on {}: {}", tag.name, e))?;
                Ok((tag.clone(), buf))
            })
            .collect()
    }

    /// Detects a production cycle by monitoring a specific tag edge.
    /// Call this periodically with the cycle-sensor tag value.
    pub fn detect_cycle(&mut self, cycle_sensor_value: bool) {
        let now = Instant::now();

        if cycle_sensor_value {
            if let Some(start) = self.last_cycle_start {
                let cycle_time = now - start;
                let ct_ms = cycle_time.as_millis() as u64;

                self.cycle_times.push_back(ct_ms);
                if self.cycle_times.len() > OEE_WINDOW {
                    self.cycle_times.pop_front();
                }
                self.total_cycles += 1;
                self.runtime += cycle_time;
            }
            self.last_cycle_start = Some(now);
        }
    }

    /// Marks the last N cycles as good (quality tracking).
    pub fn mark_good_cycles(&mut self, count: u64) {
        self.good_cycles += count;
    }

    /// Sets the planned production runtime (call once per shift/day).
    pub fn set_planned_runtime(&mut self, duration: Duration) {
        self.planned_runtime = duration;
    }

    /// Computes current OEE metrics.
    pub fn compute_oee(&self) -> OeeMetrics {
        let availability = if self.planned_runtime.as_secs() > 0 {
            self.runtime.as_secs_f64() / self.planned_runtime.as_secs_f64()
        } else {
            0.0
        };

        let avg_ct = self.cycle_times.iter().copied().sum::<u64>() as f64
            / self.cycle_times.len().max(1) as f64;

        let performance = if avg_ct > 0.0 {
            self.ideal_cycle_time_ms as f64 / avg_ct
        } else {
            0.0
        };

        let quality = if self.total_cycles > 0 {
            self.good_cycles as f64 / self.total_cycles as f64
        } else {
            1.0
        };

        let min_ct = self.cycle_times.iter().copied().min().unwrap_or(0);
        let max_ct = self.cycle_times.iter().copied().max().unwrap_or(0);

        OeeMetrics {
            availability: availability.clamp(0.0, 1.0),
            performance: performance.clamp(0.0, 1.0),
            quality: quality.clamp(0.0, 1.0),
            oee: (availability * performance * quality).clamp(0.0, 1.0),
            total_cycles: self.total_cycles,
            good_cycles: self.good_cycles,
            cycle_time_avg_ms: avg_ct,
            cycle_time_min_ms: min_ct as f64,
            cycle_time_max_ms: max_ct as f64,
        }
    }

    /// Main monitoring loop — reads tags and computes OEE at the given interval.
    pub fn run(&mut self, poll_interval_ms: u64) {
        info!("PLC monitor running (poll every {} ms)", poll_interval_ms);

        while self.running.load(Ordering::Relaxed) {
            match self.read_tags() {
                Ok(snapshot) => {
                    for (tag, data) in &snapshot {
                        let raw = data.iter().map(|b| format!("{:02x}", b)).collect::<String>();
                        info!("Tag {} = 0x{} {}", tag.name, raw, tag.unit);
                    }
                    let oee = self.compute_oee();
                    info!(
                        "OEE: {:.2}% (Avail={:.2}%, Perf={:.2}%, Qual={:.2}%)",
                        oee.oee * 100.0,
                        oee.availability * 100.0,
                        oee.performance * 100.0,
                        oee.quality * 100.0,
                    );
                }
                Err(e) => {
                    error!("Read cycle failed: {}", e);
                    warn!("Attempting reconnect ...");
                    // Reconnect logic would go here.
                }
            }
            thread::sleep(Duration::from_millis(poll_interval_ms));
        }
    }

    /// Signals the monitor to shut down.
    pub fn shutdown(&self) {
        self.running.store(false, Ordering::Relaxed);
        info!("Shutdown signal sent");
    }
}

// ----------------------------------------------------------------
// Example usage
// ----------------------------------------------------------------
fn main() {
    env_logger::init();

    let tags = vec![
        PlcTag {
            name: "MachineState".into(),
            area: Area::DB,
            db_number: 1,
            start: 0,
            len: WordLen::Byte,
            unit: "".into(),
        },
        PlcTag {
            name: "CycleCount".into(),
            area: Area::DB,
            db_number: 1,
            start: 2,
            len: WordLen::Word,
            unit: "cycles".into(),
        },
        PlcTag {
            name: "CycleTime".into(),
            area: Area::DB,
            db_number: 1,
            start: 4,
            len: WordLen::DWord,
            unit: "ms".into(),
        },
    ];

    let mut monitor = PlcMonitor::new("192.168.1.100", 0, 2, tags, 500).unwrap();
    monitor.set_planned_runtime(Duration::from_secs(8 * 3600)); // 8-hour shift

    ctrlc::set_handler({
        let running = monitor.running.clone();
        move || {
            running.store(false, Ordering::Relaxed);
        }
    })
    .expect("Error setting Ctrl-C handler");

    monitor.run(1000);
}
