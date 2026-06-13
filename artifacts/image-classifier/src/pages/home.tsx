import { useState, useCallback } from "react";
import { uploadImage } from "@/lib/predict";
import type { PredictionResultWithBoxes } from "@/lib/predict";
import { motion, AnimatePresence } from "framer-motion";
import { AlertCircle, Maximize, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dropzone } from "@/components/classifier/dropzone";
import { Results } from "@/components/classifier/results";
import { BoundingBoxCanvas } from "@/components/classifier/bbox-canvas";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

type AppState = "idle" | "uploading" | "processing" | "success" | "error";

export default function Home() {
  const [state, setState] = useState<AppState>("idle");
  const [preview, setPreview] = useState<string | null>(null);
  const [result, setResult] = useState<PredictionResultWithBoxes | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [imgNaturalSize, setImgNaturalSize] = useState<{ w: number; h: number } | null>(null);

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
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "An error occurred during prediction.";
      setErrorMsg(msg);
      setState("error");
    }
  };

  const detections = result?.detections ?? [];

  return (
    <div className="min-h-[100dvh] flex flex-col bg-background relative overflow-hidden font-sans text-foreground selection:bg-primary/30">
      {/* Ambient Glows */}
      <div className="absolute inset-0 bg-[size:40px_40px] bg-[linear-gradient(rgba(255,255,255,0.015)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.015)_1px,transparent_1px)] pointer-events-none" />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-[radial-gradient(circle_at_center,rgba(6,182,212,0.06)_0%,transparent_60%)] pointer-events-none mix-blend-screen" />
      
      {/* Header Branding */}
      <header className="absolute top-0 left-0 w-full p-8 flex justify-center z-50 pointer-events-none">
        <motion.div 
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center"
        >
          <h1 className="text-xl font-medium tracking-wide text-foreground flex items-center gap-2 justify-center">
            <Maximize className="w-4 h-4 text-primary" />
            VisionAI
          </h1>
          <p className="text-[10px] text-primary/70 font-mono uppercase tracking-widest mt-1.5 opacity-80">Classification Engine</p>
        </motion.div>
      </header>

      {/* Main Experience */}
      <main className="flex-1 flex flex-col items-center justify-center p-6 pt-24 lg:pt-6 w-full max-w-6xl mx-auto relative z-10">
        <AnimatePresence mode="wait">
          {state === "idle" && (
            <motion.div
              key="idle"
              initial={{ opacity: 0, scale: 0.95, filter: "blur(4px)" }}
              animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
              exit={{ opacity: 0, scale: 1.05, filter: "blur(4px)" }}
              transition={{ duration: 0.5, ease: "easeOut" }}
              className="w-full max-w-2xl"
            >
              <Dropzone onFileSelect={handlePredict} />
            </motion.div>
          )}

          {(state === "uploading" || state === "processing") && preview && (
            <motion.div
              key="processing"
              initial={{ opacity: 0, scale: 0.95, filter: "blur(4px)" }}
              animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
              exit={{ opacity: 0, scale: 1.05, filter: "blur(4px)" }}
              transition={{ duration: 0.5, ease: "easeOut" }}
              className="w-full max-w-3xl flex flex-col items-center"
            >
              <div className="relative w-full aspect-[4/3] rounded-sm overflow-hidden border border-primary/20 bg-background shadow-[0_0_50px_rgba(6,182,212,0.1)]">
                <img src={preview} alt="Preview" className="object-contain w-full h-full opacity-40 brightness-75" />
                
                {/* Scanning overlay */}
                <div className="absolute inset-0 pointer-events-none overflow-hidden">
                  <div className="w-full h-1 bg-primary/80 shadow-[0_0_15px_rgba(6,182,212,1)] animate-scan" />
                  <div className="absolute inset-0 bg-[linear-gradient(to_bottom,transparent_0%,rgba(6,182,212,0.1)_50%,transparent_100%)] animate-scan" />
                </div>

                {/* Scanner Brackets */}
                <div className="absolute top-4 left-4 w-8 h-8 border-t-2 border-l-2 border-primary animate-pulse-bracket" />
                <div className="absolute top-4 right-4 w-8 h-8 border-t-2 border-r-2 border-primary animate-pulse-bracket" />
                <div className="absolute bottom-4 left-4 w-8 h-8 border-b-2 border-l-2 border-primary animate-pulse-bracket" />
                <div className="absolute bottom-4 right-4 w-8 h-8 border-b-2 border-r-2 border-primary animate-pulse-bracket" />

                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <div className="bg-background/80 backdrop-blur-md px-6 py-3 rounded-full border border-primary/30 flex items-center gap-3 shadow-[0_0_20px_rgba(6,182,212,0.2)]">
                    <div className="w-2 h-2 rounded-full bg-primary animate-ping" />
                    <span className="text-sm font-mono text-primary uppercase tracking-widest">Processing</span>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {state === "success" && preview && result && (
            <motion.div
              key="success"
              initial={{ opacity: 0, scale: 0.95, filter: "blur(4px)" }}
              animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
              exit={{ opacity: 0, scale: 1.05, filter: "blur(4px)" }}
              transition={{ duration: 0.5, ease: "easeOut" }}
              className="w-full grid grid-cols-1 lg:grid-cols-[1.5fr_1fr] gap-12 items-center"
            >
              {/* Image with bounding box overlay */}
              <div className="relative w-full aspect-square max-h-[50vh] lg:aspect-auto lg:max-h-none lg:h-[70vh] rounded-sm overflow-hidden border border-border/50 bg-black/40 shadow-2xl">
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
                <div className="absolute top-4 right-4 z-20">
                  <Button
                    variant="outline"
                    size="icon"
                    className="rounded-none border-primary/30 bg-background/50 text-primary hover:bg-primary/20 hover:text-primary backdrop-blur-sm transition-colors"
                    onClick={handleReset}
                  >
                    <X className="w-4 h-4" />
                  </Button>
                </div>
              </div>

              {/* Results panel */}
              <div className="w-full flex flex-col justify-center h-full">
                <Results result={result} onReset={handleReset} />
              </div>
            </motion.div>
          )}

          {state === "error" && (
            <motion.div
              key="error"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="w-full max-w-md"
            >
              <Alert variant="destructive" className="bg-destructive/10 border-destructive/20 text-destructive-foreground">
                <AlertCircle className="h-5 w-5" />
                <AlertTitle className="text-lg font-semibold ml-2">Analysis Failed</AlertTitle>
                <AlertDescription className="ml-2 mt-2">{errorMsg}</AlertDescription>
              </Alert>
              <div className="mt-6 flex justify-center">
                <Button onClick={handleReset} variant="outline" className="min-w-[150px] border-primary/30 text-primary hover:bg-primary/10">
                  Reset
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}
