# Tóm Tắt Các Thay Đổi - Device Shape Rendering Fix

## 🎯 Vấn Đề Chính
Thiết bị (device) không hiển thị được hình dạng/mũi tên chỉ hướng trên bản đồ.

## ✅ Giải Pháp

### Cách Hoạt Động (New Architecture)
```
Server → WebSocket → streamSocket.js → targetStream.worker.js
         ↓
      targetStore.js (lưu trữ heading, lat, lng, status)
         ↓
      webglTargetLayer.js (vẽ tam giác với rotation theo heading)
         ↓
      MapLibre GL → Hiển thị thiết bị dưới dạng mũi tên
```

### Cách Vẽ Thiết Bị
- **Trước**: Điểm tròn (gl.POINTS)
- **Sau**: Tam giác mũi tên (gl.TRIANGLES) xoay theo heading

```
         ▲ (Vertex 0 - Trỏ phía trước)
        / \
       /   \
      ◀─────▶ (Vertices 1, 2)
```

## 📋 Các File Được Thay Đổi

### 1. `src/services/webglTargetLayer.js` ⭐ (Chính)
**Thay đổi chính:**
- ✅ Thêm `heading` attribute (xoay mũi tên)
- ✅ Thêm `vertexIndex` attribute (đánh dấu 3 đỉnh tam giác)
- ✅ Đổi từ `gl.POINTS` → `gl.TRIANGLES`
- ✅ Thêm rotation function `rotatePoint()`
- ✅ Tạo buffers cho heading và vertex indices
- ✅ Khử dữ liệu (expand): 1 target → 3 vertices
- ✅ Thêm error handling và logging

**Kích thước hiệu ứng:**
```javascript
// Tam giác được tính toán theo zoom level
float size = 0.000015 * (u_pointSize * (0.8 + zoomScale));
```

### 2. `src/services/targetStore.js` (Hỗ Trợ)
**Thay đổi:**
- ✅ Thêm method `getDebugInfo()` để kiểm tra trạng thái

### 3. `src/pages/WebsocketConnection.jsx` (Hỗ Trợ)
**Thay đổi:**
- ✅ Thêm debug logging khi layer được add
- ✅ Thêm error handling cho layer initialization
- ✅ Thêm `window.getFlightStreamDebug()` function
- ✅ Thêm logging chi tiết về dữ liệu heading

## 🧪 Cách Kiểm Tra

### Bước 1: Kiểm tra Console
```
Mở DevTools (F12 hoặc Ctrl+Shift+I)
→ Xem Console tab
→ Tìm logs: "[WEBGL LAYER] Layer initialized successfully"
```

### Bước 2: Chạy Diagnostic
```javascript
// Paste vào console
window.getFlightStreamDebug()

// Kết quả mong muốn:
{
  store: {
    count: 123,              // Số thiết bị > 0
    sample: {
      heading: 45,           // Giá trị góc (0-360)
      lat: 21.123,
      lng: 105.456
    }
  },
  connectionStatus: "CONNECTED"
}
```

### Bước 3: Kiểm tra Hình Hiển Thị
- ✅ Zoom out để thấy nhiều thiết bị
- ✅ Mỗi device phải hiển thị là tam giác (mũi tên) không phải điểm tròn
- ✅ Mũi tên phải chỉ theo hướng heading (hướng bay)

## 🔍 Troubleshooting Common Issues

### ❌ Issue 1: "Vẫn không thấy gì" (Nothing visible)
**Kiểm tra bước:**
```javascript
const d = window.getFlightStreamDebug();
```

**Nguyên nhân & Cách Fix:**
| Dấu hiệu | Nguyên nhân | Cách Fix |
|---------|-----------|---------|
| `count = 0` | Không có dữ liệu | Kiểm tra server gửi dữ liệu không |
| `status != CONNECTED` | Không kết nối WS | Kiểm tra URL và firewall |
| `heading = undefined` | Server không gửi heading | Yêu cầu server thêm heading field |
| Zoom quá thấp | Tam giác quá nhỏ | Zoom in (scroll chuột), hoặc tăng size |

### ⚠️ Issue 2: "Thiết bị hiển thị nhưng lệch vị trí"
**Cách Fix:**
```javascript
// Edit trong webglTargetLayer.js, dòng ~190
// Tăng size nếu mũi tên quá nhỏ
// Giảm size nếu mũi tên quá lớn
float size = 0.000015 * (u_pointSize * (0.8 + zoomScale));
     ↓ Thay đổi 0.000015
```

### 🐛 Issue 3: "Mũi tên không xoay theo heading"
**Kiểm tra:**
```javascript
const d = window.getFlightStreamDebug();
console.log(d.store.sample.heading);  // In ra heading value
```

**Nếu tất cả = 0:**
- Server không gửi heading đúng
- Hoặc worker không parse heading
- Xem console log `[WORKER MESSAGE]` để kiểm tra

### 🔴 Issue 4: "Performance xấu, FPS thấp"
**Nguyên nhân:** Mỗi device = 3 vertices (trước là 1 point)

**Giải pháp:**
1. Giảm zoom level
2. Filter devices (chỉ hiển thị một vùng)
3. Tăng FRAME_MS từ 16ms → 32ms (targetStream.worker.js)

## 📊 Performance Comparison

| Metric | Trước | Sau | Ghi chú |
|--------|-------|-----|---------|
| Vertices/Device | 1 | 3 | Buffer tăng 3x |
| Rendering | gl.POINTS | gl.TRIANGLES | Chi tiết hơn |
| Max Devices | 32,768 | 10,922 | Giới hạn memory |
| Độ rõ ràng | Thấp | Cao | Thấy rõ heading |

## 🚀 Công Cụ Hỗ Trợ

### Diagnostic Script ([diagnostics.js](diagnostics.js))
```javascript
// Copy file diagnostics.js vào console dev tools
// hoặc paste code trực tiếp

FlightStreamDiagnostics.run()
```

Sẽ hiển thị full report:
- Store status
- Connection status  
- Data flow
- Heading values
- Map state
- WebGL capabilities

## 📝 Logs Được Monitor

### Console Output Kỳ Vọng
```
[WEBGL LAYER] Layer initialized successfully
[MAP] Target layer added successfully
[APP] FlightStream diagnostics available: window.getFlightStreamDebug()
[STREAM SOCKET] connected
[WORKER MESSAGE] Sample target with heading: {...}
[WORKER FRAME BATCH] frameSize: 100, uniqueTargets: 100, ...
[STATS UPDATE] Store state: {...}
```

## ✨ Các Tính Năng Mới

1. **Heading-based Rotation**: Mũi tên xoay theo hướng bay
2. **Better Visibility**: Tam giác dễ thấy hơn điểm tròn
3. **Debug Tools**: `window.getFlightStreamDebug()` cho kiểm tra
4. **Enhanced Logging**: Chi tiết logging ở mỗi bước xử lý

## 🔄 Luồng Xử Lý Chi Tiết

```
1. Server gửi JSON: {id, lat, lng, heading, status, ...}
2. streamSocket.onmessage() nhận raw string
3. Worker (targetStream.worker.js):
   - JSON.parse() → objects
   - normalizeTarget() → kiểm tra validate
   - Lưu vào latestById (map by ID)
   - Mỗi 16ms → flushBatch()
4. Main thread nhận FRAME_BATCH → applyBatch()
5. targetStore.upsert() → lưu vào arrays:
   - lngLat[] (lng, lat)
   - heading[] ← CRUCIAL
   - statusCode[] (0/1/2)
6. Layer render():
   - Đọc dữ liệu từ store
   - uploadDirtyData() → GPU buffers
   - Mỗi device expand thành 3 vertices
   - Vertex shader tính rotation offset
   - gl.drawArrays(TRIANGLES, ...) → vẽ
```

## 🎓 Nếu Vẫn Có Vấn Đề

**Hãy kiểm tra theo thứ tự:**

1. ✅ Chạy `FlightStreamDiagnostics.run()`
2. ✅ Kiểm tra server format: có `heading` field chưa?
3. ✅ Xem Network tab DevTools: WebSocket messages
4. ✅ Kiểm tra GPU support: `window.WebGLRenderingContext` tồn tại?
5. ✅ Thử zoom level khác nhau
6. ✅ Restart browser / clear cache

## 📞 Cần Hỗ Trợ?

**Ghi lại & gửi:**
```javascript
// Copy kết quả này
console.log(JSON.stringify(window.getFlightStreamDebug(), null, 2))
```

---

**Updated:** 27/3/2026
**Status:** Device shape rendering enhancement complete
