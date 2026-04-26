"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import {
  FolderPlus,
  Sparkles,
  Image as ImageIcon,
  Palette,
  ArrowRight,
  Keyboard,
} from "lucide-react";
import { apiFetch } from "@/lib/api-client";

export default function WorkspacePage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [creating, setCreating] = useState(false);
  const [hasProjects, setHasProjects] = useState<boolean | null>(null);

  useEffect(() => {
    fetch("/api/projects")
      .then((r) => r.json())
      .then((data) => setHasProjects((data.projects || []).length > 0))
      .catch(() => setHasProjects(false));
  }, []);

  const handleCreate = useCallback(async () => {
    if (!name.trim() || creating) return;
    setCreating(true);

    try {
      const res = await apiFetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim() }),
      });

      if (res.ok) {
        const { project } = await res.json();
        router.push(`/projects/${project.slug}`);
      }
    } finally {
      setCreating(false);
    }
  }, [name, creating, router]);

  if (hasProjects === null) return null;

  if (!hasProjects) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <div className="max-w-lg w-full space-y-8">
          {/* Welcome header */}
          <div className="text-center space-y-3">
            <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center mx-auto">
              <Sparkles className="w-10 h-10 text-primary" />
            </div>
            <h1 className="text-3xl font-bold tracking-tight">
              Welcome to Storyboard
            </h1>
            <p className="text-muted-foreground max-w-sm mx-auto">
              Your AI-powered image generation workspace. Create a project to
              start turning prompts into visuals.
            </p>
          </div>

          {/* Create project form */}
          <Card className="p-6 space-y-4">
            <div className="space-y-1">
              <h2 className="text-lg font-medium">Create your first project</h2>
              <p className="text-sm text-muted-foreground">
                Projects organize your generations. Name it after a campaign,
                brand, or concept.
              </p>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleCreate();
              }}
              className="flex gap-2"
            >
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Summer Campaign, Product Shots..."
                className="flex-1"
                autoFocus
              />
              <Button type="submit" disabled={!name.trim() || creating}>
                {creating ? "Creating..." : "Create"}
                {!creating && <ArrowRight className="w-4 h-4 ml-1.5" />}
              </Button>
            </form>
          </Card>

          {/* Quick feature overview */}
          <div className="grid grid-cols-3 gap-4">
            <div className="text-center space-y-2">
              <div className="w-10 h-10 rounded-xl bg-muted flex items-center justify-center mx-auto">
                <ImageIcon className="w-5 h-5 text-muted-foreground" />
              </div>
              <p className="text-xs text-muted-foreground">
                9 AI models for diverse visual styles
              </p>
            </div>
            <div className="text-center space-y-2">
              <div className="w-10 h-10 rounded-xl bg-muted flex items-center justify-center mx-auto">
                <Palette className="w-5 h-5 text-muted-foreground" />
              </div>
              <p className="text-xs text-muted-foreground">
                Brand assets library for consistent output
              </p>
            </div>
            <div className="text-center space-y-2">
              <div className="w-10 h-10 rounded-xl bg-muted flex items-center justify-center mx-auto">
                <Keyboard className="w-5 h-5 text-muted-foreground" />
              </div>
              <p className="text-xs text-muted-foreground">
                Keyboard shortcuts for fast workflow
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-1 items-center justify-center">
      <div className="text-center space-y-4 max-w-sm">
        <div className="w-16 h-16 rounded-2xl bg-muted flex items-center justify-center mx-auto">
          <FolderPlus className="w-8 h-8 text-muted-foreground" />
        </div>
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">
            Create a new project
          </h1>
          <p className="text-muted-foreground">
            Or select an existing project from the sidebar.
          </p>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleCreate();
          }}
          className="flex gap-2"
        >
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Project name..."
            className="flex-1"
          />
          <Button type="submit" disabled={!name.trim() || creating}>
            {creating ? "Creating..." : "Create"}
          </Button>
        </form>
      </div>
    </div>
  );
}
