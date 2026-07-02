import { getCurrentUser } from "@/lib/session";
import { json } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return json({ user: null }, 401);
  return json({ user });
}
