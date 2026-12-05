import Link from "next/link";
import { ArrowUpRight, MoonStar } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { BrandIcon } from "@/components/brand-icon";
import { LegalFooter } from "@/components/legal-footer";

export default function Home() {
  return (
    <main className="min-h-screen overflow-hidden bg-background">
      <div className="mx-auto flex min-h-screen max-w-7xl flex-col px-5 sm:px-10">
        <header className="flex h-16 items-center justify-between">
          <Link href="/" className="flex items-center gap-3" aria-label="MitiTask home">
            <BrandIcon size={34} className="size-[34px]" />
            <span className="text-base font-semibold tracking-tight">MitiTask</span>
          </Link>
          <nav aria-label="Account" className="flex items-center gap-4">
            <Link href="/sign-in" className="rounded-full px-4 py-2 text-sm text-foreground transition-colors hover:bg-muted">
              Sign in
            </Link>
            <Link href="/sign-up" className="rounded-full bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:brightness-95">
              Get started
            </Link>
          </nav>
        </header>

        <section className="grid flex-1 items-center gap-12 py-12 lg:grid-cols-[1fr_1fr] lg:py-20">
          <div className="max-w-2xl">
            <p className="mb-5 inline-flex items-center gap-2 rounded-full bg-secondary px-3 py-1.5 text-xs font-medium text-secondary-foreground">
              Made for the Bikram Sambat calendar
            </p>
            <h1 className="max-w-xl text-5xl font-normal leading-[1.05] tracking-tight text-foreground sm:text-6xl lg:text-7xl">
              Your plans,
              <br />
              <span className="text-primary">right on time.</span>
            </h1>
            <p className="mt-6 max-w-lg text-base leading-7 text-muted-foreground sm:text-lg">
              Keep recurring tasks in step with the Bikram Sambat calendar. See Gregorian dates alongside, and bring your Google Calendar events into one clear view.
            </p>
            <div className="mt-10 flex flex-wrap items-center gap-5">
              <Link
                href="/sign-up"
                className={buttonVariants({ size: "lg", className: "h-12 rounded-full px-6" })}
              >
                Start planning <ArrowUpRight aria-hidden="true" className="size-4" />
              </Link>
              <span className="text-xs text-muted-foreground">
                No calendar connection required
              </span>
            </div>
          </div>

          <aside
            aria-label="Illustrative recurring date preview"
            className="relative mx-auto w-full max-w-lg"
          >
            <div className="relative overflow-hidden rounded-3xl border border-border bg-card p-5 shadow-xl shadow-black/10 dark:shadow-black/30 sm:p-7">
              <div className="flex items-center justify-between border-b border-border pb-4">
                <div className="flex items-center gap-3">
                  <span className="grid size-9 place-items-center rounded-full bg-secondary text-primary"><MoonStar aria-hidden="true" className="size-4" /></span>
                  <h2 className="text-sm font-medium">Your month at a glance</h2>
                </div>
                <span className="text-xs text-muted-foreground">Mangsir 2083</span>
              </div>
              <div className="grid grid-cols-7 py-3 text-center text-[10px] text-muted-foreground">
                {["S", "M", "T", "W", "T", "F", "S"].map((day, i) => <span key={`${day}-${i}`} className="py-2">{day}</span>)}
                {Array.from({ length: 35 }, (_, i) => {
                  const day = i - 1;
                  const valid = day > 0 && day <= 29;
                  return <span key={i} className="grid aspect-square place-items-center">
                    {valid ? <span className={`grid size-8 place-items-center rounded-full text-xs ${day === 17 ? "bg-primary text-primary-foreground" : "text-foreground"}`}>{day}</span> : null}
                  </span>;
                })}
              </div>
              <div className="space-y-2 border-t border-border pt-4">
                <p className="text-xs font-medium text-muted-foreground">THURSDAY · BS 17 MANGSIR · AD DEC 3</p>
                <div className="flex items-center gap-3 rounded-xl bg-secondary/70 px-3 py-3">
                  <span className="h-8 w-1 rounded-full bg-primary" />
                  <span className="flex-1 text-sm font-medium">Review monthly budget</span>
                  <span className="text-[10px] text-secondary-foreground">Monthly</span>
                </div>
                <div className="flex items-center gap-3 rounded-xl bg-muted px-3 py-3">
                  <span className="h-8 w-1 rounded-full bg-accent" />
                  <span className="flex-1 text-sm font-medium">Pay electricity bill</span>
                  <span className="text-[10px] text-muted-foreground">One time</span>
                </div>
              </div>
              <p className="mt-4 text-center text-[10px] text-muted-foreground">Illustrative preview · not a saved calendar</p>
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
