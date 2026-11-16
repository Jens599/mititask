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
      <header className="mb-7 flex flex-col justify-between gap-5 border-b border-border pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="font-mono text-[9px] tracking-[0.2em] text-primary uppercase">
            Your planning desk
          </p>
          <h1 className="mt-1 font-serif text-4xl tracking-tight sm:text-5xl">
            Tasks
          </h1>
          <p className="mt-2 max-w-lg text-sm leading-5 text-muted-foreground">
            Keep the next important date visible. Every occurrence follows your BS schedule.
          </p>
        </div>
        <Link
          href="/dashboard/tasks/new"
          className={buttonVariants({ size: "lg", className: "h-10 px-4" })}
        >
          New task <ArrowRight aria-hidden="true" className="size-4" />
        </Link>
      </header>

      <div className="mb-2 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-2"><CalendarDays aria-hidden="true" className="size-3.5 text-primary" />BS dates · Kathmandu time</span>
        <span className="inline-flex items-center gap-2"><CheckCheck aria-hidden="true" className="size-3.5 text-accent" />Complete each occurrence independently</span>
      </div>

      <TaskList />
    </>
  );
}
