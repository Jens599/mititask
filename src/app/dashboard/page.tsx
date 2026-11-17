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
      <header className="relative mb-8 flex flex-col justify-between gap-5 overflow-hidden rounded-[1.5rem] border border-primary/15 bg-card px-6 py-6 shadow-[0_5px_0_rgb(197_29_100_/_8%)] sm:flex-row sm:items-end sm:px-8 sm:py-7">
        <div>
          <p className="inline-flex items-center gap-2 rounded-full border border-primary/15 bg-secondary px-3 py-1 font-mono text-[9px] tracking-[0.16em] text-primary uppercase">
            <span aria-hidden="true">✿</span>
            A clearer view of what’s next
          </p>
          <h1 className="mt-3 font-heading text-5xl tracking-tight text-foreground sm:text-6xl">
            Tasks
          </h1>
          <p className="mt-3 max-w-lg text-sm leading-6 text-muted-foreground">
            Keep the next important date visible. Every occurrence follows your BS schedule.
          </p>
        </div>
        <Link
          href="/dashboard/tasks/new"
          className={buttonVariants({ size: "lg", className: "h-12 rounded-full px-6 shadow-[0_4px_0_rgb(117_20_61_/_22%)] transition-transform hover:-translate-y-0.5" })}
        >
          New task <ArrowRight aria-hidden="true" className="size-4" />
        </Link>
      </header>

      <div className="mb-3 flex flex-wrap items-center gap-x-5 gap-y-2 px-1 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-2"><CalendarDays aria-hidden="true" className="size-3.5 text-primary" />BS dates · Kathmandu time</span>
        <span className="inline-flex items-center gap-2"><CheckCheck aria-hidden="true" className="size-3.5 text-accent" />Complete each occurrence independently</span>
      </div>

      <TaskList />
    </>
  );
}
