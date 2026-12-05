"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore, type FormEvent } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import type { Id } from "../../../convex/_generated/dataModel";
import { ArrowLeft, ArrowRight, CalendarDays, MoonStar } from "lucide-react";
import { Button } from "@/components/ui/button";
import { GoogleCalendarSettingsLink } from "@/components/auth/google-calendar-settings-link";
import { reminderMinutesFromSetting, TASK_REMINDER_OPTIONS } from "@/lib/task-reminders";
import {
  bsDateKey,
  bsMonthLength,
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
  type TaskDateSystem,
  type TaskFrequency,
  type TaskPriority,
} from "@/lib/bs-dates";

const MONTHS = ["Baishakh", "Jestha", "Ashadh", "Shrawan", "Bhadra", "Ashwin", "Kartik", "Mangsir", "Poush", "Magh", "Falgun", "Chaitra"];
const FREQUENCIES: { value: TaskFrequency; label: string; detail: string }[] = [
  { value: "once", label: "One time", detail: "A single date" },
  { value: "weekly", label: "Weekly", detail: "Every 7 days" },
  { value: "monthly", label: "Monthly", detail: "Same day in the selected system" },
  { value: "yearly", label: "Yearly", detail: "Same month and day in the selected system" },
];

export function NewTaskForm({ selectedDate }: { selectedDate?: string }) {
  const calendarPreference = useQuery(api.tasks.getCalendarPreference, {});
  if (calendarPreference === undefined) {
    return <div role="status" className="mx-auto mt-12 text-sm text-muted-foreground">Loading your task preferences…</div>;
  }
  return <NewTaskFormReady
    key={calendarPreference.dateSystem}
    selectedDate={selectedDate}
    defaultDateSystem={calendarPreference.dateSystem}
    calendarPreference={calendarPreference}
  />;
}

function NewTaskFormReady({
  selectedDate,
  defaultDateSystem,
  calendarPreference,
}: {
  selectedDate?: string;
  defaultDateSystem: TaskDateSystem;
  calendarPreference: { targetCalendarId: string; dateSystem: TaskDateSystem };
}) {
  const router = useRouter();
  const createTask = useMutation(api.tasks.create);
  const setCalendarSyncStatus = useMutation(api.tasks.setCalendarSyncStatus);
  const todayValue = useSyncExternalStore(
    subscribeToKathmanduDate,
    getKathmanduBsDateSnapshot,
    getServerBsDateSnapshot,
  );
  const selectedBsDate = selectedDate ? parseBsDateKey(selectedDate) : null;
  const todayBsDate = parseBsDateKey(todayValue);
  const initialDate = defaultDateSystem === "ad"
    ? (selectedBsDate ? gregorianDateKey(toGregorian(selectedBsDate)) : todayBsDate ? gregorianDateKey(toGregorian(todayBsDate)) : "")
    : selectedBsDate ? bsDateKey(selectedBsDate) : todayValue;
  const [dateSystem, setDateSystem] = useState<TaskDateSystem>(defaultDateSystem);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [startValue, setStartValue] = useState(initialDate);
  const [frequency, setFrequency] = useState<TaskFrequency>("monthly");
  const [duration, setDuration] = useState("3");
  const [customEnd, setCustomEnd] = useState("");
  const [priority, setPriority] = useState<TaskPriority>("normal");
  const [reminderSetting, setReminderSetting] = useState("default");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [savedTaskId, setSavedTaskId] = useState<string | null>(null);

  const start = dateSystem === "ad" ? parseGregorianDateKey(startValue) : parseBsDateKey(startValue);
  const startBs = start ? (dateSystem === "ad" ? toBsDate(start) : start) : null;
  const endValue = (() => {
    if (frequency === "once" || !start) return undefined;
    if (duration === "custom") return customEnd || undefined;
    const end = endDateForDuration(start, Number(duration), dateSystem);
    return dateSystem === "ad" ? gregorianDateKey(end) : bsDateKey(end);
  })();
  const preview = (() => {
    if (!start) return null;
    try {
      const ad = dateSystem === "ad" ? start : toGregorian(start);
      const bs = dateSystem === "ad" ? toBsDate(start) : start;
      return {
        bs: `${MONTHS[bs.month - 1]} ${bs.day}, ${bs.year}`,
        gregorian: new Intl.DateTimeFormat("en", {
          weekday: "long",
          month: "long",
          day: "numeric",
          year: "numeric",
          timeZone: "UTC",
        }).format(new Date(Date.UTC(ad.year, ad.month - 1, ad.day))),
      };
    } catch {
      return null;
    }
  })();
  const monthLabel = !start
    ? ""
    : dateSystem === "bs"
      ? MONTHS[start.month - 1]
      : new Intl.DateTimeFormat("en", { month: "long", timeZone: "UTC" }).format(
          new Date(Date.UTC(start.year, start.month - 1, start.day)),
        );

  let maxDay = 32;
  if (start && dateSystem === "bs") {
    try { maxDay = bsMonthLength(start.year, start.month); } catch { /* Invalid date handled on submit. */ }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (calendarPreference === undefined) {
      setError("Calendar settings are still loading. Try again in a moment.");
      return;
    }
    if (!start || !preview) {
      setError(`Enter a valid ${dateSystem === "bs" ? "Bikram Sambat" : "Gregorian"} start date.`);
      return;
    }
    const parsedEnd = endValue ? dateSystem === "ad" ? parseGregorianDateKey(endValue) : parseBsDateKey(endValue) : null;
    if (endValue && (!parsedEnd || endValue < startValue)) {
      setError("Enter a valid repeat-until date on or after the start date.");
      return;
    }
    try {
      listTaskOccurrences({
        bsDay: startBs?.day ?? start.day,
        startDate: startValue,
        endDate: endValue,
        frequency,
        dateSystem,
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Shorten this schedule before saving.");
      return;
    }
    setPending(true);
    setError("");
    let createdTaskId: string | null = null;
    let createdTaskDbId: Id<"tasks"> | null = null;
    try {
      const reminderMinutes = reminderMinutesFromSetting(reminderSetting);
      const taskId = await createTask({
        title,
        description: description || undefined,
        startDate: startValue,
        frequency,
        endDate: endValue,
        dateSystem,
        priority,
        reminderMinutes,
        calendarId: calendarPreference.targetCalendarId,
      });
      createdTaskDbId = taskId;
      createdTaskId = String(taskId);
      setSavedTaskId(String(taskId));
      const response = await fetch("/api/google/calendar/tasks", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          taskId,
          title,
          description,
          startDate: startValue,
          endDate: endValue,
          frequency,
          dateSystem,
          reminderMinutes,
          calendarId: calendarPreference.targetCalendarId,
        }),
      });
      const syncResult = await response.json() as { error?: string; connected?: boolean };
      if (!response.ok) {
        const message = syncResult.error ?? "Reconnect Google Calendar and try again.";
        await setCalendarSyncStatus({
          taskId,
          status: "failed",
          error: message,
          calendarId: calendarPreference.targetCalendarId,
        });
        setError(`Task saved, but Google Calendar sync failed: ${message}`);
        setPending(false);
        return;
      }
      await setCalendarSyncStatus({
        taskId,
        status: syncResult.connected ? "synced" : "not_connected",
        calendarId: calendarPreference.targetCalendarId,
      });
      router.replace("/dashboard/tasks");
      router.refresh();
    } catch (cause) {
      if (createdTaskDbId) {
        const message = cause instanceof Error ? cause.message : "Google Calendar sync failed.";
        await setCalendarSyncStatus({
          taskId: createdTaskDbId,
          status: "failed",
          error: message,
          calendarId: calendarPreference.targetCalendarId,
        });
      }
      setError(createdTaskId
        ? `Task saved, but Google Calendar sync failed: ${cause instanceof Error ? cause.message : "Reconnect Google Calendar and try again."}`
        : cause instanceof Error ? cause.message : "The task could not be saved. Check the details and try again.");
      setPending(false);
    }
  }

  function setDatePart(part: "year" | "month" | "day", value: number) {
    const current = start ?? (dateSystem === "ad" ? { year: 2026, month: 1, day: 1 } : { year: 2083, month: 1, day: 1 });
    const next = { ...current, [part]: value };
    try {
      if (dateSystem === "bs") next.day = Math.min(next.day, bsMonthLength(next.year, next.month));
      setStartValue(dateSystem === "ad" ? gregorianDateKey(next) : bsDateKey(next));
    } catch {
      setStartValue(bsDateKey(next));
    }
  }

  function switchDateSystem(nextSystem: TaskDateSystem) {
    if (nextSystem === dateSystem) return;
    if (start) {
      const converted = dateSystem === "bs"
        ? gregorianDateKey(toGregorian(start))
        : bsDateKey(toBsDate(start));
      setStartValue(converted);
      setCustomEnd("");
    }
    setDateSystem(nextSystem);
  }

  return (
    <section className="mx-auto w-full max-w-5xl">
      <Link href="/dashboard/tasks" className="inline-flex items-center gap-2 text-xs text-muted-foreground transition-colors hover:text-foreground">
        <ArrowLeft aria-hidden="true" className="size-3.5" /> Back to tasks
      </Link>

      <header className="mb-6 mt-5 border-b border-border pb-5">
        <p className="text-xs font-medium text-primary">New task</p>
        <h1 className="mt-1 text-3xl font-normal tracking-tight sm:text-4xl">Create a task</h1>
        <p className="mt-2 max-w-xl text-sm leading-5 text-muted-foreground">
          Choose whether this task follows Bikram Sambat or Gregorian dates. Both dates stay visible.
        </p>
      </header>

      <form onSubmit={handleSubmit} className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="space-y-4">
          <section className="rounded-2xl border border-border bg-card p-4 sm:p-5">
            <div className="mb-4 flex items-center gap-3">
              <span className="grid size-8 place-items-center border border-primary/40 bg-primary/5 text-primary"><span className="font-mono text-xs">01</span></span>
              <div>
                <h2 className="text-sm font-medium">What needs remembering?</h2>
                <p className="mt-0.5 text-[11px] text-muted-foreground">Keep the title short and recognizable.</p>
              </div>
            </div>
            <label htmlFor="task-title" className="sr-only">Task name</label>
            <input
              id="task-title"
              name="title"
              required
              maxLength={120}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="e.g. Salary day"
              className="h-12 w-full border border-input bg-background px-4 text-base outline-none transition-colors placeholder:text-muted-foreground/70 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40"
            />
            <label htmlFor="task-description" className="mt-3 block space-y-1.5 text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
              Description <span className="font-normal normal-case tracking-normal">(optional)</span>
              <textarea
                id="task-description"
                maxLength={1000}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="Add helpful context for this task"
                rows={3}
                className="w-full resize-y border border-input bg-background px-3 py-2 text-sm normal-case tracking-normal text-foreground placeholder:text-muted-foreground/70 focus-visible:outline-2 focus-visible:outline-ring"
              />
              <span className="block text-[9px] font-normal normal-case tracking-normal">
                Also included in the matching Google Calendar events.
              </span>
            </label>
          </section>

          <section className="rounded-2xl border border-border bg-card p-4 sm:p-5">
            <div className="mb-4 flex items-center gap-3">
              <span className="grid size-8 place-items-center border border-primary/40 bg-primary/5 text-primary"><span className="font-mono text-xs">02</span></span>
              <div>
                <h2 className="text-sm font-medium">First occurrence</h2>
                <p className="mt-0.5 text-[11px] text-muted-foreground">This task repeats in its selected date system.</p>
              </div>
            </div>
            <div className="mb-3 flex rounded-full bg-muted p-1" role="group" aria-label="Task date system">
              <button type="button" aria-pressed={dateSystem === "bs"} onClick={() => switchDateSystem("bs")} className={`flex-1 rounded-full px-3 py-2 text-xs ${dateSystem === "bs" ? "bg-background font-medium text-foreground shadow-sm" : "text-muted-foreground"}`}>Bikram Sambat</button>
              <button type="button" aria-pressed={dateSystem === "ad"} onClick={() => switchDateSystem("ad")} className={`flex-1 rounded-full px-3 py-2 text-xs ${dateSystem === "ad" ? "bg-background font-medium text-foreground shadow-sm" : "text-muted-foreground"}`}>Gregorian (AD)</button>
            </div>
            {dateSystem === "ad" ? (
              <label className="block space-y-1.5 text-xs font-medium text-muted-foreground">
                First Gregorian date
                <input aria-label="Gregorian start date" type="date" required min="1900-01-01" max="2100-12-31" value={startValue} onChange={(event) => setStartValue(event.target.value)} className="h-11 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-ring" />
              </label>
            ) : (
            <div className="grid grid-cols-3 gap-2.5">
              <label className="space-y-1.5 text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
                Year
                <input aria-label="BS year" type="number" min={1975} max={2099} value={start?.year ?? ""} onChange={(event) => setDatePart("year", Number(event.target.value))} className="h-11 w-full border border-input bg-background px-3 text-sm tracking-normal text-foreground focus-visible:outline-2 focus-visible:outline-ring" />
              </label>
              <label className="space-y-1.5 text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
                Month
                <select aria-label="BS month" value={start?.month ?? ""} onChange={(event) => setDatePart("month", Number(event.target.value))} className="h-11 w-full border border-input bg-background px-3 text-sm tracking-normal text-foreground focus-visible:outline-2 focus-visible:outline-ring">
                  {MONTHS.map((month, index) => <option key={month} value={index + 1}>{month}</option>)}
                </select>
              </label>
              <label className="space-y-1.5 text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
                Day
                <select aria-label="BS day" value={start?.day ?? ""} onChange={(event) => setDatePart("day", Number(event.target.value))} className="h-11 w-full border border-input bg-background px-3 text-sm tracking-normal text-foreground focus-visible:outline-2 focus-visible:outline-ring">
                  {Array.from({ length: maxDay }, (_, index) => <option key={index + 1} value={index + 1}>{index + 1}</option>)}
                </select>
              </label>
            </div>
            )}
          </section>

          <section className="rounded-2xl border border-border bg-card p-4 sm:p-5">
            <div className="mb-4 flex items-center gap-3">
              <span className="grid size-8 place-items-center border border-primary/40 bg-primary/5 text-primary"><span className="font-mono text-xs">03</span></span>
              <div>
                <h2 className="text-sm font-medium">Choose its rhythm</h2>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  Shorter months skip dates that do not exist. Google Calendar sync supports at most 500 occurrences per task.
                </p>
              </div>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {FREQUENCIES.map((item) => (
                <label key={item.value} className={`flex cursor-pointer items-start gap-3 border p-3 transition-colors ${frequency === item.value ? "border-primary/60 bg-primary/5" : "border-border hover:border-primary/30"}`}>
                  <input type="radio" name="frequency" value={item.value} checked={frequency === item.value} onChange={() => setFrequency(item.value)} className="mt-0.5 accent-[var(--primary)]" />
                  <span>
                    <span className="block text-xs font-medium text-foreground">{item.label}</span>
                    <span className="mt-0.5 block text-[10px] text-muted-foreground">{item.detail}</span>
                  </span>
                </label>
              ))}
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="space-y-1.5 text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
                Priority
                <select value={priority} onChange={(event) => setPriority(event.target.value as TaskPriority)} className="h-10 w-full border border-input bg-background px-3 text-sm tracking-normal text-foreground focus-visible:outline-2 focus-visible:outline-ring">
                  <option value="normal">Normal</option><option value="high">High</option>
                </select>
              </label>
              {frequency !== "once" ? (
                <fieldset className="space-y-1.5">
                  <legend className="text-[10px] font-medium tracking-wide text-muted-foreground uppercase">Duration</legend>
                  <select value={duration} onChange={(event) => setDuration(event.target.value)} className="h-10 w-full border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-ring">
                    <option value="1">1 month</option><option value="3">3 months</option><option value="6">6 months</option><option value="12">12 months</option><option value="custom">Choose an end date</option>
                  </select>
                </fieldset>
              ) : null}
            </div>
            <label className="mt-3 block space-y-1.5 text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
              Google Calendar notification
              <select
                value={reminderSetting}
                onChange={(event) => setReminderSetting(event.target.value)}
                className="h-10 w-full border border-input bg-background px-3 text-sm normal-case tracking-normal text-foreground focus-visible:outline-2 focus-visible:outline-ring"
              >
                {TASK_REMINDER_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
              <span className="block text-[9px] font-normal normal-case tracking-normal">
                Applies to each synced all-day occurrence. Your Calendar default is used unless overridden.
              </span>
            </label>
            {frequency !== "once" && duration === "custom" ? (
              <label className="mt-3 block space-y-1.5 text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
                Repeat until · {dateSystem === "bs" ? "BS" : "AD"}
                <input required value={customEnd} onChange={(event) => setCustomEnd(event.target.value)} type={dateSystem === "ad" ? "date" : "text"} pattern={dateSystem === "bs" ? "\\d{4}-\\d{2}-\\d{2}" : undefined} placeholder={dateSystem === "bs" ? "2083-04-15" : undefined} className="h-10 w-full border border-input bg-background px-3 text-sm tracking-normal text-foreground focus-visible:outline-2 focus-visible:outline-ring" />
              </label>
            ) : null}
          </section>
        </div>

        <aside className="space-y-3 lg:sticky lg:top-5">
          <div className="overflow-hidden rounded-2xl border border-border bg-card">
            <div className="flex items-center justify-between border-b border-border bg-background px-4 py-3">
              <p className="font-mono text-[9px] tracking-[0.16em] text-primary uppercase">Date ticket</p>
              <MoonStar aria-hidden="true" className="size-4 text-primary" />
            </div>
            {preview ? (
              <div className="p-5">
                <p className="font-mono text-[9px] tracking-[0.14em] text-muted-foreground uppercase">First occurrence · {dateSystem === "bs" ? "BS" : "AD"}</p>
                <div className="mt-3 flex items-end gap-3">
                  <span className="font-mono text-6xl leading-none text-primary">{start?.day}</span>
                  <div className="pb-1">
                    <p className="font-serif text-xl leading-tight">{monthLabel}</p>
                    <p className="mt-0.5 font-mono text-xs text-muted-foreground">{start?.year}</p>
                  </div>
                </div>
                <div className="mt-5 border-t border-dashed border-border pt-3">
                  <p className="font-mono text-[9px] tracking-wide text-muted-foreground uppercase">{dateSystem === "bs" ? "Gregorian equivalent" : "Bikram Sambat equivalent"}</p>
                  <p className="mt-1 text-sm text-foreground">{dateSystem === "bs" ? preview.gregorian : preview.bs}</p>
                </div>
                <div className="mt-4 flex items-center gap-2 border-t border-border pt-3 text-xs text-muted-foreground">
                  <CalendarDays aria-hidden="true" className="size-3.5 text-primary" />
                  {frequency === "once" ? "One time" : `${FREQUENCIES.find((item) => item.value === frequency)?.label} · through ${endValue ?? "custom end date"}`}
                </div>
              </div>
            ) : (
              <p className="p-5 text-sm text-muted-foreground">Choose a valid BS date to preview it.</p>
            )}
          </div>

          <div className="border border-border bg-card p-4">
            <p className="text-xs font-medium">Google Calendar</p>
            <p className="mt-1.5 text-[11px] leading-4 text-muted-foreground">
              When connected, occurrences sync to your Google primary calendar. Imported events from other selected calendars stay read-only.
            </p>
            <GoogleCalendarSettingsLink className="mt-2 inline-flex items-center gap-1 text-[10px] font-medium text-primary hover:underline">
              Calendar settings <ArrowRight aria-hidden="true" className="size-3" />
            </GoogleCalendarSettingsLink>
          </div>

          {error ? <p role="alert" className="border border-destructive/40 bg-destructive/5 p-3 text-xs text-destructive">{error}</p> : null}
          <Button type="submit" disabled={pending || !start || Boolean(savedTaskId)} className="h-11 w-full rounded-full">
            {pending ? "Saving task…" : savedTaskId ? "Task saved" : "Save task"}
          </Button>
          {savedTaskId ? (
            <Link href="/dashboard/tasks" className="block text-center text-xs text-primary hover:underline">Continue to tasks</Link>
          ) : (
            <Link href="/dashboard/tasks" className="block text-center text-xs text-muted-foreground hover:text-foreground">Cancel</Link>
          )}
        </aside>
      </form>
    </section>
  );
}
