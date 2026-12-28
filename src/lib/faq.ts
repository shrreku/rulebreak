export interface FaqItem {
  q: string;
  a: string;
}

export const FAQ_ITEMS: readonly FaqItem[] = [
  {
    q: "How is Z3 SMT formal verification different from asking an LLM to review my pricing?",
    a: "An LLM guesses based on prose patterns and can miss multi-rule interactions or hallucinate numbers. RuleBreak compiles cited pricing rules into linear real arithmetic and invokes Microsoft's Z3 SMT solver inside an isolated Daytona Cloud sandbox. Z3 mathematically searches infinite combinations of carts, weights, credits, and fee caps to prove either a concrete counterexample (SAT) or a universal safety proof (UNSAT) that zero losing inputs exist.",
  },
  {
    q: "What happens if a rule cannot be cited character-for-character from the source policy?",
    a: "The Verbatim Citation Gate aborts loudly before Z3 ever runs. Every extracted rule must match an exact contiguous character span in the crawled or loaded policy document (source[start:end] == quote). You can test this live inside the workbench using the one-click Fake Quote Test button.",
  },
  {
    q: "Can RuleBreak modify our live e-commerce store, billing engine, or checkout?",
    a: "No. RuleBreak is strictly read-only. Public URLs are crawled via Firecrawl v2, verified inside ephemeral Daytona Linux sandboxes with an AST-whitelisted Python runner, and patched proposals are exported as inspectable v2 diffs and reproducible JSON proof bundles stored in Convex File Storage. You decide what to deploy.",
  },
  {
    q: "How does the 6-hour Firecrawl v2 + Convex URL drift monitor work?",
    a: "Save any public pricing, promo, or SLA URL in URL Monitor. A scheduled Convex cron scrapes the page every 6 hours via Firecrawl v2, stores an immutable Markdown snapshot in Convex File Storage, hashes normalized content with SHA-256, and surfaces line-level diffs or manual on-demand checks whenever vendor or team edits change policy wording.",
  },
  {
    q: "How fast does an audit run, and do I need an account or credit card?",
    a: "No account, login, or credit card is required. The Live Workbench is free ($0) and open to anyone. Z3 proofs solve in under 50 milliseconds inside our warm Daytona Cloud sandbox (typically 1-2.5 seconds end-to-end including network roundtrip, 10,000-order shadow replay, and Convex persistence).",
  },
] as const;
