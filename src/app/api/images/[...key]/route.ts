import { getSession } from "@/lib/auth";
import { s3, BUCKET_NAME } from "@/lib/minio";
import { GetObjectCommand } from "@aws-sdk/client-s3";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ key: string[] }> }
) {
  const session = await getSession();
  if (!session.isLoggedIn) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { key } = await params;
  const storageKey = key.join("/");

  try {
    const result = await s3.send(
      new GetObjectCommand({ Bucket: BUCKET_NAME, Key: storageKey })
    );

    if (!result.Body) {
      return Response.json({ error: "Empty body" }, { status: 404 });
    }

    const bytes = await result.Body.transformToByteArray();
    const buffer = Buffer.from(bytes);

    const contentType =
      result.ContentType || guessContentType(storageKey);

    return new Response(buffer, {
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=31536000, immutable",
        "Content-Length": String(buffer.length),
      },
    });
  } catch (err: unknown) {
    const code = (err as { name?: string }).name;
    if (code === "NoSuchKey" || code === "NotFound") {
      return Response.json({ error: "Image not found" }, { status: 404 });
    }
    throw err;
  }
}

function guessContentType(key: string): string {
  if (key.endsWith(".png")) return "image/png";
  if (key.endsWith(".jpg") || key.endsWith(".jpeg")) return "image/jpeg";
  if (key.endsWith(".webp")) return "image/webp";
  return "application/octet-stream";
}
