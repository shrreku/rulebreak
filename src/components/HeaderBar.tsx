"use client";

import React from "react";
import { ShieldAlert, Layers, UserCheck, LogIn, Cpu } from "lucide-react";
import type { RuntimeStatusResponse } from "@/lib/types";

interface HeaderBarProps {
  runtimeStatus: RuntimeStatusResponse | null;
  authUser: { email: string; firstName: string | null } | null;
  workosConfigured: boolean;
  onOpenPartners: () => void;
}

export function HeaderBar({
  runtimeStatus,
  authUser,
  workosConfigured,
  onOpenPartners,
}: HeaderBarProps) {
  const isAllCloud = runtimeStatus?.overallMode === "live_cloud_partner";
  const isHybrid = runtimeStatus?.overallMode === "hybrid_cloud_local";

  const badgeTone = isAllCloud
    ? "border-emerald-300 bg-emerald-50 text-emerald-800"
    : isHybrid
      ? "border-sky-300 bg-sky-50 text-sky-800"
      : "border-amber-300 bg-amber-50 text-amber-900";

  const dotTone = isAllCloud
    ? "bg-emerald-500"
    : isHybrid
      ? "bg-sky-500"
      : "bg-amber-500";

  return (
    <header className="sticky top-0 z-30 border-b border-[#e3dfd4] bg-[#f7f6f2]/95 backdrop-blur">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#141413] text-white shadow-xs">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-semibold tracking-tight text-[#141413]">
                RuleBreak
              </h1>
              <span className="font-mono-tech rounded border border-[#cfc9ba] bg-white px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-stone-600">
                SMT Loophole Prover
              </span>
            </div>
            <p className="text-xs text-stone-600">
              Compile pricing, promo &amp; SLA rules → Prove loopholes in Z3 → Auto-patch UNSAT
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenPartners}
            className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition hover:opacity-90 ${badgeTone}`}
            title="Inspect live vs local partner runtime status"
          >
            <span className={`h-2 w-2 rounded-full ${dotTone}`} />
            <Cpu className="h-3.5 w-3.5" />
            <span>
              {runtimeStatus
                ? `${runtimeStatus.overallBadge}${runtimeStatus.z3Version ? ` • Z3 ${runtimeStatus.z3Version}` : ""}`
                : "Checking Z3 Engine..."}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenPartners}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#cfc9ba] bg-white px-3 py-1.5 text-xs font-medium text-stone-700 transition hover:bg-stone-50"
          >
            <Layers className="h-3.5 w-3.5 text-stone-500" />
            <span>6-Partner Stack</span>
          </button>

          {authUser ? (
            <a
              href="/api/auth/signout"
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-800 hover:bg-emerald-100"
            >
              <UserCheck className="h-3.5 w-3.5" />
              <span>{authUser.firstName || authUser.email}</span>
            </a>
          ) : workosConfigured ? (
            <a
              href="/api/auth/signin"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#141413] px-3 py-1.5 text-xs font-medium text-white hover:bg-stone-800"
            >
              <LogIn className="h-3.5 w-3.5" />
              <span>WorkOS Sign In</span>
            </a>
          ) : (
            <button
              type="button"
              onClick={onOpenPartners}
              className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-[#cfc9ba] bg-white/70 px-3 py-1.5 text-xs font-medium text-stone-600 hover:bg-white"
              title="Public judge demo requires zero login. Add WORKOS_API_KEY + WORKOS_CLIENT_ID to enable AuthKit."
            >
              <LogIn className="h-3.5 w-3.5 text-stone-400" />
              <span>Zero-Login Demo</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
