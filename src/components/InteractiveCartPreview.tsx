"use client";

import React, { useState } from "react";
import { Cpu, ShieldAlert, ShieldCheck } from "lucide-react";

interface OfferToggle {
  id: string;
  code: string;
  label: string;
  kind: "pct" | "flat";
  value: number;
}

const OFFERS: OfferToggle[] = [
  { id: "welcome20", code: "WELCOME20", label: "−20%", kind: "pct", value: 0.2 },
  { id: "vip50", code: "VIP50", label: "−$50", kind: "flat", value: 50 },
  { id: "bundle15", code: "BUNDLE15", label: "−15%", kind: "pct", value: 0.15 },
  { id: "referral30", code: "REFERRAL30", label: "−$30", kind: "flat", value: 30 },
  { id: "loyalty50", code: "5,000 PTS", label: "−$50", kind: "flat", value: 50 },
];

const CART_SUBTOTAL = 200;
const COGS = 110; // 55% COGS
const SHIP_COST = 15;

/**
 * Pure client-side interactive checkout simulator for the landing page hero.
 * Zero network calls — lets anyone click promo codes & flip v1 <-> v2 patched
 * to feel in 2 seconds how pricing rules break and how Z3-patched rules seal them.
 */
export function InteractiveCartPreview() {
  const [patched, setPatched] = useState(false);
  const [active, setActive] = useState<Record<string, boolean>>({
    welcome20: true,
    vip50: true,
    bundle15: true,
    referral30: true,
    loyalty50: true,
  });

  const toggleOffer = (id: string) => {
    setActive((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  // Exact v1 vs v2 math matching RuleBreak's ecommerce_promo preset
  const pctList = OFFERS.filter((o) => o.kind === "pct" && active[o.id]).map(
    (o) => o.value * CART_SUBTOTAL,
  );
  const flatList = OFFERS.filter((o) => o.kind === "flat" && active[o.id]).map((o) => o.value);

  const rawDiscount = patched
    ? Math.min(
        Math.max(0, ...pctList) + Math.max(0, ...flatList),
        0.3 * CART_SUBTOTAL, // hard 30% cap + mutual exclusivity
      )
    : Math.min(
        CART_SUBTOTAL,
        pctList.reduce((a, b) => a + b, 0) + flatList.reduce((a, b) => a + b, 0),
      );

  const customerPays = Math.max(0, CART_SUBTOTAL - rawDiscount);
  const freeShip = patched ? customerPays >= 150 : CART_SUBTOTAL >= 100;
  const shipSubsidy = freeShip ? SHIP_COST : 0;
  const netMargin = customerPays - COGS - shipSubsidy;
  const losing = netMargin < 0;

  return (
    <div className="console-surface relative overflow-hidden p-5">
      {/* Ambient top glow reflecting current state */}
      <div
        aria-hidden
        className={`pointer-events-none absolute -top-20 right-0 h-44 w-64 rounded-full blur-3xl transition-colors duration-500 ${
          losing ? "bg-rose-500/20" : "bg-emerald-500/20"
        }`}
      />

      {/* Top console header + Policy Mode Toggle */}
      <div className="relative flex flex-wrap items-center justify-between gap-2 border-b border-console-rule pb-3">
        <div className="flex items-center gap-2 font-mono text-[11px]">
          <Cpu className={`size-3.5 ${losing ? "text-rose-400" : "text-emerald-400"}`} />
          <span className="font-semibold text-console-ink">Interactive Cart Simulator</span>
        </div>

        <div
          role="group"
          aria-label="Policy version"
          className="flex rounded-md border border-console-rule bg-console-2 p-0.5 font-mono text-[11px]"
        >
          <button
            type="button"
            aria-pressed={!patched}
            onClick={() => setPatched(false)}
            className={`rounded px-2.5 py-1 font-semibold transition-colors ${
              !patched ? "bg-rose-600 text-white" : "text-console-muted hover:text-console-ink"
            }`}
          >
            Old Policy (v1)
          </button>
          <button
            type="button"
            aria-pressed={patched}
            onClick={() => setPatched(true)}
            className={`rounded px-2.5 py-1 font-semibold transition-colors ${
              patched ? "bg-emerald-600 text-white" : "text-console-muted hover:text-console-ink"
            }`}
          >
            Z3 Patched (v2)
          </button>
        </div>
      </div>

      {/* Clickable Promo Code Chips */}
      <div className="relative mt-4">
        <div className="flex items-center justify-between text-[11px] text-console-muted">
          <span>Click promo codes on a $200 cart:</span>
          <span className="font-mono text-console-ink">Cart: $200.00</span>
        </div>

        <div className="mt-2 flex flex-wrap gap-1.5">
          {OFFERS.map((o) => {
            const on = active[o.id];
            return (
              <button
                key={o.id}
                type="button"
                aria-pressed={on}
                onClick={() => toggleOffer(o.id)}
                className={`flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 font-mono text-[11px] font-medium transition-all ${
                  on
                    ? patched
                      ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-200"
                      : "border-rose-500/50 bg-rose-500/15 text-rose-200"
                    : "border-console-rule bg-console-2 text-console-muted hover:border-console-muted"
                }`}
              >
                <span>{o.code}</span>
                <span className="opacity-75">{o.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Live Calculated Store Receipt */}
      <div className="relative mt-4 rounded-lg border border-console-rule bg-console-2/90 p-4 font-mono text-xs">
        <div className="space-y-1.5">
          <div className="flex justify-between text-console-muted">
            <span>Cart subtotal</span>
            <span className="text-console-ink">$200.00</span>
          </div>
          <div className="flex justify-between text-console-muted">
            <span>{patched ? "Patched discount (30% cap)" : "Stacked discounts applied"}</span>
            <span className={losing ? "text-rose-400" : "text-emerald-400"}>
              −${rawDiscount.toFixed(2)}
            </span>
          </div>
          <div className="flex justify-between border-t border-console-rule pt-1.5 font-semibold text-console-ink">
            <span>Customer pays</span>
            <span>${customerPays.toFixed(2)}</span>
          </div>
          <div className="flex justify-between text-[11px] text-console-muted">
            <span>Your costs ($110 goods {freeShip ? "+ $15 free ship" : ""})</span>
            <span>−${(COGS + shipSubsidy).toFixed(2)}</span>
          </div>
        </div>

        {/* Bottom Verdict Box */}
        <div
          className={`mt-3.5 flex items-center justify-between rounded-md border px-3.5 py-2.5 transition-colors duration-300 ${
            losing
              ? "border-rose-500/50 bg-rose-500/15"
              : "border-emerald-500/50 bg-emerald-500/15"
          }`}
        >
          <div className="flex items-center gap-2">
            {losing ? (
              <ShieldAlert className="size-4 text-rose-400" />
            ) : (
              <ShieldCheck className="size-4 text-emerald-400" />
            )}
            <div>
              <span
                className={`block text-[11px] font-bold uppercase tracking-wider ${
                  losing ? "text-rose-300" : "text-emerald-300"
                }`}
              >
                {losing ? "Net Margin Loss (SAT)" : patched ? "4/4 UNSAT · Protected" : "Safe Margin"}
              </span>
              <span className="block font-sans text-[11px] text-console-muted">
                {losing
                  ? `If 10k orders do this: −$${Math.abs(netMargin * 10000).toLocaleString()}`
                  : patched
                    ? "No combination of codes can lose money"
                    : "Try turning on more promo codes above"}
              </span>
            </div>
          </div>
          <span
            className={`text-xl font-bold tabular-nums ${
              losing ? "text-rose-400" : "text-emerald-400"
            }`}
          >
            {netMargin < 0 ? `−$${Math.abs(netMargin).toFixed(2)}` : `+$${netMargin.toFixed(2)}`}
          </span>
        </div>
      </div>

      {/* Interactive prompt hint */}
      <div className="relative mt-3 flex items-center justify-between text-[11px] text-console-muted">
        <span>Try switching to {patched ? "Old Policy (v1)" : "Z3 Patched (v2)"} above</span>
        <span className="font-mono text-emerald-400">z3-5.5.0</span>
      </div>
    </div>
  );
}
