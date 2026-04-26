"use client";

let cachedToken: string | null = null;

function getCsrfCookie(): string | null {
  const match = document.cookie.match(/(?:^|;\s*)csrf-token=([^;]+)/);
  return match?.[1] ?? null;
}

async function ensureCsrfToken(): Promise<string> {
  const existing = getCsrfCookie();
  if (existing) {
    cachedToken = existing;
    return existing;
  }

  if (cachedToken) return cachedToken;

  const res = await fetch("/api/csrf");
  const data = await res.json();
  cachedToken = data.csrfToken;
  return cachedToken!;
}

export async function apiFetch(
  url: string,
  init?: RequestInit
): Promise<Response> {
  const method = (init?.method || "GET").toUpperCase();

  if (method === "GET" || method === "HEAD") {
    return fetch(url, init);
  }

  const token = await ensureCsrfToken();
  const headers = new Headers(init?.headers);
  headers.set("x-csrf-token", token);

  return fetch(url, { ...init, headers });
}
