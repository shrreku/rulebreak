"use client";

import React, { useState } from "react";
import { Cloud, CreditCard, Globe, Package, ShoppingBag } from "lucide-react";
import type { PartnerMode } from "@/lib/types";

export interface PresetCardInfo {
  id: string;
  label: string;
  hook: string;
  teaser: string;
  icon: "shop" | "parcel" | "cloud" | "card";
}

export const DOMAIN_PRESETS: PresetCardInfo[] = [
  {
    id: "ecommerce_promo",
    label: "Online Store Promos",
    hook: "5 stacked coupons empty a $200 cart",
    teaser: "−$125 / order",
    icon: "shop",
  },
  {
    id: "ups_carrier_surcharges",
    label: "Shipping Surcharges",
    hook: "Waiver + rebate bills a parcel below cost",
    teaser: "−$264 / parcel",
    icon: "parcel",
  },
  {
    id: "saas_sla_refund",
    label: "SaaS Refunds & SLAs",
    hook: "Outage credits + refund pay out 230%",
    teaser: "−$32.5k / acct",
    icon: "cloud",
  },
  {
    id: "fintech_reg_z_fees",
    label: "Credit Card Fee Caps",
    hook: "Starter fees cross 25% & 36% federal caps",
    teaser: "$395 overcharge",
    icon: "card",
  },
];

function PresetIcon({ kind }: { kind: PresetCardInfo["icon"] }) {
  const cls = "size-4 shrink-0";
  if (kind === "shop") return <ShoppingBag className={cls} />;
  if (kind === "parcel") return <Package className={cls} />;
  if (kind === "cloud") return <Cloud className={cls} />;
  return <CreditCard className={cls} />;
}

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
  const anchorLive = anchorMode === "live_cloud";

  const submitUrl = (rawUrl: string) => {
    const raw = rawUrl.trim();
    if (!raw || isLoading) return;
    const url = /^[a-z][a-z\d+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`;
    setUrlInput(url);
    onAuditUrl(url, anchorLive && useAnchorBrowser);
  };

  const handleUrlSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitUrl(urlInput);
  };

  return (
    <section aria-label="Choose a policy to audit" className="sheet overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule bg-inset px-4 py-2 text-xs">
        <span className="font-semibold text-ink">
          Pick a sample policy to see a real loophole caught live
        </span>
        <span className="text-ink-3">Zero login · runs real Z3 math in seconds</span>
      </div>

      <div role="group" aria-label="Sample policies" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
        {DOMAIN_PRESETS.map((preset, i) => {
          const active = !isLiveUrlMode && activePresetId === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              aria-pressed={active}
              disabled={isLoading}
              onClick={() => onSelectPreset(preset.id)}
              className={`relative border-rule px-4 py-3 text-left transition-colors ${
                i > 0 ? "border-t sm:border-t-0" : ""
              } ${i % 2 === 1 ? "sm:border-l" : ""} ${i === 2 ? "lg:border-l" : ""} ${
                i > 1 ? "sm:border-t lg:border-t-0" : ""
              } ${active ? "bg-sheet" : "bg-inset/60 hover:bg-sheet"}`}
            >
              {active && <span aria-hidden className="absolute inset-x-0 top-0 h-[3px] bg-ink" />}
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`flex items-center gap-2 text-[13px] leading-snug sm:text-sm ${
                    active ? "font-semibold text-ink" : "font-medium text-ink-2"
                  }`}
                >
                  <PresetIcon kind={preset.icon} />
                  {preset.label}
                </span>
                <span
                  className={`shrink-0 rounded-[3px] px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums ${
                    active
                      ? "bg-loss-wash text-loss"
                      : "bg-sheet text-ink-3 border border-rule"
                  }`}
                >
                  {preset.teaser}
                </span>
              </div>
              <span className="mt-1 block text-xs leading-snug text-ink-3">{preset.hook}</span>
            </button>
          );
        })}
      </div>

      <form
        onSubmit={handleUrlSubmit}
        className="flex flex-col gap-x-3 gap-y-2 border-t border-rule bg-inset/40 px-4 py-2.5 sm:flex-row sm:items-center"
      >
        <label htmlFor="policy-url" className="flex shrink-0 items-center gap-1.5 text-[13px] font-semibold text-ink">
          <Globe className="size-3.5 text-ink-2" />
          Or audit any live URL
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
          placeholder="https://www.convex.dev/pricing"
          className="h-9 min-w-0 flex-1 rounded-control border border-rule-strong bg-sheet px-3 font-mono text-base placeholder:text-ink-3 sm:text-[13px]"
        />
        <div className="flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            disabled={isLoading}
            onClick={() => submitUrl("https://www.convex.dev/pricing")}
            className="btn min-h-9 border-rule bg-sheet px-2.5 text-xs font-medium text-ink-2 hover:text-ink"
            title="Crawl Convex's real pricing page live with Firecrawl v2 and verify it in Daytona Cloud"
          >
            Try live: convex.dev/pricing
          </button>
          {anchorLive && (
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
              <span>Anchor Browser</span>
            </label>
          )}
          <button
            type="submit"
            disabled={isLoading || !urlInput.trim()}
            className="btn min-h-9 shrink-0 border-ink bg-ink text-white hover:not-disabled:bg-ink-2"
          >
            {isLoading && isLiveUrlMode ? "Auditing..." : "Audit URL"}
          </button>
        </div>
      </form>
    </section>
  );
}
