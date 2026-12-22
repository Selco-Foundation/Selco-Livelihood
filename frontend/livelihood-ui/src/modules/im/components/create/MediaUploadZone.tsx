import { translateOr, useTranslate } from "@/shared";
import { cn } from "@/ui";
import { CheckCircle2, Info, Trash2, type LucideIcon } from "lucide-react";
import { useEffect, useId, useMemo, useRef } from "react";
import type { UploadedMediaEntry } from "../../types/create-incident";
import { formatFileSize } from "../../utils/file";

interface MediaUploadZoneProps {
  label: string;
  hint: string;
  helperText?: string;
  error?: string;
  icon: LucideIcon;
  accept: string;
  multiple?: boolean;
  disabled?: boolean;
  uploading?: boolean;
  uploads: UploadedMediaEntry[];
  kind: "image" | "video";
  onSelect: (files: FileList) => void;
  onRemove: (fileStoreId: string) => void;
}

function UploadedFileThumbnail({
  entry,
  kind,
  icon: Icon,
}: {
  readonly entry: UploadedMediaEntry;
  readonly kind: "image" | "video";
  readonly icon: LucideIcon;
}) {
  const previewUrl = useMemo(
    () => (kind === "image" ? URL.createObjectURL(entry.file) : null),
    [entry.file, kind],
  );

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  if (previewUrl) {
    return (
      <img
        src={previewUrl}
        alt={entry.file.name}
        className="size-12 shrink-0 rounded-md object-cover"
      />
    );
  }

  return (
    <div className="flex size-12 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
      <Icon className="size-5" />
    </div>
  );
}

function UploadedFileCard({
  entry,
  kind,
  icon,
  onRemove,
}: {
  readonly entry: UploadedMediaEntry;
  readonly kind: "image" | "video";
  readonly icon: LucideIcon;
  readonly onRemove: (fileStoreId: string) => void;
}) {
  const { t } = useTranslate();

  return (
    // Figma "Image uploaded": size and "✓ Complete" (success green) on one line, a 4px full bar
    // with "100%" beside it, and a 20px bin at the top right.
    <div className="flex items-start gap-3 rounded-lg border border-input bg-card p-3">
      <UploadedFileThumbnail entry={entry} kind={kind} icon={icon} />
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex items-start gap-2">
          <p className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">{entry.file.name}</p>
          <button
            type="button"
            onClick={() => onRemove(entry.fileStoreId)}
            className="-mt-0.5 shrink-0 rounded-md p-0.5 text-ink-600 transition-colors hover:bg-destructive/10 hover:text-destructive"
            aria-label={translateOr(t, "CS_COMMON_REMOVE", "Remove")}
          >
            <Trash2 className="size-5" />
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-x-1.5 text-sm text-ink-600">
          <span>{formatFileSize(entry.file.size)}</span>
          <span aria-hidden="true">|</span>
          <span className="flex items-center gap-1 font-medium text-chip-success-foreground">
            <CheckCircle2 className="size-4" />
            {translateOr(t, "CS_COMMON_COMPLETE", "Complete")}
          </span>
        </div>
        <div className="flex items-center gap-3">
          <div className="h-1 min-w-0 flex-1 overflow-hidden rounded-full bg-muted">
            <div className="h-full w-full rounded-full bg-brand-secondary" />
          </div>
          <span className="text-sm font-medium text-ink-600">100%</span>
        </div>
      </div>
    </div>
  );
}

export function MediaUploadZone({
  label,
  hint,
  helperText,
  error,
  icon: Icon,
  accept,
  multiple = false,
  disabled = false,
  uploading = false,
  uploads,
  kind,
  onSelect,
  onRemove,
}: MediaUploadZoneProps) {
  const { t } = useTranslate();
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <div className="space-y-2">
      <label htmlFor={inputId} className="mb-1 block text-sm font-medium text-foreground">
        {label}
      </label>
      <button
        type="button"
        disabled={disabled || uploading}
        onClick={() => inputRef.current?.click()}
        className={cn(
          "flex min-h-[120px] w-full flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-input bg-card px-4 py-6 text-center transition-colors",
          !disabled && !uploading && "hover:border-primary hover:bg-accent/40",
          (disabled || uploading) && "cursor-not-allowed opacity-60",
        )}
      >
        <div className="livelihood-icon-circle">
          <Icon />
        </div>
        <span className="text-sm text-muted-foreground">
          {uploading ? translateOr(t, "CS_COMMON_UPLOADING", "Uploading...") : hint}
        </span>
      </button>
      <input
        ref={inputRef}
        id={inputId}
        type="file"
        className="hidden"
        accept={accept}
        multiple={multiple}
        disabled={disabled || uploading}
        onChange={(event) => {
          if (event.target.files?.length) {
            onSelect(event.target.files);
            event.target.value = "";
          }
        }}
      />
      {uploads.length > 0 ? (
        <div className="space-y-2">
          {uploads.map((entry) => (
            <UploadedFileCard
              key={entry.fileStoreId}
              entry={entry}
              kind={kind}
              icon={Icon}
              onRemove={onRemove}
            />
          ))}
        </div>
      ) : null}
      {error ? (
        <p className="flex items-center gap-1 text-xs text-destructive">
          <Info className="size-3.5 shrink-0" />
          <span className="min-w-0 wrap-anywhere">{error}</span>
        </p>
      ) : helperText ? (
        <p className="text-xs text-muted-foreground">{helperText}</p>
      ) : null}
    </div>
  );
}
