export interface ModelDef {
  id: string;
  name: string;
  kieModelId: string;
  supportedRatios: string[];
  supportedQualities: string[];
  defaultRatio: string;
  defaultQuality: string;
  maxBatchSize: number;
  costPerImage: number;
  supportsNegativePrompt: boolean;
}

export const MODEL_REGISTRY: Record<string, ModelDef> = {
  "nano-banana-2": {
    id: "nano-banana-2",
    name: "Nano Banana 2",
    kieModelId: "nano-banana-2",
    supportedRatios: ["1:1", "4:3", "3:4", "16:9", "9:16"],
    supportedQualities: ["1K", "2K"],
    defaultRatio: "1:1",
    defaultQuality: "1K",
    maxBatchSize: 4,
    costPerImage: 0.01,
    supportsNegativePrompt: true,
  },
  "flux-schnell": {
    id: "flux-schnell",
    name: "FLUX Schnell",
    kieModelId: "flux-schnell",
    supportedRatios: ["1:1", "4:3", "3:4", "16:9", "9:16"],
    supportedQualities: ["1K", "2K"],
    defaultRatio: "1:1",
    defaultQuality: "1K",
    maxBatchSize: 4,
    costPerImage: 0.02,
    supportsNegativePrompt: false,
  },
  "flux-dev": {
    id: "flux-dev",
    name: "FLUX Dev",
    kieModelId: "flux-dev",
    supportedRatios: ["1:1", "4:3", "3:4", "16:9", "9:16"],
    supportedQualities: ["1K", "2K", "4K"],
    defaultRatio: "1:1",
    defaultQuality: "1K",
    maxBatchSize: 4,
    costPerImage: 0.05,
    supportsNegativePrompt: false,
  },
  "stable-diffusion-xl": {
    id: "stable-diffusion-xl",
    name: "Stable Diffusion XL",
    kieModelId: "stable-diffusion-xl",
    supportedRatios: ["1:1", "4:3", "3:4", "16:9", "9:16"],
    supportedQualities: ["1K", "2K"],
    defaultRatio: "1:1",
    defaultQuality: "1K",
    maxBatchSize: 4,
    costPerImage: 0.03,
    supportsNegativePrompt: true,
  },
  "midjourney-v6": {
    id: "midjourney-v6",
    name: "Midjourney V6",
    kieModelId: "midjourney-v6",
    supportedRatios: ["1:1", "4:3", "3:4", "16:9", "9:16"],
    supportedQualities: ["1K", "2K", "4K"],
    defaultRatio: "1:1",
    defaultQuality: "1K",
    maxBatchSize: 4,
    costPerImage: 0.08,
    supportsNegativePrompt: true,
  },
  "seedream-5": {
    id: "seedream-5",
    name: "Seedream 5.0",
    kieModelId: "seedream-5.0",
    supportedRatios: ["1:1", "4:3", "3:4", "16:9", "9:16"],
    supportedQualities: ["1K", "2K", "4K"],
    defaultRatio: "1:1",
    defaultQuality: "1K",
    maxBatchSize: 4,
    costPerImage: 0.04,
    supportsNegativePrompt: true,
  },
  "gpt-image-2": {
    id: "gpt-image-2",
    name: "GPT Image 2",
    kieModelId: "gpt-image-2",
    supportedRatios: ["1:1", "4:3", "3:4", "16:9", "9:16"],
    supportedQualities: ["1K", "2K", "4K"],
    defaultRatio: "1:1",
    defaultQuality: "1K",
    maxBatchSize: 4,
    costPerImage: 0.06,
    supportsNegativePrompt: false,
  },
  "higgsfield-soul-2": {
    id: "higgsfield-soul-2",
    name: "Higgsfield Soul 2",
    kieModelId: "higgsfield-soul-2",
    supportedRatios: ["1:1", "4:3", "3:4", "16:9", "9:16"],
    supportedQualities: ["1K", "2K"],
    defaultRatio: "1:1",
    defaultQuality: "1K",
    maxBatchSize: 4,
    costPerImage: 0.05,
    supportsNegativePrompt: false,
  },
  "flux-kontext": {
    id: "flux-kontext",
    name: "Flux Kontext",
    kieModelId: "flux-kontext",
    supportedRatios: ["1:1", "4:3", "3:4", "16:9", "9:16"],
    supportedQualities: ["1K", "2K", "4K"],
    defaultRatio: "1:1",
    defaultQuality: "1K",
    maxBatchSize: 4,
    costPerImage: 0.04,
    supportsNegativePrompt: false,
  },
};

export function getModel(modelId: string): ModelDef | undefined {
  return MODEL_REGISTRY[modelId];
}

export function getAllModels(): ModelDef[] {
  return Object.values(MODEL_REGISTRY);
}
