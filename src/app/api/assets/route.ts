import { getSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { assets } from "@/lib/db/schema";
import { csrfGuard } from "@/lib/csrf";
import { eq, and, isNull, desc } from "drizzle-orm";

export async function GET(request: Request) {
  const session = await getSession();
  if (!session.isLoggedIn || !session.userId) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const url = new URL(request.url);
  const kind = url.searchParams.get("kind");
  const projectId = url.searchParams.get("projectId");

  const conditions = [
    eq(assets.userId, session.userId),
    isNull(assets.archivedAt),
  ];

  if (kind) {
    conditions.push(eq(assets.kind, kind as any));
  }
  if (projectId) {
    conditions.push(eq(assets.projectId, projectId));
  }

  const rows = await db
    .select()
    .from(assets)
    .where(and(...conditions))
    .orderBy(desc(assets.createdAt));

  return Response.json({ assets: rows });
}

export async function POST(request: Request) {
  const denied = csrfGuard(request);
  if (denied) return denied;

  const session = await getSession();
  if (!session.isLoggedIn || !session.userId) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const { kind, name, content, projectId, tags } = body;

  if (!kind || !name || !content) {
    return Response.json(
      { error: "kind, name, and content are required" },
      { status: 400 }
    );
  }

  const validKinds = [
    "reference_image",
    "prompt_fragment",
    "character",
    "style_ref",
  ];
  if (!validKinds.includes(kind)) {
    return Response.json({ error: "Invalid kind" }, { status: 400 });
  }

  const [asset] = await db
    .insert(assets)
    .values({
      userId: session.userId,
      kind,
      name: name.trim(),
      content,
      projectId: projectId || null,
      tags: tags || [],
    })
    .returning();

  return Response.json({ asset }, { status: 201 });
}
