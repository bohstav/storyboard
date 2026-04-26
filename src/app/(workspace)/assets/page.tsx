"use client";

import { useState, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Image as ImageIcon,
  Type,
  User,
  Paintbrush,
  Plus,
  Loader2,
  Palette,
} from "lucide-react";
import type { Asset } from "@/lib/types";
import { apiFetch } from "@/lib/api-client";

const KIND_CONFIG = {
  reference_image: {
    label: "Reference Images",
    icon: ImageIcon,
    description: "Visual references for generation",
  },
  prompt_fragment: {
    label: "Prompt Fragments",
    icon: Type,
    description: "Reusable prompt snippets",
  },
  character: {
    label: "Characters",
    icon: User,
    description: "Character descriptions and references",
  },
  style_ref: {
    label: "Style References",
    icon: Paintbrush,
    description: "Style guides and visual language",
  },
} as const;

type AssetKind = keyof typeof KIND_CONFIG;

export default function AssetsPage() {
  const [assets, setAssets] = useState<Asset[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeKind, setActiveKind] = useState<AssetKind | "all">("all");
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [createKind, setCreateKind] = useState<AssetKind>("prompt_fragment");
  const [createName, setCreateName] = useState("");
  const [createContent, setCreateContent] = useState("");
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    setLoading(true);
    const params = activeKind !== "all" ? `?kind=${activeKind}` : "";
    fetch(`/api/assets${params}`)
      .then((r) => r.json())
      .then((data) => {
        setAssets(data.assets || []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [activeKind]);

  const handleCreate = useCallback(async () => {
    if (!createName.trim() || !createContent.trim() || creating) return;
    setCreating(true);

    try {
      const res = await apiFetch("/api/assets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: createKind,
          name: createName.trim(),
          content: createContent.trim(),
        }),
      });

      if (res.ok) {
        const { asset } = await res.json();
        setAssets((prev) => [asset, ...prev]);
        setShowCreateDialog(false);
        setCreateName("");
        setCreateContent("");
      }
    } finally {
      setCreating(false);
    }
  }, [createKind, createName, createContent, creating]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Brand Assets
          </h1>
          <p className="text-muted-foreground mt-1">
            Organize your reference images, prompt fragments, characters, and
            style guides.
          </p>
        </div>
        <Button onClick={() => setShowCreateDialog(true)}>
          <Plus className="w-4 h-4 mr-1.5" />
          Add Asset
        </Button>
      </div>

      {/* Kind filter tabs */}
      <div className="flex items-center gap-2 flex-wrap">
        <button
          onClick={() => setActiveKind("all")}
          className={`text-sm px-3 py-1.5 rounded-lg transition-colors ${
            activeKind === "all"
              ? "bg-primary text-primary-foreground"
              : "bg-secondary text-secondary-foreground hover:bg-secondary/80"
          }`}
        >
          All
        </button>
        {(Object.keys(KIND_CONFIG) as AssetKind[]).map((kind) => {
          const config = KIND_CONFIG[kind];
          const Icon = config.icon;
          return (
            <button
              key={kind}
              onClick={() => setActiveKind(kind)}
              className={`text-sm px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 ${
                activeKind === kind
                  ? "bg-primary text-primary-foreground"
                  : "bg-secondary text-secondary-foreground hover:bg-secondary/80"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {config.label}
            </button>
          );
        })}
      </div>

      {/* Assets grid */}
      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
        </div>
      ) : assets.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <div className="w-16 h-16 rounded-2xl bg-muted flex items-center justify-center mb-4">
            <Palette className="w-8 h-8 text-muted-foreground" />
          </div>
          <h3 className="text-lg font-medium">No assets yet</h3>
          <p className="text-sm text-muted-foreground mt-1 max-w-sm">
            {activeKind === "all"
              ? "Create your first brand asset to build a reusable library for your generations."
              : `No ${KIND_CONFIG[activeKind].label.toLowerCase()} found. Add one to get started.`}
          </p>
          <Button
            className="mt-4"
            onClick={() => {
              if (activeKind !== "all") setCreateKind(activeKind);
              setShowCreateDialog(true);
            }}
          >
            <Plus className="w-4 h-4 mr-1.5" />
            Create Asset
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {assets.map((asset) => {
            const config = KIND_CONFIG[asset.kind];
            const Icon = config.icon;

            return (
              <Card
                key={asset.id}
                className="p-4 space-y-2 hover:shadow-md transition-shadow"
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center">
                      <Icon className="w-4 h-4 text-muted-foreground" />
                    </div>
                    <div>
                      <p className="text-sm font-medium">{asset.name}</p>
                      <Badge variant="outline" className="text-[10px]">
                        {config.label}
                      </Badge>
                    </div>
                  </div>
                </div>
                <p className="text-sm text-muted-foreground line-clamp-3">
                  {asset.content}
                </p>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] text-muted-foreground">
                    {new Date(asset.createdAt).toLocaleDateString()}
                  </span>
                  {asset.tags.length > 0 && (
                    <div className="flex gap-1">
                      {asset.tags.slice(0, 3).map((tag, i) => (
                        <Badge
                          key={i}
                          variant="secondary"
                          className="text-[10px]"
                        >
                          {tag}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create Asset Dialog */}
      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Asset</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>Type</Label>
              <div className="flex gap-2 flex-wrap">
                {(Object.keys(KIND_CONFIG) as AssetKind[]).map((kind) => {
                  const config = KIND_CONFIG[kind];
                  const Icon = config.icon;
                  return (
                    <button
                      key={kind}
                      onClick={() => setCreateKind(kind)}
                      className={`text-sm px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 ${
                        createKind === kind
                          ? "bg-primary text-primary-foreground"
                          : "bg-secondary text-secondary-foreground hover:bg-secondary/80"
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      {config.label}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="asset-name">Name</Label>
              <Input
                id="asset-name"
                value={createName}
                onChange={(e) => setCreateName(e.target.value)}
                placeholder="Asset name..."
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="asset-content">Content</Label>
              <Textarea
                id="asset-content"
                value={createContent}
                onChange={(e) => setCreateContent(e.target.value)}
                placeholder={
                  createKind === "prompt_fragment"
                    ? "A cinematic shot of..."
                    : createKind === "character"
                      ? "A tall woman with red hair, wearing..."
                      : createKind === "style_ref"
                        ? "Photorealistic, 8K, dramatic lighting..."
                        : "Enter content or URL..."
                }
                className="min-h-[120px]"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => setShowCreateDialog(false)}
              >
                Cancel
              </Button>
              <Button
                onClick={handleCreate}
                disabled={
                  !createName.trim() || !createContent.trim() || creating
                }
              >
                {creating ? (
                  <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
                ) : (
                  <Plus className="w-4 h-4 mr-1.5" />
                )}
                Create
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
