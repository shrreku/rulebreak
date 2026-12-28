"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Cloud,
  CreditCard,
  Globe,
  History,
  Package,
  Play,
  Radar,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Square,
} from "lucide-react";
import { HeaderBar } from "@/components/HeaderBar";
import { PartnerStackDrawer } from "@/components/PartnerStackDrawer";
import { DOMAIN_PRESETS } from "@/components/DomainPresetBar";
import { SandboxTheater, type SandboxActivity } from "@/components/SandboxTheater";
import { VerbatimPolicyViewer, type RuleFocus } from "@/components/VerbatimPolicyViewer";
import { ExploitReceiptCard } from "@/components/ExploitReceiptCard";
import { PatchProofCard } from "@/components/PatchProofCard";
import {
  DriftSimulatorView,
  LiveUrlMonitorView,
  type DriftDirection,
} from "@/components/DriftWatchPanel";
import { ConvexLiveHistoryBar } from "@/components/ConvexLiveHistoryBar";
import { money } from "@/components/format";
import type {
  AuditResponseData,
  DriftResponseData,
  PatchResponseData,
  PipelineStageTelemetry,
  RuntimeStatusResponse,
} from "@/lib/types";

type AuditRequest =
  | { presetId: string }
  | { url: string; useAnchorBrowser: boolean };

/** Top-level workspace sections: completely separates current audit flow from global tools. */
type WorkspaceMode = "audit" | "monitors" | "history";

/** Clear, plain-English 3-step progression for the active policy audit. */
type AuditStep = "problem" | "fix" | "edit";

const LAUNCH_SCENARIOS = [
  {
    id: "ecommerce_promo",
    label: "Store Promos",
    metric: "−$125 / order",
    hook: "5 stacked coupons + free ship",
    icon: ShoppingBag,
  },
  {
    id: "ups_carrier_surcharges",
    label: "UPS Surcharges",
    metric: "−$264 / parcel",
    hook: "DIM waiver + volume rebate",
    icon: Package,
  },
  {
    id: "saas_sla_refund",
    label: "SaaS SLA & Refunds",
    metric: "−$32.5k / acct",
    hook: "Outage credits + 30d refund",
    icon: Cloud,
  },
  {
    id: "fintech_reg_z_fees",
    label: "Card Fee Caps",
    metric: "$395 breach",
    hook: "Reg Z 25% & MLA 36% caps",
    icon: CreditCard,
  },
] as const;

const INITIAL_STAGES: PipelineStageTelemetry[] = [
  {
    stage: "crawl",
    label: "Crawl & Span Ingest",
    status: "running",
    partner: "Source",
    modeBadge: "loading",
    durationMs: null,
    detail: "Loading the policy text",
  },
  {
    stage: "compile_provenance",
    label: "Compile & Verbatim Gate",
    status: "idle",
    partner: "RuleBreak Gate",
    modeBadge: "waiting",
    durationMs: null,
    detail: "Checks every citation character for character",
  },
  {
    stage: "z3_exploit",
    label: "Z3 Exploit Prover",
    status: "idle",
    partner: "Z3",
    modeBadge: "waiting",
    durationMs: null,
    detail: "Searches symbolic inputs for one that loses money",
  },
  {
    stage: "patch_unsat",
    label: "Auto-Patch UNSAT + 10k Replay",
    status: "idle",
    partner: "Z3",
    modeBadge: "waiting",
    durationMs: null,
    detail: "Proves the patched invariants and replays 10,000 orders",
  },
  {
    stage: "drift_watch",
    label: "Policy Drift Watch",
    status: "idle",
    partner: "Convex Crons",
    modeBadge: "waiting",
    durationMs: null,
    detail: "Finds inputs that change from safe to exploitable after an edit",
  },
];

async function postJson<T extends { ok: boolean }>(path: string, body: unknown): Promise<T> {
  const res = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  let data: (T & { error?: string }) | null = null;
  try {
    data = (await res.json()) as T & { error?: string };
  } catch {
    throw new Error(`The server returned HTTP ${res.status} without a readable body.`);
  }
  if (!res.ok || !data.ok) {
    throw new Error(data.error || `Request failed with HTTP ${res.status}`);
  }
  return data;
}

function messageOf(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

function waitMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Isolated search-params reader so the full DemoWorkbench + its H1 SSR-render cleanly. */
function DemoQueryBootstrap({
  onBoot,
}: {
  onBoot: (params: {
    autorun: boolean;
    preset: string | null;
    url: string | null;
    mode: WorkspaceMode | null;
  }) => void;
}) {
  const searchParams = useSearchParams();
  const firedRef = useRef(false);

  useEffect(() => {
    if (firedRef.current) return;
    const autorun = searchParams.get("autorun") === "1";
    const preset = searchParams.get("preset");
    const url = searchParams.get("url");
    const rawMode = searchParams.get("mode");
    const mode: WorkspaceMode | null =
      rawMode === "monitors" || rawMode === "history" || rawMode === "audit"
        ? rawMode
        : null;

    if (autorun || preset || url || mode) {
      firedRef.current = true;
      onBoot({ autorun, preset, url, mode });
    }
  }, [searchParams, onBoot]);

  return null;
}

export function DemoWorkbench() {
  const [runtimeStatus, setRuntimeStatus] = useState<RuntimeStatusResponse | null>(null);
  const [statusFailed, setStatusFailed] = useState(false);
  const [authUser, setAuthUser] = useState<{ email: string; firstName: string | null } | null>(
    null,
  );
  const [workosConfigured, setWorkosConfigured] = useState(false);
  const [partnerDrawerOpen, setPartnerDrawerOpen] = useState(false);

  const [mode, setMode] = useState<WorkspaceMode>("audit");
  const [auditStep, setAuditStep] = useState<AuditStep>("problem");
  const [urlInput, setUrlInput] = useState("");
  const [request, setRequest] = useState<AuditRequest | null>(null);
  const [audit, setAudit] = useState<AuditResponseData | null>(null);
  const [patch, setPatch] = useState<PatchResponseData | null>(null);
  const [drift, setDrift] = useState<DriftResponseData | null>(null);
  const [stages, setStages] = useState<PipelineStageTelemetry[]>(INITIAL_STAGES);

  const [exploitIndex, setExploitIndex] = useState(0);
  const [focus, setFocus] = useState<RuleFocus | null>(null);
  const [isAuditing, setIsAuditing] = useState(false);
  const [isPatching, setIsPatching] = useState(false);
  const [driftPending, setDriftPending] = useState<DriftDirection | null>(null);
  const [isTourRunning, setIsTourRunning] = useState(false);
  const [error, setError] = useState<{ title: string; message: string } | null>(null);

  const runRef = useRef(0);
  const tourRef = useRef(0);
  const [runId, setRunId] = useState(0);

  const activePresetId = request && "presetId" in request ? request.presetId : null;

  const patchStage = useCallback(
    (stage: PipelineStageTelemetry["stage"], change: Partial<PipelineStageTelemetry>) =>
      setStages((prev) => prev.map((s) => (s.stage === stage ? { ...s, ...change } : s))),
    [],
  );

  const stopTour = useCallback(() => {
    tourRef.current += 1;
    setIsTourRunning(false);
  }, []);

  const runAudit = useCallback(async (next: AuditRequest): Promise<AuditResponseData | null> => {
    const run = ++runRef.current;
    setRunId(run);
    setMode("audit");
    setAuditStep("problem");
    setRequest(next);
    if ("url" in next) setUrlInput(next.url);
    setIsAuditing(true);
    setAudit(null);
    setPatch(null);
    setDrift(null);
    setIsPatching(false);
    setDriftPending(null);
    setFocus(null);
    setExploitIndex(0);
    setError(null);
    setStages(INITIAL_STAGES);

    try {
      const data = await postJson<AuditResponseData>(
        "/api/audit",
        "presetId" in next ? { ...next, includePatch: false } : next,
      );
      if (run !== runRef.current) return null;
      setAudit(data);
      setStages(data.stages);
      const firstRule =
        data.exploits[0]?.triggered_rules[0] ?? data.provenance.clauses[0]?.rule_id;
      if (firstRule) setFocus({ ruleId: firstRule, nonce: 0 });
      return data;
    } catch (err) {
      if (run !== runRef.current) return null;
      setError({ title: "The audit did not finish", message: messageOf(err) });
      setStages((prev) =>
        prev.map((s) =>
          s.status === "running"
            ? { ...s, status: "failed", modeBadge: "stopped" }
            : { ...s, modeBadge: "not run" },
        ),
      );
      return null;
    } finally {
      if (run === runRef.current) setIsAuditing(false);
    }
  }, []);

  const runPatch = useCallback(
    async (
      overridePresetId?: string,
      overrideAuditId?: string | null,
    ): Promise<PatchResponseData | null> => {
      const presetTarget = overridePresetId ?? activePresetId;
      if (!presetTarget) return null;
      const run = runRef.current;
      setMode("audit");
      setAuditStep("fix");
      setIsPatching(true);
      setError(null);
      patchStage("patch_unsat", { status: "running" });

      try {
        const data = await postJson<PatchResponseData>("/api/patch", {
          presetId: presetTarget,
          auditId:
            overrideAuditId !== undefined ? overrideAuditId : (audit?.convex_audit_id ?? null),
          orderCount: 10_000,
        });
        if (run !== runRef.current) return null;
        const { patch_verification: proof, replay_10k: replay } = data;
        setPatch(data);
        patchStage("patch_unsat", {
          status: proof.all_unsat ? "completed" : "failed",
          modeBadge: `${proof.invariants_passed}/${proof.invariants_total} UNSAT`,
          durationMs: proof.solve_ms + replay.elapsed_ms,
          detail: `${money(replay.net_savings_usd)} saved across 10,000 replayed orders`,
        });
        return data;
      } catch (err) {
        if (run !== runRef.current) return null;
        setError({ title: "The patch did not finish", message: messageOf(err) });
        patchStage("patch_unsat", { status: "failed" });
        return null;
      } finally {
        if (run === runRef.current) setIsPatching(false);
      }
    },
    [activePresetId, audit?.convex_audit_id, patchStage],
  );

  const runDrift = useCallback(
    async (
      direction: DriftDirection,
      overridePresetId?: string,
    ): Promise<DriftResponseData | null> => {
      const presetTarget = overridePresetId ?? activePresetId;
      if (!presetTarget) return null;
      const run = runRef.current;
      setMode("audit");
      setAuditStep("edit");
      setDriftPending(direction);
      setError(null);
      patchStage("drift_watch", { status: "running" });

      try {
        const data = await postJson<DriftResponseData>("/api/drift", {
          presetId: presetTarget,
          direction,
        });
        if (run !== runRef.current) return null;
        const proof = data.drift_proof;
        setDrift(data);
        patchStage("drift_watch", {
          status: "completed",
          modeBadge: proof.safe_to_exploitable_regression ? "regression caught" : "diff proven",
          durationMs: proof.solve_ms,
          detail: `${proof.flip_count} input${proof.flip_count === 1 ? "" : "s"} proven to change outcome`,
        });
        return data;
      } catch (err) {
        if (run !== runRef.current) return null;
        setError({ title: "The drift test did not finish", message: messageOf(err) });
        patchStage("drift_watch", { status: "failed" });
        return null;
      } finally {
        if (run === runRef.current) setDriftPending(null);
      }
    },
    [activePresetId, patchStage],
  );

  const showRule = useCallback((ruleId: string) => {
    setFocus((prev) => ({ ruleId, nonce: (prev?.nonce ?? 0) + 1 }));
  }, []);

  const submitUrl = useCallback(
    (rawUrl: string) => {
      const raw = rawUrl.trim();
      if (!raw || isAuditing) return;
      const normalized = /^[a-z][a-z\d+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`;
      stopTour();
      void runAudit({ url: normalized, useAnchorBrowser: false });
    },
    [isAuditing, stopTour, runAudit],
  );

  const startGuidedTour = useCallback(async () => {
    const tourId = ++tourRef.current;
    setIsTourRunning(true);

    try {
      const presetToDemo = activePresetId ?? "ecommerce_promo";
      const currentAudit = await runAudit({ presetId: presetToDemo });
      if (tourId !== tourRef.current || !currentAudit) return;

      const highlightRule = currentAudit.exploits[0]?.triggered_rules[0];
      if (highlightRule) {
        setFocus({ ruleId: highlightRule, nonce: 1 });
      }
      await waitMs(2200);
      if (tourId !== tourRef.current) return;

      const patchResult = await runPatch(presetToDemo, currentAudit.convex_audit_id ?? null);
      if (tourId !== tourRef.current || !patchResult) return;

      await waitMs(2600);
      if (tourId !== tourRef.current) return;

      await runDrift("regression", presetToDemo);
    } finally {
      if (tourId === tourRef.current) {
        setIsTourRunning(false);
      }
    }
  }, [activePresetId, runAudit, runPatch, runDrift]);

  useEffect(() => {
    void (async () => {
      try {
        const res = await fetch("/api/status");
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        setRuntimeStatus((await res.json()) as RuntimeStatusResponse);
      } catch {
        setStatusFailed(true);
      }
    })();
    void (async () => {
      try {
        const res = await fetch("/api/auth/session");
        if (!res.ok) return;
        const data = (await res.json()) as {
          configured: boolean;
          user: { email: string; firstName: string | null } | null;
        };
        setWorkosConfigured(Boolean(data.configured));
        setAuthUser(data.user);
      } catch {
        // Optional session check.
      }
    })();
  }, []);

  const handleQueryBoot = useCallback(
    ({
      autorun,
      preset,
      url,
      mode: nextMode,
    }: {
      autorun: boolean;
      preset: string | null;
      url: string | null;
      mode: WorkspaceMode | null;
    }) => {
      if (nextMode) {
        setMode(nextMode);
        return;
      }
      if (autorun) {
        void startGuidedTour();
      } else if (url) {
        void runAudit({ url, useAnchorBrowser: false });
      } else if (preset && DOMAIN_PRESETS.some((p) => p.id === preset)) {
        void runAudit({ presetId: preset });
      }
    },
    [startGuidedTour, runAudit],
  );

  const liveUrlPatch = useMemo(
    () =>
      audit?.mode === "live_url" && audit.patch_verification && audit.replay_10k
        ? {
            ...audit.patch_verification,
            patch_summary: audit.patch_summary ?? [],
            replay_10k: audit.replay_10k,
          }
        : null,
    [audit],
  );

  const patchedPolicy = useMemo(
    () => (patch ? { text: patch.v2_text, provenance: patch.v2_provenance } : null),
    [patch],
  );

  const triggeredRules = useMemo(
    () => audit?.exploits[exploitIndex]?.triggered_rules ?? [],
    [audit, exploitIndex],
  );

  const isCleanLivePage = Boolean(
    audit?.mode === "live_url" && audit.already_safe && audit.exploits.length === 0,
  );

  const sandboxActivity: SandboxActivity = isAuditing
    ? "auditing"
    : isPatching
      ? "patching"
      : driftPending !== null
        ? "drifting"
        : "idle";

  const currentTargetLabel = useMemo(() => {
    if (!request) return "Ready";
    if ("url" in request) return request.url;
    return DOMAIN_PRESETS.find((p) => p.id === request.presetId)?.label ?? request.presetId;
  }, [request]);

  const isBusy = isAuditing || isPatching || driftPending !== null;
  const hasSession = Boolean(audit || isAuditing);

  return (
    <div className="min-h-screen bg-paper">
      <Suspense fallback={null}>
        <DemoQueryBootstrap onBoot={handleQueryBoot} />
      </Suspense>

      <HeaderBar
        runtimeStatus={runtimeStatus}
        statusFailed={statusFailed}
        authUser={authUser}
        workosConfigured={workosConfigured}
        onOpenPartners={() => setPartnerDrawerOpen(true)}
      />

      <main className="mx-auto max-w-[1440px] space-y-4 px-4 py-5 sm:px-6">
        {/* TOP WORKSPACE HEADER + MODE SWITCHER */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-lg font-bold tracking-[-0.02em] text-ink sm:text-xl">
                Live Pricing Policy &amp; Loophole Workbench
              </h1>

              <div
                role="tablist"
                aria-label="Workbench section"
                className="inline-flex rounded-lg border border-rule bg-sheet p-1 shadow-2xs"
              >
                {(
                  [
                    { id: "audit" as const, label: "Audit Policy", icon: SlidersHorizontal },
                    { id: "monitors" as const, label: "URL Monitor", icon: Radar },
                    { id: "history" as const, label: "Saved Audits", icon: History },
                  ] as const
                ).map((item) => {
                  const Icon = item.icon;
                  const on = mode === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={on}
                      onClick={() => setMode(item.id)}
                      className={`flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                        on ? "bg-ink text-white" : "text-ink-2 hover:bg-inset hover:text-ink"
                      }`}
                    >
                      <Icon className="size-3.5" />
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <p className="font-mono text-[11px] text-ink-3">
              Read-only URL inspection · Isolated Daytona + Z3 sandbox · Zero signup required · Reproducible Convex proof bundles
            </p>
          </div>

          <div className="flex items-center gap-2">
            {isTourRunning ? (
              <button
                type="button"
                onClick={stopTour}
                className="btn min-h-9 border-loss bg-loss px-3.5 text-xs text-white hover:not-disabled:opacity-90"
              >
                <Square className="size-3 fill-current" />
                Stop demo
              </button>
            ) : (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => void startGuidedTour()}
                className="btn min-h-9 border-safe bg-safe px-3.5 text-xs text-white hover:not-disabled:border-safe-deep hover:not-disabled:bg-safe-deep"
              >
                <Play className="size-3 fill-current" />
                Run 3-step demo
              </button>
            )}
          </div>
        </div>

        {/* MODE 1: AUDIT POLICY WORKBENCH */}
        {mode === "audit" && (
          <div className="space-y-4">
            {/* Compact Policy & URL Selector */}
            <section aria-label="Select a policy or URL" className="sheet overflow-hidden">
              <div className="flex flex-wrap items-center gap-1.5 px-4 py-2.5">
                {LAUNCH_SCENARIOS.map((s) => {
                  const Icon = s.icon;
                  const active = activePresetId === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      disabled={isBusy}
                      aria-pressed={active}
                      onClick={() => {
                        stopTour();
                        void runAudit({ presetId: s.id });
                      }}
                      className={`flex items-center gap-1.5 rounded-control border px-3 py-1.5 text-xs font-semibold transition-colors ${
                        active
                          ? "border-ink bg-ink text-white"
                          : "border-rule bg-inset text-ink-2 hover:border-ink hover:bg-sheet hover:text-ink"
                      }`}
                    >
                      <Icon className="size-3.5" />
                      {s.label}
                    </button>
                  );
                })}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  submitUrl(urlInput);
                }}
                className="flex flex-wrap items-center gap-2 border-t border-rule bg-inset/60 px-4 py-2"
              >
                <Globe aria-hidden className="size-3.5 shrink-0 text-ink-3" />
                <input
                  aria-label="Paste any public pricing URL"
                  type="text"
                  inputMode="url"
                  spellCheck={false}
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="Or paste any public pricing URL..."
                  className="h-8 min-w-52 flex-1 rounded-control border border-rule-strong bg-sheet px-2.5 font-mono text-xs placeholder:text-ink-3"
                />
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => submitUrl("https://www.convex.dev/pricing")}
                  className="btn min-h-8 border-rule bg-sheet px-2.5 text-xs font-medium text-ink-2 hover:text-ink"
                >
                  Try convex.dev/pricing
                </button>
                <button
                  type="submit"
                  disabled={isBusy || !urlInput.trim()}
                  className="btn min-h-8 border-ink bg-ink px-3.5 text-xs text-white hover:not-disabled:bg-ink-2"
                >
                  Audit URL
                </button>
              </form>
            </section>

            {/* LIVE SANDBOX THEATER (Dramatic while running, 1-line ribbon when idle) */}
            {(hasSession || isPatching || driftPending !== null) && (
              <SandboxTheater
                activity={sandboxActivity}
                activePresetId={activePresetId}
                stages={stages}
                fallbackNotes={audit?.fallback_notes ?? []}
                targetLabel={currentTargetLabel}
                targetUrl={request && "url" in request ? request.url : audit?.source_url}
                executionBadge={audit?.execution_badge}
                engineVersion={audit?.engine_version}
                audit={audit}
                patch={patch}
              />
            )}

            {error && (
              <div role="alert" className="sheet border-l-[3px] border-l-loss px-5 py-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-ink">{error.title}</p>
                    <p className="mt-0.5 text-xs text-ink-2">{error.message}</p>
                  </div>
                  {request && (
                    <button type="button" onClick={() => void runAudit(request)} className="btn">
                      Try again
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* LAUNCHPAD WHEN NO AUDIT HAS RUN YET */}
            {!hasSession && !error && (
              <section aria-label="Choose a scenario to run" className="space-y-4 pt-1">
                {/* 3-Step Visual Preview Strip so cold visitors know the 15s flow at a glance */}
                <ol
                  aria-label="What happens in 15 seconds"
                  className="grid gap-2.5 sm:grid-cols-[1fr_auto_1fr_auto_1fr] sm:items-center"
                >
                  <li className="sheet flex items-center gap-3 px-4 py-3">
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-loss-wash font-mono text-xs font-bold text-loss">
                      1
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-ink">Find the Loophole</p>
                      <p className="text-[11px] text-ink-3">
                        Verbatim quote lock + Z3 losing order
                      </p>
                    </div>
                  </li>
                  <ArrowRight aria-hidden className="hidden size-4 text-ink-3 sm:block" />
                  <li className="sheet flex items-center gap-3 px-4 py-3">
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-safe-wash font-mono text-xs font-bold text-safe">
                      2
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-ink">Prove the Fix</p>
                      <p className="text-[11px] text-ink-3">
                        1-click Z3 UNSAT patch + 10,000-order savings
                      </p>
                    </div>
                  </li>
                  <ArrowRight aria-hidden className="hidden size-4 text-ink-3 sm:block" />
                  <li className="sheet flex items-center gap-3 px-4 py-3">
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-inset font-mono text-xs font-bold text-ink">
                      3
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-ink">Catch Silent Edits</p>
                      <p className="text-[11px] text-ink-3">
                        Simulate an edit + 6h Firecrawl URL watch
                      </p>
                    </div>
                  </li>
                </ol>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {LAUNCH_SCENARIOS.map((s) => {
                    const Icon = s.icon;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => void runAudit({ presetId: s.id })}
                        className="sheet group flex flex-col justify-between p-5 text-left transition-all hover:-translate-y-0.5 hover:border-ink hover:shadow-md"
                      >
                        <div>
                          <div className="flex items-center justify-between">
                            <span className="flex size-9 items-center justify-center rounded-lg bg-inset text-ink transition-colors group-hover:bg-ink group-hover:text-white">
                              <Icon className="size-4" />
                            </span>
                            <ArrowUpRight className="size-4 text-ink-3 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-ink" />
                          </div>
                          <h2 className="mt-4 text-sm font-bold text-ink">{s.label}</h2>
                          <p className="mt-0.5 text-xs text-ink-3">{s.hook}</p>
                        </div>

                        <div className="mt-5 flex items-baseline justify-between border-t border-rule pt-3">
                          <span className="font-mono text-lg font-bold text-loss">{s.metric}</span>
                          <span className="text-xs font-semibold text-ink-2 group-hover:text-ink">
                            Run live →
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="console-surface flex flex-col items-start justify-between gap-4 p-6 sm:flex-row sm:items-center">
                  <div>
                    <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
                      Firecrawl v2 + Daytona Cloud Z3
                    </p>
                    <h2 className="mt-1 text-lg font-bold text-console-ink">
                      Or verify a real production pricing page live
                    </h2>
                    <p className="mt-0.5 text-xs text-console-muted">
                      Scrapes live Markdown, locks verbatim clauses, and proves billing invariants in Z3.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => submitUrl("https://www.convex.dev/pricing")}
                    className="btn min-h-10 shrink-0 border-white bg-white px-4 text-xs text-ink hover:bg-inset"
                  >
                    <Globe className="size-3.5" />
                    Audit convex.dev/pricing Live
                  </button>
                </div>
              </section>
            )}

            {/* PLAIN-ENGLISH 3-STEP AUDIT PROGRESSION (ONLY shown once an audit is loaded!) */}
            {audit && (
              <>
                <nav
                  aria-label="Audit steps"
                  className="grid gap-2 sm:grid-cols-[1fr_auto_1fr_auto_1fr] sm:items-center"
                >
                  {/* Step 1: The Problem */}
                  <button
                    type="button"
                    aria-current={auditStep === "problem" ? "step" : undefined}
                    onClick={() => setAuditStep("problem")}
                    className={`sheet flex items-center gap-3 px-4 py-3 text-left transition-all ${
                      auditStep === "problem"
                        ? "border-ink ring-1 ring-ink"
                        : "opacity-80 hover:border-ink hover:opacity-100"
                    }`}
                  >
                    <span
                      className={`flex size-7 shrink-0 items-center justify-center rounded-full font-mono text-xs font-bold ${
                        audit.exploits.length > 0
                          ? "bg-loss text-white"
                          : "bg-safe text-white"
                      }`}
                    >
                      {audit.exploits.length > 0 ? "1" : <Check className="size-3.5" strokeWidth={3} />}
                    </span>
                    <span className="min-w-0">
                      <span className="block text-xs font-bold text-ink">
                        Step 1 · The Problem
                      </span>
                      <span
                        className={`block truncate text-[11px] font-medium ${
                          audit.exploits.length > 0 ? "text-loss" : "text-safe"
                        }`}
                      >
                        {audit.exploits.length > 0
                          ? `${money(-audit.exploits[0].exposure_per_order_usd)} loophole found`
                          : "Verified clean (0 loopholes)"}
                      </span>
                    </span>
                  </button>

                  <ArrowRight aria-hidden className="hidden size-4 text-ink-3 sm:block" />

                  {/* Step 2: The Fix */}
                  <button
                    type="button"
                    aria-current={auditStep === "fix" ? "step" : undefined}
                    onClick={() => setAuditStep("fix")}
                    className={`sheet flex items-center gap-3 px-4 py-3 text-left transition-all ${
                      auditStep === "fix"
                        ? "border-ink ring-1 ring-ink"
                        : "opacity-80 hover:border-ink hover:opacity-100"
                    }`}
                  >
                    <span
                      className={`flex size-7 shrink-0 items-center justify-center rounded-full font-mono text-xs font-bold ${
                        patch || liveUrlPatch || isCleanLivePage
                          ? "bg-safe text-white"
                          : "bg-inset text-ink-2 border border-rule-strong"
                      }`}
                    >
                      {patch || liveUrlPatch || isCleanLivePage ? (
                        <Check className="size-3.5" strokeWidth={3} />
                      ) : (
                        "2"
                      )}
                    </span>
                    <span className="min-w-0">
                      <span className="block text-xs font-bold text-ink">
                        Step 2 · The Fix
                      </span>
                      <span
                        className={`block truncate text-[11px] font-medium ${
                          patch || liveUrlPatch || isCleanLivePage ? "text-safe" : "text-ink-3"
                        }`}
                      >
                        {patch
                          ? `${money(patch.replay_10k.net_savings_usd, 0)} saved · 4/4 safe`
                          : isCleanLivePage
                            ? "No patch needed"
                            : "Auto-fix & test 10,000 orders"}
                      </span>
                    </span>
                  </button>

                  <ArrowRight aria-hidden className="hidden size-4 text-ink-3 sm:block" />

                  {/* Step 3: Edit Check */}
                  <button
                    type="button"
                    aria-current={auditStep === "edit" ? "step" : undefined}
                    onClick={() => setAuditStep("edit")}
                    className={`sheet flex items-center gap-3 px-4 py-3 text-left transition-all ${
                      auditStep === "edit"
                        ? "border-ink ring-1 ring-ink"
                        : "opacity-80 hover:border-ink hover:opacity-100"
                    }`}
                  >
                    <span
                      className={`flex size-7 shrink-0 items-center justify-center rounded-full font-mono text-xs font-bold ${
                        drift
                          ? drift.drift_proof.safe_to_exploitable_regression
                            ? "bg-loss text-white"
                            : "bg-safe text-white"
                          : "bg-inset text-ink-2 border border-rule-strong"
                      }`}
                    >
                      {drift ? <Check className="size-3.5" strokeWidth={3} /> : "3"}
                    </span>
                    <span className="min-w-0">
                      <span className="block text-xs font-bold text-ink">
                        Step 3 · Edit Check
                      </span>
                      <span
                        className={`block truncate text-[11px] font-medium ${
                          drift?.drift_proof.safe_to_exploitable_regression
                            ? "text-loss"
                            : drift
                              ? "text-safe"
                              : "text-ink-3"
                        }`}
                      >
                        {drift
                          ? drift.drift_proof.safe_to_exploitable_regression
                            ? "Silent edit caught"
                            : "Diff proven"
                          : "Simulate an unreviewed edit"}
                      </span>
                    </span>
                  </button>
                </nav>

                {/* STEP 1 VIEW: Source Policy + Exploit Receipt */}
                {auditStep === "problem" && (
                  <div
                    key={`step1-${runId}`}
                    className="settle grid gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]"
                  >
                    <div className="min-w-0 lg:sticky lg:top-[calc(var(--header-h)+14px)] lg:self-start">
                      <VerbatimPolicyViewer
                        sourceText={audit.source_text}
                        sourceUrl={audit.source_url}
                        provenance={audit.provenance}
                        triggeredRules={triggeredRules}
                        focus={focus}
                        onSelectRule={showRule}
                        presetId={audit.preset_id}
                        patched={patchedPolicy}
                      />
                    </div>

                    <div className="min-w-0">
                      <ExploitReceiptCard
                        exploits={audit.exploits}
                        selectedIndex={exploitIndex}
                        onSelectExploit={setExploitIndex}
                        clauses={audit.provenance.clauses}
                        v1Invariants={audit.v1_invariants}
                        domainLabel={audit.domain_label}
                        compilerBadge={audit.compiler_badge}
                        cleanVerificationSummary={audit.clean_verification_summary}
                        executionBadge={audit.execution_badge}
                        engineVersion={audit.engine_version}
                        presetId={audit.preset_id}
                        isLivePage={audit.mode === "live_url"}
                        activeRuleId={focus?.ruleId ?? null}
                        onJumpToRule={showRule}
                        hasPatch={Boolean(patch || liveUrlPatch)}
                        isPatching={isPatching}
                        onGoToPatch={
                          !isCleanLivePage && (activePresetId || liveUrlPatch)
                            ? () => {
                                if (patch || liveUrlPatch) {
                                  setAuditStep("fix");
                                } else {
                                  void runPatch();
                                }
                              }
                            : undefined
                        }
                      />
                    </div>
                  </div>
                )}

                {/* STEP 2 VIEW: Auto-Patch & 10,000-Order Proof */}
                {auditStep === "fix" && (
                  <div className="settle">
                    {isCleanLivePage ? (
                      <div className="sheet border-t-[3px] border-t-safe p-8 text-center">
                        <ShieldCheck className="mx-auto size-8 text-safe" />
                        <h2 className="mt-2 text-lg font-bold text-ink">
                          Already verified clean — no patch needed
                        </h2>
                        <p className="mt-1 text-xs text-ink-2">
                          Z3 proved 4/4 billing integrity invariants UNSAT with 0 stacking loopholes.
                        </p>
                      </div>
                    ) : !patch && !liveUrlPatch && !isPatching ? (
                      <div className="sheet flex flex-col items-center gap-4 border-t-[3px] border-t-safe px-6 py-10 text-center">
                        <Sparkles className="size-7 text-safe" />
                        <div>
                          <h2 className="text-lg font-bold text-ink">
                            Auto-rewrite the policy &amp; prove 0 exploits remain
                          </h2>
                          <p className="mt-1 text-xs text-ink-2">
                            Generates safe v2 guardrails, proves all 4 safety rules UNSAT across ∞ orders, and replays 10,000 simulated orders.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void runPatch()}
                          className="btn min-h-11 border-safe bg-safe px-6 text-sm text-white hover:border-safe-deep hover:bg-safe-deep cta-pulse-safe"
                        >
                          <Sparkles className="size-4" />
                          Fix Policy &amp; Test 10,000 Orders
                        </button>
                      </div>
                    ) : (
                      <PatchProofCard
                        patch={patch}
                        liveUrlPatch={liveUrlPatch}
                        beforeProofs={audit.v1_invariants?.proofs ?? []}
                        executionBadge={audit.execution_badge}
                        presetId={audit.preset_id}
                        isPatching={isPatching}
                        canRunPatch={Boolean(activePresetId)}
                        onRunPatch={() => void runPatch()}
                        onGoToDrift={
                          activePresetId
                            ? () => {
                                setAuditStep("edit");
                                if (!drift) void runDrift("regression");
                              }
                            : undefined
                        }
                      />
                    )}
                  </div>
                )}

                {/* STEP 3 VIEW: Silent Edit Simulator */}
                {auditStep === "edit" && (
                  <div className="settle">
                    <DriftSimulatorView
                      presetId={audit.preset_id}
                      driftTitle={audit.drift_scenario?.title}
                      driftData={drift}
                      pending={driftPending}
                      onRunDrift={(direction) => void runDrift(direction)}
                      onOpenUrlMonitor={() => setMode("monitors")}
                    />
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* MODE 2: GLOBAL LIVE URL MONITOR (Convex 6h Crons + Firecrawl v2) */}
        {mode === "monitors" && (
          <div className="settle">
            <LiveUrlMonitorView
              sourceUrl={audit?.source_url ?? "https://www.convex.dev/pricing"}
              auditTitle={audit?.name}
              presetId={audit?.preset_id}
            />
          </div>
        )}

        {/* MODE 3: GLOBAL SAVED AUDITS & FULL-TEXT CLAUSE SEARCH (Convex Cloud) */}
        {mode === "history" && (
          <div className="settle">
            <ConvexLiveHistoryBar
              onLoadPreset={(presetId) => {
                stopTour();
                void runAudit({ presetId });
              }}
              onLoadUrl={(url) => {
                stopTour();
                void runAudit({ url, useAnchorBrowser: false });
              }}
            />
          </div>
        )}
      </main>

      <PartnerStackDrawer
        open={partnerDrawerOpen}
        onClose={() => setPartnerDrawerOpen(false)}
        runtimeStatus={runtimeStatus}
      />
    </div>
  );
}
