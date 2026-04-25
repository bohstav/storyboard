"use client";

import { useState, useMemo } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import {
  AlertCircle,
  Loader2,
  Clock,
} from "lucide-react";
import type { Generation, GeneratedImage } from "@/lib/types";

interface ImageGalleryProps {
  generations: Generation[];
  onImageClick: (image: GeneratedImage, generation: Generation) => void;
}

function getImageUrl(key: string) {
  return `/api/images/${key}`;
}

function getStatusConfig(status: Generation["status"]) {
  switch (status) {
    case "queued":
      return { label: "Queued", icon: Clock, color: "bg-muted" };
    case "submitted":
      return { label: "Submitted", icon: Loader2, color: "bg-blue-500/10" };
    case "polling":
      return { label: "Generating", icon: Loader2, color: "bg-blue-500/10" };
    case "failed":
      return { label: "Failed", icon: AlertCircle, color: "bg-destructive/10" };
    case "cancelled":
      return { label: "Cancelled", icon: AlertCircle, color: "bg-muted" };
    default:
      return null;
  }
}

function GenerationPending({
  generation,
  progress,
}: {
  generation: Generation;
  progress?: number;
}) {
  const config = getStatusConfig(generation.status);
  if (!config) return null;
  const Icon = config.icon;
  const isAnimating = generation.status === "submitted" || generation.status === "polling";

  return (
    <div
      className={`rounded-xl border p-6 ${config.color} flex flex-col items-center justify-center gap-3 min-h-[200px]`}
    >
      <Icon
        className={`w-8 h-8 text-muted-foreground ${isAnimating ? "animate-spin" : ""}`}
      />
      <div className="text-center space-y-1">
        <p className="text-sm font-medium">{config.label}</p>
        <p className="text-xs text-muted-foreground line-clamp-2 max-w-[200px]">
          {generation.prompt}
        </p>
        {progress != null && progress > 0 && (
          <div className="w-32 mx-auto mt-2">
            <div className="h-1.5 bg-muted rounded-full overflow-hidden">
              <div
                className="h-full bg-primary rounded-full transition-all duration-300"
                style={{ width: `${Math.min(progress, 100)}%` }}
              />
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {Math.round(progress)}%
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

function GenerationError({
  generation,
  onRetry,
}: {
  generation: Generation;
  onRetry?: () => void;
}) {
  return (
    <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-6 flex flex-col items-center justify-center gap-3 min-h-[200px]">
      <AlertCircle className="w-8 h-8 text-destructive" />
      <div className="text-center space-y-1">
        <p className="text-sm font-medium text-destructive">
          Generation Failed
        </p>
        <p className="text-xs text-muted-foreground line-clamp-2 max-w-[200px]">
          {generation.errorMessage || "An unknown error occurred"}
        </p>
        <p className="text-xs text-muted-foreground line-clamp-1 max-w-[200px]">
          "{generation.prompt}"
        </p>
      </div>
      {onRetry && (
        <button
          onClick={onRetry}
          className="text-xs text-primary hover:underline mt-1"
        >
          Retry
        </button>
      )}
    </div>
  );
}

function ImageCard({
  image,
  generation,
  onClick,
}: {
  image: GeneratedImage;
  generation: Generation;
  onClick: () => void;
}) {
  const [loaded, setLoaded] = useState(false);
  const aspectRatio = image.width / image.height;

  return (
    <div
      className="group relative rounded-xl overflow-hidden cursor-pointer border hover:border-primary/50 transition-all hover:shadow-lg"
      onClick={onClick}
      style={{ aspectRatio }}
    >
      {!loaded && (
        <Skeleton className="absolute inset-0" />
      )}
      <img
        src={getImageUrl(image.thumbnailKey)}
        alt={generation.prompt}
        className={`w-full h-full object-cover transition-opacity ${loaded ? "opacity-100" : "opacity-0"}`}
        loading="lazy"
        onLoad={() => setLoaded(true)}
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
      <div className="absolute bottom-0 left-0 right-0 p-3 opacity-0 group-hover:opacity-100 transition-opacity">
        <p className="text-white text-xs line-clamp-2">{generation.prompt}</p>
        <div className="flex items-center gap-1.5 mt-1">
          <Badge
            variant="secondary"
            className="text-[10px] bg-black/40 text-white border-0"
          >
            {generation.modelId}
          </Badge>
          <span className="text-[10px] text-white/70">
            {image.width}×{image.height}
          </span>
        </div>
      </div>
    </div>
  );
}

export function ImageGallery({ generations, onImageClick }: ImageGalleryProps) {
  const items = useMemo(() => {
    const result: Array<
      | { type: "image"; image: GeneratedImage; generation: Generation }
      | { type: "pending"; generation: Generation }
      | { type: "error"; generation: Generation }
    > = [];

    for (const gen of generations) {
      if (gen.status === "succeeded" && gen.images.length > 0) {
        for (const img of gen.images) {
          result.push({ type: "image", image: img, generation: gen });
        }
      } else if (gen.status === "failed") {
        result.push({ type: "error", generation: gen });
      } else if (
        gen.status === "queued" ||
        gen.status === "submitted" ||
        gen.status === "polling"
      ) {
        result.push({ type: "pending", generation: gen });
      }
    }

    return result;
  }, [generations]);

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <div className="w-16 h-16 rounded-2xl bg-muted flex items-center justify-center mb-4">
          <ImagePlaceholderIcon />
        </div>
        <h3 className="text-lg font-medium">No generations yet</h3>
        <p className="text-sm text-muted-foreground mt-1">
          Write a prompt below and hit Generate to create your first images.
        </p>
      </div>
    );
  }

  return (
    <div className="columns-2 md:columns-3 lg:columns-4 gap-3 space-y-3">
      {items.map((item, i) => {
        if (item.type === "image") {
          return (
            <ImageCard
              key={item.image.id}
              image={item.image}
              generation={item.generation}
              onClick={() => onImageClick(item.image, item.generation)}
            />
          );
        }
        if (item.type === "pending") {
          return (
            <GenerationPending
              key={`pending-${item.generation.id}`}
              generation={item.generation}
            />
          );
        }
        return (
          <GenerationError
            key={`error-${item.generation.id}`}
            generation={item.generation}
          />
        );
      })}
    </div>
  );
}

function ImagePlaceholderIcon() {
  return (
    <svg
      className="w-8 h-8 text-muted-foreground"
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={1.5}
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="m2.25 15.75 5.159-5.159a2.25 2.25 0 0 1 3.182 0l5.159 5.159m-1.5-1.5 1.409-1.409a2.25 2.25 0 0 1 3.182 0l2.909 2.909M3.75 21h16.5A2.25 2.25 0 0 0 22.5 18.75V5.25A2.25 2.25 0 0 0 20.25 3H3.75A2.25 2.25 0 0 0 1.5 5.25v13.5A2.25 2.25 0 0 0 3.75 21Z"
      />
    </svg>
  );
}
