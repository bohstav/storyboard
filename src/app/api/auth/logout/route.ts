import { getSession } from "@/lib/auth";
import { csrfGuard } from "@/lib/csrf";

export async function POST(request: Request) {
  const denied = csrfGuard(request);
  if (denied) return denied;

  const session = await getSession();
  session.destroy();
  return Response.json({ ok: true });
}
