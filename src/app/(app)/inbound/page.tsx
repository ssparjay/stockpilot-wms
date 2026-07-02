import { ScanWorkstation } from "@/components/scan-workstation";

export const dynamic = "force-dynamic";

export default function InboundPage() {
  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-semibold text-slate-900">Inbound scan</h2>
        <p className="text-sm text-slate-500">
          Receive stock into the warehouse by scanning barcodes. Each item updates inventory instantly.
        </p>
      </div>
      <ScanWorkstation mode="inbound" />
    </div>
  );
}
