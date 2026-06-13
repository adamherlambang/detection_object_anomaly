import { useState, useCallback, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { getGetPredictionHistoryQueryKey } from "@workspace/api-client-react";
import { uploadImage } from "@/lib/predict";
import type { PredictionResult } from "@workspace/api-client-react";
import { motion, AnimatePresence } from "framer-motion";
import { AlertCircle, Loader2, Maximize, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dropzone } from "@/components/classifier/dropzone";
import { Results } from "@/components/classifier/results";
import { History } from "@/components/classifier/history";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

type AppState = "idle" | "uploading" | "processing" | "success" | "error";

export default function Home() {
  const [state, setState] = useState<AppState>("idle");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [result, setResult] = useState<PredictionResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const queryClient = useQueryClient();

  const handleReset = useCallback(() => {
    setState("idle");
    setFile(null);
    setPreview(null);
    setResult(null);
    setErrorMsg(null);
  }, []);

  const handlePredict = async (selectedFile: File) => {
    setState("uploading");
    setFile(selectedFile);
    const objectUrl = URL.createObjectURL(selectedFile);
    setPreview(objectUrl);
    
    setState("processing");
    try {
      const res = await uploadImage(selectedFile);
      if (res.success) {
        setResult(res);
        setState("success");
        queryClient.invalidateQueries({ queryKey: getGetPredictionHistoryQueryKey() });
      } else {
        throw new Error("Prediction failed");
      }
    } catch (err: any) {
      setErrorMsg(err.message || "An error occurred during prediction.");
      setState("error");
    }
  };

  return (
    <div className="min-h-[100dvh] flex flex-col md:flex-row bg-background">
      {/* Sidebar for History */}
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
                  <img src={preview} alt="Preview" className="object-cover w-full h-full opacity-50" />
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
                <div className="w-full lg:w-1/2 flex flex-col">
                  <div className="relative w-full aspect-square rounded-xl overflow-hidden border border-border bg-card shadow-lg mb-4">
                    <img src={preview} alt="Analyzed image" className="object-cover w-full h-full" />
                    <div className="absolute top-4 right-4">
                      <Button variant="secondary" size="icon" className="rounded-full shadow-md bg-background/80 hover:bg-background backdrop-blur" onClick={handleReset}>
                        <X className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                </div>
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
                  <AlertDescription className="ml-2 mt-2">
                    {errorMsg}
                  </AlertDescription>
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
