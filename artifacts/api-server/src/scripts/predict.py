#!/usr/bin/env python3
"""
YOLOv8 Detection inference — no torchvision, no pi_heif needed.
Usage: python3 predict.py <image_path>
Output: JSON { success, label, confidence, topPredictions }

Model output shape: [1, 300, 6] → [x1, y1, x2, y2, confidence, class_id]
Model was trained with 5 classes:
  0: Head, 1: Normal Activity, 2: Normal Human,
  3: Suspicious Activity, 4: Suspicious Human
"""

import sys
import json
import os
import io

# Disable ultralytics auto-install (prevents pi-heif install attempts)
os.environ["YOLO_AUTOINSTALL"] = "0"
os.environ.setdefault("YOLO_CONFIG_DIR", "/tmp/ultralytics")


def postprocess(detections, names, conf_threshold=0.01):
    """
    detections: tensor [300, 6] — each row is [x1,y1,x2,y2, conf, cls_id]
    Returns top-5 predictions sorted by confidence desc.
    """
    # Filter rows with confidence above threshold
    confs = detections[:, 4]
    mask = confs > conf_threshold
    dets = detections[mask]

    if dets.numel() == 0:
        # Nothing above threshold — return the single highest-confidence detection
        best_idx = int(confs.argmax().item())
        best = detections[best_idx]
        lbl = names.get(int(best[5].item()), f"class_{int(best[5].item())}")
        return [{"label": lbl, "confidence": round(float(best[4].item()) * 100, 2)}]

    # Aggregate per class: keep the highest confidence detection per class
    label_best: dict[str, float] = {}
    for row in dets:
        cls_id = int(row[5].item())
        conf = float(row[4].item())
        lbl = names.get(cls_id, f"class_{cls_id}")
        if lbl not in label_best or conf > label_best[lbl]:
            label_best[lbl] = conf

    return sorted(
        [{"label": lbl, "confidence": round(c * 100, 2)} for lbl, c in label_best.items()],
        key=lambda x: x["confidence"],
        reverse=True,
    )[:5]


def image_bytes_to_numpy(img_bytes: bytes, target_size: int = 640):
    """
    Convert raw image bytes → float32 numpy [3, H, W] in range [0, 1].
    MUST be called BEFORE torch.load — ultralytics patches PIL.Image.open on import.
    """
    import numpy as np
    from PIL import Image as _PIL

    img = _PIL.open(io.BytesIO(img_bytes)).convert("RGB")
    w, h = img.size
    scale = target_size / max(w, h)
    nw, nh = int(w * scale), int(h * scale)
    img = img.resize((nw, nh), resample=_PIL.BILINEAR)

    canvas = _PIL.new("RGB", (target_size, target_size), (114, 114, 114))
    canvas.paste(img, ((target_size - nw) // 2, (target_size - nh) // 2))

    arr = np.array(canvas, dtype=np.float32) / 255.0
    return arr.transpose(2, 0, 1)  # [3, H, W]


def run_inference(image_path: str) -> dict:
    try:
        # ── 1. Validate ───────────────────────────────────────────────────────
        if not os.path.exists(image_path):
            return {"success": False, "error": f"Image not found: {image_path}"}

        script_dir = os.path.dirname(os.path.abspath(__file__))
        workspace_root = os.path.abspath(os.path.join(script_dir, "../../../.."))
        model_path = os.path.join(workspace_root, "attached_assets", "best_1781377599725.pt")
        if not os.path.exists(model_path):
            return {"success": False, "error": f"Model not found: {model_path}"}

        # ── 2. Read image bytes + preprocess (PIL must run BEFORE torch.load) ─
        with open(image_path, "rb") as f:
            img_bytes = f.read()
        if not img_bytes:
            return {"success": False, "error": "Image file is empty"}

        img_arr = image_bytes_to_numpy(img_bytes, target_size=640)

        # ── 3. Import torch, build tensor, load model ─────────────────────────
        import torch

        tensor = torch.from_numpy(img_arr).unsqueeze(0)  # [1, 3, 640, 640]

        ckpt = torch.load(model_path, map_location="cpu", weights_only=False)

        det_model = (ckpt.get("model") or ckpt.get("ema")) if isinstance(ckpt, dict) else ckpt
        if det_model is None:
            return {"success": False, "error": "Could not extract model from checkpoint"}

        names: dict = getattr(det_model, "names", {}) or {}
        det_model.eval()
        det_model = det_model.float()

        # ── 4. Inference ──────────────────────────────────────────────────────
        with torch.no_grad():
            raw = det_model(tensor)

        # raw is a tuple: (detections [1,300,6], feature_maps)
        detections = raw[0] if isinstance(raw, (list, tuple)) else raw
        detections = detections[0]  # remove batch dim → [300, 6]

        # ── 5. Postprocess ────────────────────────────────────────────────────
        top_preds = postprocess(detections, names)

        if not top_preds:
            return {"success": False, "error": "Model produced no predictions"}

        return {
            "success": True,
            "label": top_preds[0]["label"],
            "confidence": top_preds[0]["confidence"],
            "topPredictions": top_preds,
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
