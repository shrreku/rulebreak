"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Globe, Play, Square, Terminal } from "lucide-react";
import { HeaderBar } from "@/components/HeaderBar";
import { LandingHero } from "@/components/LandingHero";
import { PartnerStackDrawer } from "@/components/PartnerStackDrawer";
import { DOMAIN_PRESETS, DomainPresetBar } from "@/components/DomainPresetBar";
import { SandboxTheater, type SandboxActivity } from "@/components/SandboxTheater";
import { VerbatimPolicyViewer, type RuleFocus } from "@/components/VerbatimPolicyViewer";
import { ExploitReceiptCard } from "@/components/ExploitReceiptCard";
import { PatchProofCard } from "@/components/PatchProofCard";
import { DriftWatchPanel, type DriftDirection } from "@/components/DriftWatchPanel";
import { WorkbenchSkeleton } from "@/components/WorkbenchSkeleton";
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

export default function RuleBreakHomePage() {
  const [runtimeStatus, setRuntimeStatus] = useState<RuntimeStatusResponse | null>(null);
  const [statusFailed, setStatusFailed] = useState(false);
  const [authUser, setAuthUser] = useState<{ email: string; firstName: string | null } | null>(
    null,
  );
  const [workosConfigured, setWorkosConfigured] = useState(false);
  const [partnerDrawerOpen, setPartnerDrawerOpen] = useState(false);

  // Zero auto-execution on page load: user triggers live sandbox runs on demand!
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

  const demoSectionRef = useRef<HTMLElement>(null);
  const exploitRef = useRef<HTMLDivElement>(null);
  const patchRef = useRef<HTMLDivElement>(null);
  const driftRef = useRef<HTMLDivElement>(null);
  const errorRef = useRef<HTMLDivElement>(null);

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
    setRequest(next);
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

  const scrollToDemo = useCallback(() => {
    demoSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  const startGuidedTour = useCallback(async () => {
    const tourId = ++tourRef.current;
    setIsTourRunning(true);
    demoSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });

    try {
      const presetToDemo = activePresetId ?? "ecommerce_promo";
      const currentAudit = await runAudit({ presetId: presetToDemo });
      if (tourId !== tourRef.current || !currentAudit) return;

      const highlightRule = currentAudit.exploits[0]?.triggered_rules[0];
      if (highlightRule) {
        setFocus({ ruleId: highlightRule, nonce: 1 });
      }
      await waitMs(1700);
      if (tourId !== tourRef.current) return;

      patchRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      const patchResult = await runPatch(presetToDemo, currentAudit.convex_audit_id ?? null);
      if (tourId !== tourRef.current || !patchResult) return;

      await waitMs(2200);
      if (tourId !== tourRef.current) return;

      driftRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      await runDrift("regression", presetToDemo);
    } finally {
      if (tourId === tourRef.current) {
        setIsTourRunning(false);
      }
    }
  }, [activePresetId, runAudit, runPatch, runDrift]);

  // Only check lightweight partner status + session on load (zero Daytona / Z3 run!)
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

  useEffect(() => {
    if (patch && !isTourRunning) {
      patchRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [patch, isTourRunning]);

  useEffect(() => {
    const el = errorRef.current;
    if (!error || !el) return;
    const { top } = el.getBoundingClientRect();
    if (top < 60 || top > window.innerHeight - 60) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [error]);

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

  const hasSession = Boolean(audit || isAuditing);

  return (
    <div className="min-h-screen">
      <HeaderBar
        runtimeStatus={runtimeStatus}
        statusFailed={statusFailed}
        authUser={authUser}
        workosConfigured={workosConfigured}
        onOpenPartners={() => setPartnerDrawerOpen(true)}
      />

      <main className="mx-auto max-w-[1440px] px-4 sm:px-6">
        {/* SECTION 1: CLEAN LANDING PAGE */}
        <LandingHero
          onGoToDemo={scrollToDemo}
          onStartAutoDemo={() => void startGuidedTour()}
        />

        {/* SECTION 2: LIVE WORKING DEMO */}
        <section
          id="demo"
          ref={demoSectionRef}
          aria-label="Live interactive demo"
          className="scroll-mt-16 space-y-3 border-t border-rule-strong/70 pb-10 pt-8"
        >
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-safe">
                ● Live Workbench
              </span>
              <h2 className="mt-0.5 text-xl font-bold tracking-[-0.02em] text-ink">
                Try it live — click a scenario or paste any URL
              </h2>
            </div>

            <div className="flex items-center gap-2">
              {isTourRunning ? (
                <button
                  type="button"
                  onClick={stopTour}
                  className="btn min-h-9 border-loss bg-loss px-3.5 text-xs text-white hover:not-disabled:opacity-90"
                >
                  <Square className="size-3 fill-current" />
                  Stop auto run
                </button>
              ) : (
                <button
                  type="button"
                  disabled={isAuditing || isPatching || driftPending !== null}
                  onClick={() => void startGuidedTour()}
                  className="btn min-h-9 border-ink bg-ink px-3.5 text-xs text-white hover:not-disabled:bg-ink-2"
                >
                  <Play className="size-3 fill-current" />
                  Run 3-step demo
                </button>
              )}
            </div>
          </div>

          <DomainPresetBar
            activePresetId={activePresetId}
            isLiveUrlMode={Boolean(request && "url" in request)}
            isLoading={isAuditing}
            anchorMode={
              runtimeStatus?.partners.find((p) => p.id === "anchorbrowser")?.mode ?? null
            }
            onSelectPreset={(presetId) => {
              stopTour();
              void runAudit({ presetId });
            }}
            onAuditUrl={(url, useAnchorBrowser) => {
              stopTour();
              void runAudit({ url, useAnchorBrowser });
            }}
          />

          {/* Idle Launchpad before any audit has been triggered */}
          {!hasSession && !error && (
            <div className="sheet flex flex-col items-center justify-center gap-4 px-6 py-10 text-center">
              <div className="flex size-10 items-center justify-center rounded-full border border-rule bg-inset text-ink">
                <Terminal className="size-5" />
              </div>
              <div>
                <p className="text-[15px] font-bold text-ink">
                  Sandbox idle — ready when you are
                </p>
                <p className="mt-1 text-xs text-ink-3">
                  Nothing runs until you click a scenario or audit a URL.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => void runAudit({ presetId: "ecommerce_promo" })}
                  className="btn min-h-10 border-ink bg-ink px-4 text-xs text-white hover:not-disabled:bg-ink-2"
                >
                  <Play className="size-3.5 fill-current" />
                  Run Store Promos (−$125)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void runAudit({ url: "https://www.convex.dev/pricing", useAnchorBrowser: false })
                  }
                  className="btn min-h-10 px-4 text-xs"
                >
                  <Globe className="size-3.5" />
                  Audit convex.dev/pricing Live
                </button>
              </div>
            </div>
          )}

          {hasSession && (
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
            <div
              ref={errorRef}
              role="alert"
              className="sheet scroll-mt-20 border-l-[3px] border-l-loss px-5 py-4"
            >
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div className="min-w-0">
                  <p className="font-semibold">{error.title}</p>
                  <p className="mt-0.5 break-words text-[13px] text-ink-2">{error.message}</p>
                </div>
                {request && !audit && (
                  <button
                    type="button"
                    onClick={() => void runAudit(request)}
                    className="btn shrink-0"
                  >
                    Try again
                  </button>
                )}
              </div>
            </div>
          )}

          {isAuditing && (
            <WorkbenchSkeleton url={request && "url" in request ? request.url : null} />
          )}

          {audit && (
            <div
              key={runId}
              className="grid gap-3 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:grid-rows-[auto_1fr]"
            >
              <div
                ref={exploitRef}
                className="min-w-0 scroll-mt-[calc(var(--header-h)+12px)] lg:col-start-2"
              >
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
                />
              </div>

              <div className="min-w-0 self-start lg:sticky lg:top-[calc(var(--header-h)+12px)] lg:col-start-1 lg:row-span-2 lg:row-start-1">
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

              {!isCleanLivePage && (
                <div
                  ref={patchRef}
                  className="min-w-0 scroll-mt-[calc(var(--header-h)+12px)] lg:col-start-2"
                >
                  <PatchProofCard
                    patch={patch}
                    liveUrlPatch={liveUrlPatch}
                    beforeProofs={audit.v1_invariants?.proofs ?? []}
                    executionBadge={audit.execution_badge}
                    presetId={audit.preset_id}
                    isPatching={isPatching}
                    canRunPatch={Boolean(activePresetId)}
                    onRunPatch={() => void runPatch()}
                  />
                </div>
              )}
            </div>
          )}

          {/* Always available at the bottom of #demo: Silent Edit Test, Live Convex Watches & Cloud History/Search */}
          <div ref={driftRef} className="scroll-mt-[calc(var(--header-h)+12px)]">
            <DriftWatchPanel
              key={`drift-${runId}`}
              presetId={audit?.preset_id}
              auditTitle={audit?.name}
              sourceUrl={audit?.source_url ?? "https://www.convex.dev/pricing"}
              driftTitle={audit?.drift_scenario?.title}
              driftData={drift}
              pending={driftPending}
              onRunDrift={(direction) => void runDrift(direction)}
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
        </section>
      </main>

      <PartnerStackDrawer
        open={partnerDrawerOpen}
        onClose={() => setPartnerDrawerOpen(false)}
        runtimeStatus={runtimeStatus}
      />
    </div>
  );
}
