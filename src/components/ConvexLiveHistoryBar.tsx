"use client";

import React, { useEffect, useState } from "react";
// The object form reports a missing function as state; plain useQuery would throw
// and take the whole page down with it.
import { useQuery_experimental as useQuery } from "convex/react";
import { makeFunctionReference } from "convex/server";
import { useConvexRuntime } from "@/lib/convexClient";
import { money } from "./format";
import { ModeDot } from "./ui";

interface ConvexAuditRow {
  _id: string;
  title: string;
  status: string;
  totalExposurePer10kUsd: number;
  createdAt: number;
}

const listAuditsRef = makeFunctionReference<"query", { limit?: number }, ConvexAuditRow[]>(
  "audits:listAudits",
);

const LIMIT = 5;

function isLoopback(url: string | null): boolean {
  if (!url) return false;
  try {
    return ["127.0.0.1", "localhost", "[::1]"].includes(new URL(url).hostname);
  } catch {
    return false;
  }
}

function Strip({
  mode,
  label,
  children,
}: {
  mode: "live_cloud" | "local_verified";
  label: string;
  children: React.ReactNode;
}) {
  return (
    <section
      aria-label="Audit history"
      className="flex flex-col gap-x-6 gap-y-1 text-[13px] text-ink-2 sm:flex-row sm:items-baseline"
    >
      <span className="flex shrink-0 items-center gap-2 font-medium text-ink">
        <ModeDot mode={mode} />
        {label}
      </span>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

function LiveConvexAuditFeed({ local }: { local: boolean }) {
  const result = useQuery({ query: listAuditsRef, args: { limit: LIMIT } });
  const pending = result.status === "pending";
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    if (!pending) return;
    const timer = setTimeout(() => setSlow(true), 6000);
    return () => clearTimeout(timer);
  }, [pending]);

  return (
    <Strip
      mode={local ? "local_verified" : "live_cloud"}
      label={local ? "Convex history, local dev backend" : "Convex history, live from cloud"}
    >
      {result.status === "pending" ? (
        slow ? (
          "The Convex backend is not answering. Audits above still run."
        ) : (
          "Subscribing"
        )
      ) : result.status === "error" ? (
        <>
          The history query is not deployed to this backend. Push it with{" "}
          <code className="font-mono text-xs">npx convex dev</code>. Audits above still run.
        </>
      ) : result.data.length === 0 ? (
        "Subscribed. No audits saved yet; new ones appear here without a refresh."
      ) : (
        <ul className="flex flex-wrap gap-x-6 gap-y-1">
          {result.data.map((a) => (
            <li key={a._id}>
              <span className="text-ink">{a.title}</span>{" "}
              <span className="font-mono text-xs tabular-nums">
                {money(a.totalExposurePer10kUsd, 0)} per 10k
              </span>{" "}
              <span className="text-ink-3">{a.status}</span>
            </li>
          ))}
        </ul>
      )}
    </Strip>
  );
}

export function ConvexLiveHistoryBar() {
  const { isCloudConvexConnected: hasClient, convexUrl } = useConvexRuntime();

  if (hasClient) {
    return <LiveConvexAuditFeed local={isLoopback(convexUrl)} />;
  }

  return (
    <Strip mode="local_verified" label="Convex history is off">
      Set <code className="font-mono text-xs">NEXT_PUBLIC_CONVEX_URL</code> with{" "}
      <code className="font-mono text-xs">npx convex dev</code> to turn it on. Audits still run.
    </Strip>
  );
}
