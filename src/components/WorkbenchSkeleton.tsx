import React from "react";
import { Sweep } from "./ui";

/** Same shape as the loaded workbench, so nothing jumps when the audit lands. */
export function WorkbenchSkeleton({ url }: { url: string | null }) {
  return (
    <div
      role="status"
      className="grid gap-3 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]"
    >
      <div className="sheet lg:col-start-2 lg:row-start-1">
        <Sweep />
        <div className="px-5 py-4">
          <h1 className="text-[clamp(1.75rem,1.2rem+1.9vw,2.625rem)] font-semibold leading-[1.08] tracking-[-0.025em] text-balance">
            Searching for a case that loses money
          </h1>
          <p className="mt-3 break-words text-ink-2">
            {url
              ? `Reading ${url}, citing its rules, then handing them to Z3.`
              : "Citing each rule, then handing them all to Z3."}
          </p>
          <div aria-hidden className="mt-6 grid gap-x-8 gap-y-5 sm:grid-cols-2">
            {[0, 1].map((col) => (
              <div key={col} className="space-y-3.5">
                {Array.from({ length: 8 }, (_, i) => (
                  <div key={i} className="flex justify-between">
                    <span className="skeleton h-3.5" style={{ width: `${34 + ((i * 17) % 22)}%` }} />
                    <span className="skeleton h-3.5 w-14" />
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
      <div aria-hidden className="sheet space-y-3 p-5 lg:col-start-1 lg:row-start-1">
        <div className="skeleton h-4 w-32" />
        <div className="skeleton h-9 w-full" />
        <div className="space-y-3 pt-3">
          {Array.from({ length: 11 }, (_, i) => (
            <div key={i} className="skeleton h-4" style={{ width: `${68 + ((i * 23) % 32)}%` }} />
          ))}
        </div>
      </div>
    </div>
  );
}
