import { useState, useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { getGetPredictionHistoryQueryKey } from "@workspace/api-client-react";
import { uploadImage } from "@/lib/predict";
import type { PredictionResultWithBoxes } from "@/lib/predict";
import { motion, AnimatePresence } from "framer-motion";
import { AlertCircle, Loader2, Maximize, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dropzone } from "@/components/classifier/dropzone";
import { Results } from "@/components/classifier/results";
import { History } from "@/components/classifier/history";
import { BoundingBoxCanvas } from "@/components/classifier/bbox-canvas";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

type AppState = "idle" | "uploading" | "processing" | "success" | "error";

export default function Home() {
  const [state, setState] = useState<AppState>("idle");
  const [preview, setPreview] = useState<string | null>(null);
  const [result, setResult] = useState<PredictionResultWithBoxes | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [imgNaturalSize, setImgNaturalSize] = useState<{ w: number; h: number } | null>(null);

  const queryClient = useQueryClient();

  const handleReset = useCallback(() => {
    setState("idle");
    setPreview(null);
    setResult(null);
    setErrorMsg(null);
    setImgNaturalSize(null);
  }, []);

  const handlePredict = async (selectedFile: File) => {
    setState("uploading");
    const objectUrl = URL.createObjectURL(selectedFile);
    setPreview(objectUrl);
    setState("processing");
    try {
      const res = await uploadImage(selectedFile);
      setResult(res);
      setState("success");
      queryClient.invalidateQueries({ queryKey: getGetPredictionHistoryQueryKey() });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "An error occurred during prediction.";
      setErrorMsg(msg);
      setState("error");
    }
  };

  const detections = result?.detections ?? [];

  return (
    <div className="min-h-[100dvh] flex flex-col md:flex-row bg-background">
      {/* Sidebar */}
      <div className="w-full md:w-80 lg:w-96 border-b md:border-b-0 md:border-r border-border bg-card/50 flex flex-col h-auto md:h-screen shrink-0 order-2 md:order-1 overflow-hidden">
        <div className="p-4 border-b border-border bg-card">
          <h1 className="text-xl font-bold tracking-tight text-primary flex items-center gap-2">
            <Maximize className="w-5 h-5" />
            VisionAI
          </h1>
          <p className="text-xs text-muted-foreground mt-1 font-mono uppercase tracking-wider">Classification Engine</p>
        </div>
        <div className="flex-1 overflow-y-auto">
          <History />
        </div>
      </div>

      {/* Main Content */}
      <main className="flex-1 flex flex-col items-center justify-center p-6 md:p-12 order-1 md:order-2 relative overflow-hidden">
        <div className="w-full max-w-3xl relative z-10 flex flex-col items-center">

          <AnimatePresence mode="wait">
            {state === "idle" && (
              <motion.div
                key="idle"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="w-full"
              >
                <div className="mb-8 text-center">
                  <h2 className="text-3xl font-bold text-foreground mb-3">Initialize Analysis</h2>
                  <p className="text-muted-foreground max-w-lg mx-auto">
                    Upload an image to run it through our deep learning model. We support high-resolution JPG, PNG, and WebP formats.
                  </p>
                </div>
                <Dropzone onFileSelect={handlePredict} />
              </motion.div>
            )}

            {(state === "uploading" || state === "processing") && preview && (
              <motion.div
                key="processing"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 1.05 }}
                className="w-full flex flex-col items-center"
              >
                <div className="relative w-full max-w-md aspect-square rounded-xl overflow-hidden border border-border bg-card shadow-2xl">
                  <img src={preview} alt="Preview" className="object-contain w-full h-full opacity-50" />
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-background/40 backdrop-blur-sm">
                    <Loader2 className="w-12 h-12 text-primary animate-spin mb-4" />
                    <p className="text-lg font-mono text-primary animate-pulse">Analyzing your image...</p>
                  </div>
                </div>
              </motion.div>
            )}

            {state === "success" && preview && result && (
              <motion.div
                key="success"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="w-full flex flex-col lg:flex-row gap-8 items-start justify-center"
              >
                {/* Image with bounding box overlay */}
                <div className="w-full lg:w-1/2 flex flex-col">
                  <div className="relative w-full aspect-square rounded-xl overflow-hidden border border-border bg-card shadow-lg mb-4">
                    <img
                      src={preview}
                      alt="Analyzed image"
                      className="object-contain w-full h-full"
                      onLoad={(e) => {
                        const img = e.currentTarget;
                        setImgNaturalSize({ w: img.naturalWidth, h: img.naturalHeight });
                      }}
                    />
                    {imgNaturalSize && detections.length > 0 && (
                      <BoundingBoxCanvas
                        detections={detections}
                        naturalWidth={imgNaturalSize.w}
                        naturalHeight={imgNaturalSize.h}
                      />
                    )}
                    <div className="absolute top-3 right-3 z-20">
                      <Button
                        variant="secondary"
                        size="icon"
                        className="rounded-full shadow-md bg-background/80 hover:bg-background backdrop-blur w-8 h-8"
                        onClick={handleReset}
                      >
                        <X className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                    {/* Detection count badge */}
                    {detections.length > 0 && (
                      <div className="absolute bottom-3 left-3 z-20">
                        <span className="text-xs font-mono bg-background/80 backdrop-blur border border-border text-foreground px-2 py-1 rounded-md">
                          {detections.length} detection{detections.length !== 1 ? "s" : ""}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Results panel */}
                <div className="w-full lg:w-1/2">
                  <Results result={result} onReset={handleReset} />
                </div>
              </motion.div>
            )}

            {state === "error" && (
              <motion.div
                key="error"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 1.05 }}
                className="w-full max-w-md"
              >
                <Alert variant="destructive" className="bg-destructive/10 border-destructive/20 text-destructive-foreground">
                  <AlertCircle className="h-5 w-5" />
                  <AlertTitle className="text-lg font-semibold ml-2">Analysis Failed</AlertTitle>
                  <AlertDescription className="ml-2 mt-2">{errorMsg}</AlertDescription>
                </Alert>
                <div className="mt-6 flex justify-center">
                  <Button onClick={handleReset} variant="outline" className="min-w-[150px]">
                    Try Again
                  </Button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Background decorative elements */}
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-primary/10 rounded-full blur-[128px] pointer-events-none" />
        <div className="absolute bottom-1/4 right-1/4 w-64 h-64 bg-indigo-500/10 rounded-full blur-[96px] pointer-events-none" />
      </main>
    </div>
  );
}
