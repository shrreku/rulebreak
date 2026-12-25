# RuleBreak — Live Pricing, Promo & Policy Loophole Prover

> Paste any pricing page, promo terms, carrier rate card, or SLA URL. Compiles rules with exact verbatim clause span citations, proves money-losing loopholes via **Z3 SMT**, auto-patches with a universal **UNSAT** safety proof, and runs a **10,000-order shadow replay**.

Built from scratch for **Build Break (Convex Hackathon — Week 2 MVP, Dec 2026)**.

## Architecture & Build Break Partner Stack

| Partner | Load-Bearing Role | Key Files |
|---|---|---|
| **Convex** | Reactive pipeline state (`useQuery`), `ctx.scheduler` multi-stage orchestration, `searchIndex` over verbatim clauses, `crons.ts` scheduled Policy Drift Watch, `httpRouter` proof webhooks, and `ctx.storage` artifacts | `convex/schema.ts`, `convex/audits.ts`, `convex/pipeline.ts`, `convex/watches.ts`, `convex/crons.ts`, `convex/http.ts`, `src/lib/convexClient.tsx` |
| **Firecrawl** | Live URL → structured Markdown extraction for auditing arbitrary pricing/promo/SLA URLs | `src/lib/partners/firecrawl.ts`, `convex/pipeline.ts`, `convex/watches.ts` |
| **Daytona** | Isolated remote Linux + Python + Z3 SMT cloud sandboxes (offloading native Z3 solving outside Convex V8) | `src/lib/partners/daytona.ts`, `convex/pipeline.ts` |
| **Anchor Browser** | Cloud Chromium extraction for JS-rendered dynamic pricing & checkout pages | `src/lib/partners/anchorbrowser.ts`, `convex/pipeline.ts` |
| **WorkOS** | Optional AuthKit SSO for saving private Policy Drift Watches (**zero login required for the public judge demo**) | `convex/auth.config.ts`, `src/lib/partners/workos.ts`, `src/app/api/auth/[...auth]/route.ts` |
| **Sentry** | Distributed span tracing & error capture across Next.js routes and Z3 proof runs | `sentry.*.config.ts`, `next.config.ts`, `src/lib/partners/sentry.ts`, `src/app/global-error.tsx` |

### Zero-Silent-Fakes Transparency
When partner cloud API keys are absent locally, RuleBreak runs genuine **Python + Z3 5.5.0** formal proofs on the local runtime and transparently displays a **`Local Verified Engine (Z3)`** badge across the UI and API responses. Supplying partner credentials in `.env.local` flips each partner into **Live Cloud Mode** immediately.

## 4 Built-in Domain Presets + Paste Any Live URL
1. **E-Commerce Promo Stack** — Z3 proves `$200.00 cart + WELCOME20 + VIP50 + BUNDLE15 + REFERRAL30 + LOYALTY50 + FREE_SHIP → -$125.00 net margin ($1.25M exposure / 10k orders)`; auto-patch proves `4/4 invariants UNSAT` and saves `$82,063` across 10,000 realistic orders.
2. **UPS Carrier Surcharge Rules** — Z3 proves oversized `DIM_WAIVER` + 45% whole-invoice rebate yield collapse; auto-patch caps the alternate 166 divisor to `<= 5,184 cu in`, protects accessorials/fuel, and proves `4/4 invariants UNSAT`.
3. **SaaS Refund & SLA Terms** — Z3 proves stacked availability/latency/support SLA credits + 30-day unconditional refund (`>200% MRC` payout); auto-patch enforces mutually exclusive 30% SLA cap + refund exclusivity (`4/4 UNSAT`).
4. **Fintech Reg Z Fee Caps** — Z3 proves `$300` starter credit limit cards breaching **Reg Z 12 CFR §1026.52(a)** 25% first-year cap & **MLA 36% MAPR** cap; auto-patch enforces statutory ceilings (`4/4 UNSAT`).
5. **Paste Any Live URL** — Crawls any public pricing/promo URL via Firecrawl or Anchor Browser (or verified direct HTTP locally), gates every extracted rule through character-exact verbatim span verification, and runs real Z3 SAT/UNSAT proofs + 10k replay.

## Quickstart (Zero Keys Required)

```bash
# 1. Python + Z3 engine setup
uv venv .venv --python 3.13
uv pip install --python .venv/bin/python z3-solver pytest
uv pip install --python .venv/bin/python --no-deps -e engine

# 2. Frontend + Convex dependencies
pnpm install

# 3. Verify Python + Z3 tests, TypeScript tests, and static preflight
pnpm test:py
pnpm test:ts
pnpm typecheck

# 4. Run locally (zero-login demo opens immediately on http://localhost:3000)
pnpm dev
```

## Flipping to Live Cloud Partners (Deployment Checklist)

Copy `.env.example` to `.env.local` and add:
- **Convex (Mandatory):** Run `npx convex dev` (dev) or `npx convex deploy` (prod) to populate `CONVEX_DEPLOYMENT` and `NEXT_PUBLIC_CONVEX_URL`.
- **Daytona:** Set `DAYTONA_API_KEY` (and optional `DAYTONA_API_URL`) in `.env.local` and Convex Dashboard env vars.
- **Firecrawl:** Set `FIRECRAWL_API_KEY` in `.env.local` and Convex Dashboard env vars.
- **Anchor Browser:** Set `ANCHORBROWSER_API_KEY` in `.env.local` and Convex Dashboard env vars.
- **WorkOS (Optional):** Set `WORKOS_API_KEY`, `WORKOS_CLIENT_ID`, and `WORKOS_REDIRECT_URI` (plus `WORKOS_CLIENT_ID` in Convex env vars).
- **Sentry (Optional):** Set `SENTRY_DSN`, `NEXT_PUBLIC_SENTRY_DSN`, and `SENTRY_AUTH_TOKEN`.

See [`hackathon.md`](./hackathon.md) for the structured Build Break evidence log.
