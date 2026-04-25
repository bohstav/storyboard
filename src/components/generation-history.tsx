"use client";

import { useMemo } from "react";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  CheckCircle,
  XCircle,
  Loader2,
  Clock,
  Image as ImageIcon,
} from "lucide-react";
import { MODEL_REGISTRY } from "@/lib/models";
import type { Generation, GeneratedImage } from "@/lib/types";

interface GenerationHistoryProps {
  generations: Generation[];
  onImageClick: (image: GeneratedImage, generation: Generation) => void;
}

function getImageUrl(key: string) {
  return `/api/images/${key}`;
}

function formatRelativeTime(dateStr: string) {
  const now = Date.now();
  const then = new Date(dateStr).getTime();
  const diff = now - then;
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);

  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  if (hours < 24) return `${hours}h ago`;
  return `${days}d ago`;
}

function StatusIcon({ status }: { status: Generation["status"] }) {
  switch (status) {
    case "succeeded":
      return <CheckCircle className="w-4 h-4 text-green-500" />;
    case "failed":
      return <XCircle className="w-4 h-4 text-destructive" />;
    case "queued":
      return <Clock className="w-4 h-4 text-muted-foreground" />;
    case "submitted":
    case "polling":
      return <Loader2 className="w-4 h-4 text-blue-500 animate-spin" />;
    default:
      return <Clock className="w-4 h-4 text-muted-foreground" />;
  }
}

function HistoryItem({
  generation,
  onImageClick,
}: {
  generation: Generation;
  onImageClick: (image: GeneratedImage, generation: Generation) => void;
}) {
  const model = MODEL_REGISTRY[generation.modelId];

  return (
    <div className="p-3 border rounded-lg space-y-2 hover:bg-muted/30 transition-colors">
      <div className="flex items-start gap-2">
        <StatusIcon status={generation.status} />
        <div className="flex-1 min-w-0">
          <p className="text-sm line-clamp-2">{generation.prompt}</p>
          <div className="flex items-center gap-2 mt-1">
            <Badge variant="outline" className="text-[10px]">
              {model?.name || generation.modelId}
            </Badge>
            <span className="text-[10px] text-muted-foreground">
              {formatRelativeTime(generation.createdAt)}
            </span>
          </div>
        </div>
      </div>

      {generation.status === "succeeded" && generation.images.length > 0 && (
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {generation.images
            .filter((img) => !img.archivedAt)
            .map((img) => (
              <button
                key={img.id}
                onClick={() => onImageClick(img, generation)}
                className="shrink-0 w-12 h-12 rounded-md overflow-hidden border hover:border-primary/50 transition-colors"
              >
                <img
                  src={getImageUrl(img.thumbnailKey)}
                  alt=""
                  className="w-full h-full object-cover"
                  loading="lazy"
                />
              </button>
            ))}
        </div>
      )}

      {generation.status === "failed" && generation.errorMessage && (
        <p className="text-xs text-destructive line-clamp-1">
          {generation.errorMessage}
        </p>
      )}

      <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
        <span>{generation.aspectRatio}</span>
        <span>{generation.quality}</span>
        <span>
          {generation.batchSize} img{generation.batchSize > 1 ? "s" : ""}
        </span>
        {generation.costUsd && <span>${generation.costUsd}</span>}
      </div>
    </div>
  );
}

export function GenerationHistory({
  generations,
  onImageClick,
}: GenerationHistoryProps) {
  const sorted = useMemo(
    () =>
      [...generations].sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      ),
    [generations]
  );

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <ImageIcon className="w-4 h-4 text-muted-foreground" />
        <h3 className="text-sm font-medium">Generation History</h3>
        <Badge variant="secondary" className="text-[10px]">
          {generations.length}
        </Badge>
      </div>

      {sorted.length === 0 ? (
        <p className="text-sm text-muted-foreground py-8 text-center">
          No generations yet. Use the prompt bar to create your first image.
        </p>
      ) : (
        <div className="space-y-2">
          {sorted.map((gen) => (
            <HistoryItem
              key={gen.id}
              generation={gen}
              onImageClick={onImageClick}
            />
          ))}
        </div>
      )}
    </div>
  );
}
