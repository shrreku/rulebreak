"use client";

import React from "react";
import { X, CheckCircle2, Cpu, KeyRound, ExternalLink } from "lucide-react";
import type { RuntimeStatusResponse } from "@/lib/types";

interface PartnerStackDrawerProps {
  open: boolean;
  onClose: () => void;
  runtimeStatus: RuntimeStatusResponse | null;
}

export function PartnerStackDrawer({
  open,
  onClose,
  runtimeStatus,
}: PartnerStackDrawerProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/35 backdrop-blur-[1px]">
      <div className="flex h-full w-full max-w-xl flex-col border-l border-[#e3dfd4] bg-[#f7f6f2] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#e3dfd4] bg-white px-5 py-4">
          <div>
            <div className="font-mono-tech text-[11px] font-semibold uppercase tracking-wider text-stone-500">
              Build Break Partner Telemetry
            </div>
            <h2 className="text-base font-semibold text-[#141413]">
              Partner Stack &amp; Cloud Flip Checklist
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#e3dfd4] p-1.5 text-stone-500 hover:bg-stone-100 hover:text-stone-800"
            aria-label="Close partner panel"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-950">
            <div className="font-semibold">Zero Silent Fakes Guarantee</div>
            <p className="mt-1 leading-relaxed text-amber-900">
              When cloud credentials are absent locally, RuleBreak executes real Z3 SMT proofs on
              the local Python engine and labels every run transparently as{" "}
              <span className="font-mono-tech font-semibold">Local Verified Engine (Z3)</span>. Add
              the env vars below to <span className="font-mono-tech">.env.local</span> to flip any
              partner directly into Live Cloud Mode.
            </p>
          </div>

          <div className="space-y-3">
            {runtimeStatus?.partners.map((partner) => {
              const isLive = partner.mode === "live_cloud";
              const isLocal = partner.mode === "local_verified";
              return (
                <div
                  key={partner.id}
                  className="rounded-xl border border-[#e3dfd4] bg-white p-4 shadow-2xs"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-[#141413]">
                          {partner.name}
                        </span>
                        <a
                          href={partner.docsUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-stone-400 hover:text-stone-700"
                          title={`${partner.name} docs`}
                        >
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                      <p className="mt-0.5 text-xs text-stone-600">{partner.role}</p>
                    </div>
                    <span
                      className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                        isLive
                          ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                          : isLocal
                            ? "border-amber-300 bg-amber-50 text-amber-900"
                            : "border-stone-200 bg-stone-100 text-stone-600"
                      }`}
                    >
                      {isLive ? (
                        <CheckCircle2 className="h-3 w-3" />
                      ) : (
                        <Cpu className="h-3 w-3" />
                      )}
                      {partner.badgeText}
                    </span>
                  </div>

                  <p className="mt-2.5 text-xs leading-relaxed text-stone-600">
                    {partner.note}
                  </p>

                  <div className="mt-3 flex flex-wrap items-center gap-1.5">
                    <KeyRound className="h-3 w-3 text-stone-400" />
                    {partner.envVars.map((envName) => {
                      const set = partner.configuredEnvVars.includes(envName);
                      return (
                        <span
                          key={envName}
                          className={`font-mono-tech rounded border px-1.5 py-0.5 text-[10px] ${
                            set
                              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                              : "border-[#e3dfd4] bg-[#f7f6f2] text-stone-600"
                          }`}
                        >
                          {set ? "✓ " : ""}
                          {envName}
                        </span>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
