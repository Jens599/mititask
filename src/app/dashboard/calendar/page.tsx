import type { Metadata } from "next";
import Link from "next/link";
import { BsMonthCalendar } from "@/components/calendar/bs-month-calendar";

export const metadata: Metadata = {
  title: "Calendar",
};

export default function CalendarPage() {
  return (
    <section className="mx-auto w-full max-w-7xl">
      <div className="mb-7 flex flex-col gap-5 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-[10px] tracking-[0.22em] text-primary uppercase">
            Your dates · in rhythm
          </p>
          <h1 className="mt-2 font-serif text-5xl tracking-tight sm:text-6xl">
            Calendar
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
            Plan by Bikram Sambat. Gregorian dates translate each day; your
            primary Google Calendar can sit alongside your reminders.
          </p>
        </div>
        <Link
          href="/dashboard/settings/integrations"
          className="inline-flex w-fit items-center gap-2 border border-border bg-card px-3 py-2.5 font-mono text-[9px] tracking-[0.14em] text-muted-foreground uppercase transition-colors hover:border-primary/50 hover:text-primary"
        >
          Calendar sources <span aria-hidden="true">↗</span>
        </Link>
      </div>

      <BsMonthCalendar />

      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
        <p className="text-xs leading-5 text-muted-foreground">
          MitiTask occurrences sync automatically when Google Calendar is
          connected. Imported Google events remain read-only.
        </p>
        <p className="font-mono text-[9px] tracking-[0.16em] text-muted-foreground uppercase">
          Bikram Sambat · Kathmandu time
        </p>
      </div>
    </section>
  );
}
