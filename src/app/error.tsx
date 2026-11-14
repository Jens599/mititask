"use client";

import { Button } from "@/components/ui/button";

export default function GlobalError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return (
    <main className="grid min-h-screen place-items-center px-6 py-16">
      <section className="w-full max-w-lg border border-border bg-card p-8 sm:p-10">
        <p className="font-mono text-xs tracking-[0.18em] text-destructive uppercase">
          Something went wrong
        </p>
        <h1 className="mt-4 font-serif text-4xl">This page lost its place.</h1>
        <p className="mt-4 text-sm leading-6 text-muted-foreground">
          The page could not load. Try again, or return to your tasks and come
          back later.
        </p>
        {error.digest ? (
          <p className="mt-4 font-mono text-xs text-muted-foreground">
            Reference: {error.digest}
          </p>
        ) : null}
        <Button className="mt-7" onClick={retry}>
          Try again
        </Button>
      </section>
    </main>
  );
}
