import { useCallback, useState } from "react";
import { UploadCloud, Image as ImageIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface DropzoneProps {
  onFileSelect: (file: File) => void;
}

export function Dropzone({ onFileSelect }: DropzoneProps) {
  const [isDragging, setIsDragging] = useState(false);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const file = e.dataTransfer.files[0];
      validateAndSelect(file);
    }
  }, []);

  const handleChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      validateAndSelect(e.target.files[0]);
    }
  }, []);

  const validateAndSelect = (file: File) => {
    const validTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
    if (validTypes.includes(file.type)) {
      onFileSelect(file);
    } else {
      alert("Invalid file type. Please upload a JPG, PNG, WEBP, or GIF.");
    }
  };

  return (
    <div className="w-full flex flex-col items-center">
      <div className="mb-10 text-center">
        <h2 className="text-4xl md:text-5xl font-light text-foreground mb-4 tracking-tight">Upload Subject</h2>
        <p className="text-muted-foreground text-sm font-mono uppercase tracking-widest">
          Provide visual input for analysis
        </p>
      </div>

      <div
        className={cn(
          "relative w-full aspect-[21/9] flex flex-col items-center justify-center bg-card/40 backdrop-blur-sm border border-border/50 transition-all duration-500 ease-out cursor-pointer group overflow-hidden",
          isDragging 
            ? "border-primary/80 bg-primary/5 shadow-[0_0_60px_rgba(6,182,212,0.15)] scale-[1.02]" 
            : "hover:border-primary/40 hover:bg-card/80 hover:shadow-[0_0_30px_rgba(6,182,212,0.05)]"
        )}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => document.getElementById('file-upload')?.click()}
      >
        {/* Animated background gradient on drag */}
        <div 
          className={cn(
            "absolute inset-0 opacity-0 transition-opacity duration-500 pointer-events-none",
            isDragging && "opacity-100"
          )}
          style={{
            background: "radial-gradient(circle at center, rgba(6,182,212,0.1) 0%, transparent 70%)"
          }}
        />

        <input
          id="file-upload"
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          className="hidden"
          onChange={handleChange}
        />
        
        <div className={cn(
          "relative w-20 h-20 flex items-center justify-center mb-6 transition-all duration-500",
          isDragging ? "scale-110" : "group-hover:scale-105"
        )}>
          <div className="absolute inset-0 bg-primary/20 blur-xl rounded-full" />
          <div className="relative w-16 h-16 rounded-none border border-primary/30 bg-background flex items-center justify-center rotate-45 group-hover:rotate-90 transition-transform duration-700 ease-out">
            <div className="-rotate-45 group-hover:-rotate-90 transition-transform duration-700 ease-out">
              {isDragging ? (
                <UploadCloud className="w-6 h-6 text-primary" />
              ) : (
                <ImageIcon className="w-6 h-6 text-primary/70 group-hover:text-primary transition-colors duration-300" />
              )}
            </div>
          </div>
        </div>
        
        <div className="flex flex-col items-center z-10">
          <span className="text-lg font-medium text-foreground mb-1 tracking-wide">
            {isDragging ? "Drop to analyze" : "Click or drag to upload"}
          </span>
          <span className="text-xs text-muted-foreground font-mono">
            MAX 10MB • JPG, PNG, WEBP
          </span>
        </div>

        {/* Corner Accents */}
        <div className="absolute top-0 left-0 w-4 h-4 border-t border-l border-primary/40" />
        <div className="absolute top-0 right-0 w-4 h-4 border-t border-r border-primary/40" />
        <div className="absolute bottom-0 left-0 w-4 h-4 border-b border-l border-primary/40" />
        <div className="absolute bottom-0 right-0 w-4 h-4 border-b border-r border-primary/40" />
      </div>
    </div>
  );
}
