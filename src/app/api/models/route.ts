import { getSession } from "@/lib/auth";
import { getAllModels } from "@/lib/models";

export async function GET() {
  const session = await getSession();
  if (!session.isLoggedIn) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  return Response.json({ models: getAllModels() });
}
