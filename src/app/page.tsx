"use client";

import React, { useEffect, useState } from "react";
import { HeaderBar } from "@/components/HeaderBar";
import { LandingHero } from "@/components/LandingHero";
import { PartnerStackDrawer } from "@/components/PartnerStackDrawer";
import type { RuntimeStatusResponse } from "@/lib/types";

export default function RuleBreakLandingPage() {
  const [runtimeStatus, setRuntimeStatus] = useState<RuntimeStatusResponse | null>(null);
  const [statusFailed, setStatusFailed] = useState(false);
  const [authUser, setAuthUser] = useState<{ email: string; firstName: string | null } | null>(
    null,
  );
  const [workosConfigured, setWorkosConfigured] = useState(false);
  const [partnerDrawerOpen, setPartnerDrawerOpen] = useState(false);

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

  return (
    <div className="min-h-screen">
      <HeaderBar
        runtimeStatus={runtimeStatus}
        statusFailed={statusFailed}
        authUser={authUser}
        workosConfigured={workosConfigured}
        onOpenPartners={() => setPartnerDrawerOpen(true)}
      />

      <main>
        <LandingHero />
      </main>

      <PartnerStackDrawer
        open={partnerDrawerOpen}
        onClose={() => setPartnerDrawerOpen(false)}
        runtimeStatus={runtimeStatus}
      />
    </div>
  );
}
