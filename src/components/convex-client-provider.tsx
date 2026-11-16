"use client";

import { ConvexBetterAuthProvider } from "@convex-dev/better-auth/react";
import { ConvexReactClient } from "convex/react";
import { useEffect, useState, type ReactNode } from "react";
import { authClient } from "@/lib/auth-client";

export function ConvexClientProvider({ children }: { children: ReactNode }) {
  const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL;
  const [client, setClient] = useState<ConvexReactClient | null>(null);

  useEffect(() => {
    if (!convexUrl) return;

    let convexClient: ConvexReactClient | null = null;
    const timer = window.setTimeout(() => {
      convexClient = new ConvexReactClient(convexUrl);
      setClient(convexClient);
    }, 0);

    return () => {
      window.clearTimeout(timer);
      if (convexClient) void convexClient.close();
    };
  }, [convexUrl]);

  if (!convexUrl) return children;
  if (!client) {
    return (
      <div
        role="status"
        className="grid min-h-screen place-items-center font-mono text-xs tracking-wider text-muted-foreground uppercase"
      >
        Connecting to your task space…
      </div>
    );
  }

  return (
    <ConvexBetterAuthProvider client={client} authClient={authClient}>
      {children}
    </ConvexBetterAuthProvider>
  );
}
