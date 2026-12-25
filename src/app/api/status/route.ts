import { NextResponse } from "next/server";
import { probePythonZ3Version } from "@/lib/localEngine";
import { buildRuntimeStatus } from "@/lib/partners/config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const probe = await probePythonZ3Version();
  const status = buildRuntimeStatus(probe.available, probe.z3Version);
  return NextResponse.json(status, { status: status.ok ? 200 : 503 });
}
