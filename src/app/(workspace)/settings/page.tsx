"use client";

import { useState, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { Check, Eye, EyeOff, Loader2 } from "lucide-react";
import { apiFetch } from "@/lib/api-client";

interface SettingsData {
  hasKieApiKey: boolean;
  kieApiKeyMasked: string | null;
  preferences: Record<string, unknown>;
}

export default function SettingsPage() {
  const [settings, setSettings] = useState<SettingsData | null>(null);
  const [loading, setLoading] = useState(true);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [kieApiKey, setKieApiKey] = useState("");
  const [showApiKey, setShowApiKey] = useState(false);
  const [apiKeySaving, setApiKeySaving] = useState(false);
  const [apiKeyMessage, setApiKeyMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    fetch("/api/settings")
      .then((r) => r.json())
      .then((data) => {
        setSettings(data.settings);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const handlePasswordChange = useCallback(async () => {
    if (newPassword !== confirmPassword) {
      setPasswordMessage({ type: "error", text: "Passwords do not match" });
      return;
    }
    if (newPassword.length < 8) {
      setPasswordMessage({
        type: "error",
        text: "Password must be at least 8 characters",
      });
      return;
    }

    setPasswordSaving(true);
    setPasswordMessage(null);

    try {
      const res = await apiFetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });

      if (res.ok) {
        setPasswordMessage({
          type: "success",
          text: "Password changed successfully",
        });
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
      } else {
        const data = await res.json();
        setPasswordMessage({
          type: "error",
          text: data.error || "Failed to change password",
        });
      }
    } finally {
      setPasswordSaving(false);
    }
  }, [currentPassword, newPassword, confirmPassword]);

  const handleApiKeySave = useCallback(async () => {
    setApiKeySaving(true);
    setApiKeyMessage(null);

    try {
      const res = await apiFetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kieApiKey: kieApiKey || null }),
      });

      if (res.ok) {
        setApiKeyMessage({ type: "success", text: "API key saved" });
        setSettings((prev) =>
          prev
            ? {
                ...prev,
                hasKieApiKey: Boolean(kieApiKey),
                kieApiKeyMasked: kieApiKey
                  ? `${kieApiKey.slice(0, 6)}...${kieApiKey.slice(-4)}`
                  : null,
              }
            : prev
        );
        setKieApiKey("");
      } else {
        const data = await res.json();
        setApiKeyMessage({
          type: "error",
          text: data.error || "Failed to save API key",
        });
      }
    } finally {
      setApiKeySaving(false);
    }
  }, [kieApiKey]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="text-muted-foreground mt-1">
          Manage your account and API configuration.
        </p>
      </div>

      {/* Password Change */}
      <Card className="p-6 space-y-4">
        <div>
          <h2 className="text-lg font-medium">Change Password</h2>
          <p className="text-sm text-muted-foreground">
            Update your master password for accessing Storyboard.
          </p>
        </div>
        <Separator />
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="current-password">Current Password</Label>
            <div className="relative">
              <Input
                id="current-password"
                type={showPasswords ? "text" : "password"}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Enter current password"
              />
              <button
                type="button"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                onClick={() => setShowPasswords(!showPasswords)}
              >
                {showPasswords ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="new-password">New Password</Label>
            <Input
              id="new-password"
              type={showPasswords ? "text" : "password"}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Enter new password (min. 8 characters)"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="confirm-password">Confirm New Password</Label>
            <Input
              id="confirm-password"
              type={showPasswords ? "text" : "password"}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Confirm new password"
            />
          </div>
          {passwordMessage && (
            <p
              className={`text-sm ${passwordMessage.type === "error" ? "text-destructive" : "text-green-600"}`}
            >
              {passwordMessage.text}
            </p>
          )}
          <Button
            onClick={handlePasswordChange}
            disabled={
              !currentPassword || !newPassword || !confirmPassword || passwordSaving
            }
          >
            {passwordSaving ? (
              <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
            ) : (
              <Check className="w-4 h-4 mr-1.5" />
            )}
            Change Password
          </Button>
        </div>
      </Card>

      {/* API Key Management */}
      <Card className="p-6 space-y-4">
        <div>
          <h2 className="text-lg font-medium">API Keys</h2>
          <p className="text-sm text-muted-foreground">
            Manage your Kie.ai API key for image generation.
          </p>
        </div>
        <Separator />
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium">Kie.ai API Key</span>
            {settings?.hasKieApiKey ? (
              <Badge variant="secondary" className="text-xs">
                <Check className="w-3 h-3 mr-1" />
                Configured
              </Badge>
            ) : (
              <Badge variant="outline" className="text-xs">
                Not set
              </Badge>
            )}
          </div>
          {settings?.kieApiKeyMasked && (
            <p className="text-sm text-muted-foreground font-mono">
              Current: {settings.kieApiKeyMasked}
            </p>
          )}
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Input
                type={showApiKey ? "text" : "password"}
                value={kieApiKey}
                onChange={(e) => setKieApiKey(e.target.value)}
                placeholder="Enter new API key..."
              />
              <button
                type="button"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                onClick={() => setShowApiKey(!showApiKey)}
              >
                {showApiKey ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
            <Button
              onClick={handleApiKeySave}
              disabled={!kieApiKey || apiKeySaving}
            >
              {apiKeySaving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                "Save"
              )}
            </Button>
          </div>
          {apiKeyMessage && (
            <p
              className={`text-sm ${apiKeyMessage.type === "error" ? "text-destructive" : "text-green-600"}`}
            >
              {apiKeyMessage.text}
            </p>
          )}
        </div>
      </Card>

      {/* Preferences */}
      <Card className="p-6 space-y-4">
        <div>
          <h2 className="text-lg font-medium">Preferences</h2>
          <p className="text-sm text-muted-foreground">
            Customize your workspace behavior.
          </p>
        </div>
        <Separator />
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium">Default Model</p>
              <p className="text-xs text-muted-foreground">
                Model used by default for new generations
              </p>
            </div>
            <select
              className="appearance-none bg-secondary text-secondary-foreground text-sm rounded-lg px-3 py-1.5 cursor-pointer"
              defaultValue={(settings?.preferences as any)?.defaultModel || "nano-banana-2"}
              onChange={async (e) => {
                await fetch("/api/settings", {
                  method: "PATCH",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    preferences: {
                      ...((settings?.preferences as Record<string, unknown>) || {}),
                      defaultModel: e.target.value,
                    },
                  }),
                });
              }}
            >
              <option value="nano-banana-2">Nano Banana 2</option>
              <option value="flux-schnell">FLUX Schnell</option>
              <option value="flux-dev">FLUX Dev</option>
              <option value="stable-diffusion-xl">Stable Diffusion XL</option>
              <option value="midjourney-v6">Midjourney V6</option>
              <option value="seedream-5">Seedream 5.0</option>
              <option value="gpt-image-2">GPT Image 2</option>
              <option value="higgsfield-soul-2">Higgsfield Soul 2</option>
              <option value="flux-kontext">Flux Kontext</option>
            </select>
          </div>
          <Separator />
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium">Default Batch Size</p>
              <p className="text-xs text-muted-foreground">
                Number of images generated per request
              </p>
            </div>
            <select
              className="appearance-none bg-secondary text-secondary-foreground text-sm rounded-lg px-3 py-1.5 cursor-pointer"
              defaultValue={String((settings?.preferences as any)?.defaultBatchSize || 4)}
              onChange={async (e) => {
                await fetch("/api/settings", {
                  method: "PATCH",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    preferences: {
                      ...((settings?.preferences as Record<string, unknown>) || {}),
                      defaultBatchSize: parseInt(e.target.value),
                    },
                  }),
                });
              }}
            >
              <option value="1">1</option>
              <option value="2">2</option>
              <option value="3">3</option>
              <option value="4">4</option>
            </select>
          </div>
        </div>
      </Card>
    </div>
  );
}
