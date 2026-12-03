import type { Metadata } from "next";
import { BsMonthCalendar } from "@/components/calendar/bs-month-calendar";
import Link from "next/link";
import { CalendarDays, Settings2 } from "lucide-react";

export const metadata: Metadata = {
  title: "Calendar",
};

export default function CalendarPage() {
  return (
    <section className="flex w-full min-w-0 max-w-[1700px] flex-1 flex-col">
      <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-full bg-secondary text-primary"><CalendarDays aria-hidden="true" className="size-5" /></span>
          <div>
            <h1 className="text-xl font-medium leading-tight">Calendar</h1>
            <p className="text-xs text-muted-foreground">Bikram Sambat · Gregorian dates alongside</p>
          </div>
        </div>
        <Link href="/dashboard/settings" className="inline-flex h-10 items-center gap-2 rounded-full border border-border bg-card px-4 text-sm hover:bg-muted">
          <Settings2 aria-hidden="true" className="size-4" /> Settings
        </Link>
      </header>

      <BsMonthCalendar />

    </section>
  );
}
