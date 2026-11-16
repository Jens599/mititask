"use client";

import { useEffect, useState } from "react";
import DateConverter from "@remotemerge/nepali-date-converter";
import { ArrowLeft, ArrowRight, CalendarDays } from "lucide-react";
import { Button } from "@/components/ui/button";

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

function pad(value: number) {
  return String(value).padStart(2, "0");
}

function getKathmanduToday(): GregorianDate {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kathmandu",
    year: "numeric",
    month: "numeric",
    day: "numeric",
  })
    .formatToParts(new Date())
    .reduce<Record<string, string>>((result, part) => {
      result[part.type] = part.value;
      return result;
    }, {});

  return {
    year: Number(parts.year),
    month: Number(parts.month),
    date: Number(parts.day),
  };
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
  const [viewMonth, setViewMonth] = useState<BsMonth | null>(null);
  const [today, setToday] = useState<BsDate | null>(null);

  useEffect(() => {
    try {
      const gregorian = getKathmanduToday();
      const converted = new DateConverter(
        `${gregorian.year}-${pad(gregorian.month)}-${pad(gregorian.date)}`,
      ).toBs();
      const bsToday = {
        year: converted.year,
        month: converted.month,
        day: converted.date,
      };

      setToday(bsToday);
      setViewMonth({ year: bsToday.year, month: bsToday.month });
    } catch {
      setViewMonth(null);
    }
  }, []);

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

    return { day, gregorian, isoDate, isToday };
  });

  const earlier = previousMonth(viewMonth);
  const later = nextMonth(viewMonth);

  return (
    <div className="border border-border bg-card">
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
            onClick={() => earlier && setViewMonth(earlier)}
          >
            <ArrowLeft aria-hidden="true" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            aria-label="Next BS month"
            disabled={!later}
            onClick={() => later && setViewMonth(later)}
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
