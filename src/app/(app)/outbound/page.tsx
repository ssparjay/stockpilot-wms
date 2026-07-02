import { ScanWorkstation } from "@/components/scan-workstation";

export const dynamic = "force-dynamic";

export default function OutboundPage() {
  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-semibold text-slate-900">Outbound scan</h2>
        <p className="text-sm text-slate-500">
          Pick and ship stock out of the warehouse. Quantities are validated against available stock.
        </p>
      </div>
      <ScanWorkstation mode="outbound" />
    </div>
  );
}
