"use client";

import React, { useEffect, useRef } from "react";
import { X } from "lucide-react";
import type { RuntimeStatusResponse } from "@/lib/types";
import { ModeDot } from "./ui";

interface PartnerStackDrawerProps {
  open: boolean;
  onClose: () => void;
  runtimeStatus: RuntimeStatusResponse | null;
}

export function PartnerStackDrawer({ open, onClose, runtimeStatus }: PartnerStackDrawerProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby="partner-drawer-title"
      onClose={onClose}
      onClick={(e) => {
        // The dialog fills its own box, so a click on the element itself is the backdrop.
        if (e.target === ref.current) onClose();
      }}
      className="drawer"
    >
      <div className="flex h-full flex-col">
        <div className="flex items-start justify-between gap-4 border-b border-rule px-5 py-4">
          <div>
            <h2 id="partner-drawer-title" className="text-lg font-semibold">
              Partner stack
            </h2>
            <p className="mt-0.5 text-[13px] text-ink-2">
              {runtimeStatus
                ? `${runtimeStatus.overallBadge}${
                    runtimeStatus.z3Version ? `, Z3 ${runtimeStatus.z3Version}` : ""
                  }`
                : "Status has not loaded."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close partner stack"
            className="-mr-2 flex size-9 items-center justify-center rounded-control hover:bg-inset"
          >
            <X className="size-5" />
          </button>
        </div>

        <div className="scroll-quiet flex-1 overflow-y-auto px-5 pb-8">
          <p className="border-b border-rule py-4 text-[13px] text-ink-2">
            Nothing here is mocked. Without a cloud key, the same Z3 proofs run on the local Python
            engine and the run is labeled local.
          </p>

          <ul>
            {runtimeStatus?.partners.map((partner) => (
              <li key={partner.id} className="border-b border-rule py-4">
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <a
                    href={partner.docsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[15px] font-semibold underline decoration-rule-strong underline-offset-4 hover:decoration-ink"
                  >
                    {partner.name}
                  </a>
                  <span className="flex items-center gap-2 text-[13px] font-medium">
                    <ModeDot mode={partner.mode} />
                    {partner.badgeText}
                  </span>
                </div>
                <p className="mt-1 text-[13px]">{partner.role}</p>
                <p className="mt-1 text-[13px] text-ink-2">{partner.note}</p>
                <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 font-mono text-xs">
                  {partner.envVars.map((name) => {
                    const set = partner.configuredEnvVars.includes(name);
                    return (
                      <li key={name} className={set ? "text-ink" : "text-ink-3"}>
                        {name} <span className="font-sans">{set ? "set" : "not set"}</span>
                      </li>
                    );
                  })}
                </ul>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </dialog>
  );
}
