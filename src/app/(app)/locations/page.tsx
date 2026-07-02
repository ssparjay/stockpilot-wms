import { ResourceTable } from "@/components/resource-table";
import { getClientConfig } from "@/lib/resources";

export const dynamic = "force-dynamic";

export default function LocationsPage() {
  const config = getClientConfig("locations");
  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-semibold text-slate-900">Locations</h2>
        <p className="text-sm text-slate-500">
          Bins, zones, and shelves within a warehouse for precise put-away.
        </p>
      </div>
      <ResourceTable resource="locations" config={config} />
    </div>
  );
}
