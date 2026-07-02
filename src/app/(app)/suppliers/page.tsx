import { ResourceTable } from "@/components/resource-table";
import { getClientConfig } from "@/lib/resources";

export const dynamic = "force-dynamic";

export default function SuppliersPage() {
  const config = getClientConfig("suppliers");
  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-semibold text-slate-900">Suppliers</h2>
        <p className="text-sm text-slate-500">
          Vendors you purchase stock from. Linked to inbound receipts.
        </p>
      </div>
      <ResourceTable resource="suppliers" config={config} />
    </div>
  );
}
