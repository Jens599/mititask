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
  endDateForDuration,
  gregorianDateKey,
  getKathmanduBsDateSnapshot,
  getServerBsDateSnapshot,
  listTaskOccurrences,
  parseBsDateKey,
  parseGregorianDateKey,
  subscribeToKathmanduDate,
  toGregorian,
  toBsDate,
  upcomingTaskOccurrences,
  type TaskFrequency,
  type TaskDateSystem,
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
  dateSystem?: TaskDateSystem;
  reminderMinutes?: number;
  calendarId: string;
  previousCalendarId?: string;
}) {
  const response = await fetch("/api/google/calendar/tasks", {
    method: "POST",
    credentials: "same-origin",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(task),
  });
  const result = await response.json() as { error?: string; connected?: boolean };
  if (!response.ok) throw new Error(result.error ?? "Google Calendar sync failed.");
  return Boolean(result.connected);
}

type SyncableTask = {
  _id: Id<"tasks">;
  title: string;
  description?: string;
  startDate?: string;
  endDate?: string;
  frequency?: TaskFrequency;
  dateSystem?: TaskDateSystem;
  bsDay: number;
  reminderMinutes?: number;
  calendarId?: string;
  calendarPendingId?: string;
};

export function TaskList() {
  const today = parseBsDateKey(
    useSyncExternalStore(
      subscribeToKathmanduDate,
      getKathmanduBsDateSnapshot,
      getServerBsDateSnapshot,
    ),
  );
  const tasks = useQuery(api.tasks.list, {});
  const completions = useQuery(
    api.tasks.listCompletions,
    today
      ? {
          startDate: bsDateKey(today),
          endDate: `${Math.min(today.year + 5, 2099)}-${String(today.month).padStart(2, "0")}-32`,
        }
      : "skip",
  );
  const cleanupJobs = useQuery(api.tasks.listCalendarCleanupJobs, {});
  const calendarPreference = useQuery(api.tasks.getCalendarPreference, {});
  const removeTask = useMutation(api.tasks.remove);
  const toggleCompletion = useMutation(api.tasks.toggleCompletion);
  const updateTask = useMutation(api.tasks.update);
  const extendTask = useMutation(api.tasks.extend);
  const setCalendarSyncStatus = useMutation(api.tasks.setCalendarSyncStatus);
  const resolveCleanupJob = useMutation(api.tasks.resolveCalendarCleanupJob);
  const updateCleanupJob = useMutation(api.tasks.updateCalendarCleanupJob);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [retryingJobId, setRetryingJobId] = useState<string | null>(null);
  const [syncingTaskId, setSyncingTaskId] = useState<string | null>(null);
  const completionKeys = new Set(
    (completions ?? []).map((item) => `${item.taskId}:${item.bsDate}`),
  );

  if (tasks === undefined || completions === undefined || cleanupJobs === undefined || !today) {
    return (
      <div role="status" className="mt-7 space-y-3">
        <span className="sr-only">Loading your tasks…</span>
        {[0, 1, 2].map((item) => (
          <div key={item} className="h-36 animate-pulse border border-border bg-card motion-reduce:animate-none" />
        ))}
      </div>
    );
  }

  async function handleCleanup(jobId: Id<"calendarCleanupJobs">, taskId: string, calendarIds?: string[]) {
    setRetryingJobId(String(jobId));
    try {
      const response = await fetch("/api/google/calendar/tasks", {
        method: "DELETE",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ taskId, calendarIds: calendarIds?.length ? calendarIds : ["primary"] }),
      });
      const result = await response.json() as { error?: string; connected?: boolean };
      if (!response.ok) throw new Error(result.error ?? "Google Calendar cleanup failed.");
      if (!result.connected) throw new Error("Reconnect Google Calendar to remove its task events.");
      await resolveCleanupJob({ jobId });
      setError("");
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Google Calendar cleanup failed.";
      await updateCleanupJob({ jobId, error: message });
      setError(message);
    } finally {
      setRetryingJobId(null);
    }
  }

  async function handleDelete(task: SyncableTask) {
    setError("");
    try {
      const cleanupJobId = await removeTask({ taskId: task._id });
      if (cleanupJobId) {
        await handleCleanup(
          cleanupJobId,
          String(task._id),
          [...new Set([task.calendarId ?? "primary", task.calendarPendingId].filter((id): id is string => Boolean(id)))],
        );
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The task could not be deleted.");
    }
  }

  async function handleTaskSync(task: SyncableTask) {
    if (!today) return;
    setSyncingTaskId(task._id);
    try {
      const connected = await syncTaskCalendar({
        taskId: String(task._id),
        title: task.title,
        description: task.description,
        startDate: task.startDate ?? bsDateKey({ year: today.year, month: today.month, day: task.bsDay }),
        endDate: task.endDate,
        frequency: task.frequency ?? "monthly",
        dateSystem: task.dateSystem ?? "bs",
        reminderMinutes: task.reminderMinutes,
        calendarId: calendarPreference?.targetCalendarId ?? task.calendarId ?? "primary",
        previousCalendarId: task.calendarId ?? "primary",
      });
      await setCalendarSyncStatus({
        taskId: task._id,
        status: connected ? "synced" : "not_connected",
        calendarId: calendarPreference?.targetCalendarId ?? task.calendarId ?? "primary",
      });
      setError("");
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Google Calendar sync failed.";
      await setCalendarSyncStatus({
        taskId: task._id,
        status: "failed",
        error: message,
        calendarId: calendarPreference?.targetCalendarId ?? task.calendarId ?? "primary",
      });
      setError(message);
    } finally {
      setSyncingTaskId(null);
    }
  }

  return (
    <section className="mt-6 space-y-3" aria-label="Your tasks">
      {error ? (
        <p role="alert" className="flex items-start gap-2 border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />{error}
        </p>
      ) : null}
      {cleanupJobs.length ? (
        <aside className="border border-primary/40 bg-card px-4 py-3 text-sm" aria-live="polite">
          <p className="font-medium">Some Google Calendar events still need cleanup.</p>
          <p className="mt-1 text-xs text-muted-foreground">Your MitiTask tasks were deleted. Reconnect Google Calendar if needed, then retry cleanup.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {cleanupJobs.map((job) => (
              <Button
                key={job._id}
                size="sm"
                variant="outline"
                disabled={retryingJobId === job._id}
                            onClick={() => void handleCleanup(job._id, job.taskId, job.calendarIds)}
              >
                {retryingJobId === job._id ? "Cleaning up…" : "Retry cleanup"}
              </Button>
            ))}
          </div>
        </aside>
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
            <article key={task._id} className={`overflow-hidden rounded-2xl border border-border bg-card ${isHigh ? "border-l-4 border-l-primary" : ""}`}>
              {editingId === task._id ? (
                <TaskEditor
                  task={task}
                  onCancel={() => setEditingId(null)}
                  onSave={async (values) => {
                    await updateTask({ taskId: task._id, ...values });
                    setEditingId(null);
                    const calendarId = calendarPreference?.targetCalendarId ?? task.calendarId ?? "primary";
                    try {
                      const connected = await syncTaskCalendar({
                        taskId: String(task._id),
                        title: values.title,
                        description: values.description,
                        startDate: values.startDate,
                        endDate: values.endDate,
                        frequency: values.frequency,
                        dateSystem: values.dateSystem,
                        reminderMinutes: values.reminderMinutes,
                        calendarId,
                        previousCalendarId: task.calendarId ?? "primary",
                      });
                      await setCalendarSyncStatus({
                        taskId: task._id,
                        status: connected ? "synced" : "not_connected",
                        calendarId,
                      });
                    } catch (cause) {
                      const message = cause instanceof Error ? cause.message : "Reconnect Google Calendar and try again.";
                      await setCalendarSyncStatus({
                        taskId: task._id,
                        status: "failed",
                        error: message,
                        calendarId,
                      });
                      setError(`Task updated, but Google Calendar sync failed: ${message}`);
                    }
                  }}
                />
              ) : (
                <>
                  <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-start sm:justify-between sm:px-5 sm:py-4">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 border border-border bg-background px-2 py-1 font-mono text-[9px] tracking-wide text-muted-foreground uppercase">
                          <span className={`size-1.5 ${isHigh ? "bg-primary" : "bg-muted-foreground"}`} />
                          {task.frequency ?? "monthly"}
                        </span>
                        {isHigh ? <span className="font-mono text-[9px] tracking-wide text-primary uppercase">High priority</span> : null}
                        {task.endDate ? <span className="font-mono text-[9px] tracking-wide text-muted-foreground uppercase">Until {task.dateSystem === "ad" ? "AD" : "BS"} {task.endDate}</span> : null}
                        {task.dateSystem === "ad" ? <span className="rounded-full bg-secondary px-2 py-1 text-[9px] font-medium text-secondary-foreground">AD recurrence</span> : null}
                      </div>
                      {task.calendarSyncStatus !== "synced" ||
                      (calendarPreference?.targetCalendarId ?? task.calendarId ?? "primary") !== (task.calendarId ?? "primary") ? (
                        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-muted-foreground">
                          <span>
                            {task.calendarSyncStatus === "failed"
                              ? task.calendarSyncError ?? "Calendar sync needs attention."
                              : task.calendarSyncStatus === "not_connected"
                                ? "Google Calendar is not connected."
                                : (calendarPreference?.targetCalendarId ?? "primary") !== (task.calendarId ?? "primary")
                                  ? "Destination changed; move this task’s events."
                                  : "Calendar sync is pending."}
                          </span>
                          {task.calendarSyncStatus === "not_connected" ? (
                            <Link href="/dashboard/settings/integrations" className="text-primary underline underline-offset-2">Connect calendar</Link>
                          ) : null}
                          <button
                            type="button"
                            disabled={syncingTaskId === task._id}
                            onClick={() => void handleTaskSync(task)}
                            className="inline-flex items-center gap-1 text-primary underline underline-offset-2 disabled:opacity-50"
                          >
                            {syncingTaskId === task._id
                              ? "Syncing…"
                              : (calendarPreference?.targetCalendarId ?? "primary") !== (task.calendarId ?? "primary")
                                ? "Move events"
                                : "Retry sync"}
                          </button>
                        </div>
                      ) : null}
                      <h2 className="mt-2 break-words font-serif text-2xl leading-tight">{task.title}</h2>
                      {task.description ? (
                        <p className="mt-1 max-w-2xl whitespace-pre-wrap text-xs leading-5 text-muted-foreground">
                          {task.description}
                        </p>
                      ) : null}
                      <p className="mt-1 text-xs text-muted-foreground">
                        Starts {task.startDate ? `${task.dateSystem === "ad" ? "AD" : "BS"} ${task.startDate}` : `on BS day ${task.bsDay}`}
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
                            try {
                              const endDate = await extendTask({ taskId: task._id, months });
                              await handleTaskSync({ ...task, endDate });
                            }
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
                      <Button variant="ghost" size="sm" aria-label={`Delete ${task.title}`} onClick={() => void handleDelete(task)} className="text-muted-foreground hover:text-destructive">
                        <Trash2 aria-hidden="true" className="size-3.5" /> Delete
                      </Button>
                    </div>
                  </div>

                  <div className="border-t border-border bg-background/40 px-4 py-3 sm:px-5">
                    <div className="mb-2 flex items-center justify-between">
                      <p className="font-mono text-[9px] tracking-[0.15em] text-muted-foreground uppercase">Upcoming occurrences</p>
                      <span className="font-mono text-[9px] text-muted-foreground">{upcoming.length} shown</span>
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
                          const primaryMonth = task.dateSystem === "ad"
                            ? new Intl.DateTimeFormat("en", { month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(ad.year, ad.month - 1, ad.day)))
                            : `${MONTHS[bs.month - 1]} ${bs.year}`;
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
                              className={`group flex min-w-0 items-center gap-3 border px-3 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-ring ${
                                completed
                                  ? "border-border bg-card/60"
                                  : index === 0
                                    ? "border-primary/40 bg-primary/10 hover:bg-primary/15"
                                    : "border-border bg-card hover:border-primary/40"
                              }`}
                            >
                              <span className={`grid size-9 shrink-0 place-items-center font-mono text-lg ${completed ? "bg-muted text-muted-foreground" : index === 0 ? "bg-primary text-primary-foreground" : "bg-muted text-foreground"}`}>
                                {task.dateSystem === "ad" ? ad.day : bs.day}
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-xs font-medium">{primaryMonth}</span>
                                <span className="mt-0.5 block truncate text-[10px] text-muted-foreground">{task.dateSystem === "ad" ? `BS ${MONTHS[bs.month - 1]} ${bs.day}, ${bs.year}` : gregorian}</span>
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
  task: { title: string; description?: string; bsDay: number; startDate?: string; endDate?: string; frequency?: TaskFrequency; dateSystem?: TaskDateSystem; priority?: TaskPriority; reminderMinutes?: number };
  onCancel: () => void;
  onSave: (values: { title: string; description?: string; startDate: string; endDate?: string; frequency: TaskFrequency; dateSystem: TaskDateSystem; priority: TaskPriority; reminderMinutes?: number }) => Promise<void>;
}) {
  const [title, setTitle] = useState(task.title);
  const [description, setDescription] = useState(task.description ?? "");
  const [frequency, setFrequency] = useState<TaskFrequency>(task.frequency ?? "monthly");
  const [dateSystem, setDateSystem] = useState<TaskDateSystem>(task.dateSystem ?? "bs");
  const [startDate, setStartDate] = useState(task.startDate ?? getKathmanduBsDateSnapshot());
  const [endDate, setEndDate] = useState(task.endDate ?? (frequency === "once" ? "" : (() => {
    const sourceSystem = task.dateSystem ?? "bs";
    const startValue = task.startDate ?? getKathmanduBsDateSnapshot();
    const start = sourceSystem === "ad" ? parseGregorianDateKey(startValue) : parseBsDateKey(startValue);
    if (!start) return "";
    const end = endDateForDuration(start, 12, sourceSystem);
    return sourceSystem === "ad" ? gregorianDateKey(end) : bsDateKey(end);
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
        const start = dateSystem === "ad" ? parseGregorianDateKey(startDate) : parseBsDateKey(startDate);
        if (!start) {
          setError(`Enter a valid ${dateSystem === "bs" ? "Bikram Sambat" : "Gregorian"} start date.`);
          return;
        }
        try {
          const startBs = dateSystem === "ad" ? toBsDate(start) : start;
          listTaskOccurrences({
            bsDay: startBs.day,
            startDate,
            endDate: frequency === "once" ? undefined : endDate || undefined,
            frequency,
            dateSystem,
          });
        } catch (cause) {
          setError(cause instanceof Error ? cause.message : "Shorten this schedule before saving.");
          return;
        }
        setPending(true);
        setError("");
        try {
          await onSave({
            title,
            description: description || undefined,
            startDate,
            endDate: frequency === "once" ? undefined : endDate || undefined,
            frequency,
            dateSystem,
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
        Task date system
        <select value={dateSystem} onChange={(event) => {
          const next = event.target.value as TaskDateSystem;
          const current = dateSystem === "ad" ? parseGregorianDateKey(startDate) : parseBsDateKey(startDate);
          const currentEnd = endDate ? dateSystem === "ad" ? parseGregorianDateKey(endDate) : parseBsDateKey(endDate) : null;
          if (current) setStartDate(next === "ad" ? gregorianDateKey(toGregorian(current)) : bsDateKey(toBsDate(current)));
          if (currentEnd) setEndDate(next === "ad" ? gregorianDateKey(toGregorian(currentEnd)) : bsDateKey(toBsDate(currentEnd)));
          setDateSystem(next);
        }} className="h-10 w-full border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-ring">
          <option value="bs">Bikram Sambat (BS)</option><option value="ad">Gregorian (AD)</option>
        </select>
      </label>
      <label className="space-y-1.5 text-xs font-medium text-muted-foreground">
        First {dateSystem === "bs" ? "BS" : "Gregorian"} date
        <input required type={dateSystem === "ad" ? "date" : "text"} pattern={dateSystem === "bs" ? "\\d{4}-\\d{2}-\\d{2}" : undefined} value={startDate} onChange={(event) => setStartDate(event.target.value)} className="h-10 w-full border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-ring" />
      </label>
      <label className="space-y-1.5 text-xs font-medium text-muted-foreground">
        Repeat
        <select value={frequency} onChange={(event) => setFrequency(event.target.value as TaskFrequency)} className="h-10 w-full border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-ring">
          <option value="once">One time</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option><option value="yearly">Yearly</option>
        </select>
      </label>
      {frequency !== "once" ? (
        <label className="space-y-1.5 text-xs font-medium text-muted-foreground">
          Repeat until · {dateSystem === "bs" ? "BS" : "AD"}
          <input required type={dateSystem === "ad" ? "date" : "text"} pattern={dateSystem === "bs" ? "\\d{4}-\\d{2}-\\d{2}" : undefined} value={endDate} onChange={(event) => setEndDate(event.target.value)} className="h-10 w-full border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-ring" />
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
