"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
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
  const pathname = usePathname();
  const onDemo = pathname?.startsWith("/demo");
  const partners = runtimeStatus?.partners ?? [];
  const cloudCount = partners.filter((p) => p.mode === "live_cloud").length;

  return (
    <header className="sticky top-0 z-30 border-b border-rule bg-sheet/95 backdrop-blur">
      <div className="mx-auto flex h-12 max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-6">
          <Link href="/" className="text-[17px] font-bold tracking-[-0.02em]">
            Rule
            <span aria-hidden className="mx-px font-medium text-loss">
              /
            </span>
            Break
          </Link>
          <nav aria-label="Primary" className="flex items-center gap-1 text-xs">
            <Link
              href="/"
              className={`rounded-control px-2.5 py-1.5 font-medium transition-colors ${
                !onDemo ? "bg-inset font-semibold text-ink" : "text-ink-2 hover:text-ink"
              }`}
            >
              Overview
            </Link>
            {!onDemo && (
              <span className="hidden items-center gap-0.5 lg:flex">
                <a
                  href="#how-it-works"
                  className="rounded-control px-2 py-1.5 font-medium text-ink-2 transition-colors hover:bg-inset hover:text-ink"
                >
                  How it works
                </a>
                <a
                  href="#calculator"
                  className="rounded-control px-2 py-1.5 font-medium text-ink-2 transition-colors hover:bg-inset hover:text-ink"
                >
                  Calculator
                </a>
                <a
                  href="#compare"
                  className="rounded-control px-2 py-1.5 font-medium text-ink-2 transition-colors hover:bg-inset hover:text-ink"
                >
                  Compare
                </a>
                <a
                  href="#faq"
                  className="rounded-control px-2 py-1.5 font-medium text-ink-2 transition-colors hover:bg-inset hover:text-ink"
                >
                  FAQ
                </a>
              </span>
            )}
            <Link
              href="/demo"
              className={`rounded-control px-2.5 py-1.5 font-medium transition-colors ${
                onDemo ? "bg-ink font-semibold text-white" : "text-ink-2 hover:bg-inset hover:text-ink"
              }`}
            >
              Live Demo
            </Link>
            {!onDemo && (
              <Link
                href="/demo"
                className="ml-1 hidden rounded-control bg-safe px-2.5 py-1.5 font-semibold text-white transition-colors hover:bg-safe-deep sm:inline-block"
              >
                Start Free
              </Link>
            )}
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
