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
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  bsDateKey,
  getKathmanduBsDateSnapshot,
  getServerBsDateSnapshot,
  parseBsDateKey,
  subscribeToKathmanduDate,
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
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [showTasks, setShowTasks] = useState(true);
  const [showGoogle, setShowGoogle] = useState(true);
  const [googleResult, setGoogleResult] = useState<GoogleMonthResult | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const [completionPending, setCompletionPending] = useState<string | null>(null);
  const [completionError, setCompletionError] = useState("");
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
      tasks: (showTasks ? (tasks ?? []).filter((task) => task.bsDay === day) : []),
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
  const selectedTasks =
    selectedDate && showTasks
      ? (tasks ?? []).filter((task) => task.bsDay === selectedDate.day)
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
    setDetailsOpen(false);
  }

  function returnToToday() {
    setNavigationError("");
    setSelectedMonth(null);
    setSelectedDateValue(null);
    setDetailsOpen(false);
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

  return (
    <section aria-label="Bikram Sambat calendar" className="space-y-4">
      <div className="flex flex-col gap-4 border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="icon"
            aria-label="Previous BS month"
            disabled={!earlier}
            onClick={() => earlier && changeMonth(earlier)}
          >
            <ArrowLeft aria-hidden="true" />
          </Button>
          <Select
            value={String(viewMonth.month)}
            onValueChange={(value) => {
              if (value) changeMonth({ year: viewMonth.year, month: Number(value) });
            }}
          >
            <SelectTrigger aria-label="Choose Bikram Sambat month" className="h-10 min-w-36 rounded-none border-border bg-background">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="rounded-none border border-border">
              {BS_MONTHS.map((month, index) => (
                <SelectItem key={month} value={String(index + 1)}>{month}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={String(viewMonth.year)}
            onValueChange={(value) => {
              if (value) changeMonth({ year: Number(value), month: viewMonth.month });
            }}
          >
            <SelectTrigger aria-label="Choose Bikram Sambat year" className="h-10 min-w-24 rounded-none border-border bg-background">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="rounded-none border border-border">
              {YEARS.map((year) => (
                <SelectItem key={year} value={year}>{year}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button variant="outline" size="icon" aria-label="Next BS month" disabled={!later} onClick={() => later && changeMonth(later)}>
            <ArrowRight aria-hidden="true" />
          </Button>
          <Button variant="secondary" className="h-10 rounded-none" onClick={returnToToday}>
            Today
          </Button>
        </div>
        <p className="font-mono text-xs text-muted-foreground">
          {monthLength} days · Kathmandu time
        </p>
      </div>
      {navigationError ? (
        <p role="alert" className="border border-destructive/40 px-4 py-3 text-sm text-destructive">
          {navigationError}
        </p>
      ) : null}

      <div className="flex flex-col gap-3 border border-border bg-background/50 p-3 sm:flex-row sm:items-center sm:justify-between sm:px-4">
        <div className="flex flex-wrap items-center gap-2" aria-label="Calendar sources">
          <Button
            type="button"
            variant={showTasks ? "secondary" : "outline"}
            size="sm"
            aria-pressed={showTasks}
            onClick={() => setShowTasks((visible) => !visible)}
            className="rounded-none"
          >
            <span aria-hidden="true" className="size-2 bg-primary" />
            MitiTask
          </Button>
          <Button
            type="button"
            variant={showGoogle ? "secondary" : "outline"}
            size="sm"
            aria-pressed={showGoogle}
            onClick={() => setShowGoogle((visible) => !visible)}
            className="rounded-none"
          >
            <span aria-hidden="true" className="size-2 bg-accent" />
            Google Calendar
          </Button>
          <span className="hidden text-xs text-muted-foreground sm:inline">
            Google events are read-only
          </span>
          {tasks === undefined ? (
            <span role="status" className="text-xs text-muted-foreground">
              Loading reminders…
            </span>
          ) : null}
        </div>
        <div className="flex items-center gap-2">
          <p
            role={currentGoogleResult?.error ? "status" : undefined}
            className={`font-mono text-[10px] tracking-wider uppercase ${currentGoogleResult?.error ? "text-destructive" : "text-muted-foreground"}`}
          >
            Google · {googleStatus}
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

      <div className="border border-border bg-card">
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
                  const entries = [
                    ...cell.tasks.map((task) => ({
                      key: task._id,
                      title: task.title,
                      source: "MitiTask",
                      sourceClass: "border-primary",
                      completed: completionKeys.has(`${task._id}:${cell.bsKey}`),
                    })),
                    ...cell.events.map((event) => ({
                      key: event.id,
                      title: event.title,
                      source: "Google Calendar",
                      sourceClass: "border-accent",
                      completed: false,
                    })),
                  ];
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
                          setDetailsOpen(true);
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
                        <span className="mt-1.5 hidden w-full space-y-1 sm:block">
                          {entries.slice(0, 2).map((entry) => (
                            <span
                              key={entry.key}
                              title={`${entry.source}: ${entry.title}${entry.completed ? " (completed)" : ""}`}
                              className={`block truncate border-l-2 px-1 text-[10px] leading-4 text-foreground ${entry.sourceClass} ${entry.completed ? "text-muted-foreground line-through" : ""}`}
                            >
                              <span className="sr-only">{entry.source}: </span>
                              {entry.title}
                            </span>
                          ))}
                          {entries.length > 2 ? (
                            <span className="block px-1 font-mono text-[9px] text-primary">+{entries.length - 2} more</span>
                          ) : null}
                        </span>
                        {entries.length > 0 ? (
                          <span className="mt-auto flex gap-1 pt-1 sm:hidden" aria-hidden="true">
                            {cell.tasks.length > 0 ? <span className="size-1.5 bg-primary" /> : null}
                            {cell.events.length > 0 ? <span className="size-1.5 bg-accent" /> : null}
                            <span className="font-mono text-[9px] text-muted-foreground">{entries.length}</span>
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

      <p className="text-xs text-muted-foreground sm:hidden">
        Tap a date to see its reminders and Google events.
      </p>

      <Sheet open={detailsOpen} onOpenChange={setDetailsOpen}>
        <SheetContent side="right" className="w-[min(92vw,28rem)] overflow-y-auto border-border bg-card">
          <SheetHeader className="border-b border-border px-5 py-6">
            <p className="font-mono text-[10px] tracking-[0.18em] text-primary uppercase">
              {selectedDate ? BS_MONTHS[selectedDate.month - 1] : "Selected date"}
            </p>
            <SheetTitle className="font-serif text-3xl">
              {selectedDate
                ? `BS ${selectedDate.day}, ${selectedDate.year}`
                : "Choose a date"}
            </SheetTitle>
            <SheetDescription>
              {selectedGregorian
                ? `Gregorian ${selectedGregorian.year}-${pad(selectedGregorian.month)}-${pad(selectedGregorian.date)} · Kathmandu time`
                : "Select a calendar day to view its agenda."}
            </SheetDescription>
          </SheetHeader>

          <div className="space-y-6 px-5 pb-6">
            <section aria-labelledby="mititask-day-heading">
              <div className="flex items-center justify-between border-b border-border pb-2">
                <h3 id="mititask-day-heading" className="font-mono text-xs tracking-wider uppercase">
                  MitiTask reminders
                </h3>
                {tasks === undefined ? <span className="text-xs text-muted-foreground">Loading…</span> : null}
              </div>
              {completionError ? <p role="alert" className="mt-3 text-sm text-destructive">{completionError}</p> : null}
              {!showTasks ? (
                <p className="py-4 text-sm text-muted-foreground">MitiTask reminders are hidden by the source filter.</p>
              ) : tasks === undefined ? null : selectedTasks.length === 0 ? (
                <p className="py-4 text-sm text-muted-foreground">No reminders for this date.</p>
              ) : (
                <ul className="divide-y divide-border">
                  {selectedTasks.map((task) => {
                    const complete = completionKeys.has(`${task._id}:${selectedDateKey}`);
                    const pendingKey = `${task._id}:${selectedDateKey}`;
                    return (
                      <li key={task._id} className="flex items-center justify-between gap-3 py-3">
                        <div className="min-w-0">
                          <p className={`truncate text-sm ${complete ? "text-muted-foreground line-through" : "text-foreground"}`}>{task.title}</p>
                          <p className="mt-1 font-mono text-[10px] text-muted-foreground">
                            Monthly · BS day {task.bsDay} · {complete ? "Complete" : "Not complete"}
                          </p>
                        </div>
                        <Button
                          type="button"
                          variant={complete ? "outline" : "secondary"}
                          size="sm"
                          disabled={completionPending === pendingKey}
                          onClick={() => void markOccurrenceComplete(task._id, selectedDateKey)}
                          className="shrink-0"
                        >
                          {complete ? <><RotateCcw aria-hidden="true" /> Reopen</> : <><Check aria-hidden="true" /> Mark complete</>}
                        </Button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            <section aria-labelledby="google-day-heading">
              <div className="flex items-center justify-between border-b border-border pb-2">
                <h3 id="google-day-heading" className="font-mono text-xs tracking-wider uppercase">
                  Google Calendar
                </h3>
                <span className="font-mono text-[9px] text-muted-foreground uppercase">Read-only</span>
              </div>
              {!showGoogle ? (
                <p className="py-4 text-sm text-muted-foreground">Google Calendar is hidden by the source filter.</p>
              ) : !currentGoogleResult ? (
                <p role="status" className="py-4 text-sm text-muted-foreground">Loading events…</p>
              ) : currentGoogleResult.error ? (
                <div className="space-y-3 py-4">
                  <p role="alert" className="text-sm text-destructive">{currentGoogleResult.error}</p>
                  <Button type="button" variant="outline" size="sm" onClick={() => setRetryCount((count) => count + 1)}>
                    <RefreshCw aria-hidden="true" /> Retry import
                  </Button>
                  <Link href="/dashboard/settings/integrations" className="ml-3 text-sm text-primary underline-offset-4 hover:underline">
                    Integrations
                  </Link>
                </div>
              ) : !currentGoogleResult.connected ? (
                <div className="py-4">
                  <p className="text-sm text-muted-foreground">Connect Google to import events from your primary calendar.</p>
                  <Link href="/dashboard/settings/integrations" className="mt-3 inline-block text-sm text-primary underline-offset-4 hover:underline">
                    Connect Google Calendar
                  </Link>
                </div>
              ) : selectedEvents.length === 0 ? (
                <p className="py-4 text-sm text-muted-foreground">No Google events for this date.</p>
              ) : (
                <ul className="divide-y divide-border">
                  {selectedEvents.map((event) => (
                    <li key={event.id} className="flex items-start justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <p className="text-sm text-foreground">{event.title}</p>
                        <p className="mt-1 flex items-center gap-1 font-mono text-[10px] text-muted-foreground">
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
        </SheetContent>
      </Sheet>
    </section>
  );
}
