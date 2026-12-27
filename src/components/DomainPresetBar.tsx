"use client";

import React, { useState } from "react";
import { Cloud, CreditCard, Globe, Package, ShoppingBag } from "lucide-react";
import type { PartnerMode } from "@/lib/types";

export interface PresetCardInfo {
  id: string;
  label: string;
  teaser: string;
  icon: "shop" | "parcel" | "cloud" | "card";
}

export const DOMAIN_PRESETS: PresetCardInfo[] = [
  { id: "ecommerce_promo", label: "Store Promos", teaser: "−$125", icon: "shop" },
  { id: "ups_carrier_surcharges", label: "UPS Surcharges", teaser: "−$264", icon: "parcel" },
  { id: "saas_sla_refund", label: "SaaS SLA & Refunds", teaser: "−$32.5k", icon: "cloud" },
  { id: "fintech_reg_z_fees", label: "Card Fee Caps", teaser: "$395", icon: "card" },
];

function PresetIcon({ kind }: { kind: PresetCardInfo["icon"] }) {
  const cls = "size-3.5 shrink-0";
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
    <section aria-label="Choose a policy" className="sheet overflow-hidden">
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
              className={`relative flex items-center justify-between gap-2 border-rule px-3.5 py-2.5 text-left transition-colors ${
                i % 2 === 1 ? "border-l" : ""
              } ${i === 2 ? "lg:border-l" : ""} ${i > 1 ? "border-t lg:border-t-0" : ""} ${
                active ? "bg-sheet" : "bg-inset/70 hover:bg-sheet"
              }`}
            >
              {active && <span aria-hidden className="absolute inset-x-0 top-0 h-[3px] bg-ink" />}
              <span
                className={`flex min-w-0 items-center gap-2 truncate text-[13px] ${
                  active ? "font-semibold text-ink" : "font-medium text-ink-2"
                }`}
              >
                <PresetIcon kind={preset.icon} />
                <span className="truncate">{preset.label}</span>
              </span>
              <span
                className={`shrink-0 rounded-[3px] px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums ${
                  active ? "bg-loss-wash text-loss" : "text-ink-3"
                }`}
              >
                {preset.teaser}
              </span>
            </button>
          );
        })}
      </div>

      <form
        onSubmit={handleUrlSubmit}
        className="flex flex-wrap items-center gap-2 border-t border-rule bg-inset/40 px-3 py-2"
      >
        <Globe aria-hidden className="size-3.5 shrink-0 text-ink-3" />
        <input
          id="policy-url"
          aria-label="Paste any pricing URL"
          type="text"
          inputMode="url"
          autoComplete="url"
          autoCapitalize="none"
          spellCheck={false}
          value={urlInput}
          onChange={(e) => setUrlInput(e.target.value)}
          placeholder="Paste any live pricing URL (e.g. convex.dev/pricing)"
          className="h-8 min-w-48 flex-1 rounded-control border border-rule-strong bg-sheet px-2.5 font-mono text-xs placeholder:text-ink-3"
        />
        <button
          type="button"
          disabled={isLoading}
          onClick={() => submitUrl("https://www.convex.dev/pricing")}
          className="btn min-h-8 border-rule bg-sheet px-2.5 text-xs font-medium text-ink-2 hover:text-ink"
        >
          Try convex.dev/pricing
        </button>
        {anchorLive && (
          <label className="flex items-center gap-1.5 text-xs text-ink-2">
            <input
              type="checkbox"
              checked={useAnchorBrowser}
              onChange={(e) => setUseAnchorBrowser(e.target.checked)}
              className="size-3.5 accent-ink"
            />
            Anchor JS
          </label>
        )}
        <button
          type="submit"
          disabled={isLoading || !urlInput.trim()}
          className="btn min-h-8 shrink-0 border-ink bg-ink px-3.5 text-xs text-white hover:not-disabled:bg-ink-2"
        >
          {isLoading && isLiveUrlMode ? "Auditing..." : "Audit URL"}
        </button>
      </form>
    </section>
  );
}
