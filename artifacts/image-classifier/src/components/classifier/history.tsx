import { useGetPredictionHistory } from "@workspace/api-client-react";
import { formatDistanceToNow } from "date-fns";
import { Clock, Activity } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

export function History() {
  const { data: history, isLoading, isError } = useGetPredictionHistory();

  if (isLoading) {
    return (
      <div className="p-4 space-y-4">
        {[...Array(5)].map((_, i) => (
          <div key={i} className="flex flex-col gap-2">
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-3 w-1/2" />
          </div>
        ))}
      </div>
    );
  }

  if (isError) {
    return (
      <div className="p-6 text-center text-muted-foreground text-sm">
        Unable to load history.
      </div>
    );
  }

  if (!history || history.length === 0) {
    return (
      <div className="p-8 flex flex-col items-center justify-center text-center text-muted-foreground h-full opacity-60">
        <Activity className="w-8 h-8 mb-3 opacity-50" />
        <p className="text-sm">No analysis history found.</p>
        <p className="text-xs mt-1">Upload an image to begin tracking.</p>
      </div>
    );
  }

  return (
    <div className="p-4 flex flex-col gap-1">
      <div className="flex items-center gap-2 mb-2 px-2 text-xs font-mono text-muted-foreground uppercase tracking-wider">
        <Clock className="w-3 h-3" />
        Recent Logs
      </div>
      
      {history.slice(0, 10).map((record) => (
        <div 
          key={record.id} 
          className="flex items-center justify-between p-3 rounded-lg hover:bg-secondary/50 transition-colors border border-transparent hover:border-border group"
        >
          <div className="flex flex-col overflow-hidden">
            <span className="text-sm font-medium text-foreground capitalize truncate">
              {record.label}
            </span>
            <span className="text-xs text-muted-foreground">
              {formatDistanceToNow(new Date(record.createdAt), { addSuffix: true })}
            </span>
          </div>
          <div className="flex flex-col items-end shrink-0 pl-3">
            <span className="text-xs font-mono text-primary font-semibold">
              {record.confidence.toFixed(1)}%
            </span>
            <div className="w-12 h-1 bg-secondary rounded-full mt-1.5 overflow-hidden">
              <div 
                className="h-full bg-primary/70" 
                style={{ width: `${record.confidence}%` }} 
              />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
