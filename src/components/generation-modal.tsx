"use client";

import { useState, useCallback } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Download,
  Heart,
  Archive,
  Copy,
  Check,
} from "lucide-react";
import { MODEL_REGISTRY } from "@/lib/models";
import { apiFetch } from "@/lib/api-client";
import type { Generation, GeneratedImage } from "@/lib/types";

interface GenerationModalProps {
  image: GeneratedImage | null;
  generation: Generation | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onFavoriteToggle?: (imageId: string, favorited: boolean) => void;
  onArchive?: (imageId: string) => void;
}

function getImageUrl(key: string) {
  return `/api/images/${key}`;
}

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleString();
}

function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function GenerationModal({
  image,
  generation,
  open,
  onOpenChange,
  onFavoriteToggle,
  onArchive,
}: GenerationModalProps) {
  const [copied, setCopied] = useState(false);
  const [favoriting, setFavoriting] = useState(false);

  const handleDownload = useCallback(async () => {
    if (!image) return;
    const url = getImageUrl(image.storageKey);
    const res = await fetch(url);
    const blob = await res.blob();
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `storyboard-${image.id}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(a.href);
  }, [image]);

  const handleCopyPrompt = useCallback(async () => {
    if (!generation) return;
    await navigator.clipboard.writeText(generation.prompt);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, [generation]);

  const handleFavorite = useCallback(async () => {
    if (!image || favoriting) return;
    setFavoriting(true);
    try {
      const res = await apiFetch(`/api/images/${image.id}/favorite`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ favorited: !image.isFavorited }),
      });
      if (res.ok) {
        onFavoriteToggle?.(image.id, !image.isFavorited);
      }
    } finally {
      setFavoriting(false);
    }
  }, [image, favoriting, onFavoriteToggle]);

  const handleArchive = useCallback(async () => {
    if (!image) return;
    const res = await apiFetch(`/api/images/${image.id}/archive`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ archived: true }),
    });
    if (res.ok) {
      onArchive?.(image.id);
      onOpenChange(false);
    }
  }, [image, onArchive, onOpenChange]);

  if (!image || !generation) return null;

  const model = MODEL_REGISTRY[generation.modelId];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto p-0">
        <div className="flex flex-col lg:flex-row">
          {/* Image */}
          <div className="flex-1 bg-black/5 flex items-center justify-center min-h-[300px] lg:min-h-[500px]">
            <img
              src={getImageUrl(image.storageKey)}
              alt={generation.prompt}
              className="max-w-full max-h-[70vh] object-contain"
            />
          </div>

          {/* Details panel */}
          <div className="lg:w-80 p-6 space-y-4">
            <DialogHeader>
              <DialogTitle className="text-base">
                Generation Details
              </DialogTitle>
            </DialogHeader>

            {/* Action buttons */}
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handleDownload}
              >
                <Download className="w-4 h-4 mr-1.5" />
                Download
              </Button>
              <Button
                variant={image.isFavorited ? "default" : "outline"}
                size="icon-sm"
                onClick={handleFavorite}
                disabled={favoriting}
              >
                <Heart
                  className={`w-4 h-4 ${image.isFavorited ? "fill-current" : ""}`}
                />
              </Button>
              <Button
                variant="outline"
                size="icon-sm"
                onClick={handleCopyPrompt}
              >
                {copied ? (
                  <Check className="w-4 h-4 text-green-500" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
              </Button>
              <Button
                variant="outline"
                size="icon-sm"
                onClick={handleArchive}
              >
                <Archive className="w-4 h-4" />
              </Button>
            </div>

            <Separator />

            <div className="space-y-3">
              <div>
                <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  Prompt
                </label>
                <p className="text-sm mt-1">{generation.prompt}</p>
              </div>

              {generation.negativePrompt && (
                <div>
                  <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                    Negative Prompt
                  </label>
                  <p className="text-sm mt-1 text-muted-foreground">
                    {generation.negativePrompt}
                  </p>
                </div>
              )}

              <Separator />

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                    Model
                  </label>
                  <p className="text-sm mt-0.5">
                    {model?.name || generation.modelId}
                  </p>
                </div>
                <div>
                  <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                    Ratio
                  </label>
                  <p className="text-sm mt-0.5">{generation.aspectRatio}</p>
                </div>
                <div>
                  <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                    Quality
                  </label>
                  <p className="text-sm mt-0.5">{generation.quality}</p>
                </div>
                <div>
                  <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                    Dimensions
                  </label>
                  <p className="text-sm mt-0.5">
                    {image.width} × {image.height}
                  </p>
                </div>
                <div>
                  <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                    File Size
                  </label>
                  <p className="text-sm mt-0.5">
                    {formatFileSize(image.fileSizeBytes)}
                  </p>
                </div>
                <div>
                  <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                    Cost
                  </label>
                  <p className="text-sm mt-0.5">
                    ${generation.costUsd || "—"}
                  </p>
                </div>
              </div>

              {generation.seed && (
                <>
                  <Separator />
                  <div>
                    <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                      Seed
                    </label>
                    <p className="text-sm mt-0.5 font-mono">
                      {String(generation.seed)}
                    </p>
                  </div>
                </>
              )}

              <Separator />

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                    Created
                  </label>
                  <p className="text-xs mt-0.5 text-muted-foreground">
                    {formatDate(generation.createdAt)}
                  </p>
                </div>
                {generation.completedAt && (
                  <div>
                    <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                      Completed
                    </label>
                    <p className="text-xs mt-0.5 text-muted-foreground">
                      {formatDate(generation.completedAt)}
                    </p>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                <Badge variant="secondary">{generation.status}</Badge>
                <Badge variant="outline">
                  {generation.batchSize} image
                  {generation.batchSize > 1 ? "s" : ""}
                </Badge>
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
