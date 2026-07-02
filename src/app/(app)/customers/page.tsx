import { ResourceTable } from "@/components/resource-table";
import { getClientConfig } from "@/lib/resources";

export const dynamic = "force-dynamic";

export default function CustomersPage() {
  const config = getClientConfig("customers");
  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-semibold text-slate-900">Customers</h2>
        <p className="text-sm text-slate-500">
          Recipients of outbound shipments and sales orders.
        </p>
      </div>
      <ResourceTable resource="customers" config={config} />
    </div>
  );
}
