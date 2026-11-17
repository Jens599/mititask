"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import type { Id } from "../../../convex/_generated/dataModel";
import {
  ArrowRight,
  CalendarDays,
  Check,
  CircleAlert,
  Pencil,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { reminderLabelFromMinutes, reminderMinutesFromSetting, reminderSettingFromMinutes, TASK_REMINDER_OPTIONS } from "@/lib/task-reminders";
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
  description?: string;
  startDate: string;
  endDate?: string;
  frequency: TaskFrequency;
  reminderMinutes?: number;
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
  const today = parseBsDateKey(
    useSyncExternalStore(
      subscribeToKathmanduDate,
      getKathmanduBsDateSnapshot,
      getServerBsDateSnapshot,
    ),
  );
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const completionKeys = new Set(
    (completions ?? []).map((item) => `${item.taskId}:${item.bsDate}`),
  );

  if (tasks === undefined || completions === undefined || !today) {
    return (
      <div role="status" className="mt-7 space-y-3">
        <span className="sr-only">Loading your tasks…</span>
        {[0, 1, 2].map((item) => (
          <div key={item} className="h-36 animate-pulse border border-border bg-card motion-reduce:animate-none" />
        ))}
      </div>
    );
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
    <section className="mt-6 space-y-3" aria-label="Your tasks">
      {error ? (
        <p role="alert" className="flex items-start gap-2 border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />{error}
        </p>
      ) : null}

      {tasks.length === 0 ? (
        <div className="grid min-h-80 place-items-center border border-dashed border-border bg-card/60 p-8 text-center">
          <div className="max-w-sm">
            <span className="mx-auto grid size-12 place-items-center border border-primary/40 bg-primary/5 text-primary">
              <CalendarDays aria-hidden="true" className="size-5" />
            </span>
            <p className="mt-5 font-mono text-[9px] tracking-[0.2em] text-primary uppercase">A clear month</p>
            <h2 className="mt-2 font-serif text-3xl">Nothing on your list yet.</h2>
            <p className="mt-2 text-sm leading-5 text-muted-foreground">
              Add a one-time task or set up a weekly, monthly, or yearly rhythm.
            </p>
            <Link href="/dashboard/tasks/new" className="mt-5 inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline">
              Create your first task <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          </div>
        </div>
      ) : (
        tasks.map((task) => {
          const upcoming = upcomingTaskOccurrences(task, today);
          const isHigh = task.priority === "high";

          return (
            <article key={task._id} className={`grid grid-cols-1 overflow-hidden rounded-2xl border border-border bg-card shadow-[0_3px_0_rgb(197_29_100_/_7%)] transition-all hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-[0_6px_0_rgb(197_29_100_/_10%)] lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] ${isHigh ? "border-l-4 border-l-primary" : ""}`}>
              {editingId === task._id ? (
                <div className="col-span-full">
                  <TaskEditor
                    task={task}
                    onCancel={() => setEditingId(null)}
                    onSave={async (values) => {
                      await updateTask({ taskId: task._id, ...values });
                      setEditingId(null);
                      try {
                        await syncTaskCalendar({
                          taskId: String(task._id),
                          title: values.title,
                          description: values.description,
                          startDate: values.startDate,
                          endDate: values.endDate,
                          frequency: values.frequency,
                          reminderMinutes: values.reminderMinutes,
                        });
                      } catch (cause) {
                        setError(`Task updated, but Google Calendar sync failed: ${cause instanceof Error ? cause.message : "Reconnect Google Calendar and try again."}`);
                      }
                    }}
                  />
                </div>
              ) : (
                <>
                  <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-start sm:justify-between sm:px-6 sm:py-5">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-2.5 py-1 font-mono text-[9px] tracking-wide text-muted-foreground uppercase">
                          <span className={`size-1.5 ${isHigh ? "bg-primary" : "bg-muted-foreground"}`} />
                          {task.frequency ?? "monthly"}
                        </span>
                        {isHigh ? <span className="font-mono text-[9px] tracking-wide text-primary uppercase">High priority</span> : null}
                        {task.endDate ? <span className="font-mono text-[9px] tracking-wide text-muted-foreground uppercase">Until {task.endDate}</span> : null}
                      </div>
                      <h2 className="mt-2 break-words font-heading text-2xl leading-tight sm:text-[1.7rem]">{task.title}</h2>
                      {task.description ? (
                        <p className="mt-1 max-w-2xl whitespace-pre-wrap text-xs leading-5 text-muted-foreground">
                          {task.description}
                        </p>
                      ) : null}
                      <p className="mt-1 text-xs text-muted-foreground">
                        Starts {task.startDate ? `BS ${task.startDate}` : `on BS day ${task.bsDay}`}
                      </p>
                      {task.reminderMinutes !== undefined ? (
                        <p className="mt-1 text-[10px] text-muted-foreground">
                          Google Calendar · {reminderLabelFromMinutes(task.reminderMinutes)}
                        </p>
                      ) : null}
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                      <Button variant="outline" size="sm" onClick={() => setEditingId(task._id)}>
                        <Pencil aria-hidden="true" className="size-3.5" /> Edit
                      </Button>
                      {task.endDate && (task.frequency ?? "monthly") !== "once" ? (
                        <select
                          aria-label={`Extend ${task.title}`}
                          defaultValue=""
                          onChange={async (event) => {
                            const months = Number(event.target.value) as 1 | 3 | 6 | 12;
                            if (!months) return;
                            try { await extendTask({ taskId: task._id, months }); }
                            catch { setError("The task duration could not be extended."); }
                            event.target.value = "";
                          }}
                          className="h-8 border border-input bg-background px-2 text-xs text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                        >
                          <option value="" disabled>Extend…</option>
                          <option value="1">+1 month</option>
                          <option value="3">+3 months</option>
                          <option value="6">+6 months</option>
                          <option value="12">+12 months</option>
                        </select>
                      ) : null}
                      <Button variant="ghost" size="sm" aria-label={`Delete ${task.title}`} onClick={() => void handleDelete(task._id)} className="text-muted-foreground hover:text-destructive">
                        <Trash2 aria-hidden="true" className="size-3.5" /> Delete
                      </Button>
                    </div>
                  </div>

                  <div className="border-t border-border bg-secondary/35 px-4 py-4 sm:px-6 lg:border-l lg:border-t-0 lg:px-5 lg:py-5">
                    <div className="mb-3 flex items-center justify-between">
                      <p className="font-mono text-[9px] tracking-[0.15em] text-primary uppercase">Your upcoming dates</p>
                      <span className="rounded-full bg-card px-2 py-1 font-mono text-[9px] text-muted-foreground">{upcoming.length} dates</span>
                    </div>
                    {upcoming.length === 0 ? (
                      <p className="py-2 text-xs text-muted-foreground">No upcoming dates in this task’s schedule.</p>
                    ) : (
                      <div className="grid gap-2 sm:grid-cols-3">
                        {upcoming.map((bs, index) => {
                          const key = bsDateKey(bs);
                          const completed = completionKeys.has(`${task._id}:${key}`);
                          const ad = toGregorian(bs);
                          const gregorian = new Intl.DateTimeFormat("en", {
                            month: "short", day: "numeric", year: "numeric", timeZone: "UTC",
                          }).format(new Date(Date.UTC(ad.year, ad.month - 1, ad.day)));
                          return (
                            <button
                              key={key}
                              type="button"
                              onClick={async () => {
                                setError("");
                                try { await toggleCompletion({ taskId: task._id, bsDate: key }); }
                                catch { setError("The occurrence could not be updated. Please try again."); }
                              }}
                              aria-pressed={completed}
                              className={`group flex min-h-14 min-w-0 items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2 ${
                                completed
                                  ? "border-border bg-card/70"
                                  : index === 0
                                    ? "border-primary/30 bg-[#ffe0ec] hover:bg-[#ffd2e3]"
                                    : "border-border bg-card hover:border-primary/35"
                              }`}
                            >
                              <span className={`grid size-10 shrink-0 place-items-center rounded-xl font-heading text-xl ${completed ? "bg-muted text-muted-foreground" : index === 0 ? "bg-primary text-primary-foreground shadow-[0_2px_0_rgb(117_20_61_/_25%)]" : "bg-secondary text-secondary-foreground"}`}>
                                {bs.day}
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-xs font-medium">{MONTHS[bs.month - 1]} {bs.year}</span>
                                <span className="mt-0.5 block truncate text-[10px] text-muted-foreground">{gregorian}</span>
                              </span>
                              {completed ? <Check aria-label="Completed" className="size-3.5 shrink-0 text-primary" /> : null}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </>
              )}
            </article>
          );
        })
      )}
    </section>
  );
}

function TaskEditor({
  task,
  onCancel,
  onSave,
}: {
  task: { title: string; description?: string; bsDay: number; startDate?: string; endDate?: string; frequency?: TaskFrequency; priority?: TaskPriority; reminderMinutes?: number };
  onCancel: () => void;
  onSave: (values: { title: string; description?: string; startDate: string; endDate?: string; frequency: TaskFrequency; priority: TaskPriority; reminderMinutes?: number }) => Promise<void>;
}) {
  const [title, setTitle] = useState(task.title);
  const [description, setDescription] = useState(task.description ?? "");
  const [frequency, setFrequency] = useState<TaskFrequency>(task.frequency ?? "monthly");
  const [startDate, setStartDate] = useState(task.startDate ?? getKathmanduBsDateSnapshot());
  const [endDate, setEndDate] = useState(task.endDate ?? (frequency === "once" ? "" : (() => {
    const start = parseBsDateKey(task.startDate ?? getKathmanduBsDateSnapshot());
    return start ? bsDateKey(endDateForBsDuration(start, 12)) : "";
  })()));
  const [priority, setPriority] = useState<TaskPriority>(task.priority ?? "normal");
  const [reminderSetting, setReminderSetting] = useState(reminderSettingFromMinutes(task.reminderMinutes));
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  return (
    <form
      className="grid gap-4 p-4 sm:grid-cols-2 sm:p-5"
      onSubmit={async (event) => {
        event.preventDefault();
        setPending(true);
        setError("");
        try {
          await onSave({
            title,
            description: description || undefined,
            startDate,
            endDate: frequency === "once" ? undefined : endDate || undefined,
            frequency,
            priority,
            reminderMinutes: reminderMinutesFromSetting(reminderSetting),
          });
        } catch {
          setError("Changes could not be saved.");
          setPending(false);
        }
      }}
    >
      <label className="space-y-1.5 text-xs font-medium text-muted-foreground sm:col-span-2">
        Task name
        <input required maxLength={120} value={title} onChange={(event) => setTitle(event.target.value)} className="h-10 w-full border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-ring" />
      </label>
      <label className="space-y-1.5 text-xs font-medium text-muted-foreground sm:col-span-2">
        Description · optional
        <textarea maxLength={1000} rows={3} value={description} onChange={(event) => setDescription(event.target.value)} className="w-full border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-ring" />
      </label>
      <label className="space-y-1.5 text-xs font-medium text-muted-foreground">
        First BS date · YYYY-MM-DD
        <input required pattern="\d{4}-\d{2}-\d{2}" value={startDate} onChange={(event) => setStartDate(event.target.value)} className="h-10 w-full border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-ring" />
      </label>
      <label className="space-y-1.5 text-xs font-medium text-muted-foreground">
        Repeat
        <select value={frequency} onChange={(event) => setFrequency(event.target.value as TaskFrequency)} className="h-10 w-full border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-ring">
          <option value="once">One time</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option><option value="yearly">Yearly</option>
        </select>
      </label>
      {frequency !== "once" ? (
        <label className="space-y-1.5 text-xs font-medium text-muted-foreground">
          Repeat until · BS YYYY-MM-DD
          <input required pattern="\d{4}-\d{2}-\d{2}" value={endDate} onChange={(event) => setEndDate(event.target.value)} className="h-10 w-full border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-ring" />
        </label>
      ) : null}
      <label className="space-y-1.5 text-xs font-medium text-muted-foreground">
        Priority
        <select value={priority} onChange={(event) => setPriority(event.target.value as TaskPriority)} className="h-10 w-full border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-ring">
          <option value="normal">Normal</option><option value="high">High</option>
        </select>
      </label>
      <label className="space-y-1.5 text-xs font-medium text-muted-foreground">
        Google Calendar notification
        <select value={reminderSetting} onChange={(event) => setReminderSetting(event.target.value)} className="h-10 w-full border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-ring">
          {TASK_REMINDER_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
      </label>
      <div className="flex items-end gap-2">
        <Button type="submit" disabled={pending}>{pending ? "Saving…" : "Save changes"}</Button>
        <Button type="button" variant="ghost" onClick={onCancel}><X aria-hidden="true" className="size-4" /> Cancel</Button>
      </div>
      {error ? <p role="alert" className="text-xs text-destructive sm:col-span-2">{error}</p> : null}
    </form>
  );
}
