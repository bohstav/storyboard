import { randomBytes } from "crypto";

const CSRF_COOKIE = "csrf-token";
const CSRF_HEADER = "x-csrf-token";
const TOKEN_LENGTH = 32;

export function generateCsrfToken(): string {
  return randomBytes(TOKEN_LENGTH).toString("hex");
}

export function csrfCookieHeader(token: string, isProduction: boolean): string {
  const parts = [
    `${CSRF_COOKIE}=${token}`,
    "Path=/",
    "SameSite=Lax",
    `Max-Age=${60 * 60 * 24}`,
  ];
  if (isProduction) parts.push("Secure");
  return parts.join("; ");
}

export function validateCsrf(request: Request): boolean {
  const headerToken = request.headers.get(CSRF_HEADER);
  if (!headerToken) return false;

  const cookieHeader = request.headers.get("cookie") || "";
  const match = cookieHeader.match(new RegExp(`(?:^|;\\s*)${CSRF_COOKIE}=([^;]+)`));
  const cookieToken = match?.[1];
  if (!cookieToken) return false;

  if (cookieToken.length < TOKEN_LENGTH * 2) return false;

  return cookieToken === headerToken;
}

export function csrfGuard(request: Request): Response | null {
  if (!validateCsrf(request)) {
    return Response.json({ error: "Invalid or missing CSRF token" }, { status: 403 });
  }
  return null;
}
