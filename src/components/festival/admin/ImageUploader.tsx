import { useEffect, useId, useRef, useState, type DragEvent } from "react";
import { AlertCircle, CheckCircle2, ImagePlus, Loader2, RefreshCw, Trash2, Undo2, UploadCloud } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { ACCEPT_ATTRIBUTE, optimizeImage, type OptimizedImage } from "@/lib/festival/image";
import { formatBytes } from "@/lib/festival/format";
import { festivalImageUrl, fileNameFromPath } from "@/lib/festival/storage";
import { COMPACT_BTN } from "./ui";

export type UploadStatus =
  | { kind: "idle" }
  | { kind: "uploading"; percent: number }
  | { kind: "success"; message: string }
  | { kind: "error"; message: string };

interface ImageUploaderProps {
  /** Affiche actuellement enregistrée */
  currentPath: string | null;
  currentSize: number | null;
  currentDimensions?: { width: number | null; height: number | null };
  /** Nouvelle image optimisée, pas encore envoyée */
  value: OptimizedImage | null;
  onChange: (image: OptimizedImage | null) => void;
  /** Suppression immédiate de l'affiche enregistrée (confirmée par le parent) */
  onRemoveCurrent?: () => void;
  removingCurrent?: boolean;
  status: UploadStatus;
  disabled?: boolean;
}

/** Sélection, glisser-déposer, optimisation et aperçu de l'affiche d'un spectacle. */
export const ImageUploader = ({
  currentPath,
  currentSize,
  currentDimensions,
  value,
  onChange,
  onRemoveCurrent,
  removingCurrent,
  status,
  disabled,
}: ImageUploaderProps) => {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);
  const [optimizing, setOptimizing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!value) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(value.blob);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [value]);

  const busy = disabled || optimizing || status.kind === "uploading" || removingCurrent;

  const handleFile = async (file: File | undefined) => {
    if (!file || busy) return;
    setError(null);
    setOptimizing(true);
    try {
      const optimized = await optimizeImage(file);
      onChange(optimized);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Cette image n'a pas pu être préparée.");
    } finally {
      setOptimizing(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOver(false);
    void handleFile(e.dataTransfer.files?.[0]);
  };

  const currentUrl = festivalImageUrl(currentPath);
  const shownUrl = previewUrl ?? currentUrl;
  const pick = () => inputRef.current?.click();

  return (
    <div className="space-y-2">
      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept={ACCEPT_ATTRIBUTE}
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => void handleFile(e.target.files?.[0])}
      />

      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!busy) setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
        className={cn(
          "rounded-md border border-dashed p-2.5 transition-colors",
          dragOver ? "border-primary bg-primary-subtle/60" : "border-border-strong bg-surface/40",
        )}
      >
        {shownUrl ? (
          <div className="flex gap-3">
            <img
              src={shownUrl}
              alt="Aperçu de l'affiche"
              className="h-28 w-24 shrink-0 rounded-[4px] border border-border/70 bg-card object-cover sm:h-32 sm:w-28"
            />
            <div className="min-w-0 flex-1 space-y-1.5 text-[12px]">
              {value ? (
                <>
                  <p className="font-semibold text-foreground">Nouvelle affiche (pas encore enregistrée)</p>
                  <p className="truncate text-muted-foreground" title={value.originalName}>{value.originalName}</p>
                  <p className="text-muted-foreground">
                    Original : {formatBytes(value.originalSize)} · {value.originalWidth}×{value.originalHeight}
                  </p>
                  <p className="font-semibold text-primary-ink">
                    Après compression : {formatBytes(value.size)} · {value.width}×{value.height} · WebP
                  </p>
                </>
              ) : (
                <>
                  <p className="font-semibold text-foreground">Affiche enregistrée</p>
                  {currentPath && (
                    <p className="truncate text-muted-foreground" title={fileNameFromPath(currentPath)}>
                      {fileNameFromPath(currentPath)}
                    </p>
                  )}
                  <p className="text-muted-foreground">
                    {formatBytes(currentSize)}
                    {currentDimensions?.width ? ` · ${currentDimensions.width}×${currentDimensions.height}` : ""} · WebP
                  </p>
                </>
              )}
              <div className="flex flex-wrap gap-1.5 pt-1">
                <Button type="button" variant="outline" className={COMPACT_BTN} onClick={pick} disabled={busy}>
                  <RefreshCw aria-hidden="true" />
                  {value ? "Choisir une autre" : "Remplacer"}
                </Button>
                {value && (
                  <Button type="button" variant="ghost" className={COMPACT_BTN} onClick={() => onChange(null)} disabled={busy}>
                    <Undo2 aria-hidden="true" />
                    {currentPath ? "Garder l'actuelle" : "Retirer"}
                  </Button>
                )}
                {!value && currentPath && onRemoveCurrent && (
                  <Button
                    type="button"
                    variant="destructive"
                    className={COMPACT_BTN}
                    onClick={onRemoveCurrent}
                    disabled={busy}
                    loading={removingCurrent}
                  >
                    {!removingCurrent && <Trash2 aria-hidden="true" />}
                    Supprimer l'image
                  </Button>
                )}
              </div>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={pick}
            disabled={busy}
            className="flex w-full flex-col items-center justify-center gap-1.5 rounded-[4px] px-3 py-5 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
          >
            {optimizing ? (
              <Loader2 className="h-5 w-5 animate-spin text-primary" aria-hidden="true" />
            ) : (
              <UploadCloud className="h-5 w-5 text-primary" aria-hidden="true" />
            )}
            <span className="text-[13px] font-semibold text-foreground">
              {optimizing ? "Optimisation de l'image…" : "Glissez une image ici ou cliquez pour choisir"}
            </span>
            <span className="text-[12px] text-muted-foreground">
              JPEG, PNG ou WebP · convertie en WebP, 1 600 px et 1 Mo maximum
            </span>
          </button>
        )}

        {optimizing && shownUrl && (
          <p className="mt-2 flex items-center gap-1.5 text-[12px] text-muted-foreground" aria-live="polite">
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> Optimisation de l'image…
          </p>
        )}
      </div>

      {status.kind === "uploading" && (
        <div className="space-y-1" aria-live="polite">
          <div className="flex items-center justify-between text-[12px]">
            <span className="flex items-center gap-1.5 font-semibold text-foreground">
              <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" /> Envoi de l'image…
            </span>
            <span className="tabular-nums text-muted-foreground">{status.percent} %</span>
          </div>
          <Progress value={status.percent} className="h-1.5" aria-label="Progression de l'envoi" />
        </div>
      )}

      {status.kind === "success" && (
        <p className="flex items-start gap-1.5 text-[12px] font-semibold text-success" role="status">
          <CheckCircle2 className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" /> {status.message}
        </p>
      )}
      {(error || status.kind === "error") && (
        <p className="flex items-start gap-1.5 text-[12px] font-semibold text-destructive" role="alert">
          <AlertCircle className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {error ?? (status.kind === "error" ? status.message : "")}
        </p>
      )}
    </div>
  );
};
