"use client";

import { useEffect, useRef, useCallback } from "react";
import type { GenerationEvent } from "@/lib/types";

export function useGenerationStream(
  generationId: string | null,
  onEvent: (event: GenerationEvent) => void
) {
  const onEventRef = useRef(onEvent);
  onEventRef.current = onEvent;

  useEffect(() => {
    if (!generationId) return;

    const controller = new AbortController();

    async function connect() {
      try {
        const res = await fetch(`/api/generations/${generationId}/stream`, {
          signal: controller.signal,
        });
        if (!res.ok || !res.body) return;

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() || "";

          for (const line of lines) {
            if (line.startsWith("data: ")) {
              try {
                const event = JSON.parse(line.slice(6)) as GenerationEvent;
                onEventRef.current(event);
              } catch {
                // skip malformed events
              }
            }
          }
        }
      } catch (err: unknown) {
        if ((err as Error).name !== "AbortError") {
          // connection lost, could retry
        }
      }
    }

    connect();

    return () => controller.abort();
  }, [generationId]);
}
