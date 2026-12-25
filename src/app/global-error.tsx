"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";
import "./globals.css";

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
      <body className="flex min-h-screen items-center justify-center p-6">
        <div className="sheet max-w-lg border-t-[3px] border-t-loss p-6">
          <h1 className="text-xl font-semibold">RuleBreak stopped unexpectedly</h1>
          <p className="mt-2 break-words text-ink-2">{error.message}</p>
          <button
            type="button"
            onClick={() => reset()}
            className="btn mt-5 border-ink bg-ink text-white hover:bg-ink-2"
          >
            Reload the workbench
          </button>
        </div>
      </body>
    </html>
  );
}
