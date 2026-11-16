import type { Metadata } from "next";
import Link from "next/link";
import { BsMonthCalendar } from "@/components/calendar/bs-month-calendar";

export const metadata: Metadata = {
  title: "Calendar",
};

export default function CalendarPage() {
  return (
    <section>
      <div className="mb-8 flex flex-col gap-3 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-xs tracking-[0.18em] text-primary uppercase">
            Your dates, in rhythm
          </p>
          <h1 className="mt-3 font-serif text-5xl tracking-tight">Calendar</h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-muted-foreground">
            Browse the Bikram Sambat month. Gregorian equivalents appear beneath
            each date.
          </p>
        </div>
        <Link
          href="/dashboard/settings/integrations"
          className="border border-border px-3 py-2 font-mono text-[10px] tracking-wider text-muted-foreground uppercase transition-colors hover:border-primary/50 hover:text-primary"
        >
          Calendar sources · Integrations
        </Link>
      </div>

      <BsMonthCalendar />

      <p className="mt-5 border-l-2 border-accent pl-4 text-sm leading-6 text-muted-foreground">
        Your recurring MitiTask reminders and imported primary Google Calendar
        events appear on their matching dates.
      </p>
    </section>
  );
}
