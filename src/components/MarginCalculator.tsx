"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, Calculator } from "lucide-react";

/**
 * Interactive Policy Margin-at-Risk & Savings Calculator.
 * Transparent client-side arithmetic estimating monthly & annual margin protected
 * from promo stacking, carrier DIM waivers, or SLA refund loops.
 */
export function MarginCalculator() {
  const [monthlyOrders, setMonthlyOrders] = useState(25_000);
  const [avgOrderUsd, setAvgOrderUsd] = useState(200);
  const [exposedPct, setExposedPct] = useState(2.0);

  // Illustrative net loss factor per exposed transaction (45% of order/contract value)
  const lossFactor = 0.45;
  const exposedOrdersPerMonth = Math.round(monthlyOrders * (exposedPct / 100));
  const monthlyExposureUsd = Math.round(exposedOrdersPerMonth * avgOrderUsd * lossFactor);
  const annualExposureUsd = monthlyExposureUsd * 12;

  return (
    <div className="sheet overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule bg-inset px-5 py-3.5">
        <div className="flex items-center gap-2">
          <Calculator className="size-4 text-safe" />
          <h3 className="text-sm font-bold text-ink">
            Policy Margin-at-Risk &amp; Savings Calculator
          </h3>
        </div>
        <span className="font-mono text-[11px] text-ink-3">
          Transparent estimate · run your exact rules in /demo
        </span>
      </div>

      <div className="grid gap-6 p-5 lg:grid-cols-[1.25fr_0.75fr] lg:items-center">
        {/* Interactive Range Sliders */}
        <div className="space-y-4">
          <div>
            <div className="flex items-baseline justify-between text-xs">
              <label htmlFor="calc-orders" className="font-semibold text-ink">
                Monthly orders or enterprise accounts
              </label>
              <span className="font-mono text-sm font-bold tabular-nums text-ink">
                {monthlyOrders.toLocaleString("en-US")} / mo
              </span>
            </div>
            <input
              id="calc-orders"
              type="range"
              min={1000}
              max={250000}
              step={1000}
              value={monthlyOrders}
              onChange={(e) => setMonthlyOrders(Number(e.target.value))}
              className="mt-1.5 h-2 w-full cursor-pointer accent-ink"
            />
            <div className="mt-0.5 flex justify-between font-mono text-[10px] text-ink-3">
              <span>1,000</span>
              <span>125,000</span>
              <span>250,000</span>
            </div>
          </div>

          <div>
            <div className="flex items-baseline justify-between text-xs">
              <label htmlFor="calc-aov" className="font-semibold text-ink">
                Average order or contract value ($)
              </label>
              <span className="font-mono text-sm font-bold tabular-nums text-ink">
                ${avgOrderUsd.toLocaleString("en-US")}
              </span>
            </div>
            <input
              id="calc-aov"
              type="range"
              min={50}
              max={5000}
              step={25}
              value={avgOrderUsd}
              onChange={(e) => setAvgOrderUsd(Number(e.target.value))}
              className="mt-1.5 h-2 w-full cursor-pointer accent-ink"
            />
            <div className="mt-0.5 flex justify-between font-mono text-[10px] text-ink-3">
              <span>$50</span>
              <span>$2,500</span>
              <span>$5,000</span>
            </div>
          </div>

          <div>
            <div className="flex items-baseline justify-between text-xs">
              <label htmlFor="calc-exposed" className="font-semibold text-ink">
                Share exposed to promo stacking, DIM waivers, or SLA loops
              </label>
              <span className="font-mono text-sm font-bold tabular-nums text-loss">
                {exposedPct.toFixed(1)}%
              </span>
            </div>
            <input
              id="calc-exposed"
              type="range"
              min={0.5}
              max={10}
              step={0.5}
              value={exposedPct}
              onChange={(e) => setExposedPct(Number(e.target.value))}
              className="mt-1.5 h-2 w-full cursor-pointer accent-loss"
            />
            <div className="mt-0.5 flex justify-between font-mono text-[10px] text-ink-3">
              <span>0.5% (low)</span>
              <span>5.0%</span>
              <span>10.0% (heavy promos)</span>
            </div>
          </div>
        </div>

        {/* Live Calculated Output Card */}
        <div className="console-surface flex flex-col justify-between gap-4 p-5">
          <div className="space-y-3 font-mono">
            <div>
              <p className="text-[11px] uppercase tracking-wider text-console-muted">
                Estimated Monthly Margin Protected
              </p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-emerald-400">
                ${monthlyExposureUsd.toLocaleString("en-US")}
                <span className="ml-1 text-xs font-normal text-console-muted">/ mo</span>
              </p>
            </div>

            <div className="border-t border-console-rule pt-3">
              <p className="text-[11px] uppercase tracking-wider text-console-muted">
                Annualized Margin Protected
              </p>
              <p className="mt-1 text-3xl font-bold tabular-nums text-white">
                ${annualExposureUsd.toLocaleString("en-US")}
                <span className="ml-1 text-xs font-normal text-console-muted">/ yr</span>
              </p>
            </div>

            <p className="font-sans text-[11px] leading-relaxed text-console-muted">
              Formula: {exposedOrdersPerMonth.toLocaleString("en-US")} exposed orders/mo × $
              {avgOrderUsd.toLocaleString("en-US")} × 45% avg breach depth. Run your real policy
              for exact Z3-proven exposure.
            </p>
          </div>

          <Link
            href="/demo"
            className="btn min-h-10 w-full border-emerald-500 bg-emerald-600 text-xs text-white hover:border-emerald-400 hover:bg-emerald-500"
          >
            Start Free Audit — No Signup
            <ArrowRight className="size-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}
