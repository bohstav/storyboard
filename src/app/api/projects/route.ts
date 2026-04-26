import { getSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { projects } from "@/lib/db/schema";
import { csrfGuard } from "@/lib/csrf";
import { eq, isNull, desc } from "drizzle-orm";

export async function GET() {
  const session = await getSession();
  if (!session.isLoggedIn || !session.userId) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rows = await db
    .select()
    .from(projects)
    .where(
      eq(projects.userId, session.userId),
    )
    .orderBy(desc(projects.updatedAt));

  const active = rows.filter((r) => !r.archivedAt);

  return Response.json({ projects: active });
}

export async function POST(request: Request) {
  const denied = csrfGuard(request);
  if (denied) return denied;

  const session = await getSession();
  if (!session.isLoggedIn || !session.userId) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const { name } = body;

  if (!name || typeof name !== "string" || name.trim().length === 0) {
    return Response.json({ error: "name is required" }, { status: 400 });
  }

  if (name.trim().length > 200) {
    return Response.json({ error: "name too long (max 200 chars)" }, { status: 400 });
  }

  const slug = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  const [project] = await db
    .insert(projects)
    .values({
      userId: session.userId,
      name: name.trim(),
      slug,
    })
    .returning();

  return Response.json({ project }, { status: 201 });
}
