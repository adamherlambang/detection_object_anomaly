import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { RotateCcw } from "lucide-react";
import type { PredictionResult } from "@workspace/api-client-react";

interface ResultsProps {
  result: PredictionResult;
  onReset: () => void;
}

export function Results({ result, onReset }: ResultsProps) {
  const topPredictions = result.topPredictions || [];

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
          <div className="flex items-center gap-3 mb-4">
            <div className="w-2 h-2 bg-primary rounded-full animate-pulse" />
            <span className="text-xs font-mono text-primary uppercase tracking-[0.2em]">Target Identified</span>
          </div>
          
          <h2 className="text-5xl lg:text-7xl font-bold tracking-tighter text-foreground capitalize mb-2">
            {result.label}
          </h2>
          
          <div className="flex items-baseline gap-2 mt-4 text-primary">
            <span className="text-6xl lg:text-8xl font-light tracking-tighter font-mono">
              {result.confidence.toFixed(1)}
            </span>
            <span className="text-2xl font-mono opacity-60">%</span>
          </div>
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
