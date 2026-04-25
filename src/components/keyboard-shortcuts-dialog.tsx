"use client";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface ShortcutEntry {
  keys: string;
  description: string;
}

const SHORTCUTS: ShortcutEntry[] = [
  { keys: "/", description: "Focus prompt bar" },
  { keys: "Ctrl+Enter", description: "Submit generation" },
  { keys: "S", description: "Toggle selection mode" },
  { keys: "H", description: "Toggle history panel" },
  { keys: "Escape", description: "Close modal / Exit selection" },
  { keys: "G", description: "Go to gallery (scroll top)" },
  { keys: "N", description: "New project" },
  { keys: "?", description: "Show keyboard shortcuts" },
];

interface KeyboardShortcutsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function KeyboardShortcutsDialog({
  open,
  onOpenChange,
}: KeyboardShortcutsDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Keyboard Shortcuts</DialogTitle>
        </DialogHeader>
        <div className="space-y-1">
          {SHORTCUTS.map((shortcut) => (
            <div
              key={shortcut.keys}
              className="flex items-center justify-between py-2"
            >
              <span className="text-sm">{shortcut.description}</span>
              <div className="flex items-center gap-1">
                {shortcut.keys.split("+").map((key, i) => (
                  <kbd
                    key={i}
                    className="px-2 py-0.5 text-xs font-mono bg-muted border rounded-md"
                  >
                    {key}
                  </kbd>
                ))}
              </div>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
