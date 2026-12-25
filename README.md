# GenieACS TR-069 / TR-181 Telemetry & Bandwidth Parser (Demo)

A lightweight, sanitized Node.js demonstration of core router telemetry parsing and real-time throughput calculation used in large-scale **Network Management Systems (NMS)** backed by **GenieACS (TR-069 / CWMP & TR-181)**.

> **Note:** All device IDs, IPs, and payloads in this repository are mocked/sanitized for demonstration purposes. No production credentials, live network IPs, or proprietary inventory data are included.

---

## 🎯 Key Problems Solved

In large distributed ISP/enterprise deployments (4,000+ CPE routers), raw TR-069/TR-181 ACS data often contains real-world edge cases that break standard monitoring scripts:
1. **PPPoE vs. DHCP/Static WAN IP Edge Cases:** Some routers report `"0.0.0.0"` or whitespace `" "` under `WANPPPConnection` while active IP connectivity resides in `WANIPConnection` or TR-181 (`Device.IP.Interface.*`).
2. **Real-Time Bandwidth Calculation:** Computing accurate **Download/Upload speeds (Mbps)** from cumulative `TotalBytesReceived` / `TotalBytesSent` counters across polling intervals while safely handling 32-bit counter rollovers or router reboots.
3. **Online/Offline Accuracy:** Determining true live router reachability using `_lastInform` timestamps within a strict threshold.

---

## ⚙️ Features Demonstrated

- **Dual-Stack Parameter Parsing:** Supports both **TR-098 (`InternetGatewayDevice.*`)** and **TR-181 (`Device.*`)** data models.
- **Smart Value Sanitization:** Automatically filters out placeholder values (`0.0.0.0`, `--`, `null`, whitespace) before selecting active WAN IP and PPPoE usernames.
- **Rollover-Safe Throughput Engine:** Calculates live Rx/Tx speed in `Mbps` between polling snapshots without negative spikes on counter resets.
- **Zero External Dependencies:** Pure Node.js implementation—easy to read, test, and integrate into any Express/MongoDB backend.

---

## 🚀 Quick Start

### Prerequisites
- **Node.js** (v18+ recommended)

### Run the Demo
```bash
git clone https://github.com/rubintarek/genieacs-nms-telemetry-demo.git
cd genieacs-nms-telemetry-demo
node tr069_telemetry_demo.js