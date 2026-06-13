#!/usr/bin/env python3
"""
Persistent YOLOv8 inference HTTP server.
Loads the model ONCE at startup via a background thread,
then serves all inference requests in-process — no cold-start penalty.

GET  /health     → {"ok": true, "modelLoaded": bool, "modelError": str|null}
POST /inference  → body JSON {"imageBase64": "<b64>"}
                 → {"success": true, "label": "...", "confidence": 0..100,
                    "topPredictions": [...], "detections": [...], "inferenceMs": int}
"""

import sys
import json
import os
import time
import base64
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer

os.environ["YOLO_AUTOINSTALL"] = "0"
os.environ.setdefault("YOLO_CONFIG_DIR", "/tmp/ultralytics")

# ─── Global model state ────────────────────────────────────────────────────

_model = None
_model_names: dict = {}
_model_loaded = False
_model_error: str | None = None
_model_lock = threading.Lock()


# ─── Image decode (cv2 — avoids PIL/pi-heif patching entirely) ────────────

def decode_image_cv2(img_bytes: bytes, target_size: int = 640):
    import cv2
    import numpy as np

    arr = np.frombuffer(img_bytes, dtype=np.uint8)
    img_bgr = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if img_bgr is None:
        raise ValueError("cv2 could not decode image — unsupported or corrupt file")

    img_rgb = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2RGB)
    h, w = img_rgb.shape[:2]

    scale = target_size / max(w, h)
    nw, nh = int(w * scale), int(h * scale)
    img_resized = cv2.resize(img_rgb, (nw, nh), interpolation=cv2.INTER_LINEAR)

    canvas = __import__("numpy").full((target_size, target_size, 3), 114, dtype="uint8")
    pad_x = (target_size - nw) // 2
    pad_y = (target_size - nh) // 2
    canvas[pad_y:pad_y + nh, pad_x:pad_x + nw] = img_resized

    tensor_arr = canvas.astype("float32") / 255.0
    return tensor_arr.transpose(2, 0, 1), w, h, scale, pad_x, pad_y


# ─── Postprocess ──────────────────────────────────────────────────────────

def postprocess(dets_t, names, orig_w, orig_h, scale, pad_x, pad_y, conf_threshold=0.01):
    confs = dets_t[:, 4]
    mask = confs > conf_threshold
    dets = dets_t[mask]

    if dets.numel() == 0:
        best_idx = int(confs.argmax().item())
        best = dets_t[best_idx]
        lbl = names.get(int(best[5].item()), f"class_{int(best[5].item())}")
        return [{"label": lbl, "confidence": round(float(best[4].item()) * 100, 2)}], []

    detections_out = []
    label_best: dict = {}

    for row in dets:
        x1_m, y1_m, x2_m, y2_m = float(row[0]), float(row[1]), float(row[2]), float(row[3])
        conf = float(row[4])
        cls_id = int(row[5])
        lbl = names.get(cls_id, f"class_{cls_id}")

        x1_n = max(0.0, min(1.0, (x1_m - pad_x) / scale / orig_w))
        y1_n = max(0.0, min(1.0, (y1_m - pad_y) / scale / orig_h))
        x2_n = max(0.0, min(1.0, (x2_m - pad_x) / scale / orig_w))
        y2_n = max(0.0, min(1.0, (y2_m - pad_y) / scale / orig_h))

        if x2_n <= x1_n or y2_n <= y1_n:
            continue

        detections_out.append({
            "x1": round(x1_n, 5), "y1": round(y1_n, 5),
            "x2": round(x2_n, 5), "y2": round(y2_n, 5),
            "label": lbl,
            "confidence": round(conf * 100, 2),
        })

        if lbl not in label_best or conf > label_best[lbl]:
            label_best[lbl] = conf

    if not label_best:
        best_idx = int(confs.argmax().item())
        best = dets_t[best_idx]
        lbl = names.get(int(best[5].item()), f"class_{int(best[5].item())}")
        label_best[lbl] = float(best[4].item())

    top_preds = sorted(
        [{"label": l, "confidence": round(c * 100, 2)} for l, c in label_best.items()],
        key=lambda x: x["confidence"], reverse=True,
    )[:5]
    detections_out.sort(key=lambda d: d["confidence"], reverse=True)
    return top_preds, detections_out


# ─── Model loading (runs in background thread) ────────────────────────────

def load_model():
    global _model, _model_names, _model_loaded, _model_error

    try:
        script_dir = os.path.dirname(os.path.abspath(__file__))
        workspace_root = os.path.abspath(os.path.join(script_dir, "../../../.."))
        model_path = os.path.join(workspace_root, "attached_assets", "best_1781377599725.pt")

        if not os.path.exists(model_path):
            _model_error = f"Model file not found: {model_path}"
            return

        import torch
        import numpy as np

        print("[inference_server] Loading model…", flush=True)
        t0 = time.perf_counter()

        ckpt = torch.load(model_path, map_location="cpu", weights_only=False)
        det_model = (ckpt.get("model") or ckpt.get("ema")) if isinstance(ckpt, dict) else ckpt

        if det_model is None:
            _model_error = "Could not extract model from checkpoint dict"
            return

        det_model.eval()
        det_model = det_model.float()

        # Warm-up pass — eliminates first-request latency
        dummy = torch.zeros(1, 3, 640, 640)
        with torch.no_grad():
            det_model(dummy)

        with _model_lock:
            _model = det_model
            _model_names = getattr(det_model, "names", {}) or {}
            _model_loaded = True

        elapsed = round((time.perf_counter() - t0) * 1000)
        print(f"[inference_server] Model ready in {elapsed}ms. Classes: {_model_names}", flush=True)

    except Exception as exc:
        import traceback
        _model_error = f"{type(exc).__name__}: {exc}\n{traceback.format_exc()}"
        print(f"[inference_server] FATAL: {_model_error}", file=sys.stderr, flush=True)


# ─── Inference (called per-request) ───────────────────────────────────────

def run_inference(img_bytes: bytes) -> dict:
    if not _model_loaded:
        if _model_error:
            return {"success": False, "error": f"Model failed to load: {_model_error}"}
        return {"success": False, "error": "Model is still loading, please retry in a moment"}

    try:
        import torch

        t0 = time.perf_counter()
        img_arr, orig_w, orig_h, scale, pad_x, pad_y = decode_image_cv2(img_bytes)
        tensor = torch.from_numpy(img_arr).unsqueeze(0)

        with _model_lock:
            with torch.no_grad():
                raw = _model(tensor)

        dets_tensor = raw[0] if isinstance(raw, (list, tuple)) else raw
        dets_tensor = dets_tensor[0]

        top_preds, detections = postprocess(
            dets_tensor, _model_names, orig_w, orig_h, scale, pad_x, pad_y
        )
        inference_ms = int((time.perf_counter() - t0) * 1000)

        if not top_preds:
            return {"success": False, "error": "Model produced no predictions"}

        return {
            "success": True,
            "label": top_preds[0]["label"],
            "confidence": top_preds[0]["confidence"],
            "topPredictions": top_preds,
            "detections": detections,
            "inferenceMs": inference_ms,
        }

    except Exception as exc:
        import traceback
        return {"success": False, "error": f"{type(exc).__name__}: {exc}",
                "detail": traceback.format_exc()}


# ─── HTTP Handler ─────────────────────────────────────────────────────────

class Handler(BaseHTTPRequestHandler):

    def log_message(self, fmt, *args):
        pass  # silence default request logging

    def _json(self, code: int, data: dict):
        body = json.dumps(data).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path == "/health":
            self._json(200, {"ok": True, "modelLoaded": _model_loaded, "modelError": _model_error})
        else:
            self._json(404, {"error": "not found"})

    def do_POST(self):
        if self.path != "/inference":
            self._json(404, {"error": "not found"})
            return
        try:
            length = int(self.headers.get("Content-Length", 0))
            body = self.rfile.read(length)
            data = json.loads(body.decode())
            img_b64 = data.get("imageBase64", "")
            if not img_b64:
                self._json(400, {"success": False, "error": "imageBase64 field required"})
                return
            img_bytes = base64.b64decode(img_b64)
            self._json(200, run_inference(img_bytes))
        except Exception as exc:
            self._json(500, {"success": False, "error": str(exc)})


# ─── Main ─────────────────────────────────────────────────────────────────

if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 5858

    threading.Thread(target=load_model, daemon=True).start()

    server = HTTPServer(("127.0.0.1", port), Handler)
    print(f"[inference_server] HTTP server listening on 127.0.0.1:{port}", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        server.shutdown()
