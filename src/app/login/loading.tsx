import { Spinner } from "@/components/ui";

export default function LoginLoading() {
  return (
    <div className="grid min-h-screen place-items-center">
      <Spinner className="h-7 w-7 text-brand-500" />
    </div>
  );
}
