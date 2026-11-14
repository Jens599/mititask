import Link from "next/link";
import { ArrowLeft, MoonStar } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";

export const metadata = {
  title: "New task",
};

export default function NewTaskPage() {
  return (
    <section className="mx-auto w-full max-w-2xl">
      <Link
        href="/dashboard"
        className="inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft aria-hidden="true" className="size-4" />
        Back to tasks
      </Link>

      <div className="mt-8 border-b border-border pb-6">
        <p className="font-mono text-xs tracking-[0.18em] text-primary uppercase">
          Begin a new rhythm
        </p>
        <h1 className="mt-3 font-serif text-5xl tracking-tight">New task</h1>
        <p className="mt-3 max-w-lg text-sm leading-6 text-muted-foreground">
          Give it a name and choose the BS day you want to remember. You can
          review the recurrence before saving.
        </p>
      </div>

      <form className="mt-8 space-y-7">
        <div className="space-y-2">
          <label htmlFor="task-title" className="text-sm font-medium">
            Task name
          </label>
          <input
            id="task-title"
            name="title"
            required
            maxLength={120}
            placeholder="What do you want to remember?"
            className="h-12 w-full border border-input bg-card px-4 text-sm outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40"
          />
        </div>

        <div className="space-y-2">
          <label htmlFor="bs-day" className="text-sm font-medium">
            Repeat on BS day
          </label>
          <input
            id="bs-day"
            name="bsDay"
            type="number"
            min={1}
            max={32}
            inputMode="numeric"
            placeholder="For example, 12"
            className="h-12 w-full border border-input bg-card px-4 text-sm outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40"
          />
          <p className="text-xs leading-5 text-muted-foreground">
            This task will recur monthly on the chosen Bikram Sambat day.
          </p>
        </div>

        <div className="flex items-start gap-3 border border-accent/30 bg-accent/5 p-4">
          <MoonStar aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-accent" />
          <p className="text-xs leading-5 text-muted-foreground">
            Date conversion and saving are not connected yet. This form is a
            preview; no task will be stored.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 border-t border-border pt-6">
          <button
            type="button"
            disabled
            className={buttonVariants({ size: "lg", className: "h-11 px-5" })}
          >
            Save task
          </button>
          <Link
            href="/dashboard"
            className={buttonVariants({ variant: "ghost", size: "lg" })}
          >
            Cancel
          </Link>
          <span className="text-xs text-muted-foreground">Saving is not available yet</span>
        </div>
      </form>
    </section>
  );
}
