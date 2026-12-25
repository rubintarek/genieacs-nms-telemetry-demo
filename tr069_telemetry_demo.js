/**
 * TR-069 / TR-181 Router Telemetry & Live Bandwidth Parser (Demo)
 * Demonstrates parsing GenieACS device documents, handling WAN IP edge cases,
 * and computing real-time Rx/Tx throughput in Mbps from interface byte counters.
 */

const ONLINE_THRESHOLD_MS = 2 * 60 * 1000; // 2 minutes Inform window

function getParam(obj, path) {
  return path.split('.').reduce((acc, k) => (acc && acc[k] !== undefined ? acc[k] : null), obj)?._value ?? null;
}

function pickValid(...values) {
  return values
    .map(v => String(v ?? '').trim())
    .find(v => v && v !== '0.0.0.0' && v !== '--' && v !== 'null') || null;
}

function parseRouterTelemetry(doc, prevSample = null, nowMs = Date.now()) {
  const lastInformMs = doc._lastInform ? new Date(doc._lastInform).getTime() : 0;
  const isOnline = lastInformMs > 0 && (nowMs - lastInformMs) <= ONLINE_THRESHOLD_MS;

  // Dual-stack support: TR-098 (IGD) + TR-181 (Device) with DHCP/PPPoE fallback
  const wanIp = pickValid(
    getParam(doc, 'InternetGatewayDevice.WANDevice.1.WANConnectionDevice.1.WANPPPConnection.1.ExternalIPAddress'),
    getParam(doc, 'InternetGatewayDevice.WANDevice.1.WANConnectionDevice.1.WANIPConnection.1.ExternalIPAddress'),
    getParam(doc, 'Device.IP.Interface.1.IPv4Address.1.IPAddress')
  ) || '0.0.0.0';

  const username = pickValid(
    getParam(doc, 'InternetGatewayDevice.WANDevice.1.WANConnectionDevice.1.WANPPPConnection.1.Username'),
    getParam(doc, 'Device.PPP.Interface.1.Username')
  ) || 'DHCP/Static';

  const rxBytes = Number(getParam(doc, 'InternetGatewayDevice.WANDevice.1.WANCommonInterfaceConfig.TotalBytesReceived') || 0);
  const txBytes = Number(getParam(doc, 'InternetGatewayDevice.WANDevice.1.WANCommonInterfaceConfig.TotalBytesSent') || 0);

  let downloadMbps = 0;
  let uploadMbps = 0;

  // Calculate live throughput (Mbps) while safely ignoring 32-bit counter resets/rollovers
  if (isOnline && prevSample && nowMs > prevSample.ts) {
    const dtSec = (nowMs - prevSample.ts) / 1000;
    const dRx = rxBytes >= prevSample.rxBytes ? (rxBytes - prevSample.rxBytes) : 0;
    const dTx = txBytes >= prevSample.txBytes ? (txBytes - prevSample.txBytes) : 0;
    downloadMbps = Number(((dRx * 8) / (dtSec * 1e6)).toFixed(2));
    uploadMbps = Number(((dTx * 8) / (dtSec * 1e6)).toFixed(2));
  }

  return {
    deviceId: doc._id,
    status: isOnline ? 'Online' : 'Offline',
    wanIp,
    username,
    downloadMbps,
    uploadMbps,
    snapshot: { ts: nowMs, rxBytes, txBytes }
  };
}

// --- Demo Run with Sample Mock Data ---
const now = Date.now();
const sampleDocT0 = {
  _id: 'DEMO-IGD-001122334455',
  _lastInform: new Date(now - 15000).toISOString(),
  InternetGatewayDevice: {
    WANDevice: {
      1: {
        WANCommonInterfaceConfig: {
          TotalBytesReceived: { _value: 150_000_000 },
          TotalBytesSent: { _value: 40_000_000 }
        },
        WANConnectionDevice: {
          1: {
            WANPPPConnection: { 1: { ExternalIPAddress: { _value: '0.0.0.0' }, Username: { _value: ' ' } } },
            WANIPConnection: { 1: { ExternalIPAddress: { _value: '10.10.25.42' } } }
          }
        }
      }
    }
  }
};

const sampleDocT1 = JSON.parse(JSON.stringify(sampleDocT0));
sampleDocT1._lastInform = new Date(now).toISOString();
sampleDocT1.InternetGatewayDevice.WANDevice[1].WANCommonInterfaceConfig.TotalBytesReceived._value = 162_500_000; // +12.5 MB in 10s = 10 Mbps
sampleDocT1.InternetGatewayDevice.WANDevice[1].WANCommonInterfaceConfig.TotalBytesSent._value = 43_125_000;     // +3.125 MB in 10s = 2.5 Mbps

const firstPoll = parseRouterTelemetry(sampleDocT0, null, now - 10000);
const livePoll = parseRouterTelemetry(sampleDocT1, firstPoll.snapshot, now);
console.log('Live Telemetry Output:', livePoll);