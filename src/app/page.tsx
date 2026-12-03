import Link from "next/link";
import { ArrowUpRight, MoonStar } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { BrandIcon } from "@/components/brand-icon";
import { LegalFooter } from "@/components/legal-footer";

export default function Home() {
  return (
    <main className="relative isolate min-h-screen overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-48 -top-56 -z-10 size-[34rem] rounded-full bg-accent/10 blur-3xl"
      />
      <div className="mx-auto flex min-h-screen max-w-7xl flex-col px-6 sm:px-10">
        <header className="flex h-20 items-center justify-between border-b border-border">
          <Link href="/" className="flex items-center gap-3" aria-label="MitiTask home">
            <BrandIcon size={36} className="size-9" />
            <span className="text-sm font-bold tracking-[0.2em]">MITITASK</span>
          </Link>
          <nav aria-label="Account" className="flex items-center gap-4">
            <Link href="/sign-in" className="text-sm text-muted-foreground transition-colors hover:text-foreground">
              Sign in
            </Link>
            <Link href="/sign-up" className="border border-primary/50 px-3 py-2 text-xs font-medium text-primary transition-colors hover:bg-primary/10">
              Create account <span aria-hidden="true">↗</span>
            </Link>
          </nav>
        </header>

        <section className="grid flex-1 items-center gap-16 py-20 lg:grid-cols-[1.1fr_0.9fr] lg:py-28">
          <div className="max-w-2xl">
            <p className="mb-8 flex items-center gap-3 font-mono text-xs tracking-[0.18em] text-primary uppercase">
              <span className="h-px w-8 bg-primary" />
              Time, kept in your calendar
            </p>
            <h1 className="font-serif text-6xl leading-[0.98] tracking-tight text-foreground sm:text-7xl lg:text-8xl">
              Let the month
              <br />
              <span className="text-primary italic">remember</span>
              <br />
              for you.
            </h1>
            <p className="mt-8 max-w-lg text-lg leading-8 text-muted-foreground">
              A simple place for recurring tasks shaped around the Bikram Sambat
              calendar. Choose a day of the month. Keep what matters in view.
            </p>
            <div className="mt-10 flex flex-wrap items-center gap-5">
              <Link
                href="/sign-up"
                className={buttonVariants({ size: "lg", className: "h-12 px-5" })}
              >
                Start planning <ArrowUpRight aria-hidden="true" className="size-4" />
              </Link>
              <span className="font-mono text-xs text-muted-foreground">
                Free to get started
              </span>
            </div>
          </div>

          <aside
            aria-label="Illustrative recurring date preview"
            className="relative mx-auto w-full max-w-md"
          >
            <div className="absolute -inset-4 -rotate-2 border border-accent/40" />
            <div className="relative border border-border bg-card p-7 shadow-2xl shadow-black/20 sm:p-9">
              <div className="flex items-start justify-between border-b border-border pb-5">
                <div>
                  <p className="font-mono text-[10px] tracking-[0.2em] text-muted-foreground uppercase">
                    The monthly note
                  </p>
                  <h2 className="mt-2 text-lg font-semibold">A small thing, kept</h2>
                </div>
                <MoonStar aria-hidden="true" className="size-5 text-primary" />
              </div>
              <div className="py-8">
                <p className="font-mono text-xs tracking-widest text-primary uppercase">
                  Recurs by BS date
                </p>
                <p className="mt-3 font-serif text-6xl text-foreground">
                  12<span className="ml-2 text-2xl text-muted-foreground"> गते</span>
                </p>
                <p className="mt-3 text-sm text-muted-foreground">
                  The twelfth day of each Bikram Sambat month
                </p>
              </div>
              <div className="flex items-center justify-between border-t border-border pt-5">
                <span className="font-mono text-[10px] tracking-widest text-muted-foreground uppercase">
                  Gregorian date
                </span>
                <span className="text-xs text-accent">Calculated for each occurrence</span>
              </div>
              <p className="mt-5 border-l-2 border-primary pl-3 text-xs leading-5 text-muted-foreground">
                Illustrative preview — dates are examples, not a saved task.
              </p>
            </div>
          </aside>
        </section>

        <footer className="flex flex-col gap-3 border-t border-border py-5 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <span>MITITASK / A little order, month by month.</span>
          <div className="flex flex-wrap items-center gap-5">
            <span className="font-mono">BS calendar · recurring tasks</span>
            <LegalFooter />
          </div>
        </footer>
      </div>
    </main>
  );
}
