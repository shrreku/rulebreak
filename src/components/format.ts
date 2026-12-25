/** Display helpers shared by the receipt, patch, and drift panels. */

export type FactValue = string | number | boolean;

export function money(n: number, digits = 2): string {
  const formatted = Math.abs(n).toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
  return `${n < 0 ? "\u2212" : ""}$${formatted}`;
}

export function count(n: number): string {
  return n.toLocaleString("en-US");
}

export function ms(n: number): string {
  if (n >= 1000) return `${(n / 1000).toFixed(2)} s`;
  return `${n.toFixed(n < 10 ? 2 : 1)} ms`;
}

/** Engine summaries print negatives as "$-264.30" or "-$125.00". Show one form. */
export function tidyMoney(text: string): string {
  return text.replace(/\$-(?=\d)/g, "\u2212$").replace(/(^|[\s(])-\$(?=\d)/g, "$1\u2212$");
}

interface DomainWording {
  unit: string;
  units: string;
  /** Completes "One {unit} ___ $125.00". */
  verb: string;
}

const DEFAULT_WORDING: DomainWording = { unit: "order", units: "orders", verb: "loses" };

const DOMAIN_WORDING: Record<string, DomainWording> = {
  ups_carrier_surcharges: { unit: "parcel", units: "parcels", verb: "loses" },
  saas_sla_refund: { unit: "account", units: "accounts", verb: "loses" },
  fintech_reg_z_fees: { unit: "account", units: "accounts", verb: "is overcharged" },
};

export function wordingFor(presetId?: string): DomainWording {
  return (presetId && DOMAIN_WORDING[presetId]) || DEFAULT_WORDING;
}

const ACRONYMS: Record<string, string> = {
  api: "API",
  cogs: "COGS",
  mla: "MLA",
  mrc: "MRC",
  sla: "SLA",
  url: "URL",
};

const LABELS: Record<string, string> = {
  apply_flat_credit: "Flat credit applied",
  apply_pct_offer_a: "Percentage offer A applied",
  apply_pct_offer_b: "Percentage offer B applied",
  apply_secondary_credit: "Second credit applied",
  cancel_within_30d: "Cancels within 30 days",
  has_dim_waiver: "DIM_WAIVER applied",
  has_volume_rebate: "Volume rebate applied",
  is_first_year: "First year",
  is_mla_covered: "MLA covered",
  is_peak_season: "Peak season",
  is_residential: "Residential",
  payout_pct_of_mrc: "Payout as share of MRC",
  reg_z_25_pct_limit_usd: "Reg Z 25% limit",
  mla_36_pct_limit_usd: "MLA 36% limit",
};

function labelFor(key: string): string {
  if (LABELS[key]) return LABELS[key];
  if (key.startsWith("promo_")) return `${key.slice(6).toUpperCase()} applied`;
  const words = key
    .replace(/_(usd|pct|lb|in)$/, "")
    .split("_")
    .map((w) => ACRONYMS[w] ?? w);
  const text = words.join(" ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function valueFor(key: string, value: FactValue): string {
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "string") return value;
  if (key.endsWith("_usd") || key === "cart_subtotal") return money(value);
  const plain = value.toLocaleString("en-US", { maximumFractionDigits: 2 });
  if (/(^|_)pct(_|$)/.test(key)) return `${plain}%`;
  if (key.endsWith("_lb")) return `${plain} lb`;
  if (key === "cubic_inches") return `${plain} in\u00b3`;
  if (key.endsWith("_in")) return `${plain} in`;
  return plain;
}

export interface Fact {
  key: string;
  label: string;
  value: string;
  /** Boolean inputs that are off recede so the active ones read first. */
  quiet: boolean;
}

export function toFacts(record: Record<string, FactValue>): Fact[] {
  return Object.entries(record).map(([key, value]) => ({
    key,
    label: labelFor(key),
    value: valueFor(key, value),
    quiet: value === false,
  }));
}

/** Economics rows that only restate the headline metric. */
const RESTATES_PRIMARY = new Set([
  "primary_metric_label",
  "primary_metric_usd",
  "exposure_per_order_usd",
  "net_margin_usd",
  "carrier_net_yield_usd",
  "net_retained_usd",
  "statutory_overcharge_usd",
]);

export interface Ledger {
  lines: Fact[];
  totalLabel: string;
  total: number;
}

export function toLedger(economics: Record<string, string | number>): Ledger {
  const lines = toFacts(
    Object.fromEntries(Object.entries(economics).filter(([k]) => !RESTATES_PRIMARY.has(k))),
  );
  return {
    lines,
    totalLabel: String(economics.primary_metric_label ?? "Net result"),
    total: Number(economics.primary_metric_usd ?? 0),
  };
}
