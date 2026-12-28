"use client";

import React, { useEffect, useState } from "react";
import {
  Cloud,
  Cpu,
  CreditCard,
  Package,
  Pause,
  Play,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
} from "lucide-react";

interface ScenarioToggle {
  id: string;
  code: string;
  label: string;
}

interface HeroScenarioDef {
  id: string;
  shortName: string;
  icon: "shop" | "parcel" | "cloud" | "card";
  baseContext: string;
  prompt: string;
  toggles: ScenarioToggle[];
  defaultActive: Record<string, boolean>;
  compute: (
    active: Record<string, boolean>,
    patched: boolean,
  ) => {
    lines: Array<{ label: string; value: string; tone?: "loss" | "safe" | "muted" | "ink" }>;
    verdictLabel: string;
    verdictSub: string;
    verdictAmount: string;
    losing: boolean;
  };
}

const CYCLE_MS = 5500;

const HERO_SCENARIOS: HeroScenarioDef[] = [
  {
    id: "ecommerce_promo",
    shortName: "Store Promos",
    icon: "shop",
    baseContext: "Cart: $200.00",
    prompt: "Toggle promo codes on a $200 cart:",
    toggles: [
      { id: "welcome20", code: "WELCOME20", label: "−20%" },
      { id: "vip50", code: "VIP50", label: "−$50" },
      { id: "bundle15", code: "BUNDLE15", label: "−15%" },
      { id: "referral30", code: "REFERRAL30", label: "−$30" },
      { id: "loyalty50", code: "5,000 PTS", label: "−$50" },
    ],
    defaultActive: {
      welcome20: true,
      vip50: true,
      bundle15: true,
      referral30: true,
      loyalty50: true,
    },
    compute: (active, patched) => {
      const cart = 200;
      const pcts = [
        active.welcome20 ? 0.2 * cart : 0,
        active.bundle15 ? 0.15 * cart : 0,
      ];
      const flats = [
        active.vip50 ? 50 : 0,
        active.referral30 ? 30 : 0,
        active.loyalty50 ? 50 : 0,
      ];
      const disc = patched
        ? Math.min(Math.max(...pcts) + Math.max(...flats), 0.3 * cart)
        : Math.min(cart, pcts.reduce((a, b) => a + b, 0) + flats.reduce((a, b) => a + b, 0));
      const paid = Math.max(0, cart - disc);
      const freeShip = patched ? paid >= 150 : cart >= 100;
      const costs = 110 + (freeShip ? 15 : 0);
      const net = paid - costs;
      const losing = net < 0;
      return {
        lines: [
          { label: "Cart subtotal", value: "$200.00", tone: "ink" },
          {
            label: patched ? "Patched discount (30% cap)" : "Stacked discounts",
            value: `−$${disc.toFixed(2)}`,
            tone: losing ? "loss" : "safe",
          },
          { label: "Customer pays", value: `$${paid.toFixed(2)}`, tone: "ink" },
          {
            label: `Your costs ($110 goods${freeShip ? " + $15 free ship" : ""})`,
            value: `−$${costs.toFixed(2)}`,
            tone: "muted",
          },
        ],
        verdictLabel: losing ? "Net Margin Loss (SAT)" : patched ? "4/4 UNSAT · Protected" : "Safe Margin",
        verdictSub: losing
          ? `10k orders like this: −$${Math.abs(net * 10000).toLocaleString()}`
          : patched
            ? "0 promo combinations can ever lose money"
            : "Toggle more codes above to test stacking",
        verdictAmount: net < 0 ? `−$${Math.abs(net).toFixed(2)}` : `+$${net.toFixed(2)}`,
        losing,
      };
    },
  },
  {
    id: "ups_carrier_surcharges",
    shortName: "UPS Surcharges",
    icon: "parcel",
    baseContext: "Parcel: 70 lb · Oversize",
    prompt: "Toggle shipper contract waivers:",
    toggles: [
      { id: "dim_waiver", code: "DIM_WAIVER", label: "No dim wt" },
      { id: "vol_rebate", code: "VOL_REBATE", label: "−35%" },
      { id: "lps_surcharge", code: "LARGE PKG", label: "+$185" },
      { id: "peak", code: "PEAK SEASON", label: "+$65" },
    ],
    defaultActive: {
      dim_waiver: true,
      vol_rebate: true,
      lps_surcharge: true,
      peak: true,
    },
    compute: (active, patched) => {
      const carrierCost = 342.5 + (active.peak ? 38 : 0);
      const baseRate = active.dim_waiver && !patched ? 148.0 : 395.0;
      const surcharges = (active.lps_surcharge ? 185 : 0) + (active.peak ? 65 : 0);
      const billedGross = active.dim_waiver && !patched ? baseRate + 31.5 : baseRate + surcharges;
      const rebate = active.vol_rebate ? (patched ? 0.15 : 0.35) * billedGross : 0;
      const billedNet = billedGross - rebate;
      const net = billedNet - carrierCost;
      const losing = net < 0;
      return {
        lines: [
          { label: "Actual carrier linehaul & handling cost", value: `−$${carrierCost.toFixed(2)}`, tone: "muted" },
          {
            label: patched ? "Dim-floor enforced billable rate" : "Waived billable base + surcharges",
            value: `$${billedGross.toFixed(2)}`,
            tone: "ink",
          },
          {
            label: patched ? "Capped volume rebate (15% max)" : "Stacked volume rebate (35%)",
            value: `−$${rebate.toFixed(2)}`,
            tone: losing ? "loss" : "safe",
          },
          { label: "Net billed to shipper", value: `$${billedNet.toFixed(2)}`, tone: "ink" },
        ],
        verdictLabel: losing ? "Below-Cost Parcel (SAT)" : patched ? "4/4 UNSAT · Floor Held" : "Positive Yield",
        verdictSub: losing
          ? `10k parcels like this: −$${Math.abs(net * 10000).toLocaleString()}`
          : "Dimensional cost floor blocks negative-yield waivers",
        verdictAmount: net < 0 ? `−$${Math.abs(net).toFixed(2)}` : `+$${net.toFixed(2)}`,
        losing,
      };
    },
  },
  {
    id: "saas_sla_refund",
    shortName: "SaaS SLA",
    icon: "cloud",
    baseContext: "Plan: $25,000 / mo",
    prompt: "Toggle outage credits & refund rights:",
    toggles: [
      { id: "sla_50", code: "UPTIME <95%", label: "50% credit" },
      { id: "repeat_30", code: "REPEAT SLA", label: "+30% credit" },
      { id: "api_50", code: "API BONUS", label: "+50% credit" },
      { id: "refund_100", code: "30D REFUND", label: "100% cash" },
    ],
    defaultActive: {
      sla_50: true,
      repeat_30: true,
      api_50: true,
      refund_100: true,
    },
    compute: (active, patched) => {
      const mrc = 25000;
      const creditsPct =
        (active.sla_50 ? 0.5 : 0) + (active.repeat_30 ? 0.3 : 0) + (active.api_50 ? 0.5 : 0);
      const refundPct = active.refund_100 ? 1.0 : 0;
      const totalPayoutPct = patched
        ? Math.min(1.0, active.refund_100 ? 1.0 : Math.min(0.5, creditsPct))
        : creditsPct + refundPct;
      const payout = mrc * totalPayoutPct;
      const retained = mrc - payout;
      const losing = retained < 0;
      return {
        lines: [
          { label: "Monthly contract revenue (MRC)", value: "$25,000.00", tone: "ink" },
          {
            label: patched ? "Single-remedy cap (≤100%)" : "Combined SLA credits + refund",
            value: `−$${payout.toLocaleString("en-US", { minimumFractionDigits: 2 })} (${Math.round(totalPayoutPct * 100)}%)`,
            tone: losing ? "loss" : "safe",
          },
          { label: "Net retained revenue", value: `${retained < 0 ? "−" : ""}$${Math.abs(retained).toLocaleString("en-US", { minimumFractionDigits: 2 })}`, tone: "ink" },
        ],
        verdictLabel: losing ? "230% Double-Dip Payout (SAT)" : patched ? "4/4 UNSAT · Cap Sealed" : "Within Invoice",
        verdictSub: losing
          ? "Credits + cash refund pay back more than the customer paid"
          : "Refund cancels credits — payout can never exceed 100% of MRC",
        verdictAmount: retained < 0 ? `−$${Math.abs(retained).toLocaleString()}` : `+$${retained.toLocaleString()}`,
        losing,
      };
    },
  },
  {
    id: "fintech_reg_z_fees",
    shortName: "Card Caps",
    icon: "card",
    baseContext: "Credit Limit: $500",
    prompt: "Toggle starter card fees (Reg Z 25% cap = $125):",
    toggles: [
      { id: "annual", code: "ANNUAL", label: "$195" },
      { id: "program", code: "PROGRAM", label: "$120" },
      { id: "monthly", code: "MONTHLY×12", label: "$120" },
      { id: "auth_user", code: "EXTRA CARD", label: "$85" },
    ],
    defaultActive: {
      annual: true,
      program: true,
      monthly: true,
      auth_user: true,
    },
    compute: (active, patched) => {
      const regZCap = 125; // 25% of $500 initial limit
      const rawFees =
        (active.annual ? 195 : 0) +
        (active.program ? 120 : 0) +
        (active.monthly ? 120 : 0) +
        (active.auth_user ? 85 : 0);
      const charged = patched ? Math.min(rawFees, regZCap) : rawFees;
      const overcharge = Math.max(0, charged - regZCap);
      const losing = overcharge > 0;
      return {
        lines: [
          { label: "Reg Z Year-1 statutory cap (25% of $500)", value: "$125.00", tone: "muted" },
          {
            label: patched ? "Auto-capped cardholder fees" : "Unbounded starter fees billed",
            value: `$${charged.toFixed(2)}`,
            tone: losing ? "loss" : "safe",
          },
          {
            label: "Illegal statutory overcharge",
            value: `$${overcharge.toFixed(2)}`,
            tone: losing ? "loss" : "safe",
          },
        ],
        verdictLabel: losing ? "Federal Cap Breach (SAT)" : patched ? "4/4 UNSAT · Compliant" : "Compliant",
        verdictSub: losing
          ? `10k accounts like this: $${(overcharge * 10000).toLocaleString()} penalty exposure`
          : "Hard statutory ceiling prevents Reg Z 25% & MLA 36% breaches",
        verdictAmount: losing ? `$${overcharge.toFixed(2)} over` : "$0.00 breach",
        losing,
      };
    },
  },
];

function ScenarioIcon({ kind }: { kind: HeroScenarioDef["icon"] }) {
  const cls = "size-3.5 shrink-0";
  if (kind === "shop") return <ShoppingBag className={cls} />;
  if (kind === "parcel") return <Package className={cls} />;
  if (kind === "cloud") return <Cloud className={cls} />;
  return <CreditCard className={cls} />;
}

/**
 * Cycles smoothly through all 4 domain examples every 5.5s on the landing page hero.
 * Pauses automatically on hover or user click so visitors can play with any toggle
 * or flip Old Policy (v1) <-> Z3 Patched (v2) live at 60fps with zero network calls.
 */
export function InteractiveCartPreview() {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hovering, setHovering] = useState(false);
  const [patchedByScenario, setPatchedByScenario] = useState<Record<string, boolean>>({});
  const [togglesByScenario, setTogglesByScenario] = useState<
    Record<string, Record<string, boolean>>
  >(() =>
    Object.fromEntries(HERO_SCENARIOS.map((s) => [s.id, { ...s.defaultActive }])),
  );

  const autoPlaying = !paused && !hovering;

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!autoPlaying) return;

    const timer = setInterval(() => {
      setIndex((prev) => (prev + 1) % HERO_SCENARIOS.length);
    }, CYCLE_MS);
    return () => clearInterval(timer);
  }, [autoPlaying]);

  const scenario = HERO_SCENARIOS[index];
  const patched = Boolean(patchedByScenario[scenario.id]);
  const activeMap = togglesByScenario[scenario.id] ?? scenario.defaultActive;
  const result = scenario.compute(activeMap, patched);

  const toggleRule = (toggleId: string) => {
    setPaused(true);
    setTogglesByScenario((prev) => ({
      ...prev,
      [scenario.id]: {
        ...(prev[scenario.id] ?? scenario.defaultActive),
        [toggleId]: !(prev[scenario.id]?.[toggleId] ?? true),
      },
    }));
  };

  const setPatched = (next: boolean) => {
    setPaused(true);
    setPatchedByScenario((prev) => ({ ...prev, [scenario.id]: next }));
  };

  return (
    <div
      onMouseEnter={() => setHovering(true)}
      onMouseLeave={() => setHovering(false)}
      className="console-surface relative overflow-hidden p-5"
    >
      <div
        aria-hidden
        className={`pointer-events-none absolute -top-20 right-0 h-44 w-64 rounded-full blur-3xl transition-colors duration-500 ${
          result.losing ? "bg-rose-500/20" : "bg-emerald-500/20"
        }`}
      />

      {/* 4-Example Auto-Cycling Selector Bar with 5.5s progress indicator */}
      <div
        role="tablist"
        aria-label="Live hero examples"
        className="relative grid grid-cols-2 gap-1.5 border-b border-console-rule pb-3.5 sm:grid-cols-4"
      >
        {HERO_SCENARIOS.map((item, idx) => {
          const isCurrent = idx === index;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={isCurrent}
              onClick={() => {
                setIndex(idx);
                setPaused(false);
              }}
              className={`relative overflow-hidden rounded-md border px-2 py-1.5 text-left font-mono text-[11px] transition-colors ${
                isCurrent
                  ? "border-emerald-400/60 bg-console-2 font-semibold text-console-ink"
                  : "border-console-rule bg-console/60 text-console-muted hover:border-console-muted hover:text-console-ink"
              }`}
            >
              <span className="flex items-center gap-1.5 truncate">
                <ScenarioIcon kind={item.icon} />
                <span className="truncate">{item.shortName}</span>
              </span>
              {isCurrent && (
                <span
                  aria-hidden
                  className="absolute inset-x-0 bottom-0 h-0.5 bg-console-rule"
                >
                  <span
                    key={`${item.id}-${autoPlaying ? "play" : "hold"}`}
                    className={`block h-full bg-emerald-400 ${autoPlaying ? "timer-fill" : "w-full"}`}
                  />
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Mode Header + Old v1 vs Z3 Patched v2 switch */}
      <div className="relative mt-3.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-mono text-[11px]">
          <Cpu className={`size-3.5 ${result.losing ? "text-rose-400" : "text-emerald-400"}`} />
          <span className="font-semibold text-console-ink">{scenario.baseContext}</span>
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

      {/* Animated Scenario Body */}
      <div key={scenario.id} className="settle relative mt-3.5">
        <p className="text-[11px] text-console-muted">{scenario.prompt}</p>

        <div className="mt-2 flex flex-wrap gap-1.5">
          {scenario.toggles.map((t) => {
            const on = Boolean(activeMap[t.id]);
            return (
              <button
                key={t.id}
                type="button"
                aria-pressed={on}
                onClick={() => toggleRule(t.id)}
                className={`flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 font-mono text-[11px] font-medium transition-all ${
                  on
                    ? patched
                      ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-200"
                      : "border-rose-500/50 bg-rose-500/15 text-rose-200"
                    : "border-console-rule bg-console-2 text-console-muted hover:border-console-muted"
                }`}
              >
                <span>{t.code}</span>
                <span className="opacity-75">{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Live Calculated Receipt */}
        <div className="mt-3.5 rounded-lg border border-console-rule bg-console-2/90 p-3.5 font-mono text-xs">
          <div className="space-y-1.5">
            {result.lines.map((line) => (
              <div key={line.label} className="flex justify-between gap-3">
                <span className="truncate text-console-muted">{line.label}</span>
                <span
                  className={`shrink-0 font-semibold tabular-nums ${
                    line.tone === "loss"
                      ? "text-rose-400"
                      : line.tone === "safe"
                        ? "text-emerald-400"
                        : line.tone === "muted"
                          ? "text-console-muted"
                          : "text-console-ink"
                  }`}
                >
                  {line.value}
                </span>
              </div>
            ))}
          </div>

          <div
            className={`mt-3 flex items-center justify-between gap-2 rounded-md border px-3 py-2.5 transition-colors duration-300 ${
              result.losing
                ? "border-rose-500/50 bg-rose-500/15"
                : "border-emerald-500/50 bg-emerald-500/15"
            }`}
          >
            <div className="flex min-w-0 items-center gap-2">
              {result.losing ? (
                <ShieldAlert className="size-4 shrink-0 text-rose-400" />
              ) : (
                <ShieldCheck className="size-4 shrink-0 text-emerald-400" />
              )}
              <div className="min-w-0">
                <span
                  className={`block text-[11px] font-bold uppercase tracking-wider ${
                    result.losing ? "text-rose-300" : "text-emerald-300"
                  }`}
                >
                  {result.verdictLabel}
                </span>
                <span className="block truncate font-sans text-[11px] text-console-muted">
                  {result.verdictSub}
                </span>
              </div>
            </div>
            <span
              className={`shrink-0 text-lg font-bold tabular-nums ${
                result.losing ? "text-rose-400" : "text-emerald-400"
              }`}
            >
              {result.verdictAmount}
            </span>
          </div>
        </div>
      </div>

      {/* Footer Auto-Cycle Control */}
      <div className="relative mt-3 flex items-center justify-between text-[11px] text-console-muted">
        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          className="inline-flex items-center gap-1.5 font-mono hover:text-console-ink"
        >
          {paused ? <Play className="size-3 fill-current" /> : <Pause className="size-3" />}
          {paused
            ? "Paused · click to auto-cycle"
            : hovering
              ? "Paused while inspecting"
              : `Auto-cycling ${index + 1}/4 every 5.5s`}
        </button>
        <span className="font-mono text-emerald-400">z3-5.5.0</span>
      </div>
    </div>
  );
}
