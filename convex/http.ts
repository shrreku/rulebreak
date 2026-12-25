import { httpRouter } from "convex/server";
import { httpAction } from "./_generated/server";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";

const http = httpRouter();

http.route({
  path: "/health",
  method: "GET",
  handler: httpAction(async () => {
    return new Response(
      JSON.stringify({
        ok: true,
        service: "rulebreak-convex",
        timestamp: new Date().toISOString(),
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json" },
      },
    );
  }),
});

// Webhook endpoint for Daytona cloud sandbox proof telemetry ingestion
http.route({
  path: "/webhooks/daytona-proof",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const body = (await request.json()) as {
      auditId?: string;
      stage?: "z3_exploit" | "patch_unsat";
      message?: string;
      durationMs?: number;
      partner?: string;
    };

    if (!body.auditId || !body.stage || !body.message) {
      return new Response(
        JSON.stringify({
          ok: false,
          error: "Missing required fields: auditId, stage, message",
        }),
        { status: 400, headers: { "Content-Type": "application/json" } },
      );
    }

    await ctx.runMutation(internal.audits.ingestExternalProof, {
      auditId: body.auditId as Id<"audits">,
      stage: body.stage,
      message: body.message,
      durationMs: typeof body.durationMs === "number" ? body.durationMs : 1,
      partner: body.partner ?? "Daytona",
    });

    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }),
});

export default http;
