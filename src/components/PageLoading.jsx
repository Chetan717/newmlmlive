import { useEffect, useState } from "react";

// Only the recovery action is delayed. A ready page never waits for this timer.
export function SlowLoadHelp() {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setSlow(true), 12000);
    return () => clearTimeout(id);
  }, []);
  if (!slow) return null;
  return (
    <div className="mt-4 text-center text-sm">
      <p>Taking longer than usual. Check your connection.</p>
      <button className="mt-2 min-h-[44px] rounded-xl border px-5" type="button"
        onClick={() => window.location.reload()}>Reload page</button>
    </div>
  );
}

export default function PageLoading({ label = "Loading..." }) {
  return (
    <div role="status" className="flex min-h-[100dvh] flex-col items-center justify-center gap-3 bg-background px-6 text-foreground">
      <span aria-hidden="true" className="size-9 rounded-full border-[3px] border-accent/20 border-t-accent motion-safe:animate-spin" />
      <p className="text-sm font-medium">{label}</p>
      <SlowLoadHelp />
    </div>
  );
}
