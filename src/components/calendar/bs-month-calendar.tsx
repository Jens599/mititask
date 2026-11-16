"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import DateConverter from "@remotemerge/nepali-date-converter";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  Clock3,
  ExternalLink,
  RefreshCw,
  RotateCcw,
} from "lucide-react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import type { Id } from "../../../convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  bsDateKey,
  getKathmanduBsDateSnapshot,
  getServerBsDateSnapshot,
  parseBsDateKey,
  subscribeToKathmanduDate,
  isTaskOccurrence,
} from "@/lib/bs-dates";

const BS_MONTHS = [
  "Baishakh",
  "Jestha",
  "Ashadh",
  "Shrawan",
  "Bhadra",
  "Ashwin",
  "Kartik",
  "Mangsir",
  "Poush",
  "Magh",
  "Falgun",
  "Chaitra",
];
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const YEARS = Array.from({ length: 125 }, (_, index) => String(1975 + index));

type BsMonth = { year: number; month: number };
type BsDate = BsMonth & { day: number };
type GregorianDate = { year: number; month: number; date: number };
type ImportedEvent = {
  id: string;
  title: string;
  start: string;
  end: string;
  allDay: boolean;
  url: string | null;
};
type GoogleMonthResult = {
  monthKey: string;
  connected: boolean;
  events: ImportedEvent[];
  error?: string;
};
function pad(value: number) {
  return String(value).padStart(2, "0");
}

function getGregorianDate(date: BsDate): GregorianDate {
  const converted = new DateConverter(
    `${date.year}-${pad(date.month)}-${pad(date.day)}`,
  ).toAd();
  return { year: converted.year, month: converted.month, date: converted.date };
}

function getMonthLength({ year, month }: BsMonth) {
  let days = 0;
  for (let day = 1; day <= 32; day += 1) {
    try {
      getGregorianDate({ year, month, day });
      days = day;
    } catch {
      break;
    }
  }
  if (days === 0) {
    throw new Error("This Bikram Sambat month is outside the supported date range.");
  }
  return days;
}

function monthWeekday(month: BsMonth) {
  const first = getGregorianDate({ ...month, day: 1 });
  return new Date(Date.UTC(first.year, first.month - 1, first.date)).getUTCDay();
}

function previousMonth({ year, month }: BsMonth): BsMonth | null {
  if (month > 1) return { year, month: month - 1 };
  return year > 1975 ? { year: year - 1, month: 12 } : null;
}

function nextMonth({ year, month }: BsMonth): BsMonth | null {
  if (month < 12) return { year, month: month + 1 };
  return year < 2099 ? { year: year + 1, month: 1 } : null;
}

function monthKey(month: BsMonth) {
  return `${month.year}-${pad(month.month)}`;
}

function sameDay(left: BsDate | null, right: BsDate) {
  return Boolean(
    left &&
      left.year === right.year &&
      left.month === right.month &&
      left.day === right.day,
  );
}

function eventOccursOn(event: ImportedEvent, gregorianKey: string) {
  const start = event.start.slice(0, 10);
  if (event.allDay) return gregorianKey >= start && gregorianKey < event.end.slice(0, 10);
  return gregorianKey === start;
}

function formatEventTime(event: ImportedEvent) {
  if (event.allDay) return "All day";
  const time = event.start.slice(11, 16);
  if (!/^\d{2}:\d{2}$/.test(time)) return "Timed";
  const [hour, minute] = time.split(":").map(Number);
  const suffix = hour >= 12 ? "PM" : "AM";
  const displayHour = hour % 12 || 12;
  return `${displayHour}:${pad(minute)} ${suffix}`;
}

export function BsMonthCalendar() {
  const todaySnapshot = useSyncExternalStore(
    subscribeToKathmanduDate,
    getKathmanduBsDateSnapshot,
    getServerBsDateSnapshot,
  );
  const today = useMemo(() => parseBsDateKey(todaySnapshot), [todaySnapshot]);
  const [selectedMonth, setSelectedMonth] = useState<BsMonth | null>(null);
  const defaultMonth = useMemo(
    () => (today ? { year: today.year, month: today.month } : null),
    [today],
  );
  const viewMonth = selectedMonth ?? defaultMonth;
  const [selectedDateValue, setSelectedDateValue] = useState<string | null>(null);
  const selectedDate = parseBsDateKey(
    selectedDateValue ?? (today ? bsDateKey(today) : ""),
  );
  const [showTasks, setShowTasks] = useState(true);
  const [showGoogle, setShowGoogle] = useState(true);
  const [googleResult, setGoogleResult] = useState<GoogleMonthResult | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const [completionPending, setCompletionPending] = useState<string | null>(null);
  const [completionError, setCompletionError] = useState("");
  const [calendarSyncState, setCalendarSyncState] = useState<{ key: string; message: string } | null>(null);
  const [navigationError, setNavigationError] = useState("");

  const tasks = useQuery(api.tasks.list, {});
  const completions = useQuery(api.tasks.listCompletions, {});
  const toggleCompletion = useMutation(api.tasks.toggleCompletion);
  const completionKeys = useMemo(
    () => new Set((completions ?? []).map((item) => `${item.taskId}:${item.bsDate}`)),
    [completions],
  );

  useEffect(() => {
    if (!viewMonth || !showGoogle) return;

    const controller = new AbortController();
    const key = monthKey(viewMonth);
    try {
      const first = getGregorianDate({ ...viewMonth, day: 1 });
      const last = getGregorianDate({
        ...viewMonth,
        day: getMonthLength(viewMonth),
      });
      const timeMin = new Date(
        Date.UTC(first.year, first.month - 1, first.date),
      ).toISOString();
      const timeMax = new Date(
        Date.UTC(last.year, last.month - 1, last.date + 1),
      ).toISOString();
      const params = new URLSearchParams({ timeMin, timeMax });

      void fetch(`/api/google/calendar/events?${params}`, {
        credentials: "same-origin",
        cache: "no-store",
        signal: controller.signal,
      })
        .then(async (response) => {
          const result = (await response.json()) as {
            connected?: boolean;
            events?: ImportedEvent[];
            error?: string;
          };
          if (!response.ok) {
            throw new Error(result.error ?? "Google Calendar could not be imported.");
          }
          setGoogleResult({
            monthKey: key,
            connected: Boolean(result.connected),
            events: result.events ?? [],
          });
        })
        .catch((error: unknown) => {
          if (controller.signal.aborted) return;
          setGoogleResult({
            monthKey: key,
            connected: false,
            events: [],
            error:
              error instanceof Error
                ? error.message
                : "Google Calendar could not be imported.",
          });
        });
    } catch {
      queueMicrotask(() => {
        if (!controller.signal.aborted) {
          setGoogleResult({
            monthKey: key,
            connected: false,
            events: [],
            error: "This BS month is outside the supported date range.",
          });
        }
      });
    }

    return () => controller.abort();
  }, [viewMonth, showGoogle, retryCount]);

  if (!viewMonth) {
    return (
      <div
        role="status"
        className="grid min-h-96 place-items-center border border-border bg-card p-8 text-center"
      >
        <div>
          <CalendarDays aria-hidden="true" className="mx-auto size-7 text-primary" />
          <p className="mt-4 text-sm text-muted-foreground">
            Opening the Bikram Sambat calendar…
          </p>
        </div>
      </div>
    );
  }

  let monthLength: number;
  let firstWeekday: number;
  try {
    monthLength = getMonthLength(viewMonth);
    firstWeekday = monthWeekday(viewMonth);
  } catch {
    return (
      <div role="alert" className="border border-destructive/50 bg-card p-6">
        <p className="font-medium">This BS month cannot be displayed.</p>
        <p className="mt-2 text-sm text-muted-foreground">
          Choose a month within the date converter’s supported range.
        </p>
      </div>
    );
  }

  const currentGoogleResult =
    googleResult?.monthKey === monthKey(viewMonth) ? googleResult : null;
  const events = currentGoogleResult?.events ?? [];
  const cells = Array.from({ length: firstWeekday + monthLength }, (_, index) => {
    if (index < firstWeekday) return null;
    const day = index - firstWeekday + 1;
    const bsDate = { ...viewMonth, day };
    const gregorian = getGregorianDate(bsDate);
    const gregorianKey = `${gregorian.year}-${pad(gregorian.month)}-${pad(gregorian.date)}`;
    return {
      bsDate,
      bsKey: bsDateKey(bsDate),
      gregorian,
      gregorianKey,
      isToday: sameDay(today, bsDate),
      isSelected: sameDay(selectedDate, bsDate),
      tasks: (showTasks ? (tasks ?? []).filter((task) => isTaskOccurrence(task, bsDate)) : []),
      events: showGoogle ? events.filter((event) => eventOccursOn(event, gregorianKey)) : [],
    };
  });
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks = Array.from({ length: cells.length / 7 }, (_, index) =>
    cells.slice(index * 7, index * 7 + 7),
  );

  const selectedGregorian = selectedDate
    ? getGregorianDate(selectedDate)
    : null;
  const selectedGregorianKey = selectedGregorian
    ? `${selectedGregorian.year}-${pad(selectedGregorian.month)}-${pad(selectedGregorian.date)}`
    : "";
  const selectedWeekday = selectedGregorian
    ? new Intl.DateTimeFormat("en", {
        weekday: "long",
        timeZone: "UTC",
      }).format(
        new Date(
          Date.UTC(
            selectedGregorian.year,
            selectedGregorian.month - 1,
            selectedGregorian.date,
          ),
        ),
      )
    : "";
  const selectedTasks =
    selectedDate && showTasks
      ? (tasks ?? []).filter((task) => isTaskOccurrence(task, selectedDate))
      : [];
  const selectedEvents =
    showGoogle && selectedGregorianKey
      ? events.filter((event) => eventOccursOn(event, selectedGregorianKey))
      : [];
  const selectedDateKey = selectedDate ? bsDateKey(selectedDate) : "";
  const earlier = previousMonth(viewMonth);
  const later = nextMonth(viewMonth);
  const googleStatus = !showGoogle
    ? "Hidden"
    : currentGoogleResult
      ? currentGoogleResult.error
        ? "Import issue"
        : currentGoogleResult.connected
          ? "Connected"
          : "Not connected"
      : "Loading";

  function changeMonth(month: BsMonth) {
    try {
      getMonthLength(month);
    } catch {
      setNavigationError("That BS month is outside the supported date range.");
      return;
    }
    setNavigationError("");
    setSelectedMonth(month);
    setSelectedDateValue(bsDateKey({ ...month, day: 1 }));
  }

  function returnToToday() {
    setNavigationError("");
    setSelectedMonth(null);
    setSelectedDateValue(null);
  }

  async function markOccurrenceComplete(taskId: Id<"tasks">, dateKey: string) {
    setCompletionPending(`${taskId}:${dateKey}`);
    setCompletionError("");
    try {
      await toggleCompletion({ taskId, bsDate: dateKey });
    } catch {
      setCompletionError("That reminder could not be updated. Please try again.");
    } finally {
      setCompletionPending(null);
    }
  }

  async function syncOccurrence(taskId: Id<"tasks">, title: string, dateKey: string) {
    const key = `${taskId}:${dateKey}`;
    setCalendarSyncState({ key, message: "Syncing…" });
    try {
      const response = await fetch("/api/google/calendar/tasks", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ taskId, title, bsDate: dateKey }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Could not sync to Google Calendar.");
      setCalendarSyncState({ key, message: "Synced to Google Calendar" });
    } catch (error) {
      setCalendarSyncState({ key, message: error instanceof Error ? error.message : "Calendar sync failed." });
    }
  }

  return (
    <section aria-label="Bikram Sambat calendar" className="space-y-4">
      <div className="flex flex-col gap-4 border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div className="flex items-center gap-3">
          <div className="hidden size-11 shrink-0 place-items-center border border-primary/40 bg-primary/5 text-primary sm:grid">
            <CalendarDays aria-hidden="true" className="size-5" />
          </div>
          <div>
            <p className="font-mono text-[9px] tracking-[0.2em] text-muted-foreground uppercase">
              Bikram Sambat month
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-1.5">
              <Select
                value={String(viewMonth.month)}
                onValueChange={(value) => {
                  if (value) changeMonth({ year: viewMonth.year, month: Number(value) });
                }}
              >
                <SelectTrigger aria-label="Choose Bikram Sambat month" className="h-9 min-w-36 rounded-none border-transparent bg-transparent px-1 font-serif text-2xl shadow-none hover:bg-background focus-visible:ring-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="rounded-none border border-border">
                  {BS_MONTHS.map((month, index) => (
                    <SelectItem key={month} value={String(index + 1)}>{month}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <span className="font-serif text-2xl text-muted-foreground">/</span>
              <Select
                value={String(viewMonth.year)}
                onValueChange={(value) => {
                  if (value) changeMonth({ year: Number(value), month: viewMonth.month });
                }}
              >
                <SelectTrigger aria-label="Choose Bikram Sambat year" className="h-9 min-w-24 rounded-none border-transparent bg-transparent px-1 font-serif text-2xl shadow-none hover:bg-background focus-visible:ring-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="rounded-none border border-border">
                  {YEARS.map((year) => (
                    <SelectItem key={year} value={year}>{year}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>
        <div className="flex items-center justify-between gap-3 sm:justify-end">
          <p className="font-mono text-[10px] tracking-wider text-muted-foreground uppercase">
            {monthLength} days <span className="text-border">/</span> Kathmandu
          </p>
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="icon"
              aria-label="Previous BS month"
              disabled={!earlier}
              onClick={() => earlier && changeMonth(earlier)}
              className="size-9 rounded-none"
            >
              <ArrowLeft aria-hidden="true" />
            </Button>
            <Button
              variant="outline"
              size="icon"
              aria-label="Next BS month"
              disabled={!later}
              onClick={() => later && changeMonth(later)}
              className="size-9 rounded-none"
            >
              <ArrowRight aria-hidden="true" />
            </Button>
            <Button
              variant="secondary"
              className="ml-1 h-9 rounded-none px-3 font-mono text-[10px] uppercase"
              onClick={returnToToday}
            >
              Today
            </Button>
          </div>
        </div>
      </div>
      {navigationError ? (
        <p role="alert" className="border border-destructive/40 px-4 py-3 text-sm text-destructive">
          {navigationError}
        </p>
      ) : null}

      <div className="flex flex-col gap-3 border-x border-b border-border bg-background/50 p-3 sm:flex-row sm:items-center sm:justify-between sm:px-4">
        <div className="flex flex-wrap items-center gap-2" aria-label="Calendar sources">
          <span className="mr-1 font-mono text-[9px] tracking-[0.18em] text-muted-foreground uppercase">
            Show
          </span>
          <Button
            type="button"
            variant={showTasks ? "secondary" : "outline"}
            size="sm"
            aria-pressed={showTasks}
            onClick={() => setShowTasks((visible) => !visible)}
            className="h-8 rounded-none border-border px-2.5 text-xs"
          >
            <span aria-hidden="true" className={`size-2 ${showTasks ? "bg-primary" : "bg-muted-foreground"}`} />
            MitiTask
          </Button>
          <Button
            type="button"
            variant={showGoogle ? "secondary" : "outline"}
            size="sm"
            aria-pressed={showGoogle}
            onClick={() => setShowGoogle((visible) => !visible)}
            className="h-8 rounded-none border-border px-2.5 text-xs"
          >
            <span aria-hidden="true" className={`size-2 ${showGoogle ? "bg-accent" : "bg-muted-foreground"}`} />
            Google Calendar
          </Button>
          <span className="hidden border-l border-border pl-3 text-[11px] text-muted-foreground sm:inline">
            Imported events are read-only
          </span>
          {tasks === undefined ? (
            <span role="status" className="text-xs text-muted-foreground">
              Loading reminders…
            </span>
          ) : null}
        </div>
        <div className="flex min-h-8 items-center gap-2 border-t border-border pt-2 sm:border-t-0 sm:pt-0">
          <span aria-hidden="true" className={`size-1.5 ${currentGoogleResult?.error ? "bg-destructive" : currentGoogleResult?.connected ? "bg-primary" : "bg-muted-foreground"}`} />
          <p
            role={currentGoogleResult?.error ? "status" : undefined}
            className={`font-mono text-[9px] tracking-wider uppercase ${currentGoogleResult?.error ? "text-destructive" : "text-muted-foreground"}`}
          >
            Calendar import · {googleStatus}
          </p>
          {showGoogle && currentGoogleResult?.error ? (
            <>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Retry Google Calendar import"
                onClick={() => setRetryCount((count) => count + 1)}
              >
                <RefreshCw aria-hidden="true" />
              </Button>
              <Link href="/dashboard/settings/integrations" className="text-xs text-primary underline-offset-4 hover:underline">
                Integrations
              </Link>
            </>
          ) : null}
          {showGoogle && currentGoogleResult && !currentGoogleResult.connected && !currentGoogleResult.error ? (
            <Link href="/dashboard/settings/integrations" className="text-xs text-primary underline-offset-4 hover:underline">
              Connect
            </Link>
          ) : null}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
      <div className="min-w-0 border border-border bg-card">
        <table className="w-full table-fixed border-collapse" aria-label={`${BS_MONTHS[viewMonth.month - 1]} ${viewMonth.year} Bikram Sambat calendar`}>
          <thead>
            <tr>
              {WEEKDAYS.map((weekday) => (
                <th
                  key={weekday}
                  scope="col"
                  className="border-b border-r border-border bg-background/60 px-1 py-3 text-center font-mono text-[10px] font-normal tracking-wider text-muted-foreground uppercase last:border-r-0 sm:text-xs"
                >
                  <span className="sm:hidden">{weekday.slice(0, 3)}</span>
                  <span className="hidden sm:inline">{weekday}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {weeks.map((week, weekIndex) => (
              <tr key={`week-${weekIndex}`}>
                {week.map((cell, dayIndex) => {
                  if (!cell) {
                    return <td key={`blank-${weekIndex}-${dayIndex}`} aria-hidden="true" className="h-16 border-b border-r border-border bg-background/30 last:border-r-0 sm:h-32" />;
                  }
                  const entryCount = cell.tasks.length + cell.events.length;
                  return (
                    <td
                      key={cell.bsKey}
                      className={`h-16 border-b border-r border-border p-0 align-top last:border-r-0 sm:h-32 ${cell.isToday ? "bg-primary/5" : "bg-card"}`}
                    >
                      <button
                        type="button"
                        aria-label={`Select BS ${BS_MONTHS[cell.bsDate.month - 1]} ${cell.bsDate.day}, ${cell.bsDate.year}; Gregorian ${cell.gregorianKey}; ${cell.tasks.length} reminders and ${cell.events.length} Google events`}
                        aria-pressed={cell.isSelected}
                        onClick={() => {
                          setSelectedDateValue(cell.bsKey);
                        }}
                        className={`flex h-full min-h-16 w-full flex-col p-1 text-left transition-colors hover:bg-primary/5 focus-visible:relative focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-ring sm:min-h-32 sm:p-2.5 ${cell.isSelected ? "ring-1 ring-inset ring-primary/70" : ""}`}
                      >
                        <span className="flex items-center justify-between gap-1">
                          <span className={`grid size-7 place-items-center font-mono text-sm ${cell.isToday ? "bg-primary font-semibold text-primary-foreground" : "text-foreground"}`}>
                            {cell.bsDate.day}
                          </span>
                          {cell.isToday ? <span className="hidden font-mono text-[9px] uppercase text-primary sm:inline">Today</span> : null}
                        </span>
                        <span className="mt-1 font-mono text-[9px] text-muted-foreground sm:text-[10px]">
                          {pad(cell.gregorian.month)}/{pad(cell.gregorian.date)}
                        </span>
                        {entryCount > 0 ? (
                          <span className="mt-auto flex flex-wrap items-center gap-x-2 gap-y-0.5 pt-1" aria-hidden="true">
                            {cell.tasks.length > 0 ? (
                              <span className="flex items-center gap-1">
                                <span className={`size-1.5 ${cell.tasks.every((task) => completionKeys.has(`${task._id}:${cell.bsKey}`)) ? "bg-muted-foreground" : "bg-primary"}`} />
                                <span className="hidden font-mono text-[9px] text-muted-foreground sm:inline">{cell.tasks.length} task{cell.tasks.length === 1 ? "" : "s"}</span>
                                <span className="font-mono text-[9px] text-muted-foreground sm:hidden">{cell.tasks.length}</span>
                              </span>
                            ) : null}
                            {cell.events.length > 0 ? (
                              <span className="flex items-center gap-1">
                                <span className="size-1.5 bg-accent" />
                                <span className="hidden font-mono text-[9px] text-muted-foreground sm:inline">{cell.events.length} event{cell.events.length === 1 ? "" : "s"}</span>
                                <span className="font-mono text-[9px] text-muted-foreground sm:hidden">{cell.events.length}</span>
                              </span>
                            ) : null}
                          </span>
                        ) : null}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <aside
        aria-labelledby="selected-day-title"
        className="overflow-hidden border border-border border-t-2 border-t-primary bg-card lg:sticky lg:top-4"
      >
        <header className="border-b border-border bg-background px-5 py-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="font-mono text-[9px] tracking-[0.2em] text-primary uppercase">
                Day agenda
              </p>
              <h2 id="selected-day-title" className="mt-2 font-serif text-2xl leading-tight">
                {selectedDate
                  ? `${BS_MONTHS[selectedDate.month - 1]} ${selectedDate.day}`
                  : "Choose a date"}
              </h2>
              <p className="mt-1 font-mono text-[10px] tracking-wider text-muted-foreground uppercase">
                {selectedDate ? `Bikram Sambat · ${selectedDate.year}` : "Bikram Sambat"}
              </p>
            </div>
            {selectedDate ? (
              <div className="grid size-14 shrink-0 place-items-center border border-primary/40 bg-primary/5">
                <span className="font-mono text-2xl leading-none text-primary">{selectedDate.day}</span>
              </div>
            ) : null}
          </div>
          <p className="mt-4 border-t border-dashed border-border pt-3 text-xs text-muted-foreground">
            {selectedGregorian
              ? `${selectedWeekday} · ${new Intl.DateTimeFormat("en", { dateStyle: "long", timeZone: "UTC" }).format(new Date(Date.UTC(selectedGregorian.year, selectedGregorian.month - 1, selectedGregorian.date)))}`
              : "Select a date to view its agenda."}
          </p>
        </header>

          <div className="space-y-5 px-5 py-4">
            <section aria-labelledby="mititask-day-heading">
              <div className="flex items-center justify-between gap-2 border-b border-border pb-2">
                <h3 id="mititask-day-heading" className="flex items-center gap-2 font-mono text-[10px] tracking-[0.14em] uppercase">
                  <span aria-hidden="true" className="size-1.5 bg-primary" />
                  MitiTask
                  {selectedTasks.length > 0 ? <span className="text-muted-foreground">· {selectedTasks.length}</span> : null}
                </h3>
                {tasks === undefined ? <span role="status" className="text-[10px] text-muted-foreground">Loading…</span> : null}
                {showTasks && tasks !== undefined ? (
                <Link href={`/dashboard/tasks/new?date=${encodeURIComponent(selectedDateKey)}`} className="font-mono text-[9px] tracking-wider text-primary uppercase underline-offset-4 hover:underline">
                    + Add
                  </Link>
                ) : null}
              </div>
              {completionError ? <p role="alert" className="mt-3 text-sm text-destructive">{completionError}</p> : null}
              {!showTasks ? (
                <p className="py-4 text-xs leading-5 text-muted-foreground">Reminders are hidden by the source filter.</p>
              ) : tasks === undefined ? null : selectedTasks.length === 0 ? (
                <div className="py-4">
                  <p className="text-xs text-muted-foreground">Nothing planned for this date.</p>
                  <Link href={`/dashboard/tasks/new?date=${encodeURIComponent(selectedDateKey)}`} className="mt-2 inline-block text-xs text-primary underline-offset-4 hover:underline">
                    Create a recurring reminder
                  </Link>
                </div>
              ) : (
                <ul className="divide-y divide-border">
                  {selectedTasks.map((task) => {
                    const complete = completionKeys.has(`${task._id}:${selectedDateKey}`);
                    const pendingKey = `${task._id}:${selectedDateKey}`;
                    return (
                      <li key={task._id} className="flex items-center justify-between gap-3 py-3">
                        <div className="min-w-0">
                          <p className={`truncate text-[13px] ${complete ? "text-muted-foreground line-through" : "text-foreground"}`}>{task.title}</p>
                          <p className="mt-1 font-mono text-[9px] tracking-wide text-muted-foreground uppercase">
                            {(task.frequency ?? "monthly")} · {task.priority === "high" ? "High priority · " : ""}{complete ? "Done" : "Open"}
                          </p>
                        </div>
                        <Button
                          type="button"
                          variant={complete ? "outline" : "secondary"}
                          size="sm"
                          disabled={completionPending === pendingKey}
                          onClick={() => void markOccurrenceComplete(task._id, selectedDateKey)}
                          className="h-8 shrink-0 rounded-none px-2 text-[10px]"
                        >
                          {completionPending === pendingKey
                            ? "Saving…"
                            : complete
                              ? <><RotateCcw aria-hidden="true" /> Reopen</>
                              : <><Check aria-hidden="true" /> Complete</>}
                        </Button>
                        <div className="mt-1 text-right">
                          <button type="button" disabled={calendarSyncState?.key === pendingKey && calendarSyncState.message === "Syncing…"} onClick={() => void syncOccurrence(task._id, task.title, selectedDateKey)} className="font-mono text-[9px] text-primary underline-offset-4 hover:underline disabled:opacity-50">
                            {calendarSyncState?.key === pendingKey && calendarSyncState.message === "Syncing…" ? "Syncing…" : "Sync to Google"}
                          </button>
                          {calendarSyncState?.key === pendingKey && calendarSyncState.message !== "Syncing…" ? <p role="status" className={`mt-1 max-w-40 text-[9px] ${calendarSyncState.message.startsWith("Synced") ? "text-muted-foreground" : "text-destructive"}`}>{calendarSyncState.message}</p> : null}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            <section aria-labelledby="google-day-heading">
              <div className="flex items-center justify-between gap-2 border-b border-border pb-2">
                <h3 id="google-day-heading" className="flex items-center gap-2 font-mono text-[10px] tracking-[0.14em] uppercase">
                  <span aria-hidden="true" className="size-1.5 bg-accent" />
                  Google Calendar
                  {selectedEvents.length > 0 ? <span className="text-muted-foreground">· {selectedEvents.length}</span> : null}
                </h3>
                <span className="font-mono text-[9px] tracking-wider text-muted-foreground uppercase">Imported</span>
              </div>
              {!showGoogle ? (
                <p className="py-4 text-xs leading-5 text-muted-foreground">Google Calendar is hidden by the source filter.</p>
              ) : !currentGoogleResult ? (
                <p role="status" className="py-4 text-xs text-muted-foreground">Loading events…</p>
              ) : currentGoogleResult.error ? (
                <div className="space-y-3 py-4">
                  <p role="alert" className="text-xs leading-5 text-destructive">{currentGoogleResult.error}</p>
                  <Button type="button" variant="outline" size="sm" className="rounded-none" onClick={() => setRetryCount((count) => count + 1)}>
                    <RefreshCw aria-hidden="true" /> Retry import
                  </Button>
                  <Link href="/dashboard/settings/integrations" className="ml-3 text-sm text-primary underline-offset-4 hover:underline">
                    Integrations
                  </Link>
                </div>
              ) : !currentGoogleResult.connected ? (
                <div className="py-4">
                  <p className="text-xs leading-5 text-muted-foreground">Connect Google to import events from your primary calendar.</p>
                  <Link href="/dashboard/settings/integrations" className="mt-3 inline-block text-sm text-primary underline-offset-4 hover:underline">
                    Connect Google Calendar
                  </Link>
                </div>
              ) : selectedEvents.length === 0 ? (
                <p className="py-4 text-xs text-muted-foreground">No Google events for this date.</p>
              ) : (
                <ul className="divide-y divide-border">
                  {selectedEvents.map((event) => (
                    <li key={event.id} className="flex items-start justify-between gap-3 border-l-2 border-accent py-3 pl-3">
                      <div className="min-w-0">
                        <p className="text-[13px] text-foreground">{event.title}</p>
                        <p className="mt-1 flex items-center gap-1 font-mono text-[9px] tracking-wide text-muted-foreground uppercase">
                          <Clock3 aria-hidden="true" className="size-3" />
                          {formatEventTime(event)}
                        </p>
                      </div>
                      {event.url ? (
                        <a
                          href={event.url}
                          target="_blank"
                          rel="noreferrer"
                          aria-label={`Open ${event.title} in Google Calendar`}
                          className="shrink-0 p-2 text-muted-foreground hover:text-primary focus-visible:outline-2 focus-visible:outline-ring"
                        >
                          <ExternalLink aria-hidden="true" className="size-4" />
                        </a>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
      </aside>
      </div>
    </section>
  );
}
