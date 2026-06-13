import type { PredictionResult } from "@workspace/api-client-react";

export async function uploadImage(file: File): Promise<PredictionResult> {
  const formData = new FormData();
  formData.append("image", file);
  
  const res = await fetch("/api/predict", {
    method: "POST",
    body: formData,
  });
  
  if (!res.ok) {
    throw new Error(`Upload failed with status ${res.status}`);
  }
  
  const data: PredictionResult = await res.json();
  return data;
}
