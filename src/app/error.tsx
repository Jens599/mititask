"use client";

import { Button } from "@/components/ui/button";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";

export default function GlobalError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState("");

  useEffect(() => {
    console.error("[MitiTask] Unhandled route error", error);
  }, [error]);

  return (
    <main className="grid min-h-screen place-items-center px-6 py-16">
      <section className="w-full max-w-lg border border-border bg-card p-8 sm:p-10">
        <p className="font-mono text-xs tracking-[0.18em] text-destructive uppercase">
          Something went wrong
        </p>
        <h1 className="mt-4 font-serif text-4xl">We couldn’t load this page.</h1>
        <p className="mt-4 text-sm leading-6 text-muted-foreground">
          Your account is signed in, but this page hit an unexpected error. Try again or sign out and sign back in.
        </p>
        {error.digest ? (
          <p className="mt-4 font-mono text-xs text-muted-foreground">
            Reference: {error.digest}
          </p>
        ) : null}
        <div className="mt-7 flex flex-wrap gap-3">
          <Button onClick={retry}>Try again</Button>
          <Button
            variant="outline"
            disabled={signingOut}
            onClick={async () => {
              setSigningOut(true);
              setSignOutError("");
              try {
                await authClient.signOut();
                router.replace("/sign-in");
                router.refresh();
              } catch (cause) {
                console.error("[MitiTask] Sign-out recovery failed", cause);
                setSignOutError("Sign out failed. Try again or refresh the page.");
                setSigningOut(false);
              }
            }}
          >
            {signingOut ? "Signing out…" : "Sign out"}
          </Button>
        </div>
        {signOutError ? <p role="alert" className="mt-3 text-sm text-destructive">{signOutError}</p> : null}
      </section>
    </main>
  );
}
