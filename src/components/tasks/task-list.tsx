"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import type { Id } from "../../../convex/_generated/dataModel";
import { ArrowRight, Check, Pencil, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  bsDateKey,
  endDateForBsDuration,
  getKathmanduBsDateSnapshot,
  getServerBsDateSnapshot,
  parseBsDateKey,
  subscribeToKathmanduDate,
  toGregorian,
  upcomingTaskOccurrences,
  type TaskFrequency,
  type TaskPriority,
} from "@/lib/bs-dates";

const MONTHS = ["Baishakh", "Jestha", "Ashadh", "Shrawan", "Bhadra", "Ashwin", "Kartik", "Mangsir", "Poush", "Magh", "Falgun", "Chaitra"];

async function syncTaskCalendar(task: {
  taskId: string;
  title: string;
  startDate: string;
  endDate?: string;
  frequency: TaskFrequency;
}) {
  const response = await fetch("/api/google/calendar/tasks", {
    method: "POST",
    credentials: "same-origin",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(task),
  });
  const result = await response.json() as { error?: string };
  if (!response.ok) throw new Error(result.error ?? "Google Calendar sync failed.");
}

export function TaskList() {
  const tasks = useQuery(api.tasks.list, {});
  const completions = useQuery(api.tasks.listCompletions, {});
  const removeTask = useMutation(api.tasks.remove);
  const toggleCompletion = useMutation(api.tasks.toggleCompletion);
  const updateTask = useMutation(api.tasks.update);
  const extendTask = useMutation(api.tasks.extend);
  const today = parseBsDateKey(useSyncExternalStore(subscribeToKathmanduDate, getKathmanduBsDateSnapshot, getServerBsDateSnapshot));
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const completionKeys = new Set((completions ?? []).map((item) => `${item.taskId}:${item.bsDate}`));

  if (tasks === undefined || completions === undefined || !today) {
    return <div role="status" className="py-12 text-center font-mono text-xs text-muted-foreground uppercase">Loading your tasks…</div>;
  }

  async function handleDelete(taskId: Id<"tasks">) {
    setError("");
    try {
      const response = await fetch("/api/google/calendar/tasks", {
        method: "DELETE",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ taskId }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Google Calendar cleanup failed.");
      await removeTask({ taskId });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The task could not be deleted.");
    }
  }

  return (
    <section className="mt-8 space-y-4" aria-label="Your tasks">
      {error ? <p role="alert" className="border border-destructive/40 p-3 text-sm text-destructive">{error}</p> : null}
      {tasks.length === 0 ? <div className="grid min-h-80 place-items-center border border-border bg-card p-8 text-center"><div className="max-w-md"><p className="font-mono text-[10px] tracking-[0.2em] text-primary uppercase">A clear page</p><h2 className="mt-3 font-serif text-3xl">Nothing is scheduled yet.</h2><p className="mt-3 text-sm leading-6 text-muted-foreground">Create a one-time task or a weekly, monthly, or yearly rhythm.</p><Link href="/dashboard/tasks/new" className="mt-6 inline-flex items-center gap-2 border border-primary/40 px-4 py-2 text-sm hover:bg-primary/10">Create your first task <ArrowRight aria-hidden="true" className="size-4" /></Link></div></div> : tasks.map((task) => (
        <article key={task._id} className="border border-border bg-card">
          {editingId === task._id ? <TaskEditor task={task} onCancel={() => setEditingId(null)} onSave={async (values) => {
            await updateTask({ taskId: task._id, ...values });
            setEditingId(null);
            try {
              await syncTaskCalendar({
                taskId: String(task._id),
                title: values.title,
                startDate: values.startDate,
                endDate: values.endDate,
                frequency: values.frequency,
              });
            } catch (cause) {
              setError(`Task updated, but Google Calendar sync failed: ${cause instanceof Error ? cause.message : "Reconnect Google Calendar and try again."}`);
            }
          }} /> : <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-start sm:justify-between sm:p-6">
            <div className="min-w-0">
              <p className="font-mono text-[10px] tracking-[0.18em] text-primary uppercase">
                {task.frequency ?? "monthly"} · {task.startDate ? `BS ${task.startDate}` : `BS day ${task.bsDay}`} {task.priority === "high" ? "· High priority" : ""}
              </p>
              {task.endDate ? <p className="mt-1 text-xs text-muted-foreground">Repeats through BS {task.endDate}</p> : null}
              <h2 className="mt-2 font-serif text-2xl">{task.title}</h2>
              <div className="mt-4 flex flex-wrap gap-2">
                {upcomingTaskOccurrences(task, today).map((bs) => {
                  const key = bsDateKey(bs);
                  const completed = completionKeys.has(`${task._id}:${key}`);
                  const ad = toGregorian(bs);
                  const adText = `${ad.year}-${String(ad.month).padStart(2, "0")}-${String(ad.day).padStart(2, "0")}`;
                  return <button key={key} type="button" onClick={async () => {
                    setError("");
                    try { await toggleCompletion({ taskId: task._id, bsDate: key }); } catch { setError("The occurrence could not be updated. Please try again."); }
                  }} aria-pressed={completed} className={`border px-3 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-ring ${completed ? "border-primary/40 bg-primary/10 text-muted-foreground" : "border-border hover:border-primary/50"}`}>
                    <span className="block font-mono text-[10px] uppercase">{MONTHS[bs.month - 1]} {bs.day}, {bs.year}</span>
                    <span className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">{completed ? <><Check aria-hidden="true" className="size-3" /> Complete</> : adText}</span>
                  </button>;
                })}
              </div>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              <Button variant="outline" size="icon" aria-label={`Edit ${task.title}`} onClick={() => setEditingId(task._id)}><Pencil aria-hidden="true" /></Button>
              {task.endDate && (task.frequency ?? "monthly") !== "once" ? <select aria-label={`Extend ${task.title}`} defaultValue="" onChange={async (event) => {
                const months = Number(event.target.value) as 1 | 3 | 6 | 12;
                if (!months) return;
                try { await extendTask({ taskId: task._id, months }); } catch { setError("The task duration could not be extended."); }
                event.target.value = "";
              }} className="h-9 border border-input bg-background px-2 text-xs"><option value="" disabled>Extend…</option><option value="1">+1 month</option><option value="3">+3 months</option><option value="6">+6 months</option><option value="12">+12 months</option></select> : null}
              <Button variant="outline" size="icon" aria-label={`Delete ${task.title}`} onClick={() => void handleDelete(task._id)}><Trash2 aria-hidden="true" /></Button>
            </div>
          </div>}
        </article>
      ))}
    </section>
  );
}

function TaskEditor({ task, onCancel, onSave }: {
  task: { title: string; bsDay: number; startDate?: string; endDate?: string; frequency?: TaskFrequency; priority?: TaskPriority };
  onCancel: () => void;
  onSave: (values: { title: string; startDate: string; endDate?: string; frequency: TaskFrequency; priority: TaskPriority }) => Promise<void>;
}) {
  const [title, setTitle] = useState(task.title);
  const [frequency, setFrequency] = useState<TaskFrequency>(task.frequency ?? "monthly");
  const [startDate, setStartDate] = useState(task.startDate ?? getKathmanduBsDateSnapshot());
  const [endDate, setEndDate] = useState(task.endDate ?? (frequency === "once" ? "" : (() => {
    const start = parseBsDateKey(task.startDate ?? getKathmanduBsDateSnapshot());
    return start ? bsDateKey(endDateForBsDuration(start, 12)) : "";
  })()));
  const [priority, setPriority] = useState<TaskPriority>(task.priority ?? "normal");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  return <form className="grid gap-4 p-5 sm:grid-cols-2" onSubmit={async (event) => {
    event.preventDefault(); setPending(true); setError("");
    try { await onSave({ title, startDate, endDate: frequency === "once" ? undefined : endDate || undefined, frequency, priority }); }
    catch { setError("Changes could not be saved."); setPending(false); }
  }}>
    <label className="space-y-2 text-sm">Task name<input required maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} className="h-10 w-full border border-input bg-background px-3" /></label>
    <label className="space-y-2 text-sm">First BS date (YYYY-MM-DD)<input required pattern="\d{4}-\d{2}-\d{2}" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="h-10 w-full border border-input bg-background px-3" /></label>
    <label className="space-y-2 text-sm">Repeat<select value={frequency} onChange={(e) => setFrequency(e.target.value as TaskFrequency)} className="h-10 w-full border border-input bg-background px-3"><option value="once">One time</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option><option value="yearly">Yearly</option></select></label>
    {frequency !== "once" ? <label className="space-y-2 text-sm">Repeat until (BS YYYY-MM-DD)<input required pattern="\d{4}-\d{2}-\d{2}" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="h-10 w-full border border-input bg-background px-3" /></label> : null}
    <label className="space-y-2 text-sm">Priority<select value={priority} onChange={(e) => setPriority(e.target.value as TaskPriority)} className="h-10 w-full border border-input bg-background px-3"><option value="normal">Normal</option><option value="high">High</option></select></label>
    <div className="flex items-end gap-2"><Button type="submit" disabled={pending}>{pending ? "Saving…" : "Save"}</Button><Button type="button" variant="ghost" onClick={onCancel}><X aria-hidden="true" className="size-4" /> Cancel</Button></div>
    {error ? <p role="alert" className="text-sm text-destructive sm:col-span-2">{error}</p> : null}
  </form>;
}
