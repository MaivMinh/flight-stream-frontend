# Full Diagnostics - Data Flow Tracking

## Quick Test
Mở DevTools (F12) Console rồi chạy:

```javascript
// Display các logs theo thời gian
console.log("=== CHECKING DATA FLOW ===");
setTimeout(() => {
  const debug = window.getFlightStreamDebug();
  console.log("FINAL STATE:", {
    storeCount: debug.store.count,
    connectionStatus: debug.connectionStatus,
    sampleTarget: debug.store.sample,
  });
}, 3000);
```

## Expected Logs (Nếu OK)

```
[WS STATUS CHANGE] CONNECTING
[WS STATUS CHANGE] CONNECTED
[WS MESSAGE RECEIVED] { type: 'string', length: 456, preview: '...' }
[WORKER] Message received: RAW_WS_MESSAGE
[WORKER] RAW message: { type: 'string', length: 456, preview: '...' }
[WORKER] Parsed events: 5
[WORKER] First normalized target: { id: '1234', lng: 105.x, lat: 21.x, heading: 45, ... }
[WORKER] Flushing batch: { batchSize: 5, uniqueTargets: 5, processedEvents: 5, droppedEvents: 0 }
[WORKER BATCH RECEIVED] { frameSize: 5, uniqueTargets: 5, processedEvents: 5, droppedEvents: 0, ... }
[WEBGL] Render trigg... (no warn = OK)
```

## Troubleshooting Matrix

| Symptom | Cause | Action |
|---------|-------|--------|
| No `[WS STATUS CHANGE]` | WebSocket chưa kết nối | Check URL, firewall |
| `[WS STATUS CHANGE] DISCONNECTED` | WS bị disconnect | Server có chạy? |
| No `[WS MESSAGE RECEIVED]` | Server không gửi dữ liệu | Server đang broadcast? |
| `[WORKER] Parse error` | JSON format sai | Log message preview |
| `[WORKER] Invalid target` | Missing field (heading, lng, lat) | Check normalizeTarget() |
| `[WEBGL] No targets in store` | Store.count = 0 | Data không vào store |
| `[WEBGL] GL Error` | GPU error | Check shader compilation |

## Debug Steps

### 1. Check WebSocket
```javascript
// Từ console:
const logs = [];
// Set breakpoint trên [WS MESSAGE RECEIVED]
// Xem data size
```

### 2. Check Worker 
```javascript
// Xem có parse được JSON không
// "[WORKER] Parsed events: X" sẽ chỉ ra
```

### 3. Check Store
```javascript
const debug = window.getFlightStreamDebug();
console.log("Store: ", debug.store.count, "targets");
console.log("Sample: ", debug.store.sample);
```

### 4. Check WebGL
```javascript
// Nếu vẫn không thấy:
// - Check "[WEBGL] No targets in store" (store trống)
// - Check "[WEBGL] GL Error" (shader error)
// - Check DevTools GPU debugging
```

## Network Tab Check
1. DevTools → Network → WS
2. Xem WebSocket frame messages
3. Nếu có data: Problem ở frontend logic
4. Nếu không: Server không gửi

---
**After seeing logs: Run this diagnostic**
```javascript
console.table({
  'Store Count': window.getFlightStreamDebug().store.count,
  'Connection': window.getFlightStreamDebug().connectionStatus,
  'Last Sample ID': window.getFlightStreamDebug().store.sample?.id,
  'Last Sample Heading': window.getFlightStreamDebug().store.sample?.heading,
});
```
