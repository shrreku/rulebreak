"use client";

import React from "react";
import { useQuery } from "convex/react";
import { makeFunctionReference } from "convex/server";
import { Database, Radio } from "lucide-react";
import { useConvexRuntime } from "@/lib/convexClient";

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

function LiveConvexAuditFeed() {
  const audits = useQuery(listAuditsRef, { limit: 5 });

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-1.5 text-xs text-emerald-900">
      <Radio className="h-3.5 w-3.5 animate-pulse text-emerald-600" />
      <span className="font-medium">Convex Reactive Stream Live</span>
      <span className="text-emerald-700">•</span>
      <span className="font-mono-tech text-[11px]">
        {audits === undefined
          ? "Subscribing via useQuery(audits:listAudits)..."
          : `${audits.length} persisted cloud audit${audits.length === 1 ? "" : "s"}`}
      </span>
    </div>
  );
}

export function ConvexLiveHistoryBar() {
  const { isCloudConvexConnected } = useConvexRuntime();

  if (isCloudConvexConnected) {
    return <LiveConvexAuditFeed />;
  }

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-lg border border-[#e3dfd4] bg-white px-3 py-1.5 text-xs text-stone-600">
      <Database className="h-3.5 w-3.5 text-amber-600" />
      <span className="font-medium text-stone-800">Convex Schema &amp; Crons Ready</span>
      <span className="text-stone-400">•</span>
      <span>
        Running zero-key local Z3 mode. Bind{" "}
        <code className="font-mono-tech rounded bg-[#f1efe9] px-1 py-0.5 text-[11px]">
          NEXT_PUBLIC_CONVEX_URL
        </code>{" "}
        via <code className="font-mono-tech">npx convex dev</code> for live cloud sync.
      </span>
    </div>
  );
}
