import React from "react";

/** Lightweight layout placeholder beneath the live SandboxTheater console so nothing jumps. */
export function WorkbenchSkeleton({ url }: { url: string | null }) {
  return (
    <div
      aria-hidden
      className="grid gap-3 opacity-80 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]"
    >
      <div className="sheet px-5 py-4 lg:col-start-2 lg:row-start-1">
        <p className="text-xs font-semibold uppercase tracking-wide text-ink-3">
          Preparing Step 1 Proof Receipt{url ? ` for ${url}` : ""}...
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <span className="skeleton h-16 w-full" />
          <span className="skeleton h-16 w-full" />
          <span className="skeleton h-16 w-full" />
        </div>
        <div className="mt-5 grid gap-x-8 gap-y-3 sm:grid-cols-2">
          {[0, 1].map((col) => (
            <div key={col} className="space-y-3">
              {Array.from({ length: 6 }, (_, i) => (
                <div key={i} className="flex justify-between">
                  <span className="skeleton h-3" style={{ width: `${38 + ((i * 15) % 24)}%` }} />
                  <span className="skeleton h-3 w-14" />
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
      <div className="sheet space-y-3 p-5 lg:col-start-1 lg:row-start-1">
        <div className="skeleton h-4 w-36" />
        <div className="skeleton h-8 w-full" />
        <div className="space-y-2.5 pt-2">
          {Array.from({ length: 9 }, (_, i) => (
            <div key={i} className="skeleton h-3.5" style={{ width: `${66 + ((i * 21) % 30)}%` }} />
          ))}
        </div>
      </div>
    </div>
  );
}
