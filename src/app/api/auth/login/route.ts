import argon2 from "argon2";
import { getSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";

export async function POST(request: Request) {
  const body = await request.json();
  const { password } = body;

  if (!password || typeof password !== "string") {
    return Response.json({ error: "Password is required" }, { status: 400 });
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
