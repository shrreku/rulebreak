"use client";

import React from "react";
import type { PartnerMode, RuntimeStatusResponse } from "@/lib/types";
import { ModeDot } from "./ui";

interface HeaderBarProps {
  runtimeStatus: RuntimeStatusResponse | null;
  statusFailed: boolean;
  authUser: { email: string; firstName: string | null } | null;
  workosConfigured: boolean;
  onOpenPartners: () => void;
}

const HEADER_PARTNERS = ["daytona", "firecrawl", "convex"] as const;

const MODE_WORD: Record<PartnerMode, string> = {
  live_cloud: "cloud",
  local_verified: "local",
  optional_unconfigured: "off",
};

export function HeaderBar({
  runtimeStatus,
  statusFailed,
  authUser,
  workosConfigured,
  onOpenPartners,
}: HeaderBarProps) {
  const partners = runtimeStatus?.partners ?? [];
  const cloudCount = partners.filter((p) => p.mode === "live_cloud").length;

  return (
    <header className="sticky top-0 z-30 border-b border-rule bg-sheet">
      <div className="mx-auto flex h-13 max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex min-w-0 items-baseline gap-3">
          <span className="text-[17px] font-bold tracking-[-0.02em]">
            Rule
            <span aria-hidden className="mx-px font-medium text-loss">
              /
            </span>
            Break
          </span>
          <span className="hidden truncate text-[13px] text-ink-2 lg:inline">
            Finds the order that breaks your pricing policy, then proves the fix
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-4 text-[13px]">
          <button
            type="button"
            onClick={onOpenPartners}
            aria-haspopup="dialog"
            title={runtimeStatus?.overallBadge}
            className="-mx-2 flex min-h-9 items-center gap-4 rounded-control px-2 hover:bg-inset"
          >
            {runtimeStatus ? (
              <>
                <span className="hidden items-center gap-4 md:flex">
                  {HEADER_PARTNERS.map((id) => {
                    const p = partners.find((x) => x.id === id);
                    if (!p) return null;
                    return (
                      <span key={id} className="flex items-center gap-1.5">
                        <ModeDot mode={p.mode} />
                        <span className="font-medium">{p.name}</span>
                        <span className="text-ink-3">{MODE_WORD[p.mode]}</span>
                      </span>
                    );
                  })}
                </span>
                <span className="font-medium underline decoration-rule-strong underline-offset-4">
                  <span className="md:hidden">
                    {cloudCount} of {partners.length} in cloud
                  </span>
                  <span className="hidden md:inline">All {partners.length} partners</span>
                </span>
              </>
            ) : (
              <span className="text-ink-3">
                {statusFailed ? "Partner status unavailable" : "Checking partners"}
              </span>
            )}
          </button>

          <span className="flex items-center border-l border-rule pl-4">
            {authUser ? (
              <a href="/api/auth/signout" className="hover:underline">
                <span className="hidden font-medium sm:inline">
                  {authUser.firstName || authUser.email}
                  {" \u00b7 "}
                </span>
                Sign out
              </a>
            ) : workosConfigured ? (
              <a
                href="/api/auth/signin"
                className="font-medium hover:underline"
                title="Optional WorkOS sign-in. The demo works without it."
              >
                Sign in
              </a>
            ) : (
              <span
                className="text-ink-2"
                title="Every feature here works signed out. WorkOS sign-in appears when its keys are set."
              >
                No login<span className="hidden sm:inline"> needed</span>
              </span>
            )}
          </span>
        </div>
      </div>
    </header>
  );
}
