"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { useConvexAuth } from "convex/react";
import { buttonVariants } from "@/components/ui/button";

function AuthenticatedContent({ children }: { children: ReactNode }) {
  const { isLoading, isAuthenticated } = useConvexAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.replace("/sign-in");
    }
  }, [isAuthenticated, isLoading, router]);

  if (isLoading || !isAuthenticated) {
    return (
      <div role="status" className="grid min-h-72 place-items-center">
        <p className="font-mono text-xs tracking-wider text-muted-foreground uppercase">
          Checking your session…
        </p>
      </div>
    );
  }

  return children;
}

export function AuthGate({
  children,
  configured,
}: {
  children: ReactNode;
  configured: boolean;
}) {
  if (!configured) {
    return (
      <section className="mx-auto my-auto max-w-lg border border-border bg-card p-8">
        <p className="font-mono text-xs tracking-wider text-primary uppercase">
          One setup step left
        </p>
        <h1 className="mt-3 font-serif text-3xl">Authentication isn’t connected yet.</h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          Connect a Convex deployment and add its public URLs to this
          environment before opening your task space.
        </p>
        <Link
          href="/sign-in"
          className={buttonVariants({ variant: "outline", className: "mt-6" })}
        >
          Go to sign in
        </Link>
      </section>
    );
  }

  return <AuthenticatedContent>{children}</AuthenticatedContent>;
}
