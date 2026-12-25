"use client";

import React, { useState } from "react";
import {
  ShoppingBag,
  Truck,
  ServerCrash,
  Landmark,
  Globe,
  Sparkles,
  Loader2,
} from "lucide-react";

export interface PresetCardInfo {
  id: string;
  label: string;
  category: string;
  hook: string;
  icon: "ecom" | "ups" | "saas" | "fintech";
}

export const DOMAIN_PRESETS: PresetCardInfo[] = [
  {
    id: "ecommerce_promo",
    label: "E-Commerce Promo Stack",
    category: "Retail & Checkout",
    hook: "$200 cart + WELCOME20 + VIP50 + FREE_SHIP → -$125 margin",
    icon: "ecom",
  },
  {
    id: "ups_carrier_surcharges",
    label: "UPS Carrier Surcharge Rules",
    category: "Freight & Logistics",
    hook: "Uncapped DIM_WAIVER + 45% whole-invoice rebate yield bleed",
    icon: "ups",
  },
  {
    id: "saas_sla_refund",
    label: "SaaS Refund & SLA Terms",
    category: "B2B SaaS MSA",
    hook: "Stacked SLA credits + 30d cancel refund → 230% MRC payout",
    icon: "saas",
  },
  {
    id: "fintech_reg_z_fees",
    label: "Fintech Reg Z Fee Caps",
    category: "Consumer Credit",
    hook: "$300 limit card breaches Reg Z 25% & MLA 36% legal caps",
    icon: "fintech",
  },
];

interface DomainPresetBarProps {
  activePresetId: string | null;
  isLiveUrlMode: boolean;
  isLoading: boolean;
  onSelectPreset: (presetId: string) => void;
  onAuditUrl: (url: string, useAnchorBrowser: boolean) => void;
}

export function DomainPresetBar({
  activePresetId,
  isLiveUrlMode,
  isLoading,
  onSelectPreset,
  onAuditUrl,
}: DomainPresetBarProps) {
  const [urlInput, setUrlInput] = useState("");
  const [useAnchorBrowser, setUseAnchorBrowser] = useState(false);

  const renderIcon = (kind: PresetCardInfo["icon"]) => {
    switch (kind) {
      case "ecom":
        return <ShoppingBag className="h-4 w-4" />;
      case "ups":
        return <Truck className="h-4 w-4" />;
      case "saas":
        return <ServerCrash className="h-4 w-4" />;
      case "fintech":
        return <Landmark className="h-4 w-4" />;
    }
  };

  const handleUrlSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!urlInput.trim() || isLoading) return;
    onAuditUrl(urlInput.trim(), useAnchorBrowser);
  };

  return (
    <section className="space-y-3">
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        {DOMAIN_PRESETS.map((preset) => {
          const active = !isLiveUrlMode && activePresetId === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              disabled={isLoading}
              onClick={() => onSelectPreset(preset.id)}
              className={`group flex flex-col items-start rounded-xl border p-3.5 text-left transition ${
                active
                  ? "border-[#141413] bg-[#141413] text-white shadow-sm"
                  : "border-[#e3dfd4] bg-white text-[#141413] hover:border-stone-400 hover:bg-[#fcfbf8]"
              }`}
            >
              <div className="flex w-full items-center justify-between">
                <span
                  className={`inline-flex items-center gap-1.5 font-mono-tech text-[10px] font-semibold uppercase tracking-wider ${
                    active ? "text-stone-300" : "text-stone-500"
                  }`}
                >
                  {renderIcon(preset.icon)}
                  {preset.category}
                </span>
                {active && (
                  <span className="font-mono-tech rounded bg-red-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-red-200">
                    ACTIVE
                  </span>
                )}
              </div>
              <div className="mt-2 text-sm font-semibold">{preset.label}</div>
              <p
                className={`mt-1 text-xs leading-snug ${
                  active ? "text-stone-300" : "text-stone-600"
                }`}
              >
                {preset.hook}
              </p>
            </button>
          );
        })}
      </div>

      <form
        onSubmit={handleUrlSubmit}
        className="flex flex-col gap-2 rounded-xl border border-[#e3dfd4] bg-white p-2.5 shadow-2xs sm:flex-row sm:items-center"
      >
        <div className="flex flex-1 items-center gap-2 px-2">
          <Globe className="h-4 w-4 shrink-0 text-stone-400" />
          <input
            type="url"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="Paste any live pricing page, promo terms, carrier tariff, or SLA URL (e.g. https://stripe.com/pricing)..."
            className="w-full bg-transparent text-sm text-[#141413] placeholder:text-stone-400 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#e3dfd4] bg-[#f7f6f2] px-2.5 py-1.5 text-xs text-stone-700 hover:bg-[#f1efe9]"
            title="Use Anchor Browser cloud Chromium for dynamic JS-rendered pricing pages"
          >
            <input
              type="checkbox"
              checked={useAnchorBrowser}
              onChange={(e) => setUseAnchorBrowser(e.target.checked)}
              className="rounded border-stone-300 accent-[#141413]"
            />
            <span>Anchor Browser (JS)</span>
          </label>

          <button
            type="submit"
            disabled={isLoading || !urlInput.trim()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#141413] px-4 py-2 text-xs font-semibold text-white transition hover:bg-stone-800 disabled:cursor-not-allowed disabled:opacity-45"
          >
            {isLoading && isLiveUrlMode ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            <span>Crawl &amp; Prove Loopholes</span>
          </button>
        </div>
      </form>
    </section>
  );
}
