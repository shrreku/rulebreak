export type PartnerMode = "live_cloud" | "local_verified" | "optional_unconfigured";

export interface PartnerStatusItem {
  id: "convex" | "firecrawl" | "daytona" | "anchorbrowser" | "workos" | "sentry";
  name: string;
  role: string;
  mode: PartnerMode;
  badgeText: string;
  envVars: string[];
  configuredEnvVars: string[];
  docsUrl: string;
  note: string;
}

export interface RuntimeStatusResponse {
  ok: boolean;
  overallMode: "live_cloud_partner" | "hybrid_cloud_local" | "local_verified_z3";
  overallBadge: string;
  pythonEngineAvailable: boolean;
  z3Version: string | null;
  partners: PartnerStatusItem[];
  timestamp: string;
}

export interface RuleClauseItem {
  rule_id: string;
  title: string;
  quote: string;
  mode: "deterministic" | "escalate";
  section: string;
  span_start: number | null;
  span_end: number | null;
  verified: boolean;
  mismatch_reason: string | null;
}

export interface ProvenanceReportData {
  gate_passed: boolean;
  total_clauses: number;
  verified_clauses: number;
  failed_clauses: number;
  verbatim_accuracy: number;
  clauses: RuleClauseItem[];
  failures: Array<{
    rule_id: string;
    reason: string;
    quote: string;
    closest_source_excerpt: string;
  }>;
}

export interface ExploitReceiptData {
  exploit_id: string;
  title: string;
  severity: "CRITICAL" | "HIGH" | "MEDIUM";
  z3_status: string;
  solve_ms: number;
  summary: string;
  counterexample_input: Record<string, string | number | boolean>;
  policy_output: Record<string, unknown>;
  economics: Record<string, string | number>;
  triggered_rules: string[];
  exposure_per_order_usd: number;
  exposure_per_10k_orders_usd: number;
  solver_engine: string;
}

export interface SafetyInvariantProofData {
  invariant_id: string;
  name: string;
  description: string;
  status: "UNSAT" | "SAT" | "UNKNOWN";
  proved_safe: boolean;
  solve_ms: number;
  counterexample: Record<string, string | number | boolean> | null;
}

export interface Replay10kData {
  order_count: number;
  seed: number;
  elapsed_ms: number;
  v1_total_exposure_usd: number;
  v2_total_exposure_usd: number;
  net_savings_usd: number;
  exploited_orders_v1: number;
  exploited_orders_v2: number;
  escalated_orders: number;
  mean_v1_metric_usd: number;
  mean_v2_metric_usd: number;
  worst_order_v1_usd: number;
  worst_order_v2_usd: number;
  distribution_buckets: Array<{
    label: string;
    v1_orders: number;
    v2_orders: number;
  }>;
}

export interface PatchResponseData {
  ok: boolean;
  engine_version: string;
  execution_mode: "live_cloud_daytona" | "local_verified_z3";
  execution_badge: string;
  fallback_reason?: string | null;
  preset_id: string;
  convex_patch_id?: string | null;
  convex_audit_id?: string | null;
  proof_bundle_url?: string | null;
  v2_text: string;
  v2_provenance: ProvenanceReportData;
  v2_code: string;
  patch_summary: string[];
  code_diff: string;
  patch_verification: {
    all_unsat: boolean;
    solve_ms: number;
    invariants_passed: number;
    invariants_total: number;
    proofs: SafetyInvariantProofData[];
  };
  replay_10k: Replay10kData;
}

export interface DriftFlipData {
  flip_type: "SAFE_TO_EXPLOITABLE" | "EXPLOITABLE_TO_SAFE" | "NUMERIC_DRIFT";
  severity: "CRITICAL" | "RESOLVED" | "MEDIUM";
  z3_status: string;
  counterexample_input: Record<string, string | number | boolean>;
  v1_output: Record<string, unknown>;
  v2_output: Record<string, unknown>;
  v1_economics: Record<string, string | number>;
  v2_economics: Record<string, string | number>;
  exposure_delta_per_order_usd: number;
  exposure_delta_per_10k_usd: number;
  explanation: string;
}

export interface DriftResponseData {
  ok: boolean;
  engine_version: string;
  execution_mode: "live_cloud_daytona" | "local_verified_z3";
  execution_badge: string;
  preset_id: string;
  direction: "regression" | "remediation";
  baseline_label: string;
  candidate_label: string;
  drift_title: string;
  drift_description: string;
  policy_text_diff: string;
  drift_proof: {
    solve_ms: number;
    mathematically_equivalent: boolean;
    safe_to_exploitable_regression: boolean;
    exploitable_to_safe_resolved: boolean;
    flip_count: number;
    flips: DriftFlipData[];
  };
}

export interface PipelineStageTelemetry {
  stage: "crawl" | "compile_provenance" | "z3_exploit" | "patch_unsat" | "drift_watch";
  label: string;
  status: "idle" | "running" | "completed" | "failed";
  partner: string;
  modeBadge: string;
  durationMs: number | null;
  detail: string;
}

export interface AuditResponseData {
  ok: boolean;
  mode: "preset" | "live_url";
  convex_audit_id?: string | null;
  source_artifact_url?: string | null;
  domain_id?: string;
  domain_label?: string;
  compiler_mode?: string;
  compiler_badge?: string;
  compiler_notes?: string[];
  already_safe?: boolean;
  clean_verification_summary?: string | null;
  engine_version: string;
  execution_mode: "live_cloud_daytona" | "local_verified_z3";
  execution_badge: string;
  crawl_mode: "preset" | "firecrawl_live" | "anchorbrowser_live" | "local_direct_http";
  crawl_badge: string;
  fallback_notes: string[];
  preset_id?: string;
  name: string;
  category: string;
  source_url: string;
  tagline: string;
  source_text: string;
  provenance: ProvenanceReportData;
  v1_code: string;
  exploits: ExploitReceiptData[];
  v1_invariants?: {
    all_unsat: boolean;
    solve_ms: number;
    invariants_passed: number;
    invariants_total: number;
    proofs: SafetyInvariantProofData[];
  };
  patch?: PatchResponseData;
  patch_verification?: PatchResponseData["patch_verification"];
  patch_summary?: string[];
  v2_code?: string;
  replay_10k?: Replay10kData;
  drift_scenario?: {
    title: string;
    description: string;
    baseline_text: string;
    candidate_text: string;
  };
  timings_ms: {
    crawl_ms: number;
    provenance_gate_ms: number;
    z3_exploit_prover_ms: number;
    z3_patch_unsat_ms?: number;
    replay_10k_ms?: number;
    total_ms: number;
  };
  stages: PipelineStageTelemetry[];
}

export interface PresetSummary {
  preset_id: string;
  name: string;
  short_label: string;
  category: string;
  source_url: string;
  tagline: string;
  clause_count: number;
}
