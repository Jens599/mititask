import type { Metadata } from "next";
import Link from "next/link";
import { BsMonthCalendar } from "@/components/calendar/bs-month-calendar";

export const metadata: Metadata = {
  title: "Calendar",
};

export default function CalendarPage() {
  return (
    <section className="relative left-1/2 w-[calc(100vw-2rem)] max-w-[1700px] -translate-x-1/2 sm:w-[calc(100vw-4rem)]">
      <header className="mb-5 flex flex-col gap-4 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-[9px] tracking-[0.2em] text-primary uppercase">
            Plan by Bikram Sambat
          </p>
          <h1 className="mt-1 font-serif text-4xl tracking-tight sm:text-5xl">
            Calendar
          </h1>
          <p className="mt-1 max-w-xl text-sm leading-5 text-muted-foreground">
            BS dates first. Gregorian dates and selected Google calendars beside them.
          </p>
        </div>
        <Link
          href="/dashboard/settings/integrations"
          className="inline-flex w-fit items-center gap-2 rounded-sm border border-border bg-card px-3 py-2 font-mono text-[9px] tracking-[0.12em] text-muted-foreground uppercase transition-colors hover:border-primary/50 hover:text-primary"
        >
          Calendar sources <span aria-hidden="true">↗</span>
        </Link>
      </header>

      <BsMonthCalendar />

      <footer className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-border pt-3">
        <p className="text-xs text-muted-foreground">
          Tasks sync to Google when connected; imported events stay read-only.
        </p>
        <p className="font-mono text-[9px] tracking-[0.14em] text-muted-foreground uppercase">
          Bikram Sambat · Kathmandu time
        </p>
      </footer>
    </section>
  );
}
