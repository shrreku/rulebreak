import { NextRequest, NextResponse } from "next/server";
import {
  authenticateWorkOSCode,
  getWorkOSAuthorizationUrl,
  isWorkOSConfigured,
} from "@/lib/partners/workos";
import { reportRuleBreakError } from "@/lib/partners/sentry";

export const runtime = "nodejs";

const SESSION_COOKIE = "rulebreak_workos_user";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ auth: string[] }> },
) {
  const { auth } = await context.params;
  const action = auth?.[0] ?? "session";

  if (action === "session") {
    const raw = req.cookies.get(SESSION_COOKIE)?.value;
    let user = null;
    if (raw) {
      try {
        user = JSON.parse(raw);
      } catch {
        user = null;
      }
    }
    return NextResponse.json({
      configured: isWorkOSConfigured(),
      authenticated: Boolean(user),
      user,
      note: isWorkOSConfigured()
        ? "WorkOS AuthKit enabled."
        : "Zero-login guest demo active. Set WORKOS_API_KEY + WORKOS_CLIENT_ID to enable WorkOS AuthKit.",
    });
  }

  if (action === "signin") {
    if (!isWorkOSConfigured()) {
      return NextResponse.json(
        {
          ok: false,
          configured: false,
          error:
            "WorkOS AuthKit credentials (WORKOS_API_KEY, WORKOS_CLIENT_ID) are not set. Public judge demo works without login.",
        },
        { status: 501 },
      );
    }
    const url = getWorkOSAuthorizationUrl("rulebreak_watch");
    return NextResponse.redirect(url);
  }

  if (action === "callback") {
    const code = req.nextUrl.searchParams.get("code");
    if (!code) {
      return NextResponse.json(
        { ok: false, error: "Missing OAuth authorization code." },
        { status: 400 },
      );
    }
    try {
      const user = await authenticateWorkOSCode(code);
      const res = NextResponse.redirect(new URL("/", req.url));
      res.cookies.set(SESSION_COOKIE, JSON.stringify(user), {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 7,
      });
      return res;
    } catch (error) {
      reportRuleBreakError(error, { route: "/api/auth/callback" });
      return NextResponse.json(
        { ok: false, error: error instanceof Error ? error.message : String(error) },
        { status: 400 },
      );
    }
  }

  if (action === "signout") {
    const res = NextResponse.redirect(new URL("/", req.url));
    res.cookies.delete(SESSION_COOKIE);
    return res;
  }

  return NextResponse.json({ ok: false, error: `Unknown auth action: ${action}` }, { status: 404 });
}
