import type { PredictionResult } from "@workspace/api-client-react";

export interface Detection {
  x1: number;   // normalized [0..1] relative to original image width
  y1: number;   // normalized [0..1] relative to original image height
  x2: number;
  y2: number;
  label: string;
  confidence: number;  // percentage 0-100
}

export interface PredictionResultWithBoxes extends PredictionResult {
  detections?: Detection[];
  inferenceMs?: number;
}

export async function uploadImage(file: File): Promise<PredictionResultWithBoxes> {
  const formData = new FormData();
  formData.append("image", file);

  const res = await fetch("/api/predict", {
    method: "POST",
    body: formData,
  });

  if (!res.ok) {
    let errMsg = `Upload failed with status ${res.status}`;
    try {
      const errJson = await res.json();
      if (errJson?.error) errMsg = errJson.error;
    } catch {}
    throw new Error(errMsg);
  }

  const data: PredictionResultWithBoxes = await res.json();

  if (!data.success) {
    throw new Error((data as any).error ?? "Prediction failed");
  }

  return data;
}
