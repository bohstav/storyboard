import { getSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { projects, generations, generatedImages } from "@/lib/db/schema";
import { eq, desc, and } from "drizzle-orm";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const session = await getSession();
  if (!session.isLoggedIn || !session.userId) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { slug } = await params;

  const [project] = await db
    .select()
    .from(projects)
    .where(
      and(eq(projects.slug, slug), eq(projects.userId, session.userId))
    )
    .limit(1);

  if (!project) {
    return Response.json({ error: "Project not found" }, { status: 404 });
  }

  const gens = await db.query.generations.findMany({
    where: eq(generations.projectId, project.id),
    orderBy: [desc(generations.createdAt)],
    with: {
      images: {
        orderBy: [generatedImages.sequenceIndex],
      },
    },
  });

  return Response.json({ projectId: project.id, generations: gens });
}
