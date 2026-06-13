#!/usr/bin/env python3
"""
Image classification inference script.
Usage: python3 predict.py <image_path>
Output: JSON with { success, label, confidence, topPredictions }
"""

import sys
import json
import os

def run_inference(image_path: str) -> dict:
    try:
        from PIL import Image
        import torch

        # Resolve model path relative to workspace root
        script_dir = os.path.dirname(os.path.abspath(__file__))
        workspace_root = os.path.abspath(os.path.join(script_dir, "../../../.."))
        model_path = os.path.join(workspace_root, "attached_assets", "best_1781377599725.pt")

        if not os.path.exists(model_path):
            return {
                "success": False,
                "error": f"Model file not found at {model_path}"
            }

        if not os.path.exists(image_path):
            return {
                "success": False,
                "error": f"Image file not found: {image_path}"
            }

        # Try ultralytics first (YOLOv8 classification models)
        try:
            from ultralytics import YOLO

            model = YOLO(model_path)
            img = Image.open(image_path).convert("RGB")

            results = model(img, verbose=False)
            result = results[0]

            # Check if it's a classification model
            if hasattr(result, 'probs') and result.probs is not None:
                probs = result.probs
                names = model.names

                # Get top-5 predictions
                top5_indices = probs.top5
                top5_conf = probs.top5conf.tolist()

                top_predictions = []
                for idx, conf in zip(top5_indices, top5_conf):
                    label = names[idx] if idx in names else f"class_{idx}"
                    top_predictions.append({
                        "label": str(label),
                        "confidence": round(float(conf) * 100, 2)
                    })

                top_label = top_predictions[0]["label"] if top_predictions else "unknown"
                top_conf = top_predictions[0]["confidence"] if top_predictions else 0.0

                return {
                    "success": True,
                    "label": top_label,
                    "confidence": top_conf,
                    "topPredictions": top_predictions
                }

        except Exception as yolo_err:
            # Try loading as a standard PyTorch classification model
            pass

        # Fallback: try loading as a standard torchscript / state_dict model
        try:
            from torchvision import transforms
            import torch.nn as nn

            model = torch.load(model_path, map_location="cpu", weights_only=False)
            model.eval()

            img = Image.open(image_path).convert("RGB")

            transform = transforms.Compose([
                transforms.Resize((224, 224)),
                transforms.ToTensor(),
                transforms.Normalize(mean=[0.485, 0.456, 0.406],
                                     std=[0.229, 0.224, 0.225])
            ])

            tensor = transform(img).unsqueeze(0)

            with torch.no_grad():
                outputs = model(tensor)
                probabilities = torch.nn.functional.softmax(outputs[0], dim=0)

            top5 = torch.topk(probabilities, min(5, len(probabilities)))
            top_predictions = []
            for conf, idx in zip(top5.values.tolist(), top5.indices.tolist()):
                top_predictions.append({
                    "label": f"class_{idx}",
                    "confidence": round(float(conf) * 100, 2)
                })

            return {
                "success": True,
                "label": top_predictions[0]["label"],
                "confidence": top_predictions[0]["confidence"],
                "topPredictions": top_predictions
            }

        except Exception as pt_err:
            return {
                "success": False,
                "error": f"Failed to run inference: {str(pt_err)}"
            }

    except ImportError as e:
        return {
            "success": False,
            "error": f"Missing dependency: {str(e)}"
        }
    except Exception as e:
        return {
            "success": False,
            "error": f"Unexpected error: {str(e)}"
        }


if __name__ == "__main__":
    if len(sys.argv) != 2:
        print(json.dumps({"success": False, "error": "Usage: predict.py <image_path>"}))
        sys.exit(1)

    result = run_inference(sys.argv[1])
    print(json.dumps(result))
