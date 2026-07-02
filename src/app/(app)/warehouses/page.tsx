import { ResourceTable } from "@/components/resource-table";
import { getClientConfig } from "@/lib/resources";

export const dynamic = "force-dynamic";

export default function WarehousesPage() {
  const config = getClientConfig("warehouses");
  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-semibold text-slate-900">Warehouses</h2>
        <p className="text-sm text-slate-500">
          Physical facilities where stock is stored and tracked.
        </p>
      </div>
      <ResourceTable resource="warehouses" config={config} />
    </div>
  );
}
