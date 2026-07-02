import { ResourceTable } from "@/components/resource-table";
import { getClientConfig } from "@/lib/resources";

export const dynamic = "force-dynamic";

export default function CategoriesPage() {
  const config = getClientConfig("categories");
  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-semibold text-slate-900">Categories</h2>
        <p className="text-sm text-slate-500">
          Group products into categories to keep your catalog organized.
        </p>
      </div>
      <ResourceTable resource="categories" config={config} />
    </div>
  );
}
