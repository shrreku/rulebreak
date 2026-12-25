"use client";

import React, { createContext, useContext, useMemo } from "react";
import { ConvexProvider, ConvexReactClient } from "convex/react";

interface ConvexRuntimeContextValue {
  isCloudConvexConnected: boolean;
  convexUrl: string | null;
}

const ConvexRuntimeContext = createContext<ConvexRuntimeContextValue>({
  isCloudConvexConnected: false,
  convexUrl: null,
});

export function useConvexRuntime(): ConvexRuntimeContextValue {
  return useContext(ConvexRuntimeContext);
}

export function RuleBreakConvexProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL?.trim() || null;

  const client = useMemo(() => {
    if (!convexUrl) return null;
    return new ConvexReactClient(convexUrl);
  }, [convexUrl]);

  const value = useMemo<ConvexRuntimeContextValue>(
    () => ({
      isCloudConvexConnected: Boolean(client),
      convexUrl,
    }),
    [client, convexUrl],
  );

  if (client) {
    return (
      <ConvexRuntimeContext.Provider value={value}>
        <ConvexProvider client={client}>{children}</ConvexProvider>
      </ConvexRuntimeContext.Provider>
    );
  }

  return (
    <ConvexRuntimeContext.Provider value={value}>
      {children}
    </ConvexRuntimeContext.Provider>
  );
}
