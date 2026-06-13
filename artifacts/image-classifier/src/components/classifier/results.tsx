import { useEffect } from "react";
import { motion, useMotionValue, useTransform, animate } from "framer-motion";
import { Button } from "@/components/ui/button";
import { RotateCcw } from "lucide-react";
import type { PredictionResultWithBoxes } from "@/lib/predict";

interface ResultsProps {
  result: PredictionResultWithBoxes;
  onReset: () => void;
}

export function Results({ result, onReset }: ResultsProps) {
  const topPredictions = result.topPredictions || [];
  const detections = result.detections || [];
  
  // Class breakdown
  const classTally = detections.reduce((acc, det) => {
    acc[det.label] = (acc[det.label] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);
  
  const breakdownStr = Object.entries(classTally)
    .map(([label, count]) => `${count}× ${label}`)
    .join(" · ");

  // Number animation
  const count = useMotionValue(0);
  const rounded = useTransform(count, (latest) => latest.toFixed(1));

  useEffect(() => {
    const controls = animate(count, result.confidence, { duration: 0.8, ease: "easeOut" });
    return controls.stop;
  }, [result.confidence, count]);

  return (
    <div className="flex flex-col h-full space-y-12">
      {/* Main Confidence Readout */}
      <div>
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1, duration: 0.6, ease: "easeOut" }}
          className="flex flex-col"
        >
          <div className="flex items-center gap-3 mb-2">
            <div className="w-2 h-2 bg-primary rounded-full animate-pulse" />
            <span className="text-xs font-mono text-primary uppercase tracking-[0.2em]">Target Identified</span>
          </div>
          
          <div className="text-xs font-mono text-muted-foreground mb-4">
            {detections.length === 0 ? "No objects detected" : `${detections.length} objects detected`}
            {breakdownStr && <span className="block mt-1">{breakdownStr}</span>}
          </div>
          
          <h2 className="text-5xl lg:text-7xl font-bold tracking-tighter text-foreground capitalize mb-2">
            {result.label}
          </h2>
          
          <div className="flex items-baseline gap-2 mt-4 text-primary">
            <motion.span className="text-6xl lg:text-8xl font-light tracking-tighter font-mono">
              {rounded}
            </motion.span>
            <span className="text-2xl font-mono opacity-60">%</span>
          </div>
          
          {result.inferenceMs !== undefined && (
            <div className="mt-2 text-xs font-mono text-muted-foreground">
              Analyzed in {result.inferenceMs} ms
            </div>
          )}
        </motion.div>
      </div>

      {/* Secondary Predictions */}
      {topPredictions.length > 0 && (
        <div className="space-y-6">
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.4 }}
            className="flex items-center gap-4"
          >
            <span className="text-[10px] font-mono text-muted-foreground uppercase tracking-widest">Secondary Scans</span>
            <div className="h-px flex-1 bg-border/50" />
          </motion.div>
          
          <div className="space-y-4">
            {topPredictions.map((pred, i) => (
              <motion.div
                key={pred.label}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.5 + i * 0.1, duration: 0.5 }}
                className="group"
              >
                <div className="flex items-end justify-between mb-2">
                  <span className="text-sm font-medium capitalize text-foreground/80 group-hover:text-primary transition-colors">
                    {pred.label}
                  </span>
                  <span className="text-xs font-mono text-muted-foreground group-hover:text-primary transition-colors">
                    {pred.confidence.toFixed(1)}%
                  </span>
                </div>
                {/* Scan-line style bar */}
                <div className="w-full h-1 bg-secondary overflow-hidden relative">
                  <motion.div 
                    initial={{ width: 0 }}
                    animate={{ width: `${pred.confidence}%` }}
                    transition={{ delay: 0.7 + i * 0.1, duration: 0.8, ease: "easeOut" }}
                    className="absolute top-0 left-0 h-full bg-primary/60"
                  />
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      )}

      {/* Actions */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1 }}
        className="pt-8 mt-auto border-t border-border/50"
      >
        <Button 
          onClick={onReset} 
          variant="outline"
          className="w-full h-14 bg-transparent border-primary/20 text-foreground hover:bg-primary/10 hover:text-primary transition-all duration-300 group rounded-none"
        >
          <RotateCcw className="w-4 h-4 mr-3 transition-transform group-hover:-rotate-180 duration-700 ease-in-out text-primary" />
          <span className="font-mono text-xs uppercase tracking-widest">Initialize New Scan</span>
        </Button>
      </motion.div>
    </div>
  );
}
