import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/session";
import { UsersManager } from "@/components/users-manager";

export const dynamic = "force-dynamic";

export default async function UsersPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "admin") redirect("/");
  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-semibold text-slate-900">Users</h2>
        <p className="text-sm text-slate-500">
          Manage who can access the warehouse console and their roles.
        </p>
      </div>
      <UsersManager currentUserId={user.id} />
    </div>
  );
}
