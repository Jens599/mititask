import Link from "next/link";
import { ArrowRight, CalendarDays, MoonStar } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";

export const metadata = {
  title: "Your tasks",
};

export default function DashboardPage() {
  return (
    <>
      <div className="flex flex-col justify-between gap-6 border-b border-border pb-7 sm:flex-row sm:items-end">
        <div>
          <p className="font-mono text-xs tracking-[0.18em] text-primary uppercase">
            Your monthly rhythm
          </p>
          <h1 className="mt-3 font-serif text-5xl tracking-tight sm:text-6xl">
            Your tasks
          </h1>
        </div>
        <Link
          href="/dashboard/tasks/new"
          className={buttonVariants({ size: "lg", className: "h-11 px-4" })}
        >
          New task <ArrowRight aria-hidden="true" className="size-4" />
        </Link>
      </div>

      <section className="grid flex-1 place-items-center py-16" aria-labelledby="empty-title">
        <div className="max-w-md text-center">
          <div className="mx-auto grid size-16 place-items-center border border-accent/50 bg-accent/5 text-accent">
            <CalendarDays aria-hidden="true" className="size-7" />
          </div>
          <p className="mt-8 font-mono text-[10px] tracking-[0.2em] text-muted-foreground uppercase">
            A clear page
          </p>
          <h2 id="empty-title" className="mt-3 font-serif text-3xl">
            Nothing is scheduled yet.
          </h2>
          <p className="mt-4 text-sm leading-6 text-muted-foreground">
            Start with one task you want to remember each month. Choose its BS
            date and its upcoming occurrences will have a place here.
          </p>
          <Link
            href="/dashboard/tasks/new"
            className={buttonVariants({
              variant: "outline",
              className: "mt-7 border-primary/40",
            })}
          >
            <MoonStar aria-hidden="true" className="size-4" />
            Create your first task
          </Link>
        </div>
      </section>
    </>
  );
}
