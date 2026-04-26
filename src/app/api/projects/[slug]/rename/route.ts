import { getSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { projects } from "@/lib/db/schema";
import { csrfGuard } from "@/lib/csrf";
import { eq, and } from "drizzle-orm";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const denied = csrfGuard(request);
  if (denied) return denied;

  const session = await getSession();
  if (!session.isLoggedIn || !session.userId) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { slug } = await params;
  const body = await request.json();
  const { name } = body;

  if (!name || typeof name !== "string" || name.trim().length === 0) {
    return Response.json({ error: "name is required" }, { status: 400 });
  }

  const newSlug = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  const [updated] = await db
    .update(projects)
    .set({
      name: name.trim(),
      slug: newSlug,
      updatedAt: new Date(),
    })
    .where(
      and(eq(projects.slug, slug), eq(projects.userId, session.userId))
    )
    .returning();

  if (!updated) {
    return Response.json({ error: "Project not found" }, { status: 404 });
  }

  return Response.json({ project: updated });
}
