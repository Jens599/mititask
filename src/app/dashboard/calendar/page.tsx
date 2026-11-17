import type { Metadata } from "next";
import { BsMonthCalendar } from "@/components/calendar/bs-month-calendar";
import { GoogleCalendarSettingsLink } from "@/components/auth/google-calendar-settings-link";

export const metadata: Metadata = {
  title: "Calendar",
};

export default function CalendarPage() {
  return (
    <section className="flex w-full min-w-0 max-w-[1700px] flex-1 flex-col">
      <header className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-border pb-3">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-0.5">
          <p className="font-mono text-[9px] tracking-[0.16em] text-primary uppercase">
            Plan by Bikram Sambat
          </p>
          <h1 className="font-serif text-3xl leading-none tracking-tight">
            Calendar
          </h1>
          <p className="hidden text-xs text-muted-foreground xl:block">
            BS dates, Gregorian dates, and Google events.
          </p>
        </div>
        <GoogleCalendarSettingsLink
          className="inline-flex w-fit shrink-0 items-center gap-2 rounded-sm border border-border bg-card px-2.5 py-1.5 font-mono text-[9px] tracking-[0.12em] text-muted-foreground uppercase transition-colors hover:border-primary/50 hover:text-primary"
        >
          Calendar sources <span aria-hidden="true">↗</span>
        </GoogleCalendarSettingsLink>
      </header>

      <BsMonthCalendar />

    </section>
  );
}
