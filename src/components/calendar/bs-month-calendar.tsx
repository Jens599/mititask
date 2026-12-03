"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { GoogleCalendarSettingsLink } from "@/components/auth/google-calendar-settings-link";
import DateConverter from "@remotemerge/nepali-date-converter";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clock3,
  ExternalLink,
  MoonStar,
  RefreshCw,
  RotateCcw,
} from "lucide-react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import type { Id } from "../../../convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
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
  calendarName: string;
  calendarColor: string | null;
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
  const [navigationError, setNavigationError] = useState("");

  const tasks = useQuery(api.tasks.list, {});
  const completionRange = viewMonth
    ? {
        startDate: `${viewMonth.year}-${pad(viewMonth.month)}-01`,
        endDate: `${viewMonth.year}-${pad(viewMonth.month)}-${pad(getMonthLength(viewMonth))}`,
      }
    : null;
  const completions = useQuery(
    api.tasks.listCompletions,
    completionRange ?? "skip",
  );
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

  return (
    <section aria-label="Bikram Sambat calendar" className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card px-3 py-2 sm:flex-row sm:items-center sm:justify-between sm:px-4">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="min-w-40 font-sans text-xl font-normal tracking-tight text-foreground">
            {BS_MONTHS[viewMonth.month - 1]} {viewMonth.year}
          </h2>
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="icon"
              aria-label="Previous BS month"
              disabled={!earlier}
              onClick={() => earlier && changeMonth(earlier)}
              className="size-9 rounded-full border-transparent hover:border-border"
            >
              <ArrowLeft aria-hidden="true" />
            </Button>
            <Button
              variant="outline"
              size="icon"
              aria-label="Next BS month"
              disabled={!later}
              onClick={() => later && changeMonth(later)}
              className="size-9 rounded-full border-transparent hover:border-border"
            >
              <ArrowRight aria-hidden="true" />
            </Button>
            <Button
              variant="outline"
              className="ml-1 h-9 rounded-full px-4 text-xs font-medium normal-case"
              onClick={returnToToday}
            >
              Today
            </Button>
          </div>
        </div>
        <p className="hidden font-mono text-[9px] tracking-[0.14em] text-muted-foreground uppercase sm:block">
          {monthLength} days <span className="mx-1 text-border">·</span> Kathmandu time
        </p>
      </div>
      {navigationError ? (
        <p role="alert" className="border border-destructive/40 px-4 py-3 text-sm text-destructive">
          {navigationError}
        </p>
      ) : null}

      <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-[15rem_minmax(0,1fr)] lg:items-stretch">
      <div className="order-1 min-h-0 min-w-0 overflow-hidden rounded-2xl border border-border bg-card lg:order-2 lg:col-start-2 lg:row-start-1">
        <div
          role="table"
          aria-label={`${BS_MONTHS[viewMonth.month - 1]} ${viewMonth.year} Bikram Sambat calendar`}
          className="grid h-full min-h-0 grid-cols-7"
          style={{ gridTemplateRows: `2.5rem repeat(${weeks.length}, minmax(0, 1fr))` }}
        >
          <div role="row" className="contents">
            {WEEKDAYS.map((weekday, index) => (
              <div
                key={weekday}
                role="columnheader"
                className={`flex min-w-0 items-center justify-center border-b border-r border-border bg-background/60 px-1 font-mono text-[10px] font-normal tracking-wider text-muted-foreground uppercase sm:text-xs ${index === 6 ? "border-r-0" : ""}`}
              >
                <span className="sm:hidden">{weekday.slice(0, 3)}</span>
                <span className="hidden sm:inline">{weekday}</span>
              </div>
            ))}
          </div>
          {weeks.map((week, weekIndex) => (
            <div key={`week-${weekIndex}`} role="row" className="contents">
              {week.map((cell, dayIndex) => {
                const border = `${dayIndex === 6 ? "" : "border-r"} border-b border-border`;
                if (!cell) {
                  return <div key={`blank-${weekIndex}-${dayIndex}`} role="cell" aria-hidden="true" className={`${border} bg-background/30`} />;
                }
                const entryCount = cell.tasks.length + cell.events.length;
                const visibleTasks = cell.tasks.slice(0, cell.tasks.length > 0 && cell.events.length > 0 ? 1 : 2);
                const visibleEvents = cell.events.slice(0, cell.tasks.length > 0 && cell.events.length > 0 ? 1 : 2);
                const moreCount = entryCount - visibleTasks.length - visibleEvents.length;
                return (
                  <div key={cell.bsKey} role="cell" className={`${border} min-h-0 min-w-0 p-0 ${cell.isToday ? "bg-primary/5" : "bg-card"}`}>
                    <button
                      type="button"
                      aria-label={`Select BS ${BS_MONTHS[cell.bsDate.month - 1]} ${cell.bsDate.day}, ${cell.bsDate.year}; Gregorian ${cell.gregorianKey}; ${cell.tasks.length} reminders and ${cell.events.length} Google events`}
                      aria-pressed={cell.isSelected}
                      onClick={() => setSelectedDateValue(cell.bsKey)}
                      className={`flex h-full min-h-0 w-full flex-col overflow-hidden p-1 text-left transition-colors hover:bg-primary/5 focus-visible:relative focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-ring sm:p-1.5 ${cell.isSelected ? "ring-1 ring-inset ring-primary/70" : ""}`}
                    >
                      <span className="flex shrink-0 items-center justify-between gap-1">
                        <span className={`grid size-7 place-items-center rounded-full font-mono text-sm ${cell.isToday ? "bg-primary font-semibold text-primary-foreground" : "text-foreground"}`}>
                          {cell.bsDate.day}
                        </span>
                        <span className="font-mono text-[9px] text-muted-foreground sm:text-[10px]">
                          {pad(cell.gregorian.month)}/{pad(cell.gregorian.date)}
                        </span>
                      </span>
                      {entryCount > 0 ? (
                        <span className="mt-auto hidden w-full space-y-1 overflow-hidden pt-1 sm:block" aria-hidden="true">
                          {visibleTasks.map((task) => (
                            <span key={task._id} className={`flex min-w-0 items-center gap-1 truncate rounded-sm border-l-2 px-1.5 py-1 font-sans text-[10px] font-medium leading-4 ${completionKeys.has(`${task._id}:${cell.bsKey}`) ? "border-muted-foreground bg-muted text-foreground/80 line-through" : "border-primary bg-primary text-primary-foreground"}`}>
                              <MoonStar aria-hidden="true" className="size-3 shrink-0" />
                              <span className="truncate">{task.title}</span>
                            </span>
                          ))}
                          {visibleEvents.map((event) => (
                            <span key={event.id} className="flex min-w-0 items-center gap-1.5 truncate rounded-sm border-l-2 px-1.5 py-1 font-sans text-[10px] font-medium leading-4 text-foreground" style={{ borderColor: event.calendarColor ?? "var(--accent)", backgroundColor: `color-mix(in srgb, ${event.calendarColor ?? "#a142f4"} 18%, white)` }} title={`${event.calendarName}: ${event.title}`}>
                              <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full" style={{ backgroundColor: event.calendarColor ?? "var(--accent)" }} />
                              <span className="truncate">{event.title}</span>
                            </span>
                          ))}
                          {moreCount > 0 ? <span className="block font-mono text-[9px] font-medium text-primary">+{moreCount} more in agenda</span> : null}
                        </span>
                      ) : null}
                      {entryCount > 0 ? (
                        <span className="mt-auto flex items-center gap-2 pt-1 sm:hidden" aria-hidden="true">
                          {cell.tasks.length > 0 ? <span className="flex items-center gap-1"><span className="size-1.5 bg-primary" /><span className="font-mono text-[9px] text-muted-foreground">{cell.tasks.length}</span></span> : null}
                          {cell.events.length > 0 ? <span className="flex items-center gap-1"><span className="size-1.5 bg-accent" /><span className="font-mono text-[9px] text-muted-foreground">{cell.events.length}</span></span> : null}
                        </span>
                      ) : null}
                    </button>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      <aside
        aria-labelledby="selected-day-title"
        className="order-2 self-start overflow-y-auto rounded-2xl border border-border bg-card lg:sticky lg:top-4 lg:order-1 lg:self-stretch lg:col-start-1 lg:row-start-1"
      >
        <header className="border-b border-border bg-background p-4 sm:p-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="font-mono text-[9px] tracking-[0.18em] text-primary uppercase">
                Selected day
              </p>
              <h2 id="selected-day-title" className="mt-1.5 font-serif text-2xl leading-tight sm:text-3xl">
                {selectedDate
                  ? `${BS_MONTHS[selectedDate.month - 1]} ${selectedDate.day}`
                  : "Choose a date"}
              </h2>
              <p className="mt-1 font-mono text-[10px] tracking-wider text-muted-foreground uppercase">
                {selectedDate ? `Bikram Sambat · ${selectedDate.year}` : "Bikram Sambat"}
              </p>
            </div>
            {selectedDate ? (
              <div className="grid size-12 shrink-0 place-items-center border border-primary/50 bg-primary/10">
                <span className="font-mono text-2xl leading-none text-primary">{selectedDate.day}</span>
              </div>
            ) : null}
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
          <p className="text-xs text-muted-foreground">
            {selectedGregorian
              ? `${selectedWeekday} · ${new Intl.DateTimeFormat("en", { dateStyle: "long", timeZone: "UTC" }).format(new Date(Date.UTC(selectedGregorian.year, selectedGregorian.month - 1, selectedGregorian.date)))}`
              : "Select a date to view its agenda."}
          </p>
          {today && selectedDate && !sameDay(selectedDate, today) ? (
            <Button type="button" variant="ghost" size="sm" onClick={returnToToday} className="h-7 px-2 text-[10px] text-primary">
              Today
            </Button>
          ) : null}
          </div>
        </header>

          <div className="space-y-5 p-4 sm:p-5">
            <section aria-label="Calendar sources" className="border-b border-border pb-4">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-sm font-medium">Calendars</h3>
                <GoogleCalendarSettingsLink className="font-mono text-[9px] tracking-wide text-primary uppercase underline-offset-4 hover:underline">
                  Manage
                </GoogleCalendarSettingsLink>
              </div>
              <div className="space-y-1.5">
                <Button
                  type="button"
                  variant={showTasks ? "secondary" : "ghost"}
                  aria-pressed={showTasks}
                  onClick={() => setShowTasks((visible) => !visible)}
                  className="h-9 w-full justify-start rounded-sm px-2.5 text-xs"
                >
                  <span aria-hidden="true" className={`size-2 ${showTasks ? "bg-primary" : "bg-muted-foreground"}`} />
                  MitiTask
                  <span className="ml-auto font-mono text-[9px] text-muted-foreground">{tasks === undefined ? "…" : tasks.length}</span>
                </Button>
                <Button
                  type="button"
                  variant={showGoogle ? "secondary" : "ghost"}
                  aria-pressed={showGoogle}
                  onClick={() => setShowGoogle((visible) => !visible)}
                  className="h-9 w-full justify-start rounded-sm px-2.5 text-xs"
                >
                  <span aria-hidden="true" className={`size-2 ${showGoogle ? "bg-accent" : "bg-muted-foreground"}`} />
                  Google calendars
                  <span className={`ml-auto size-1.5 ${currentGoogleResult?.error ? "bg-destructive" : currentGoogleResult?.connected ? "bg-primary" : "bg-muted-foreground"}`} />
                </Button>
                <div className="flex items-center justify-between pl-5">
                  <p
                    role={currentGoogleResult?.error ? "status" : undefined}
                    className={`font-mono text-[9px] tracking-wide uppercase ${currentGoogleResult?.error ? "text-destructive" : "text-muted-foreground"}`}
                  >
                    {googleStatus}
                  </p>
                  {showGoogle && currentGoogleResult?.error ? (
                    <Button type="button" variant="ghost" size="sm" onClick={() => setRetryCount((count) => count + 1)} className="h-6 px-1.5 text-[10px]">
                      <RefreshCw aria-hidden="true" className="size-3" /> Retry
                    </Button>
                  ) : null}
                  {showGoogle && currentGoogleResult && !currentGoogleResult.connected && !currentGoogleResult.error ? (
                    <Link href="/dashboard/settings/integrations" className="text-[10px] text-primary underline-offset-4 hover:underline">
                      Connect
                    </Link>
                  ) : null}
                </div>
                {tasks === undefined ? <p role="status" className="pl-5 text-[10px] text-muted-foreground">Loading tasks…</p> : null}
              </div>
            </section>

            <section aria-labelledby="mititask-day-heading">
              <div className="mb-2 flex items-center justify-between gap-2">
                <h3 id="mititask-day-heading" className="flex items-center gap-2 text-sm font-medium">
                  <span aria-hidden="true" className="grid size-6 place-items-center bg-primary text-primary-foreground"><MoonStar className="size-3" /></span>
                  My tasks
                </h3>
                <span className="font-mono text-[10px] text-muted-foreground">{tasks === undefined ? "…" : selectedTasks.length}</span>
              </div>
              <div className="mb-3 flex items-center justify-between border-b border-border pb-2">
                <p className="text-[11px] text-muted-foreground">Your scheduled work</p>
                {showTasks && tasks !== undefined ? (
                  <Link href={`/dashboard/tasks/new?date=${encodeURIComponent(selectedDateKey)}`} className="font-mono text-[9px] tracking-wider text-primary uppercase underline-offset-4 hover:underline">
                    Add task
                  </Link>
                ) : null}
              </div>
              {completionError ? <p role="alert" className="mb-2 border border-destructive/40 px-3 py-2 text-xs text-destructive">{completionError}</p> : null}
              {!showTasks ? (
                <p className="border border-border bg-background/50 px-3 py-4 text-xs text-muted-foreground">Tasks are hidden. Turn on MitiTask above to see them.</p>
              ) : tasks === undefined ? null : selectedTasks.length === 0 ? (
                <div className="border border-dashed border-border bg-background/40 px-3 py-4">
                  <p className="text-xs font-medium text-foreground">Nothing planned yet</p>
                  <p className="mt-1 text-[11px] leading-4 text-muted-foreground">Add a task for this Bikram Sambat date.</p>
                  <Link href={`/dashboard/tasks/new?date=${encodeURIComponent(selectedDateKey)}`} className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-primary underline-offset-4 hover:underline">
                    Add a task <ArrowRight aria-hidden="true" className="size-3" />
                  </Link>
                </div>
              ) : (
                <ul className="space-y-2">
                  {selectedTasks.map((task) => {
                    const complete = completionKeys.has(`${task._id}:${selectedDateKey}`);
                    const pendingKey = `${task._id}:${selectedDateKey}`;
                    return (
                      <li key={task._id} className={`border border-border p-3 ${complete ? "bg-background/40" : "bg-background/80"}`}>
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className={`break-words text-sm font-medium ${complete ? "text-muted-foreground line-through" : "text-foreground"}`}>{task.title}</p>
                            <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[9px] tracking-wide text-muted-foreground uppercase">
                              <span>{task.frequency ?? "monthly"}</span>
                              {task.priority === "high" ? <span className="text-primary">High priority</span> : null}
                              <span>{complete ? "Complete" : "Open"}</span>
                            </p>
                          </div>
                          <Button
                            type="button"
                            variant={complete ? "outline" : "secondary"}
                            size="sm"
                            disabled={completionPending === pendingKey}
                            onClick={() => void markOccurrenceComplete(task._id, selectedDateKey)}
                            className="h-8 shrink-0 rounded-sm px-2 text-[10px]"
                          >
                            {completionPending === pendingKey
                              ? "Saving…"
                              : complete
                                ? <><RotateCcw aria-hidden="true" /> Reopen</>
                                : <><Check aria-hidden="true" /> Complete</>}
                          </Button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            <section aria-labelledby="google-day-heading">
              <div className="mb-2 flex items-center justify-between gap-2">
                <h3 id="google-day-heading" className="flex items-center gap-2 text-sm font-medium">
                  <span aria-hidden="true" className="size-2 bg-accent" />
                  Other calendars
                </h3>
                <span className="font-mono text-[10px] text-muted-foreground">{selectedEvents.length}</span>
              </div>
              <div className="mb-3 flex items-center justify-between border-b border-border pb-2">
                <p className="text-[11px] text-muted-foreground">Google Calendar · read only</p>
                {currentGoogleResult?.connected ? <span className="size-1.5 bg-primary" aria-label="Connected" /> : null}
              </div>
              {!showGoogle ? (
                <p className="border border-border bg-background/50 px-3 py-4 text-xs text-muted-foreground">Google events are hidden. Turn on Google Calendar above to see them.</p>
              ) : !currentGoogleResult ? (
                <p role="status" className="border border-border bg-background/50 px-3 py-4 text-xs text-muted-foreground">Loading calendars…</p>
              ) : currentGoogleResult.error ? (
                <div className="space-y-3 border border-destructive/30 bg-background/50 p-3">
                  <p role="alert" className="text-xs leading-5 text-destructive">{currentGoogleResult.error}</p>
                  <Button type="button" variant="outline" size="sm" className="rounded-sm" onClick={() => setRetryCount((count) => count + 1)}>
                    <RefreshCw aria-hidden="true" /> Retry import
                  </Button>
                  <GoogleCalendarSettingsLink className="ml-3 text-xs text-primary underline-offset-4 hover:underline">
                    Integrations
                  </GoogleCalendarSettingsLink>
                </div>
              ) : !currentGoogleResult.connected ? (
                <div className="border border-dashed border-border bg-background/40 px-3 py-4">
                  <p className="text-xs font-medium text-foreground">Bring your calendars together</p>
                  <p className="mt-1 text-[11px] leading-4 text-muted-foreground">Connect Google to see your selected calendars and holidays here.</p>
                  <Link href="/dashboard/settings/integrations" className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-primary underline-offset-4 hover:underline">
                    Connect Google <ArrowRight aria-hidden="true" className="size-3" />
                  </Link>
                </div>
              ) : selectedEvents.length === 0 ? (
                <p className="border border-dashed border-border bg-background/40 px-3 py-4 text-xs text-muted-foreground">No events on this date.</p>
              ) : (
                <ul className="space-y-2 py-2">
                  {selectedEvents.map((event) => (
                    <li key={event.id} className="flex items-start justify-between gap-3 border border-border bg-background/70 p-3" style={{ borderLeftWidth: 3, borderLeftColor: event.calendarColor ?? "var(--accent)" }}>
                      <div className="min-w-0">
                        <p className="break-words text-sm font-medium text-foreground">{event.title}</p>
                        <p className="mt-1.5 flex items-center gap-1 font-mono text-[9px] tracking-wide text-muted-foreground uppercase">
                          <Clock3 aria-hidden="true" className="size-3" />
                          {formatEventTime(event)}
                        </p>
                        <p className="mt-1 truncate font-mono text-[9px] tracking-wide text-muted-foreground uppercase">{event.calendarName}</p>
                      </div>
                      {event.url ? (
                        <a
                          href={event.url}
                          target="_blank"
                          rel="noreferrer"
                          aria-label={`Open ${event.title} in Google Calendar`}
                          className="shrink-0 p-1.5 text-muted-foreground hover:text-primary focus-visible:outline-2 focus-visible:outline-ring"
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
