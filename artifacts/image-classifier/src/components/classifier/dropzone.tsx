import { useCallback, useState } from "react";
import { UploadCloud } from "lucide-react";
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
    <div
      className={cn(
        "relative w-full p-12 flex flex-col items-center justify-center rounded-2xl border-2 border-dashed transition-all duration-300 ease-in-out cursor-pointer group",
        isDragging 
          ? "border-primary bg-primary/5 shadow-[0_0_30px_rgba(var(--primary),0.1)] scale-[1.02]" 
          : "border-border bg-card hover:border-primary/50 hover:bg-card/80"
      )}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      onClick={() => document.getElementById('file-upload')?.click()}
    >
      <input
        id="file-upload"
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        className="hidden"
        onChange={handleChange}
      />
      
      <div className="w-16 h-16 rounded-full bg-secondary flex items-center justify-center mb-6 group-hover:scale-110 group-hover:bg-primary/20 transition-all duration-300">
        <UploadCloud className={cn("w-8 h-8", isDragging ? "text-primary" : "text-muted-foreground group-hover:text-primary")} />
      </div>
      
      <h3 className="text-xl font-semibold mb-2">Drag & drop an image</h3>
      <p className="text-muted-foreground text-sm">
        or click to browse from your computer
      </p>
      
      <div className="mt-6 flex items-center gap-4 text-xs font-mono text-muted-foreground/60 uppercase tracking-widest">
        <span>JPG</span>
        <span className="w-1 h-1 rounded-full bg-border" />
        <span>PNG</span>
        <span className="w-1 h-1 rounded-full bg-border" />
        <span>WEBP</span>
      </div>
    </div>
  );
}
