import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { TaskList } from "@/components/tasks/task-list";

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

      <TaskList />
    </>
  );
}
