import argon2 from "argon2";
import { getSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { rateLimit } from "@/lib/rate-limit";

const MAX_PASSWORD_LENGTH = 256;

export async function POST(request: Request) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const { allowed, retryAfterMs } = rateLimit(`login:${ip}`, 5, 60_000);
  if (!allowed) {
    return Response.json(
      { error: "Too many login attempts, try again later" },
      { status: 429, headers: { "Retry-After": String(Math.ceil(retryAfterMs / 1000)) } }
    );
  }

  const body = await request.json();
  const { password } = body;

  if (!password || typeof password !== "string") {
    return Response.json({ error: "Password is required" }, { status: 400 });
  }

  if (password.length > MAX_PASSWORD_LENGTH) {
    return Response.json({ error: "Password too long" }, { status: 400 });
  }

  const [user] = await db.select().from(users).limit(1);

  if (!user) {
    return Response.json({ error: "No user configured" }, { status: 500 });
  }

  const valid = await argon2.verify(user.passwordHash, password);
  if (!valid) {
    return Response.json({ error: "Invalid password" }, { status: 401 });
  }

  const session = await getSession();
  session.isLoggedIn = true;
  session.userId = user.id;
  await session.save();

  return Response.json({ ok: true });
}
