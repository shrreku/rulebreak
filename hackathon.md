# Hackathon log

- **Project:** RuleBreak
- **Event:** Build Break
- **What it does:** Compiles pricing, promo, carrier surcharge, and SLA policies with character-exact verbatim citations, proves money-losing loopholes via Z3 SMT, auto-patches with universal UNSAT proofs, and replays 10,000 orders to quantify dollar exposure and drift regressions.
- **Live app:** not deployed
- **Repo:** none
- **Frontend:** not deployed
- **Convex deployment:** not deployed
- **Components:** none
- **Partner stack:** convex, workos, firecrawl, daytona, sentry, anchorbrowser
- **Convex features:** schema, tables, indexes, full-text search, queries, mutations, actions, HTTP actions, crons, scheduled functions, file storage, realtime queries
- **Auth:** WorkOS
- **AI models:** none
- **Started:** 2026-12-25T10:48:36Z
- **Last updated:** 2026-12-25T13:15:56Z

## Partner evidence

- **Convex:** reactive audit schema, `searchIndex` over verbatim clauses, `ctx.scheduler` multi-stage pipeline, 6-hour Policy Drift Watch crons, file storage, HTTP proof webhooks, and `useQuery` client provider (`convex/schema.ts`, `convex/audits.ts`, `convex/pipeline.ts`, `convex/watches.ts`, `convex/crons.ts`, `convex/http.ts`, `src/lib/convexClient.tsx`, `src/components/ConvexLiveHistoryBar.tsx`)
- **WorkOS:** optional AuthKit JWT config and sign-in/callback routes for saving private Policy Drift Watches; public demo remains zero-login when `WORKOS_API_KEY` and `WORKOS_CLIENT_ID` are unset (`convex/auth.config.ts`, `src/lib/partners/workos.ts`, `src/app/api/auth/[...auth]/route.ts`)
- **Firecrawl:** live URL-to-Markdown policy scraping in Next.js API routes and Convex actions/crons, with explicit local HTTP fallback telemetry when `FIRECRAWL_API_KEY` is unset (`src/lib/partners/firecrawl.ts`, `convex/pipeline.ts`, `convex/watches.ts`)
- **Daytona:** isolated Python + Z3 cloud sandbox execution adapter in Next.js API routes and Convex Node actions, falling back transparently to the local verified Z3 engine when `DAYTONA_API_KEY` is unset (`src/lib/partners/daytona.ts`, `convex/pipeline.ts`)
- **Sentry:** Next.js 15 instrumentation (`register`, `onRequestError`), client tracing, global error boundary, and API span/exception helpers active when `SENTRY_DSN` is set (`src/instrumentation.ts`, `src/instrumentation-client.ts`, `src/app/global-error.tsx`, `src/lib/partners/sentry.ts`, `next.config.ts`)
- **Anchor Browser:** optional cloud Chromium fetcher for JS-rendered pricing pages via `anchorbrowser` SDK and `api.anchorbrowser.io`, with explicit fallback telemetry when `ANCHORBROWSER_API_KEY` is unset (`src/lib/partners/anchorbrowser.ts`, `convex/pipeline.ts`)

## Log

### 2026-12-25 - 4759af5
Built the Python Z3 SMT loophole prover, character-exact verbatim citation gate, AST-restricted policy sandbox, seeded 10,000-order shadow replay engine, live Markdown URL compiler, and Policy Drift blast-radius diff engine across four domain presets (E-Commerce Promo Stack, UPS Carrier Surcharge Rules, SaaS Refund & SLA Terms, and Fintech Reg Z Fee Caps). Verified 23/23 pytest checks passing (including `$200 cart -> -$125 net margin` SAT proof, 4/4 UNSAT post-patch proofs across all presets, loud hallucination rejection, and hostile input validation) and 0 errors / 0 warnings on strict static preflight (`engine/rulebreak_engine/smt_prover.py`, `engine/rulebreak_engine/provenance.py`, `engine/rulebreak_engine/presets.py`, `engine/rulebreak_engine/replay.py`, `engine/rulebreak_engine/url_compiler.py`, `engine/tests/`).

### 2026-12-25 - 21bba6c
Implemented the Convex backend schema and reactive pipeline covering `audits`, `clauses`, `exploits`, `patches`, `watches`, and `events` tables, full-text `searchIndex` over verbatim clause quotes, multi-stage `ctx.scheduler` actions, 6-hour scheduled Policy Drift Watch crons, `ctx.storage` artifact persistence, WorkOS AuthKit JWT config, and HTTP webhook proof ingestion. Convex features: schema, tables, indexes, full-text search, queries, mutations, actions, HTTP actions, crons, scheduled functions, file storage (`convex/schema.ts`, `convex/audits.ts`, `convex/pipeline.ts`, `convex/watches.ts`, `convex/crons.ts`, `convex/http.ts`, `convex/auth.config.ts`).

### 2026-12-25 - 8bcd136
Shipped the Next.js 15 App Router zero-login interactive frontend, API routes (`/api/audit`, `/api/patch`, `/api/drift`, `/api/status`, `/api/presets`, `/api/auth/[...auth]`), and typed adapters for Firecrawl, Daytona, Anchor Browser, WorkOS, and Sentry with explicit `Local Verified Engine (Z3)` vs `Live Cloud Partner` telemetry badges. Verified 7/7 Vitest adapter tests, clean `tsc --noEmit`, warning-free `next build`, and live production server end-to-end smoke checks across all four presets, hallucination rejection, and SSRF blocking (`src/app/page.tsx`, `src/components/`, `src/lib/partners/`, `src/app/api/`, `src/lib/convexClient.tsx`).
