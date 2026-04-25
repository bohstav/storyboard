"use client";

import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { useParams } from "next/navigation";
import { PromptBar, type PromptSubmitData } from "@/components/prompt-bar";
import { ImageGallery } from "@/components/image-gallery";
import { GenerationModal } from "@/components/generation-modal";
import { GenerationHistory } from "@/components/generation-history";
import { KeyboardShortcutsDialog } from "@/components/keyboard-shortcuts-dialog";
import { useGenerationStream } from "@/hooks/use-generation-stream";
import { useKeyboardShortcuts } from "@/hooks/use-keyboard-shortcuts";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { CheckSquare, History, Keyboard } from "lucide-react";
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
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [showHistory, setShowHistory] = useState(false);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const pendingGenIds = useRef<Set<string>>(new Set());
  const galleryRef = useRef<HTMLDivElement>(null);

  const shortcuts = useMemo(
    () => [
      {
        key: "/",
        action: () => {
          const textarea = document.querySelector<HTMLTextAreaElement>(
            'textarea[placeholder*="Describe"]'
          );
          textarea?.focus();
        },
        description: "Focus prompt bar",
      },
      {
        key: "s",
        action: () => {
          setSelectionMode((prev) => {
            if (prev) setSelectedIds(new Set());
            return !prev;
          });
        },
        description: "Toggle selection mode",
      },
      {
        key: "h",
        action: () => setShowHistory((prev) => !prev),
        description: "Toggle history panel",
      },
      {
        key: "Escape",
        action: () => {
          if (modalOpen) {
            setModalOpen(false);
          } else if (selectionMode) {
            setSelectionMode(false);
            setSelectedIds(new Set());
          }
        },
        description: "Close modal / Exit selection",
      },
      {
        key: "g",
        action: () => galleryRef.current?.scrollTo({ top: 0, behavior: "smooth" }),
        description: "Scroll to top",
      },
      {
        key: "?",
        action: () => setShowShortcuts((prev) => !prev),
        description: "Show keyboard shortcuts",
      },
    ],
    [modalOpen, selectionMode]
  );

  useKeyboardShortcuts(shortcuts);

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

        if (event.status === "succeeded") {
          fetch(`/api/projects/${slug}/generations`)
            .then((r) => r.json())
            .then((data) => setGenerations(data.generations));
        }

        const nextPending = [...pendingGenIds.current][0];
        setActiveStreamId(nextPending || null);
      }
    },
    [slug]
  );

  useGenerationStream(activeStreamId, handleStreamEvent);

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

  const handleFavoriteToggle = useCallback(
    (imageId: string, favorited: boolean) => {
      setGenerations((prev) =>
        prev.map((g) => ({
          ...g,
          images: g.images.map((img) =>
            img.id === imageId ? { ...img, isFavorited: favorited } : img
          ),
        }))
      );
      if (modalImage?.id === imageId) {
        setModalImage((prev) =>
          prev ? { ...prev, isFavorited: favorited } : prev
        );
      }
    },
    [modalImage]
  );

  const handleArchiveImages = useCallback((imageIds: string[]) => {
    const idSet = new Set(imageIds);
    setGenerations((prev) =>
      prev.map((g) => ({
        ...g,
        images: g.images.map((img) =>
          idSet.has(img.id)
            ? { ...img, archivedAt: new Date().toISOString() }
            : img
        ),
      }))
    );
  }, []);

  const handleArchiveSingle = useCallback(
    (imageId: string) => {
      handleArchiveImages([imageId]);
    },
    [handleArchiveImages]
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
            This project doesn&apos;t exist or you don&apos;t have access.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full gap-4">
      {/* Toolbar */}
      <div className="flex items-center gap-2 shrink-0">
        <div className="flex-1" />
        <Button
          variant={selectionMode ? "default" : "outline"}
          size="sm"
          onClick={() => {
            setSelectionMode(!selectionMode);
            if (selectionMode) setSelectedIds(new Set());
          }}
        >
          <CheckSquare className="w-4 h-4 mr-1.5" />
          {selectionMode ? "Cancel" : "Select"}
        </Button>
        <Button
          variant={showHistory ? "default" : "outline"}
          size="sm"
          onClick={() => setShowHistory(!showHistory)}
        >
          <History className="w-4 h-4 mr-1.5" />
          History
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={() => setShowShortcuts(true)}
          title="Keyboard shortcuts (?)"
        >
          <Keyboard className="w-4 h-4" />
        </Button>
      </div>

      {/* Main content area */}
      <div className="flex flex-1 gap-4 overflow-hidden">
        {/* Gallery area */}
        <div ref={galleryRef} className="flex-1 overflow-y-auto pr-1">
          <ImageGallery
            generations={generations}
            onImageClick={handleImageClick}
            onFavoriteToggle={handleFavoriteToggle}
            onArchiveImages={handleArchiveImages}
            selectionMode={selectionMode}
            onSelectionModeChange={setSelectionMode}
            selectedIds={selectedIds}
            onSelectionChange={setSelectedIds}
          />
        </div>

        {/* Side panel: generation history */}
        {showHistory && (
          <div className="w-80 shrink-0 overflow-y-auto border-l pl-4">
            <GenerationHistory
              generations={generations}
              onImageClick={handleImageClick}
            />
          </div>
        )}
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
        onFavoriteToggle={handleFavoriteToggle}
        onArchive={handleArchiveSingle}
      />

      {/* Keyboard shortcuts dialog */}
      <KeyboardShortcutsDialog
        open={showShortcuts}
        onOpenChange={setShowShortcuts}
      />
    </div>
  );
}
