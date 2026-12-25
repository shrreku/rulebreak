"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="en">
      <body className="flex min-h-screen items-center justify-center bg-[#f7f6f2] p-6 text-[#141413]">
        <div className="max-w-lg rounded-xl border border-red-200 bg-white p-6 shadow-sm">
          <div className="font-mono text-xs font-semibold uppercase tracking-wider text-red-700">
            RuleBreak Runtime Error Captured
          </div>
          <h2 className="mt-2 text-lg font-semibold">Something broke during verification</h2>
          <p className="mt-2 text-sm text-stone-600">{error.message}</p>
          <button
            type="button"
            onClick={() => reset()}
            className="mt-4 rounded-lg bg-[#141413] px-4 py-2 text-xs font-medium text-white hover:bg-stone-800"
          >
            Reload Workspace
          </button>
        </div>
      </body>
    </html>
  );
}
