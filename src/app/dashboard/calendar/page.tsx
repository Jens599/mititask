import type { Metadata } from "next";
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
        <p className="border border-border px-3 py-2 font-mono text-[10px] tracking-wider text-muted-foreground uppercase">
          Google Calendar sync · not connected
        </p>
      </div>

      <BsMonthCalendar />

      <p className="mt-5 border-l-2 border-accent pl-4 text-sm leading-6 text-muted-foreground">
        Task occurrences will appear here when task saving is connected. This
        calendar currently shows dates only.
      </p>
    </section>
  );
}
