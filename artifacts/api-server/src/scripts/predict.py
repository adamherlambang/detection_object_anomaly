#!/usr/bin/env python3
"""
YOLOv8 Detection inference — no torchvision, no pi_heif needed.
Usage: python3 predict.py <image_path>
Output: JSON { success, label, confidence, topPredictions, detections }

Bounding box coordinates (x1,y1,x2,y2) are normalized [0..1] relative to the
original image, so the frontend can draw them at any display resolution.
"""

import sys
import json
import os
import io

os.environ["YOLO_AUTOINSTALL"] = "0"
os.environ.setdefault("YOLO_CONFIG_DIR", "/tmp/ultralytics")


# ─── Pure-PyTorch NMS (no torchvision) ────────────────────────────────────────

def pure_nms(boxes, scores, iou_threshold=0.45):
    import torch
    if boxes.numel() == 0:
        return []
    x1, y1, x2, y2 = boxes[:, 0], boxes[:, 1], boxes[:, 2], boxes[:, 3]
    areas = (x2 - x1) * (y2 - y1)
    _, order = scores.sort(descending=True)
    keep = []
    while order.numel() > 0:
        i = order[0].item()
        keep.append(i)
        if order.numel() == 1:
            break
        rest = order[1:]
        xx1 = x1[rest].clamp(min=x1[i].item())
        yy1 = y1[rest].clamp(min=y1[i].item())
        xx2 = x2[rest].clamp(max=x2[i].item())
        yy2 = y2[rest].clamp(max=y2[i].item())
        inter = (xx2 - xx1).clamp(0) * (yy2 - yy1).clamp(0)
        iou = inter / (areas[i] + areas[rest] - inter + 1e-7)
        order = rest[iou <= iou_threshold]
    return keep


# ─── Image preprocessing ─────────────────────────────────────────────────────

def image_bytes_to_tensor(img_bytes: bytes, target_size: int = 640):
    """
    Returns (tensor [3,H,W], orig_w, orig_h, scale, pad_x, pad_y).
    Call BEFORE torch.load — ultralytics patches PIL.Image.open on import.
    """
    import numpy as np
    from PIL import Image as _PIL

    img = _PIL.open(io.BytesIO(img_bytes)).convert("RGB")
    orig_w, orig_h = img.size
    scale = target_size / max(orig_w, orig_h)
    nw, nh = int(orig_w * scale), int(orig_h * scale)
    img = img.resize((nw, nh), resample=_PIL.BILINEAR)

    pad_x = (target_size - nw) // 2
    pad_y = (target_size - nh) // 2

    canvas = _PIL.new("RGB", (target_size, target_size), (114, 114, 114))
    canvas.paste(img, (pad_x, pad_y))

    arr = np.array(canvas, dtype=np.float32) / 255.0
    return arr.transpose(2, 0, 1), orig_w, orig_h, scale, pad_x, pad_y


# ─── Postprocess ─────────────────────────────────────────────────────────────

def postprocess(detections_tensor, names, orig_w, orig_h, scale, pad_x, pad_y, conf_threshold=0.01):
    """
    detections_tensor: [300, 6] — each row [x1,y1,x2,y2 (model 640 space), conf, cls_id]
    Returns (top_preds, detections) where detections have coords normalized to [0..1] original image.
    """
    confs = detections_tensor[:, 4]
    mask = confs > conf_threshold
    dets = detections_tensor[mask]

    if dets.numel() == 0:
        best_idx = int(confs.argmax().item())
        best = detections_tensor[best_idx]
        lbl = names.get(int(best[5].item()), f"class_{int(best[5].item())}")
        top_preds = [{"label": lbl, "confidence": round(float(best[4].item()) * 100, 2)}]
        return top_preds, []

    detections_out = []
    label_best: dict[str, float] = {}

    for row in dets:
        x1_m, y1_m, x2_m, y2_m = float(row[0]), float(row[1]), float(row[2]), float(row[3])
        conf = float(row[4])
        cls_id = int(row[5])
        lbl = names.get(cls_id, f"class_{cls_id}")

        # Convert from letterboxed model space → original image space → [0..1]
        x1_orig = (x1_m - pad_x) / scale / orig_w
        y1_orig = (y1_m - pad_y) / scale / orig_h
        x2_orig = (x2_m - pad_x) / scale / orig_w
        y2_orig = (y2_m - pad_y) / scale / orig_h

        # Clamp to [0..1]
        x1_n = max(0.0, min(1.0, x1_orig))
        y1_n = max(0.0, min(1.0, y1_orig))
        x2_n = max(0.0, min(1.0, x2_orig))
        y2_n = max(0.0, min(1.0, y2_orig))

        # Skip degenerate boxes
        if x2_n <= x1_n or y2_n <= y1_n:
            continue

        detections_out.append({
            "x1": round(x1_n, 5),
            "y1": round(y1_n, 5),
            "x2": round(x2_n, 5),
            "y2": round(y2_n, 5),
            "label": lbl,
            "confidence": round(conf * 100, 2),
        })

        if lbl not in label_best or conf > label_best[lbl]:
            label_best[lbl] = conf

    if not label_best:
        best_idx = int(confs.argmax().item())
        best = detections_tensor[best_idx]
        lbl = names.get(int(best[5].item()), f"class_{int(best[5].item())}")
        label_best[lbl] = float(best[4].item())

    top_preds = sorted(
        [{"label": lbl, "confidence": round(c * 100, 2)} for lbl, c in label_best.items()],
        key=lambda x: x["confidence"],
        reverse=True,
    )[:5]

    # Sort detections by confidence desc
    detections_out.sort(key=lambda d: d["confidence"], reverse=True)

    return top_preds, detections_out


# ─── Main inference ───────────────────────────────────────────────────────────

def run_inference(image_path: str) -> dict:
    try:
        if not os.path.exists(image_path):
            return {"success": False, "error": f"Image not found: {image_path}"}

        script_dir = os.path.dirname(os.path.abspath(__file__))
        workspace_root = os.path.abspath(os.path.join(script_dir, "../../../.."))
        model_path = os.path.join(workspace_root, "attached_assets", "best_1781377599725.pt")
        if not os.path.exists(model_path):
            return {"success": False, "error": f"Model not found: {model_path}"}

        # ── 1. Read image + preprocess BEFORE torch.load (avoids PIL patch) ───
        with open(image_path, "rb") as f:
            img_bytes = f.read()
        if not img_bytes:
            return {"success": False, "error": "Image file is empty"}

        img_arr, orig_w, orig_h, scale, pad_x, pad_y = image_bytes_to_tensor(img_bytes)

        # ── 2. Load model (triggers ultralytics import + PIL patch) ───────────
        import torch
        tensor = torch.from_numpy(img_arr).unsqueeze(0)

        ckpt = torch.load(model_path, map_location="cpu", weights_only=False)
        det_model = (ckpt.get("model") or ckpt.get("ema")) if isinstance(ckpt, dict) else ckpt
        if det_model is None:
            return {"success": False, "error": "Could not extract model from checkpoint"}

        names: dict = getattr(det_model, "names", {}) or {}
        det_model.eval()
        det_model = det_model.float()

        # ── 3. Inference ──────────────────────────────────────────────────────
        with torch.no_grad():
            raw = det_model(tensor)

        dets_tensor = raw[0] if isinstance(raw, (list, tuple)) else raw
        dets_tensor = dets_tensor[0]  # remove batch dim → [300, 6]

        # ── 4. Postprocess ────────────────────────────────────────────────────
        top_preds, detections = postprocess(dets_tensor, names, orig_w, orig_h, scale, pad_x, pad_y)

        if not top_preds:
            return {"success": False, "error": "Model produced no predictions"}

        return {
            "success": True,
            "label": top_preds[0]["label"],
            "confidence": top_preds[0]["confidence"],
            "topPredictions": top_preds,
            "detections": detections,
        }

    except Exception as e:
        import traceback
        return {
            "success": False,
            "error": f"{type(e).__name__}: {str(e)}",
            "detail": traceback.format_exc(),
        }


if __name__ == "__main__":
    if len(sys.argv) != 2:
        print(json.dumps({"success": False, "error": "Usage: predict.py <image_path>"}))
        sys.exit(1)

    result = run_inference(sys.argv[1])
    print(json.dumps(result))
