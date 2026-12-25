import { NextResponse } from "next/server";
import { probePythonZ3Version } from "@/lib/localEngine";
import { buildRuntimeStatus, readPartnerEnv } from "@/lib/partners/config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const env = readPartnerEnv();
  const probe = await probePythonZ3Version();
  const engineAvailable = probe.available || Boolean(env.daytonaApiKey);
  const z3Version = probe.z3Version ?? (env.daytonaApiKey ? "cloud-daytona" : null);
  const status = buildRuntimeStatus(engineAvailable, z3Version, env);
  return NextResponse.json(status, { status: status.ok ? 200 : 503 });
}
