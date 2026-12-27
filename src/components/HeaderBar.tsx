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
    <header className="sticky top-0 z-30 border-b border-rule bg-sheet/95 backdrop-blur">
      <div className="mx-auto flex h-12 max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-6">
          <a href="#overview" className="text-[17px] font-bold tracking-[-0.02em]">
            Rule
            <span aria-hidden className="mx-px font-medium text-loss">
              /
            </span>
            Break
          </a>
          <nav aria-label="Sections" className="hidden items-center gap-4 text-xs font-medium text-ink-2 sm:flex">
            <a href="#overview" className="hover:text-ink">
              Overview
            </a>
            <a href="#demo" className="hover:text-ink">
              Live Demo
            </a>
          </nav>
        </div>

        <div className="flex shrink-0 items-center gap-4 text-xs">
          <button
            type="button"
            onClick={onOpenPartners}
            aria-haspopup="dialog"
            title={runtimeStatus?.overallBadge}
            className="-mx-2 flex min-h-8 items-center gap-3 rounded-control px-2 hover:bg-inset"
          >
            {runtimeStatus ? (
              <>
                <span className="hidden items-center gap-3 md:flex">
                  {HEADER_PARTNERS.map((id) => {
                    const p = partners.find((x) => x.id === id);
                    if (!p) return null;
                    return (
                      <span key={id} className="flex items-center gap-1.5 font-medium text-ink-2">
                        <ModeDot mode={p.mode as PartnerMode} />
                        {p.name}
                      </span>
                    );
                  })}
                </span>
                <span className="font-semibold text-ink underline decoration-rule-strong underline-offset-4">
                  {cloudCount}/{partners.length} live
                </span>
              </>
            ) : (
              <span className="text-ink-3">
                {statusFailed ? "Status error" : "Connecting..."}
              </span>
            )}
          </button>

          {authUser ? (
            <a href="/api/auth/signout" className="border-l border-rule pl-3 font-medium hover:underline">
              Sign out
            </a>
          ) : workosConfigured ? (
            <a href="/api/auth/signin" className="border-l border-rule pl-3 font-medium hover:underline">
              Sign in
            </a>
          ) : null}
        </div>
      </div>
    </header>
  );
}
