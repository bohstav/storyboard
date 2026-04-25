"use client";

import { useState, useRef, useCallback, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Send,
  ChevronDown,
  ChevronUp,
  ImagePlus,
  X,
  Minus,
  Plus,
} from "lucide-react";
import type { ModelDef } from "@/lib/models";

interface PromptBarProps {
  models: ModelDef[];
  projectId: string;
  onSubmit: (data: PromptSubmitData) => void;
  isSubmitting: boolean;
}

export interface PromptSubmitData {
  projectId: string;
  prompt: string;
  negativePrompt?: string;
  modelId: string;
  aspectRatio: string;
  quality: string;
  batchSize: number;
  seed?: number;
  referenceImage?: File;
}

export function PromptBar({
  models,
  projectId,
  onSubmit,
  isSubmitting,
}: PromptBarProps) {
  const [prompt, setPrompt] = useState("");
  const [negativePrompt, setNegativePrompt] = useState("");
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [selectedModelId, setSelectedModelId] = useState(
    models[0]?.id || "nano-banana-2"
  );
  const [aspectRatio, setAspectRatio] = useState(
    models[0]?.defaultRatio || "1:1"
  );
  const [quality, setQuality] = useState(
    models[0]?.defaultQuality || "1K"
  );
  const [batchSize, setBatchSize] = useState(4);
  const [seed, setSeed] = useState("");
  const [referenceImage, setReferenceImage] = useState<File | null>(null);
  const [referencePreview, setReferencePreview] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const selectedModel = models.find((m) => m.id === selectedModelId) || models[0];

  const handleModelChange = useCallback(
    (modelId: string) => {
      setSelectedModelId(modelId);
      const model = models.find((m) => m.id === modelId);
      if (model) {
        if (!model.supportedRatios.includes(aspectRatio)) {
          setAspectRatio(model.defaultRatio);
        }
        if (!model.supportedQualities.includes(quality)) {
          setQuality(model.defaultQuality);
        }
        if (batchSize > model.maxBatchSize) {
          setBatchSize(model.maxBatchSize);
        }
      }
    },
    [models, aspectRatio, quality, batchSize]
  );

  const handleFileChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) {
        setReferenceImage(file);
        const url = URL.createObjectURL(file);
        setReferencePreview(url);
      }
    },
    []
  );

  const removeReferenceImage = useCallback(() => {
    setReferenceImage(null);
    if (referencePreview) URL.revokeObjectURL(referencePreview);
    setReferencePreview(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }, [referencePreview]);

  const handleSubmit = useCallback(
    (e: FormEvent) => {
      e.preventDefault();
      if (!prompt.trim() || isSubmitting) return;

      onSubmit({
        projectId,
        prompt: prompt.trim(),
        negativePrompt: negativePrompt.trim() || undefined,
        modelId: selectedModelId,
        aspectRatio,
        quality,
        batchSize,
        seed: seed ? parseInt(seed, 10) : undefined,
        referenceImage: referenceImage || undefined,
      });
    },
    [
      prompt,
      negativePrompt,
      selectedModelId,
      aspectRatio,
      quality,
      batchSize,
      seed,
      referenceImage,
      projectId,
      isSubmitting,
      onSubmit,
    ]
  );

  const estimatedCost = selectedModel
    ? (selectedModel.costPerImage * batchSize).toFixed(2)
    : "0.00";

  return (
    <form
      onSubmit={handleSubmit}
      className="border rounded-xl bg-card shadow-sm"
    >
      <div className="p-4 space-y-3">
        {/* Reference image preview */}
        {referencePreview && (
          <div className="flex items-start gap-2">
            <div className="relative w-16 h-16 rounded-lg overflow-hidden border">
              <img
                src={referencePreview}
                alt="Reference"
                className="w-full h-full object-cover"
              />
              <button
                type="button"
                onClick={removeReferenceImage}
                className="absolute -top-1 -right-1 bg-destructive text-primary-foreground rounded-full w-5 h-5 flex items-center justify-center"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
            <span className="text-xs text-muted-foreground mt-1">
              Reference image attached
            </span>
          </div>
        )}

        {/* Main prompt input */}
        <Textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Describe what you want to generate..."
          className="min-h-[80px] resize-none border-0 p-0 focus-visible:ring-0 text-base"
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
              handleSubmit(e);
            }
          }}
        />

        {/* Controls row */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Model selector */}
          <div className="relative">
            <select
              value={selectedModelId}
              onChange={(e) => handleModelChange(e.target.value)}
              className="appearance-none bg-secondary text-secondary-foreground text-sm rounded-lg px-3 py-1.5 pr-8 cursor-pointer hover:bg-secondary/80 transition-colors"
            >
              {models.map((model) => (
                <option key={model.id} value={model.id}>
                  {model.name}
                </option>
              ))}
            </select>
            <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 pointer-events-none text-muted-foreground" />
          </div>

          {/* Ratio picker */}
          <div className="flex items-center gap-1">
            {selectedModel?.supportedRatios.map((ratio) => (
              <button
                key={ratio}
                type="button"
                onClick={() => setAspectRatio(ratio)}
                className={`text-xs px-2 py-1 rounded-md transition-colors ${
                  aspectRatio === ratio
                    ? "bg-primary text-primary-foreground"
                    : "bg-secondary text-secondary-foreground hover:bg-secondary/80"
                }`}
              >
                {ratio}
              </button>
            ))}
          </div>

          {/* Quality control */}
          <div className="flex items-center gap-1">
            {selectedModel?.supportedQualities.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => setQuality(q)}
                className={`text-xs px-2 py-1 rounded-md transition-colors ${
                  quality === q
                    ? "bg-primary text-primary-foreground"
                    : "bg-secondary text-secondary-foreground hover:bg-secondary/80"
                }`}
              >
                {q}
              </button>
            ))}
          </div>

          {/* Quantity control */}
          <div className="flex items-center gap-1 bg-secondary rounded-lg">
            <button
              type="button"
              onClick={() => setBatchSize(Math.max(1, batchSize - 1))}
              className="p-1.5 hover:bg-secondary/80 rounded-l-lg transition-colors"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span className="text-sm px-2 min-w-[2rem] text-center tabular-nums">
              {batchSize}
            </span>
            <button
              type="button"
              onClick={() =>
                setBatchSize(
                  Math.min(selectedModel?.maxBatchSize || 4, batchSize + 1)
                )
              }
              className="p-1.5 hover:bg-secondary/80 rounded-r-lg transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Reference image attach */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />
          <Button
            type="button"
            variant="secondary"
            size="xs"
            onClick={() => fileInputRef.current?.click()}
          >
            <ImagePlus className="w-3.5 h-3.5 mr-1" />
            Ref
          </Button>

          {/* Advanced toggle */}
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={() => setShowAdvanced(!showAdvanced)}
          >
            {showAdvanced ? (
              <ChevronUp className="w-3.5 h-3.5 mr-1" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 mr-1" />
            )}
            More
          </Button>

          <div className="flex-1" />

          {/* Cost estimate */}
          <span className="text-xs text-muted-foreground tabular-nums">
            ~${estimatedCost}
          </span>

          {/* Submit button */}
          <Button
            type="submit"
            size="sm"
            disabled={!prompt.trim() || isSubmitting}
          >
            {isSubmitting ? (
              <span className="flex items-center gap-1.5">
                <span className="w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                Generating...
              </span>
            ) : (
              <span className="flex items-center gap-1.5">
                <Send className="w-3.5 h-3.5" />
                Generate
              </span>
            )}
          </Button>
        </div>

        {/* Advanced options */}
        {showAdvanced && (
          <div className="flex items-center gap-3 pt-2 border-t">
            {selectedModel?.supportsNegativePrompt && (
              <div className="flex-1">
                <Input
                  value={negativePrompt}
                  onChange={(e) => setNegativePrompt(e.target.value)}
                  placeholder="Negative prompt (things to avoid)..."
                  className="text-sm h-8"
                />
              </div>
            )}
            <div className="w-32">
              <Input
                value={seed}
                onChange={(e) =>
                  setSeed(e.target.value.replace(/[^0-9]/g, ""))
                }
                placeholder="Seed"
                className="text-sm h-8"
              />
            </div>
          </div>
        )}
      </div>
    </form>
  );
}
