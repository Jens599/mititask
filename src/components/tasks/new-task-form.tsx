"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore, type FormEvent } from "react";
import { useMutation } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { ArrowLeft, MoonStar } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  bsDateKey,
  bsMonthLength,
  endDateForBsDuration,
  getKathmanduBsDateSnapshot,
  getServerBsDateSnapshot,
  parseBsDateKey,
  subscribeToKathmanduDate,
  toGregorian,
  type TaskFrequency,
  type TaskPriority,
} from "@/lib/bs-dates";

const MONTHS = ["Baishakh", "Jestha", "Ashadh", "Shrawan", "Bhadra", "Ashwin", "Kartik", "Mangsir", "Poush", "Magh", "Falgun", "Chaitra"];
const FREQUENCIES: { value: TaskFrequency; label: string }[] = [
  { value: "once", label: "One time" },
  { value: "weekly", label: "Weekly" },
  { value: "monthly", label: "Monthly" },
  { value: "yearly", label: "Yearly" },
];

export function NewTaskForm({ selectedDate }: { selectedDate?: string }) {
  const router = useRouter();
  const createTask = useMutation(api.tasks.create);
  const todayValue = useSyncExternalStore(subscribeToKathmanduDate, getKathmanduBsDateSnapshot, getServerBsDateSnapshot);
  const initialDate = selectedDate && parseBsDateKey(selectedDate) ? selectedDate : todayValue;
  const [title, setTitle] = useState("");
  const [startValue, setStartValue] = useState(initialDate);
  const [frequency, setFrequency] = useState<TaskFrequency>("monthly");
  const [duration, setDuration] = useState("3");
  const [customEnd, setCustomEnd] = useState("");
  const [priority, setPriority] = useState<TaskPriority>("normal");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [savedTaskId, setSavedTaskId] = useState<string | null>(null);
  const start = parseBsDateKey(startValue);
  const endValue = (() => {
    if (frequency === "once" || !start) return undefined;
    if (duration === "custom") return customEnd || undefined;
    return bsDateKey(endDateForBsDuration(start, Number(duration)));
  })();
  let preview: string | null = null;
  if (start) {
    try {
      const ad = toGregorian(start);
      preview = `${MONTHS[start.month - 1]} ${start.day}, ${start.year} · Gregorian ${ad.year}-${String(ad.month).padStart(2, "0")}-${String(ad.day).padStart(2, "0")}`;
    } catch {
      preview = null;
    }
  }
  let maxDay = 32;
  if (start) {
    try { maxDay = bsMonthLength(start.year, start.month); } catch { /* Invalid year handled on submit. */ }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!start || !preview) {
      setError("Enter a valid Bikram Sambat start date.");
      return;
    }
    if (endValue && (!parseBsDateKey(endValue) || endValue < startValue)) {
      setError("Enter a valid repeat-until date on or after the start date.");
      return;
    }
    setPending(true);
    setError("");
    let createdTaskId: string | null = null;
    try {
      const taskId = await createTask({ title, startDate: startValue, frequency, endDate: endValue, priority });
      createdTaskId = String(taskId);
      setSavedTaskId(String(taskId));
      const response = await fetch("/api/google/calendar/tasks", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ taskId, title, startDate: startValue, endDate: endValue, frequency }),
      });
      const syncResult = await response.json() as { error?: string; connected?: boolean };
      if (!response.ok) {
        setError(`Task saved, but Google Calendar sync failed: ${syncResult.error ?? "try again from Integrations."}`);
        setPending(false);
        return;
      }
      router.replace("/dashboard");
      router.refresh();
    } catch (cause) {
      setError(createdTaskId
        ? `Task saved, but Google Calendar sync failed: ${cause instanceof Error ? cause.message : "try again from Integrations."}`
        : cause instanceof Error ? cause.message : "The task could not be saved. Check the details and try again.");
      setPending(false);
    }
  }

  function setDatePart(part: "year" | "month" | "day", value: number) {
    const current = start ?? { year: 2083, month: 1, day: 1 };
    const next = { ...current, [part]: value };
    try {
      next.day = Math.min(next.day, bsMonthLength(next.year, next.month));
      setStartValue(bsDateKey(next));
    } catch {
      setStartValue(bsDateKey(next));
    }
  }

  return (
    <section className="mx-auto w-full max-w-2xl">
      <Link href="/dashboard" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft aria-hidden="true" className="size-4" />Back to tasks</Link>
      <div className="mt-8 border-b border-border pb-6">
        <p className="font-mono text-xs tracking-[0.18em] text-primary uppercase">Begin a new rhythm</p>
        <h1 className="mt-3 font-serif text-5xl tracking-tight">New task</h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">Choose the first Bikram Sambat date, how often it repeats, and how long the rhythm lasts.</p>
      </div>
      <form onSubmit={handleSubmit} className="mt-8 space-y-7">
        <label className="block space-y-2 text-sm font-medium" htmlFor="task-title">Task name
          <input id="task-title" required maxLength={120} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="What do you want to remember?" className="h-12 w-full border border-input bg-card px-4 text-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40" />
        </label>
        <fieldset className="space-y-3">
          <legend className="text-sm font-medium">First occurrence · Bikram Sambat</legend>
          <div className="grid grid-cols-3 gap-2">
            <label className="space-y-1 text-xs text-muted-foreground">Year
              <input aria-label="BS year" type="number" min={1975} max={2099} value={start?.year ?? ""} onChange={(e) => setDatePart("year", Number(e.target.value))} className="h-11 w-full border border-input bg-card px-3 text-sm text-foreground" />
            </label>
            <label className="space-y-1 text-xs text-muted-foreground">Month
              <select aria-label="BS month" value={start?.month ?? ""} onChange={(e) => setDatePart("month", Number(e.target.value))} className="h-11 w-full border border-input bg-card px-3 text-sm text-foreground">{MONTHS.map((month, i) => <option key={month} value={i + 1}>{month}</option>)}</select>
            </label>
            <label className="space-y-1 text-xs text-muted-foreground">Day
              <select aria-label="BS day" value={start?.day ?? ""} onChange={(e) => setDatePart("day", Number(e.target.value))} className="h-11 w-full border border-input bg-card px-3 text-sm text-foreground">{Array.from({ length: maxDay }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1}</option>)}</select>
            </label>
          </div>
          {preview ? <p className="flex items-center gap-2 text-xs text-muted-foreground"><MoonStar aria-hidden="true" className="size-4 text-primary" />{preview}</p> : null}
        </fieldset>
        <div className="grid gap-5 sm:grid-cols-2">
          <label className="space-y-2 text-sm font-medium">Repeat
            <select value={frequency} onChange={(e) => setFrequency(e.target.value as TaskFrequency)} className="h-11 w-full border border-input bg-card px-3 text-sm">{FREQUENCIES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select>
          </label>
          <label className="space-y-2 text-sm font-medium">Priority
            <select value={priority} onChange={(e) => setPriority(e.target.value as TaskPriority)} className="h-11 w-full border border-input bg-card px-3 text-sm"><option value="normal">Normal</option><option value="high">High</option></select>
          </label>
        </div>
        {frequency !== "once" ? <fieldset className="space-y-3 border border-border p-4">
          <legend className="px-1 text-sm font-medium">Repeat until</legend>
          <div className="flex flex-wrap gap-3">{[1, 3, 6, 12].map((months) => <label key={months} className="flex items-center gap-2 text-sm"><input type="radio" name="duration" value={months} checked={duration === String(months)} onChange={() => setDuration(String(months))} />{months} {months === 1 ? "month" : "months"}</label>)}<label className="flex items-center gap-2 text-sm"><input type="radio" name="duration" value="custom" checked={duration === "custom"} onChange={() => setDuration("custom")} />Custom date</label></div>
          <p className="font-mono text-xs text-muted-foreground">Auto-filled BS end date: {endValue ?? "choose a valid start date"}</p>
          {duration === "custom" ? <label className="block space-y-2 text-xs text-muted-foreground">Custom end date (YYYY-MM-DD, BS)
            <input required value={customEnd} onChange={(e) => setCustomEnd(e.target.value)} pattern="\d{4}-\d{2}-\d{2}" placeholder="2083-04-15" className="h-10 w-full border border-input bg-background px-3 text-sm text-foreground" />
          </label> : null}
        </fieldset> : null}
        <p className="border-l-2 border-primary/50 pl-3 text-xs leading-5 text-muted-foreground">
          When Google Calendar is connected, this task’s scheduled occurrences sync automatically. Editing updates its events; deleting the task removes them.
        </p>
        {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
        <div className="flex flex-wrap items-center gap-3 border-t border-border pt-6"><Button type="submit" disabled={pending || !start || Boolean(savedTaskId)} size="lg" className="h-11 px-5">{pending ? "Saving…" : savedTaskId ? "Task saved" : "Save task"}</Button>{savedTaskId ? <Link href="/dashboard" className="text-sm text-primary hover:underline">Continue to tasks</Link> : <Link href="/dashboard" className="text-sm text-muted-foreground hover:text-foreground">Cancel</Link>}</div>
      </form>
    </section>
  );
}
