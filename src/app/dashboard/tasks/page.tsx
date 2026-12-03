import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, CheckCheck } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { TaskList } from "@/components/tasks/task-list";

export const metadata: Metadata = { title: "Tasks" };

export default function TasksPage() {
  return (
    <>
      <header className="mb-5 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-medium text-muted-foreground">Your planning list</p>
          <h1 className="mt-1 text-3xl font-normal tracking-tight">Tasks</h1>
        </div>
        <Link href="/dashboard/tasks/new" className={buttonVariants({ size: "lg", className: "h-10 rounded-full px-5" })}>
          <span className="text-lg leading-none">+</span> Create task <ArrowRight aria-hidden="true" className="size-4" />
        </Link>
      </header>
      <p className="mb-1 inline-flex items-center gap-2 text-xs text-muted-foreground">
        <CheckCheck aria-hidden="true" className="size-3.5 text-primary" />
        Complete each occurrence independently · Asia/Kathmandu
      </p>
      <TaskList />
    </>
  );
}
