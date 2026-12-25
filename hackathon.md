# Hackathon log

- **Project:** RuleBreak
- **Event:** Build Break
- **What it does:** Compiles pricing, promo, carrier surcharge, and SLA policies with character-exact verbatim citations, proves money-losing loopholes via Z3 SMT, auto-patches with universal UNSAT proofs, and replays 10,000 orders to quantify dollar exposure and drift regressions.
- **Live app:** https://rulebreak-sooty.vercel.app
- **Repo:** https://github.com/shrreku/rulebreak
- **Frontend:** Vercel
- **Convex deployment:** https://hidden-chicken-164.convex.cloud
- **Components:** none
- **Partner stack:** convex, workos, firecrawl, daytona, sentry, anchorbrowser
- **Convex features:** schema, tables, indexes, full-text search, queries, mutations, actions, HTTP actions, crons, scheduled functions, file storage, realtime queries
- **Auth:** none
- **AI models:** none
- **Started:** 2026-12-25T10:48:36Z
- **Last updated:** 2026-12-25T18:11:44Z

## Partner evidence

- **Convex:** deployed live to `https://hidden-chicken-164.convex.cloud` with reactive audit schema, `searchIndex` over verbatim clauses, `recordCompletedAudit` live persistence, `ctx.scheduler` multi-stage pipeline, 6-hour Policy Drift Watch crons, file storage, `/health` + `/webhooks/daytona-proof` HTTP actions, and `useQuery` client feed (`convex/schema.ts`, `convex/audits.ts`, `convex/pipeline.ts`, `convex/watches.ts`, `convex/crons.ts`, `convex/http.ts`, `src/lib/convexClient.tsx`, `src/lib/partners/convexPersist.ts`, `src/components/ConvexLiveHistoryBar.tsx`)
- **WorkOS:** optional AuthKit sign-in/callback routes wired in and off by default so the public demo stays zero-login until `WORKOS_API_KEY` and `WORKOS_CLIENT_ID` are set (`src/lib/partners/workos.ts`, `src/app/api/auth/[...auth]/route.ts`, `convex/auth.config.ts`)
- **Firecrawl:** live URL-to-Markdown policy scraping via `@mendable/firecrawl-js` v4 (`/v2/scrape`) in Next.js API routes and Convex actions/crons, with explicit local HTTP fallback telemetry when `FIRECRAWL_API_KEY` is unset (`src/lib/partners/firecrawl.ts`, `convex/pipeline.ts`, `convex/watches.ts`)
- **Daytona:** remote Python + Z3 SMT cloud sandbox execution via `@daytona/sdk` (`daytona.v0`) that provisions/reuses a labeled sandbox, syncs `engine/rulebreak_engine/*.py`, installs `z3-solver`, and runs full SAT exploit proofs, 4/4 UNSAT patches, 10k shadow replays, and Policy Drift diffs in Daytona Cloud; falls back transparently to local Z3 when `DAYTONA_API_KEY` is unset (`src/lib/partners/daytona.ts`, `convex/pipeline.ts`, `next.config.ts`)
- **Sentry:** Next.js 15 instrumentation (`register`, `onRequestError`), client tracing, global error boundary, and API span/exception helpers active when `SENTRY_DSN` is set (`src/instrumentation.ts`, `src/instrumentation-client.ts`, `src/app/global-error.tsx`, `src/lib/partners/sentry.ts`, `next.config.ts`)
- **Anchor Browser:** optional cloud Chromium fetcher for JS-rendered pricing pages via `anchorbrowser` SDK and `api.anchorbrowser.io`, with explicit fallback telemetry when `ANCHORBROWSER_API_KEY` is unset (`src/lib/partners/anchorbrowser.ts`, `convex/pipeline.ts`)

## Log

### 2026-12-25 - 4759af5
Built the Python Z3 SMT loophole prover, character-exact verbatim citation gate, AST-restricted policy sandbox, seeded 10,000-order shadow replay engine, live Markdown URL compiler, and Policy Drift blast-radius diff engine across four domain presets (E-Commerce Promo Stack, UPS Carrier Surcharge Rules, SaaS Refund & SLA Terms, and Fintech Reg Z Fee Caps). Verified 23/23 pytest checks passing (including `$200 cart -> -$125 net margin` SAT proof, 4/4 UNSAT post-patch proofs across all presets, loud hallucination rejection, and hostile input validation) and 0 errors / 0 warnings on strict static preflight (`engine/rulebreak_engine/smt_prover.py`, `engine/rulebreak_engine/provenance.py`, `engine/rulebreak_engine/presets.py`, `engine/rulebreak_engine/replay.py`, `engine/rulebreak_engine/url_compiler.py`, `engine/tests/`).

### 2026-12-25 - 21bba6c
Implemented the Convex backend schema and reactive pipeline covering `audits`, `clauses`, `exploits`, `patches`, `watches`, and `events` tables, full-text `searchIndex` over verbatim clause quotes, multi-stage `ctx.scheduler` actions, 6-hour scheduled Policy Drift Watch crons, `ctx.storage` artifact persistence, WorkOS AuthKit JWT config, and HTTP webhook proof ingestion. Convex features: schema, tables, indexes, full-text search, queries, mutations, actions, HTTP actions, crons, scheduled functions, file storage (`convex/schema.ts`, `convex/audits.ts`, `convex/pipeline.ts`, `convex/watches.ts`, `convex/crons.ts`, `convex/http.ts`, `convex/auth.config.ts`).

### 2026-12-25 - 8bcd136
Shipped the Next.js 15 App Router zero-login interactive frontend, API routes (`/api/audit`, `/api/patch`, `/api/drift`, `/api/status`, `/api/presets`, `/api/auth/[...auth]`), and typed adapters for Firecrawl, Daytona, Anchor Browser, WorkOS, and Sentry with explicit `Local Verified Engine (Z3)` vs `Live Cloud Partner` telemetry badges. Verified 7/7 Vitest adapter tests, clean `tsc --noEmit`, warning-free `next build`, and live production server end-to-end smoke checks across all four presets, hallucination rejection, and SSRF blocking (`src/app/page.tsx`, `src/components/`, `src/lib/partners/`, `src/app/api/`, `src/lib/convexClient.tsx`).

### 2026-12-25 - 46f8f8e
Upgraded to `@daytona/sdk` v2.19.0 and wired full remote Python + Z3 SMT execution inside a warm labeled Daytona Cloud Sandbox across `/api/audit`, `/api/patch`, `/api/drift`, and `/api/presets` (with `outputFileTracingIncludes` bundling `engine/rulebreak_engine/**/*.py` for serverless deploys). Verified live end-to-end cloud sandbox execution (`z3-5.5.0` proving the `-$125.00` e-commerce exploit, `4/4 UNSAT` + `$82,063.03` 10k-order replay in 1.11s warm, and Policy Drift regression in 0.74s warm), plus honest loopback detection labeling local anonymous Convex dev backends separately from cloud deployments (`src/lib/partners/daytona.ts`, `src/lib/partners/config.ts`, `src/app/api/`, `convex/pipeline.ts`, `next.config.ts`).

### 2026-12-25 - 56fd55c
Upgraded `@mendable/firecrawl-js` from v1 to v4.61.0 and migrated Convex actions/watches to Firecrawl `/v2/scrape` after live smoke testing caught a `410 Gone` on `/v1/scrape`. Verified live end-to-end Firecrawl v2 + Daytona Cloud Sandbox execution crawling a live pricing URL (`13,496` chars in `1,232 ms`, `8/8` verbatim clause citations verified, `4/4 UNSAT` in `6.89 ms` inside Daytona Cloud, `4.71 s` total wall time), and published the repository to GitHub (`src/lib/partners/firecrawl.ts`, `convex/pipeline.ts`, `convex/watches.ts`).

### 2026-12-25 - 17bc9d9
Redesigned the frontend with Claude Opus 5.6 as a forensic proof workbench. The page now opens on the proven loss ("One order loses $125.00") beside the verbatim policy text, with the solver's exact input, a line-by-line ledger, and jumps from each clause ID to its highlighted span. Auto-patch shows every invariant going from SAT to UNSAT, the 10,000-order replay, and the patched policy text; Policy Drift scores one input under both versions. Partner modes sit in one header control and a five-stage rail. Live URL results are now labeled as modeled, loopback Convex is labeled local, and "Watch this URL" states that the public demo saves no watch. Verified with clean `tsc --noEmit`, 8/8 Vitest tests, a warning-free `next build`, and scripted Chrome runs of the production build from 360 px to 1440 px with no console errors (`src/app/page.tsx`, `src/app/globals.css`, `src/components/`).

### 2026-12-25 - 859297f
Wired live Convex Cloud persistence (`audits:recordCompletedAudit` via `ConvexHttpClient`), added `maxDuration = 60` on API routes for cold Daytona sandbox starts, deployed the Convex backend to `https://hidden-chicken-164.convex.cloud` (all 10 table + full-text `search_quote` indexes, crons, and `/health` HTTP action verified live), and shipped the production web app to Vercel at `https://rulebreak-sooty.vercel.app`. Verified end-to-end on the public production URL: Convex + Daytona + Firecrawl all reporting `live_cloud`, preset exploit (`-$125.00`, `2.65 s`), 4/4 `UNSAT` patch + 10k replay (`$82,063.03` saved, `706 ms`), Policy Drift regression (`670 ms`), live URL crawl + Daytona Z3 audit (`1.36 s`, `8/8` verbatim, `4/4 UNSAT`), loud hallucination rejection, and persisted audit rows live in `audits:listAudits` (`convex/audits.ts`, `convex/auth.config.ts`, `src/lib/partners/convexPersist.ts`, `src/app/api/`).
