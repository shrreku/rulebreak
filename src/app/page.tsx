"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AlertCircle, Info, Loader2 } from "lucide-react";
import { HeaderBar } from "@/components/HeaderBar";
import { PartnerStackDrawer } from "@/components/PartnerStackDrawer";
import { ConvexLiveHistoryBar } from "@/components/ConvexLiveHistoryBar";
import { DomainPresetBar } from "@/components/DomainPresetBar";
import { PipelineStepper } from "@/components/PipelineStepper";
import { VerbatimPolicyViewer } from "@/components/VerbatimPolicyViewer";
import { ExploitReceiptCard } from "@/components/ExploitReceiptCard";
import { PatchProofCard } from "@/components/PatchProofCard";
import { DriftWatchPanel } from "@/components/DriftWatchPanel";
import type {
  AuditResponseData,
  DriftResponseData,
  PatchResponseData,
  PipelineStageTelemetry,
  RuntimeStatusResponse,
} from "@/lib/types";

const INITIAL_STAGES: PipelineStageTelemetry[] = [
  {
    stage: "crawl",
    label: "Crawl & Span Ingest",
    status: "running",
    partner: "Firecrawl / Preset",
    modeBadge: "Starting...",
    durationMs: null,
    detail: "Loading source policy text & span boundaries",
  },
  {
    stage: "compile_provenance",
    label: "Compile & Verbatim Gate",
    status: "idle",
    partner: "RuleBreak Gate",
    modeBadge: "Waiting",
    durationMs: null,
    detail: "Verifying exact character-level verbatim quotes",
  },
  {
    stage: "z3_exploit",
    label: "Z3 Exploit Prover",
    status: "idle",
    partner: "Daytona / Z3",
    modeBadge: "Waiting",
    durationMs: null,
    detail: "Searching infinite symbolic inputs for negative-margin exploits",
  },
  {
    stage: "patch_unsat",
    label: "Auto-Patch UNSAT + 10k Replay",
    status: "idle",
    partner: "Daytona / Z3",
    modeBadge: "Ready",
    durationMs: null,
    detail: "Prove 4/4 safety invariants UNSAT and replay 10,000 orders",
  },
  {
    stage: "drift_watch",
    label: "Policy Drift Watch",
    status: "idle",
    partner: "Convex Crons",
    modeBadge: "Ready",
    durationMs: null,
    detail: "Detect SAFE → EXPLOITABLE regressions on vendor policy edits",
  },
];

export default function RuleBreakHomePage() {
  const [runtimeStatus, setRuntimeStatus] = useState<RuntimeStatusResponse | null>(null);
  const [authUser, setAuthUser] = useState<{ email: string; firstName: string | null } | null>(
    null,
  );
  const [workosConfigured, setWorkosConfigured] = useState(false);
  const [partnerDrawerOpen, setPartnerDrawerOpen] = useState(false);

  const [activePresetId, setActivePresetId] = useState<string | null>("ecommerce_promo");
  const [isLiveUrlMode, setIsLiveUrlMode] = useState(false);
  const [audit, setAudit] = useState<AuditResponseData | null>(null);
  const [patch, setPatch] = useState<PatchResponseData | null>(null);
  const [drift, setDrift] = useState<DriftResponseData | null>(null);
  const [stages, setStages] = useState<PipelineStageTelemetry[]>(INITIAL_STAGES);

  const [activeRuleId, setActiveRuleId] = useState<string | null>(null);
  const [isAuditing, setIsAuditing] = useState(false);
  const [isPatching, setIsPatching] = useState(false);
  const [isDrifting, setIsDrifting] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const runPresetAudit = useCallback(async (presetId: string) => {
    setActivePresetId(presetId);
    setIsLiveUrlMode(false);
    setIsAuditing(true);
    setPatch(null);
    setDrift(null);
    setActiveRuleId(null);
    setErrorBanner(null);
    setStages(INITIAL_STAGES);

    try {
      const res = await fetch("/api/audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ presetId, includePatch: false }),
      });
      const data = (await res.json()) as AuditResponseData & { error?: string };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || `Audit failed with HTTP ${res.status}`);
      }
      setAudit(data);
      setStages(data.stages);
      if (data.exploits[0]?.triggered_rules?.[0]) {
        setActiveRuleId(data.exploits[0].triggered_rules[0]);
      }
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : String(err));
    } finally {
      setIsAuditing(false);
    }
  }, []);

  const runLiveUrlAudit = useCallback(async (url: string, useAnchorBrowser: boolean) => {
    setActivePresetId(null);
    setIsLiveUrlMode(true);
    setIsAuditing(true);
    setPatch(null);
    setDrift(null);
    setActiveRuleId(null);
    setErrorBanner(null);
    setStages(INITIAL_STAGES);

    try {
      const res = await fetch("/api/audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url, useAnchorBrowser }),
      });
      const data = (await res.json()) as AuditResponseData & { error?: string };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || `Live URL audit failed with HTTP ${res.status}`);
      }
      setAudit(data);
      setStages(data.stages);
      if (data.provenance.clauses[0]) {
        setActiveRuleId(data.provenance.clauses[0].rule_id);
      }
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : String(err));
    } finally {
      setIsAuditing(false);
    }
  }, []);

  const handleRunPatch = useCallback(async () => {
    if (!activePresetId) return;
    setIsPatching(true);
    setErrorBanner(null);
    setStages((prev) =>
      prev.map((s) => (s.stage === "patch_unsat" ? { ...s, status: "running" } : s)),
    );

    try {
      const res = await fetch("/api/patch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ presetId: activePresetId, orderCount: 10_000 }),
      });
      const data = (await res.json()) as PatchResponseData & { error?: string };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || `Patch failed with HTTP ${res.status}`);
      }
      setPatch(data);
      setStages((prev) =>
        prev.map((s) =>
          s.stage === "patch_unsat"
            ? {
                ...s,
                status: data.patch_verification.all_unsat ? "completed" : "failed",
                modeBadge: `${data.patch_verification.invariants_passed}/${data.patch_verification.invariants_total} UNSAT`,
                durationMs:
                  Math.round(
                    (data.patch_verification.solve_ms + data.replay_10k.elapsed_ms) * 100,
                  ) / 100,
                detail: `0 exploits across infinite inputs • $${data.replay_10k.net_savings_usd.toLocaleString()} saved in 10k replay`,
              }
            : s,
        ),
      );
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : String(err));
      setStages((prev) =>
        prev.map((s) => (s.stage === "patch_unsat" ? { ...s, status: "failed" } : s)),
      );
    } finally {
      setIsPatching(false);
    }
  }, [activePresetId]);

  const handleRunDrift = useCallback(
    async (direction: "regression" | "remediation") => {
      if (!activePresetId) return;
      setIsDrifting(true);
      setErrorBanner(null);
      setStages((prev) =>
        prev.map((s) => (s.stage === "drift_watch" ? { ...s, status: "running" } : s)),
      );

      try {
        const res = await fetch("/api/drift", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ presetId: activePresetId, direction }),
        });
        const data = (await res.json()) as DriftResponseData & { error?: string };
        if (!res.ok || !data.ok) {
          throw new Error(data.error || `Drift diff failed with HTTP ${res.status}`);
        }
        setDrift(data);
        setStages((prev) =>
          prev.map((s) =>
            s.stage === "drift_watch"
              ? {
                  ...s,
                  status: "completed",
                  modeBadge: data.drift_proof.safe_to_exploitable_regression
                    ? "REGRESSION CAUGHT"
                    : "DIFF PROVEN",
                  durationMs: data.drift_proof.solve_ms,
                  detail: `${data.drift_proof.flip_count} Z3 counterexample flip(s) proven`,
                }
              : s,
          ),
        );
      } catch (err) {
        setErrorBanner(err instanceof Error ? err.message : String(err));
      } finally {
        setIsDrifting(false);
      }
    },
    [activePresetId],
  );

  // Boot sequence: load transparent runtime status, WorkOS session, and run default E-Commerce preset immediately
  useEffect(() => {
    void (async () => {
      try {
        const [statusRes, authRes] = await Promise.all([
          fetch("/api/status"),
          fetch("/api/auth/session"),
        ]);
        if (statusRes.ok) {
          setRuntimeStatus((await statusRes.json()) as RuntimeStatusResponse);
        }
        if (authRes.ok) {
          const authData = (await authRes.json()) as {
            configured: boolean;
            user: { email: string; firstName: string | null } | null;
          };
          setWorkosConfigured(Boolean(authData.configured));
          setAuthUser(authData.user);
        }
      } catch {
        // Non-blocking status check failure still allows preset audit to surface errors explicitly
      }
    })();

    void runPresetAudit("ecommerce_promo");
  }, [runPresetAudit]);

  const liveUrlPatch =
    audit?.mode === "live_url" && audit.patch_verification && audit.replay_10k
      ? {
          ...audit.patch_verification,
          patch_summary: audit.patch_summary ?? [],
          replay_10k: audit.replay_10k,
        }
      : null;

  return (
    <div className="min-h-screen bg-[#f7f6f2] text-[#141413]">
      <HeaderBar
        runtimeStatus={runtimeStatus}
        authUser={authUser}
        workosConfigured={workosConfigured}
        onOpenPartners={() => setPartnerDrawerOpen(true)}
      />

      <main className="mx-auto max-w-[1440px] space-y-5 px-4 py-5 sm:px-6">
        {/* Top Transparency Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <ConvexLiveHistoryBar />
          {audit && audit.fallback_notes.length > 0 && (
            <button
              type="button"
              onClick={() => setPartnerDrawerOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs text-amber-900 hover:bg-amber-100"
            >
              <Info className="h-3.5 w-3.5 shrink-0 text-amber-700" />
              <span className="max-w-xl truncate">{audit.fallback_notes[0]}</span>
            </button>
          )}
        </div>

        {/* 4 Domain Presets + Paste Any Live URL */}
        <DomainPresetBar
          activePresetId={activePresetId}
          isLiveUrlMode={isLiveUrlMode}
          isLoading={isAuditing}
          onSelectPreset={(id) => void runPresetAudit(id)}
          onAuditUrl={(url, useAnchor) => void runLiveUrlAudit(url, useAnchor)}
        />

        {/* 5-Stage Reactive Pipeline Visualizer */}
        <PipelineStepper stages={stages} isRunning={isAuditing} />

        {/* Loud Error Banner */}
        {errorBanner && (
          <div className="flex items-start gap-2.5 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-xs text-red-900">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            <div>
              <div className="font-semibold">Audit Error (No Silent Fallback)</div>
              <p className="mt-0.5">{errorBanner}</p>
            </div>
          </div>
        )}

        {/* Main Split Workspace */}
        {isAuditing && !audit ? (
          <div className="flex items-center justify-center gap-3 rounded-xl border border-[#e3dfd4] bg-white py-20 text-sm text-stone-600">
            <Loader2 className="h-5 w-5 animate-spin text-[#141413]" />
            <span>Running Z3 SMT loophole prover &amp; verbatim citation gate...</span>
          </div>
        ) : (
          audit && (
            <>
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                {/* Left Column: Verbatim Highlighted Policy Source */}
                <div className="lg:col-span-5">
                  <VerbatimPolicyViewer
                    sourceText={audit.source_text}
                    sourceUrl={audit.source_url}
                    provenance={audit.provenance}
                    activeRuleId={activeRuleId}
                    onSelectRule={setActiveRuleId}
                    presetId={audit.preset_id}
                  />
                </div>

                {/* Right Column: Red Z3 SAT Exploit Receipt + Green UNSAT Patch & 10k Replay */}
                <div className="space-y-5 lg:col-span-7">
                  <ExploitReceiptCard
                    exploits={audit.exploits}
                    executionBadge={audit.execution_badge}
                    engineVersion={audit.engine_version}
                    onJumpToRule={setActiveRuleId}
                  />

                  <PatchProofCard
                    patch={patch}
                    liveUrlPatch={liveUrlPatch}
                    isPatching={isPatching}
                    canRunPatch={Boolean(activePresetId)}
                    onRunPatch={() => void handleRunPatch()}
                  />
                </div>
              </div>

              {/* Step 5: Policy Drift Watch */}
              <DriftWatchPanel
                presetId={audit.preset_id}
                sourceUrl={audit.source_url}
                driftTitle={audit.drift_scenario?.title}
                driftDescription={audit.drift_scenario?.description}
                driftData={drift}
                isLoading={isDrifting}
                onRunDrift={(dir) => void handleRunDrift(dir)}
              />
            </>
          )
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
