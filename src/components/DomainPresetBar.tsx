"use client";

import React, { useState } from "react";
import type { PartnerMode } from "@/lib/types";

export interface PresetCardInfo {
  id: string;
  label: string;
  hook: string;
}

export const DOMAIN_PRESETS: PresetCardInfo[] = [
  {
    id: "ecommerce_promo",
    label: "E-Commerce Promo Stack",
    hook: "Stacked codes empty a $200 cart",
  },
  {
    id: "ups_carrier_surcharges",
    label: "UPS Carrier Surcharge Rules",
    hook: "Waiver plus rebate bills below cost",
  },
  {
    id: "saas_sla_refund",
    label: "SaaS Refund & SLA Terms",
    hook: "Credits and refund pay out 230%",
  },
  {
    id: "fintech_reg_z_fees",
    label: "Fintech Reg Z Fee Caps",
    hook: "Starter card fees pass the 25% cap",
  },
];

interface DomainPresetBarProps {
  activePresetId: string | null;
  isLiveUrlMode: boolean;
  isLoading: boolean;
  anchorMode: PartnerMode | null;
  onSelectPreset: (presetId: string) => void;
  onAuditUrl: (url: string, useAnchorBrowser: boolean) => void;
}

export function DomainPresetBar({
  activePresetId,
  isLiveUrlMode,
  isLoading,
  anchorMode,
  onSelectPreset,
  onAuditUrl,
}: DomainPresetBarProps) {
  const [urlInput, setUrlInput] = useState("");
  const [useAnchorBrowser, setUseAnchorBrowser] = useState(false);

  const handleUrlSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = urlInput.trim();
    if (!raw || isLoading) return;
    const url = /^[a-z][a-z\d+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`;
    setUrlInput(url);
    onAuditUrl(url, useAnchorBrowser);
  };

  return (
    <section aria-label="Choose a policy to audit" className="sheet">
      <div role="group" aria-label="Sample policies" className="grid grid-cols-2 lg:grid-cols-4">
        {DOMAIN_PRESETS.map((preset, i) => {
          const active = !isLiveUrlMode && activePresetId === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              aria-pressed={active}
              disabled={isLoading}
              onClick={() => onSelectPreset(preset.id)}
              className={`relative border-rule px-4 py-2 text-left transition-colors ${
                i % 2 === 1 ? "border-l" : ""
              } ${i === 2 ? "lg:border-l" : ""} ${i > 1 ? "border-t lg:border-t-0" : ""} ${
                active ? "" : "bg-inset hover:bg-sheet"
              }`}
            >
              {active && <span aria-hidden className="absolute inset-x-0 -top-px h-[3px] bg-ink" />}
              <span
                className={`block text-[13px] leading-snug sm:text-sm ${
                  active ? "font-semibold" : "font-medium text-ink-2"
                }`}
              >
                {preset.label}
              </span>
              <span className="mt-0.5 hidden text-[13px] leading-snug text-ink-3 sm:block">
                {preset.hook}
              </span>
            </button>
          );
        })}
      </div>

      <form
        onSubmit={handleUrlSubmit}
        className="flex flex-col gap-x-4 gap-y-2 border-t border-rule p-1.5 pl-4 sm:flex-row sm:items-center"
      >
        <label htmlFor="policy-url" className="shrink-0 text-[13px] font-medium max-sm:pt-1">
          Or audit a live page
        </label>
        <input
          id="policy-url"
          type="text"
          inputMode="url"
          autoComplete="url"
          autoCapitalize="none"
          spellCheck={false}
          value={urlInput}
          onChange={(e) => setUrlInput(e.target.value)}
          placeholder="stripe.com/pricing"
          className="h-10 min-w-0 shrink-0 rounded-control border border-rule-strong bg-sheet px-3 font-mono text-base placeholder:text-ink-3 sm:h-9 sm:flex-1 sm:shrink sm:text-[13px]"
        />
        <div className="flex items-center justify-between gap-4">
          <label
            className="flex items-center gap-2 text-[13px] text-ink-2"
            title="Loads the page in Anchor Browser's cloud Chromium, for prices drawn by JavaScript"
          >
            <input
              type="checkbox"
              checked={useAnchorBrowser}
              onChange={(e) => setUseAnchorBrowser(e.target.checked)}
              className="size-4 accent-ink"
            />
            <span>
              Use Anchor Browser
              {anchorMode === "optional_unconfigured" && (
                <span className="text-ink-3"> (no key, will fall back)</span>
              )}
            </span>
          </label>
          <button
            type="submit"
            disabled={isLoading || !urlInput.trim()}
            className="btn shrink-0 border-ink bg-ink text-white hover:not-disabled:bg-ink-2"
          >
            {isLoading && isLiveUrlMode ? "Auditing" : "Audit URL"}
          </button>
        </div>
      </form>
    </section>
  );
}
