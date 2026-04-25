export interface Project {
  id: string;
  userId: string;
  name: string;
  slug: string;
  coverGenerationId: string | null;
  createdAt: string;
  updatedAt: string;
  archivedAt: string | null;
}

export interface Generation {
  id: string;
  projectId: string;
  userId: string;
  prompt: string;
  negativePrompt: string | null;
  modelId: string;
  aspectRatio: string;
  quality: string;
  batchSize: number;
  seed: string | null;
  status: "queued" | "submitted" | "polling" | "succeeded" | "failed" | "cancelled";
  costUsd: string | null;
  errorMessage: string | null;
  createdAt: string;
  completedAt: string | null;
  images: GeneratedImage[];
}

export interface GeneratedImage {
  id: string;
  generationId: string;
  storageKey: string;
  thumbnailKey: string;
  width: number;
  height: number;
  fileSizeBytes: number;
  sequenceIndex: number | null;
  isFavorited: boolean;
  createdAt: string;
}

export interface GenerationEvent {
  generationId: string;
  status: string;
  progress?: number;
  imageCount?: number;
  errorMessage?: string;
}
