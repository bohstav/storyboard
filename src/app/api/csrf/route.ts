import { generateCsrfToken, csrfCookieHeader } from "@/lib/csrf";

export async function GET() {
  const token = generateCsrfToken();
  const isProd = process.env.NODE_ENV === "production";

  return Response.json(
    { csrfToken: token },
    {
      headers: {
        "Set-Cookie": csrfCookieHeader(token, isProd),
      },
    }
  );
}
