"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import DateConverter from "@remotemerge/nepali-date-converter";
import { ArrowLeft, ArrowRight, CalendarDays } from "lucide-react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { Button } from "@/components/ui/button";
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

  return {
    year: converted.year,
    month: converted.month,
    date: converted.date,
  };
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

function previousMonth({ year, month }: BsMonth): BsMonth | null {
  if (month > 1) return { year, month: month - 1 };
  if (year > 1975) return { year: year - 1, month: 12 };
  return null;
}

function nextMonth({ year, month }: BsMonth): BsMonth | null {
  if (month < 12) return { year, month: month + 1 };
  if (year < 2099) return { year: year + 1, month: 1 };
  return null;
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
  const tasks = useQuery(api.tasks.list, {});
  const completions = useQuery(api.tasks.listCompletions, {});
  const toggleCompletion = useMutation(api.tasks.toggleCompletion);
  const [googleResult, setGoogleResult] = useState<GoogleMonthResult | null>(null);

  const completionKeys = useMemo(
    () => new Set((completions ?? []).map((item) => `${item.taskId}:${item.bsDate}`)),
    [completions],
  );

  useEffect(() => {
    if (!viewMonth) return;

    let cancelled = false;
    const monthKey = `${viewMonth.year}-${pad(viewMonth.month)}`;
    let params: URLSearchParams;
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
      params = new URLSearchParams({ timeMin, timeMax });
    } catch {
      queueMicrotask(() => {
        if (!cancelled) {
          setGoogleResult({
            monthKey,
            connected: false,
            events: [],
            error: "This BS month cannot be converted for Google Calendar import.",
          });
        }
      });
      return () => {
        cancelled = true;
      };
    }

    void fetch(`/api/google/calendar/events?${params}`, {
      credentials: "same-origin",
      cache: "no-store",
    })
      .then(async (response) => {
        const result = (await response.json()) as {
          connected?: boolean;
          events?: ImportedEvent[];
          error?: string;
        };
        if (!response.ok) throw new Error(result.error ?? "Calendar import failed.");
        if (!cancelled) {
          setGoogleResult({
            monthKey,
            connected: Boolean(result.connected),
            events: result.events ?? [],
          });
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setGoogleResult({
            monthKey,
            connected: false,
            events: [],
            error: error instanceof Error ? error.message : "Google Calendar could not be loaded.",
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [viewMonth]);

  const currentMonthKey = viewMonth
    ? `${viewMonth.year}-${pad(viewMonth.month)}`
    : "";
  const currentGoogleResult =
    googleResult?.monthKey === currentMonthKey ? googleResult : null;
  const events = currentGoogleResult?.events ?? [];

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
    const firstDay = getGregorianDate({ ...viewMonth, day: 1 });
    firstWeekday = new Date(
      Date.UTC(firstDay.year, firstDay.month - 1, firstDay.date),
    ).getUTCDay();
  } catch {
    return (
      <div role="alert" className="border border-destructive/50 bg-card p-6">
        <p className="font-medium">This BS month cannot be displayed.</p>
        <p className="mt-2 text-sm text-muted-foreground">
          The date converter does not support the selected year.
        </p>
      </div>
    );
  }

  const cells = Array.from({ length: firstWeekday + monthLength }, (_, index) => {
    if (index < firstWeekday) return null;

    const day = index - firstWeekday + 1;
    const gregorian = getGregorianDate({ ...viewMonth, day });
    const isoDate = `${gregorian.year}-${pad(gregorian.month)}-${pad(gregorian.date)}`;
    const isToday =
      today?.year === viewMonth.year &&
      today.month === viewMonth.month &&
      today.day === day;

    const bsDate = { ...viewMonth, day };
    const dateKey = bsDateKey(bsDate);
    const dateEvents = events.filter((event) => {
      const eventStart = event.start.slice(0, 10);
      if (event.allDay) {
        return isoDate >= eventStart && isoDate < event.end.slice(0, 10);
      }
      return isoDate === eventStart;
    });
    const dateTasks = (tasks ?? []).filter((task) => task.bsDay === day);

    return { day, gregorian, isoDate, isToday, bsDate, dateKey, dateEvents, dateTasks };
  });

  const earlier = previousMonth(viewMonth);
  const later = nextMonth(viewMonth);

  return (
    <div className="border border-border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
        <p className="font-mono text-[10px] tracking-wider text-muted-foreground uppercase">
          Google Calendar · {!currentGoogleResult ? "Loading" : currentGoogleResult.connected ? "Connected" : "Not connected"}
        </p>
        {currentGoogleResult?.error ? <p role="status" className="text-xs text-muted-foreground">{currentGoogleResult.error}</p> : null}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border p-4 sm:px-6 sm:py-5">
        <div>
          <p className="font-mono text-[10px] tracking-[0.18em] text-muted-foreground uppercase">
            Bikram Sambat
          </p>
          <h2 className="mt-1 font-serif text-3xl">
            {BS_MONTHS[viewMonth.month - 1]} {viewMonth.year}
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="icon"
            aria-label="Previous BS month"
            disabled={!earlier}
            onClick={() => earlier && setSelectedMonth(earlier)}
          >
            <ArrowLeft aria-hidden="true" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            aria-label="Next BS month"
            disabled={!later}
            onClick={() => later && setSelectedMonth(later)}
          >
            <ArrowRight aria-hidden="true" />
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-7 border-b border-border bg-background/60">
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((weekday) => (
          <div
            key={weekday}
            className="border-r border-border px-1 py-3 text-center font-mono text-[10px] tracking-wider text-muted-foreground uppercase last:border-r-0 sm:text-xs"
          >
            {weekday}
          </div>
        ))}
      </div>

      <div
        role="grid"
        aria-label={`${BS_MONTHS[viewMonth.month - 1]} ${viewMonth.year}`}
        className="grid grid-cols-7"
      >
        {cells.map((cell, index) =>
          cell ? (
            <div
              key={cell.day}
              role="gridcell"
              aria-current={cell.isToday ? "date" : undefined}
              className={`min-h-20 border-b border-r border-border p-2 last:border-r-0 sm:min-h-28 sm:p-3 ${
                cell.isToday ? "bg-primary/10" : "bg-card"
              }`}
            >
              <time
                dateTime={cell.isoDate}
                aria-label={`BS ${viewMonth.year}-${pad(viewMonth.month)}-${pad(cell.day)}, Gregorian ${cell.isoDate}`}
                className={`flex size-7 items-center justify-center font-mono text-sm ${
                  cell.isToday
                    ? "bg-primary font-semibold text-primary-foreground"
                    : "text-foreground"
                }`}
              >
                {cell.day}
              </time>
              <p className="mt-2 font-mono text-[10px] text-muted-foreground sm:text-xs">
                {pad(cell.gregorian.month)}/{pad(cell.gregorian.date)}
              </p>
              <div className="mt-2 space-y-1">
                {cell.dateTasks.map((task) => {
                  const isComplete = completionKeys.has(`${task._id}:${cell.dateKey}`);
                  return (
                    <button
                      key={task._id}
                      type="button"
                      aria-pressed={isComplete}
                      title={`${task.title} — ${isComplete ? "completed" : "mark complete"}`}
                      onClick={() => void toggleCompletion({ taskId: task._id, bsDate: cell.dateKey })}
                      className={`block w-full truncate border-l-2 px-1 text-left text-[10px] leading-4 focus-visible:outline-2 focus-visible:outline-ring ${isComplete ? "border-muted-foreground text-muted-foreground line-through" : "border-primary text-foreground hover:bg-primary/10"}`}
                    >
                      {task.title}
                    </button>
                  );
                })}
                {cell.dateEvents.map((event) => (
                  event.url ? (
                    <a
                      key={event.id}
                      href={event.url}
                      target="_blank"
                      rel="noreferrer"
                      className="block truncate border-l-2 border-accent px-1 text-[10px] leading-4 text-accent hover:underline"
                      title={`Google Calendar: ${event.title}`}
                    >
                      {event.title}
                    </a>
                  ) : (
                    <span key={event.id} className="block truncate border-l-2 border-accent px-1 text-[10px] leading-4 text-accent" title={`Google Calendar: ${event.title}`}>
                      {event.title}
                    </span>
                  )
                ))}
              </div>
            </div>
          ) : (
            <div
              key={`blank-${index}`}
              aria-hidden="true"
              className="min-h-20 border-b border-r border-border bg-background/40 sm:min-h-28"
            />
          ),
        )}
      </div>
    </div>
  );
}
