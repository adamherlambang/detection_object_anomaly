import { useEffect, useRef } from "react";
import type { Detection } from "@/lib/predict";

// Per-class colours — bright enough to read on dark images
const CLASS_COLORS: Record<string, string> = {
  "Head": "#06b6d4",
  "Normal Activity": "#22c55e",
  "Normal Human": "#3b82f6",
  "Suspicious Activity": "#f97316",
  "Suspicious Human": "#ef4444",
};

function colorFor(label: string): string {
  return CLASS_COLORS[label] ?? "#a855f7";
}

interface BoundingBoxCanvasProps {
  detections: Detection[];
  naturalWidth: number;
  naturalHeight: number;
}

export function BoundingBoxCanvas({ detections, naturalWidth, naturalHeight }: BoundingBoxCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !naturalWidth || !naturalHeight || detections.length === 0) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const W = canvas.offsetWidth;
    const H = canvas.offsetHeight;
    canvas.width = W;
    canvas.height = H;

    ctx.clearRect(0, 0, W, H);

    // Compute actual rendered image rect inside the canvas (object-contain logic)
    const imgAspect = naturalWidth / naturalHeight;
    const canvasAspect = W / H;

    let renderedW: number, renderedH: number, offsetX: number, offsetY: number;
    if (imgAspect > canvasAspect) {
      renderedW = W;
      renderedH = W / imgAspect;
      offsetX = 0;
      offsetY = (H - renderedH) / 2;
    } else {
      renderedH = H;
      renderedW = H * imgAspect;
      offsetX = (W - renderedW) / 2;
      offsetY = 0;
    }

    const fontSize = Math.max(11, Math.min(14, renderedW / 40));
    ctx.font = `600 ${fontSize}px 'Inter', sans-serif`;

    for (const det of detections) {
      const color = colorFor(det.label);

      const x = det.x1 * renderedW + offsetX;
      const y = det.y1 * renderedH + offsetY;
      const w = (det.x2 - det.x1) * renderedW;
      const h = (det.y2 - det.y1) * renderedH;

      if (w < 2 || h < 2) continue;

      // Box stroke
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, w, h);

      // Corner accents
      const cs = Math.min(12, w * 0.2, h * 0.2);
      ctx.lineWidth = 3;
      ctx.beginPath();
      // top-left
      ctx.moveTo(x, y + cs); ctx.lineTo(x, y); ctx.lineTo(x + cs, y);
      // top-right
      ctx.moveTo(x + w - cs, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + cs);
      // bottom-left
      ctx.moveTo(x, y + h - cs); ctx.lineTo(x, y + h); ctx.lineTo(x + cs, y + h);
      // bottom-right
      ctx.moveTo(x + w - cs, y + h); ctx.lineTo(x + w, y + h); ctx.lineTo(x + w, y + h - cs);
      ctx.stroke();

      // Label background
      const label = `${det.label}  ${det.confidence.toFixed(1)}%`;
      const textW = ctx.measureText(label).width;
      const padH = 4, padV = 3;
      const labelX = x;
      const labelY = y > fontSize + padH * 2 + 2 ? y - fontSize - padH * 2 - 2 : y + 2;

      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.roundRect(labelX, labelY, textW + padH * 2, fontSize + padV * 2, 3);
      ctx.fill();

      // Label text
      ctx.fillStyle = "#ffffff";
      ctx.fillText(label, labelX + padH, labelY + padV + fontSize - 1);
    }
  }, [detections, naturalWidth, naturalHeight]);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 w-full h-full pointer-events-none"
      style={{ zIndex: 10 }}
    />
  );
}
