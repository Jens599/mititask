import Link from "next/link";
import { ArrowRight, CalendarDays, CheckCheck } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { TaskList } from "@/components/tasks/task-list";

export const metadata = {
  title: "Your tasks",
};

export default function DashboardPage() {
  return (
    <>
      <header className="relative mb-7 grid gap-6 overflow-hidden rounded-[1.5rem] border border-primary/15 bg-card p-5 shadow-[0_5px_0_rgb(197_29_100_/_8%)] sm:p-7 lg:grid-cols-[minmax(0,1fr)_16rem] lg:items-center lg:gap-10 lg:p-8">
        <div>
          <p className="inline-flex items-center gap-2 rounded-full border border-primary/15 bg-secondary px-3 py-1 font-mono text-[9px] tracking-[0.16em] text-primary uppercase">
            <span aria-hidden="true">✿</span>
            A clearer view of what’s next
          </p>
          <h1 className="mt-3 font-heading text-5xl tracking-tight text-foreground sm:text-7xl">
            Tasks
          </h1>
          <p className="mt-3 max-w-lg text-sm leading-6 text-muted-foreground sm:text-base">
            Keep the next important date visible. Every occurrence follows your BS schedule.
          </p>
          <Link
            href="/dashboard/tasks/new"
            className={buttonVariants({ size: "lg", className: "mt-5 h-12 rounded-full px-6 shadow-[0_4px_0_rgb(117_20_61_/_22%)] transition-transform hover:-translate-y-0.5" })}
          >
            New task <ArrowRight aria-hidden="true" className="size-4" />
          </Link>
        </div>
        <aside aria-label="Calendar date systems" className="grid grid-cols-2 overflow-hidden rounded-2xl border border-border bg-background lg:grid-cols-1">
          <div className="col-span-2 flex items-center justify-between border-b border-border bg-secondary/70 px-4 py-3 lg:col-span-1">
            <span className="font-mono text-[9px] tracking-[0.15em] text-primary uppercase">Two calendars, one plan</span>
            <CalendarDays aria-hidden="true" className="size-4 text-primary" />
          </div>
          <div className="border-r border-border px-4 py-3 lg:border-r-0 lg:py-4">
            <span className="block font-heading text-3xl leading-none text-primary">BS</span>
            <span className="mt-1 block font-mono text-[9px] tracking-wide text-muted-foreground uppercase">Bikram Sambat</span>
          </div>
          <div className="px-4 py-3 lg:border-t lg:border-border lg:py-4">
            <span className="block font-heading text-3xl leading-none text-accent">AD</span>
            <span className="mt-1 block font-mono text-[9px] tracking-wide text-muted-foreground uppercase">Gregorian date</span>
          </div>
        </aside>
      </header>

      <div className="mb-3 flex flex-wrap items-center gap-x-5 gap-y-2 px-1 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-2"><CalendarDays aria-hidden="true" className="size-3.5 text-primary" />BS dates · Kathmandu time</span>
        <span className="inline-flex items-center gap-2"><CheckCheck aria-hidden="true" className="size-3.5 text-accent" />Complete each occurrence independently</span>
      </div>

      <TaskList />
    </>
  );
}
