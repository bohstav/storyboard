"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useParams } from "next/navigation";
import { PromptBar, type PromptSubmitData } from "@/components/prompt-bar";
import { ImageGallery } from "@/components/image-gallery";
import { GenerationModal } from "@/components/generation-modal";
import { useGenerationStream } from "@/hooks/use-generation-stream";
import { Skeleton } from "@/components/ui/skeleton";
import type { ModelDef } from "@/lib/models";
import type {
  Generation,
  GeneratedImage,
  GenerationEvent,
} from "@/lib/types";

export default function ProjectPage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug;

  const [models, setModels] = useState<ModelDef[]>([]);
  const [projectId, setProjectId] = useState<string | null>(null);
  const [generations, setGenerations] = useState<Generation[]>([]);
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [activeStreamId, setActiveStreamId] = useState<string | null>(null);
  const [modalImage, setModalImage] = useState<GeneratedImage | null>(null);
  const [modalGeneration, setModalGeneration] = useState<Generation | null>(
    null
  );
  const [modalOpen, setModalOpen] = useState(false);
  const pendingGenIds = useRef<Set<string>>(new Set());

  // Load models + generations
  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const [modelsRes, gensRes] = await Promise.all([
          fetch("/api/models"),
          fetch(`/api/projects/${slug}/generations`),
        ]);

        if (modelsRes.ok) {
          const data = await modelsRes.json();
          setModels(data.models);
        }

        if (gensRes.ok) {
          const data = await gensRes.json();
          setProjectId(data.projectId);
          setGenerations(data.generations);

          // Find any in-progress generations to stream
          const pending = data.generations.find(
            (g: Generation) =>
              g.status === "queued" ||
              g.status === "submitted" ||
              g.status === "polling"
          );
          if (pending) {
            setActiveStreamId(pending.id);
            pendingGenIds.current.add(pending.id);
          }
        }
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [slug]);

  // SSE handler
  const handleStreamEvent = useCallback(
    (event: GenerationEvent) => {
      setGenerations((prev) =>
        prev.map((g) => {
          if (g.id !== event.generationId) return g;
          return {
            ...g,
            status: event.status as Generation["status"],
            errorMessage: event.errorMessage || g.errorMessage,
          };
        })
      );

      if (event.status === "succeeded" || event.status === "failed") {
        pendingGenIds.current.delete(event.generationId);

        // Refresh to get images
        if (event.status === "succeeded") {
          fetch(`/api/projects/${slug}/generations`)
            .then((r) => r.json())
            .then((data) => setGenerations(data.generations));
        }

        // Find next pending generation to stream
        const nextPending = [...pendingGenIds.current][0];
        setActiveStreamId(nextPending || null);
      }
    },
    [slug]
  );

  useGenerationStream(activeStreamId, handleStreamEvent);

  // Submit handler
  const handleSubmit = useCallback(
    async (data: PromptSubmitData) => {
      if (!projectId) return;
      setIsSubmitting(true);

      try {
        const res = await fetch("/api/generations", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            projectId: data.projectId,
            prompt: data.prompt,
            negativePrompt: data.negativePrompt,
            modelId: data.modelId,
            aspectRatio: data.aspectRatio,
            quality: data.quality,
            batchSize: data.batchSize,
            seed: data.seed,
          }),
        });

        if (!res.ok) {
          const err = await res.json();
          console.error("Generation failed:", err);
          return;
        }

        const { generationId } = await res.json();

        // Add optimistic generation to list
        const newGen: Generation = {
          id: generationId,
          projectId,
          userId: "",
          prompt: data.prompt,
          negativePrompt: data.negativePrompt || null,
          modelId: data.modelId,
          aspectRatio: data.aspectRatio,
          quality: data.quality,
          batchSize: data.batchSize,
          seed: data.seed ? String(data.seed) : null,
          status: "queued",
          costUsd: null,
          errorMessage: null,
          createdAt: new Date().toISOString(),
          completedAt: null,
          images: [],
        };

        setGenerations((prev) => [newGen, ...prev]);
        pendingGenIds.current.add(generationId);
        setActiveStreamId(generationId);
      } finally {
        setIsSubmitting(false);
      }
    },
    [projectId]
  );

  const handleImageClick = useCallback(
    (image: GeneratedImage, generation: Generation) => {
      setModalImage(image);
      setModalGeneration(generation);
      setModalOpen(true);
    },
    []
  );

  if (loading) {
    return (
      <div className="flex flex-col gap-6 h-full">
        <Skeleton className="h-8 w-48" />
        <div className="flex-1">
          <div className="columns-2 md:columns-3 lg:columns-4 gap-3 space-y-3">
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton
                key={i}
                className="rounded-xl"
                style={{ height: `${150 + Math.random() * 150}px` }}
              />
            ))}
          </div>
        </div>
        <Skeleton className="h-32 rounded-xl" />
      </div>
    );
  }

  if (!projectId) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <div className="text-center space-y-2">
          <h1 className="text-2xl font-semibold tracking-tight">
            Project not found
          </h1>
          <p className="text-muted-foreground">
            This project doesn't exist or you don't have access.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full gap-4">
      {/* Gallery area */}
      <div className="flex-1 overflow-y-auto pr-1">
        <ImageGallery
          generations={generations}
          onImageClick={handleImageClick}
        />
      </div>

      {/* Prompt bar pinned to bottom */}
      <div className="shrink-0">
        <PromptBar
          models={models}
          projectId={projectId}
          onSubmit={handleSubmit}
          isSubmitting={isSubmitting}
        />
      </div>

      {/* Detail modal */}
      <GenerationModal
        image={modalImage}
        generation={modalGeneration}
        open={modalOpen}
        onOpenChange={setModalOpen}
      />
    </div>
  );
}
