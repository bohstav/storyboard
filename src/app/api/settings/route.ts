import { getSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { csrfGuard } from "@/lib/csrf";
import { eq } from "drizzle-orm";
import argon2 from "argon2";

export async function GET() {
  const session = await getSession();
  if (!session.isLoggedIn || !session.userId) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [user] = await db
    .select({
      id: users.id,
      kieApiKey: users.kieApiKey,
      settingsJson: users.settingsJson,
    })
    .from(users)
    .where(eq(users.id, session.userId));

  if (!user) {
    return Response.json({ error: "User not found" }, { status: 404 });
  }

  return Response.json({
    settings: {
      hasKieApiKey: Boolean(user.kieApiKey),
      kieApiKeyMasked: user.kieApiKey
        ? `${user.kieApiKey.slice(0, 6)}...${user.kieApiKey.slice(-4)}`
        : null,
      preferences: user.settingsJson || {},
    },
  });
}

export async function PATCH(request: Request) {
  const denied = csrfGuard(request);
  if (denied) return denied;

  const session = await getSession();
  if (!session.isLoggedIn || !session.userId) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const updates: Record<string, unknown> = {};

  if (body.currentPassword && body.newPassword) {
    const [user] = await db
      .select({ passwordHash: users.passwordHash })
      .from(users)
      .where(eq(users.id, session.userId));

    if (!user) {
      return Response.json({ error: "User not found" }, { status: 404 });
    }

    const valid = await argon2.verify(user.passwordHash, body.currentPassword);
    if (!valid) {
      return Response.json(
        { error: "Current password is incorrect" },
        { status: 400 }
      );
    }

    if (body.newPassword.length < 8) {
      return Response.json(
        { error: "New password must be at least 8 characters" },
        { status: 400 }
      );
    }

    updates.passwordHash = await argon2.hash(body.newPassword);
  }

  if (body.kieApiKey !== undefined) {
    updates.kieApiKey = body.kieApiKey || null;
  }

  if (body.preferences !== undefined) {
    updates.settingsJson = body.preferences;
  }

  if (Object.keys(updates).length === 0) {
    return Response.json({ error: "No updates provided" }, { status: 400 });
  }

  await db.update(users).set(updates).where(eq(users.id, session.userId));

  return Response.json({ ok: true });
}
