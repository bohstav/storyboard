import { getSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { generatedImages } from "@/lib/db/schema";
import { csrfGuard } from "@/lib/csrf";
import { eq } from "drizzle-orm";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const denied = csrfGuard(request);
  if (denied) return denied;

  const session = await getSession();
  if (!session.isLoggedIn || !session.userId) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const body = await request.json();
  const archived = body.archived !== false;

  const [updated] = await db
    .update(generatedImages)
    .set({ archivedAt: archived ? new Date() : null })
    .where(eq(generatedImages.id, id))
    .returning();

  if (!updated) {
    return Response.json({ error: "Image not found" }, { status: 404 });
  }

  return Response.json({ image: updated });
}
