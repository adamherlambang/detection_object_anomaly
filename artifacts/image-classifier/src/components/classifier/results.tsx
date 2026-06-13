import { motion } from "framer-motion";
import { Progress } from "@/components/ui/progress";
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
    <div className="flex flex-col h-full space-y-8">
      <div>
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="flex flex-col mb-6"
        >
          <span className="text-sm font-mono text-primary mb-1 uppercase tracking-wider">Primary Match</span>
          <h2 className="text-4xl lg:text-5xl font-bold tracking-tight text-foreground capitalize">
            {result.label}
          </h2>
          <div className="flex items-baseline gap-2 mt-2">
            <span className="text-5xl font-light tracking-tighter text-primary">
              {result.confidence.toFixed(1)}
            </span>
            <span className="text-xl text-primary/70">%</span>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, scaleX: 0 }}
          animate={{ opacity: 1, scaleX: 1 }}
          transition={{ delay: 0.3, duration: 0.8, ease: "easeOut" }}
          className="w-full h-2 bg-secondary rounded-full overflow-hidden origin-left"
        >
          <div 
            className="h-full bg-primary"
            style={{ width: `${result.confidence}%` }}
          />
        </motion.div>
      </div>

      {topPredictions.length > 0 && (
        <div className="space-y-4">
          <motion.h4 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.4 }}
            className="text-sm font-mono text-muted-foreground uppercase tracking-wider"
          >
            Alternative Predictions
          </motion.h4>
          <div className="space-y-3">
            {topPredictions.map((pred, i) => (
              <motion.div
                key={pred.label}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.5 + i * 0.1 }}
                className="flex items-center gap-4"
              >
                <span className="w-24 shrink-0 text-sm font-medium capitalize truncate" title={pred.label}>
                  {pred.label}
                </span>
                <div className="flex-1 h-1.5 bg-secondary rounded-full overflow-hidden">
                  <motion.div 
                    initial={{ width: 0 }}
                    animate={{ width: `${pred.confidence}%` }}
                    transition={{ delay: 0.7 + i * 0.1, duration: 0.5 }}
                    className="h-full bg-primary/60"
                  />
                </div>
                <span className="w-12 text-right text-xs font-mono text-muted-foreground">
                  {pred.confidence.toFixed(1)}%
                </span>
              </motion.div>
            ))}
          </div>
        </div>
      )}

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1 }}
        className="pt-4 mt-auto"
      >
        <Button onClick={onReset} className="w-full group" size="lg">
          <RotateCcw className="w-4 h-4 mr-2 transition-transform group-hover:-rotate-180 duration-500" />
          Process New Image
        </Button>
      </motion.div>
    </div>
  );
}
