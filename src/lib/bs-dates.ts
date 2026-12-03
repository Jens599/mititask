import DateConverter from "@remotemerge/nepali-date-converter";

export type BsDate = { year: number; month: number; day: number };
export type GregorianDate = { year: number; month: number; day: number };
export type TaskFrequency = "once" | "weekly" | "monthly" | "yearly";
export type TaskPriority = "normal" | "high";
export const MAX_CALENDAR_SYNC_OCCURRENCES = 500;

export type TaskSchedule = {
  bsDay: number;
  startDate?: string;
  endDate?: string;
  frequency?: TaskFrequency;
};

function pad(value: number) {
  return String(value).padStart(2, "0");
}

export function bsDateKey(date: BsDate) {
  return `${date.year}-${pad(date.month)}-${pad(date.day)}`;
}

export function toGregorian(date: BsDate): GregorianDate {
  const converted = new DateConverter(
    `${date.year}-${pad(date.month)}-${pad(date.day)}`,
  ).toAd();
  return { year: converted.year, month: converted.month, day: converted.date };
}

export function toBsDate(date: GregorianDate): BsDate {
  const converted = new DateConverter(
    `${date.year}-${pad(date.month)}-${pad(date.day)}`,
  ).toBs();
  return { year: converted.year, month: converted.month, day: converted.date };
}

export function gregorianDateKey(date: GregorianDate) {
  return `${date.year}-${pad(date.month)}-${pad(date.day)}`;
}

export function bsMonthLength(year: number, month: number) {
  let length = 0;
  for (let day = 1; day <= 32; day += 1) {
    try {
      toGregorian({ year, month, day });
      length = day;
    } catch {
      break;
    }
  }
  if (!length) throw new Error("This BS month is outside the supported range.");
  return length;
}

export function kathmanduToday(): GregorianDate {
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
    day: Number(parts.day),
  };
}

export function compareBsDates(left: BsDate, right: BsDate) {
  return (
    left.year - right.year ||
    left.month - right.month ||
    left.day - right.day
  );
}

export function isValidBsDate(date: BsDate) {
  if (
    !Number.isInteger(date.year) ||
    date.month < 1 ||
    date.month > 12 ||
    date.day < 1 ||
    date.day > 32
  ) {
    return false;
  }
  try {
    const ad = toGregorian(date);
    const roundTrip = toBsDate(ad);
    return (
      roundTrip.year === date.year &&
      roundTrip.month === date.month &&
      roundTrip.day === date.day
    );
  } catch {
    return false;
  }
}

export function addBsMonths(date: BsDate, months: number): BsDate {
  const index = date.year * 12 + date.month - 1 + months;
  const year = Math.floor(index / 12);
  const month = ((index % 12) + 12) % 12 + 1;
  return {
    year,
    month,
    day: Math.min(date.day, bsMonthLength(year, month)),
  };
}

/** A duration counts BS months inclusively: one month ends on that month's last day. */
export function endDateForBsDuration(start: BsDate, durationMonths: number): BsDate {
  const nextMonthStart = addBsMonths(
    { year: start.year, month: start.month, day: 1 },
    durationMonths,
  );
  const nextMonthAd = toGregorian(nextMonthStart);
  const lastAd = new Date(
    Date.UTC(nextMonthAd.year, nextMonthAd.month - 1, nextMonthAd.day - 1),
  );
  return toBsDate({
    year: lastAd.getUTCFullYear(),
    month: lastAd.getUTCMonth() + 1,
    day: lastAd.getUTCDate(),
  });
}

export function taskFrequency(task: TaskSchedule): TaskFrequency {
  return task.frequency ?? "monthly";
}

export function isTaskOccurrence(task: TaskSchedule, occurrence: BsDate) {
  const frequency = taskFrequency(task);
  const start = task.startDate ? parseBsDateKey(task.startDate) : null;
  const end = task.endDate ? parseBsDateKey(task.endDate) : null;

  if (start && compareBsDates(occurrence, start) < 0) return false;
  if (end && compareBsDates(occurrence, end) > 0) return false;

  if (frequency === "once") {
    return Boolean(start && compareBsDates(occurrence, start) === 0);
  }

  if (frequency === "monthly") {
    return occurrence.day === (start?.day ?? task.bsDay);
  }

  if (!start) return false;
  if (frequency === "yearly") {
    return occurrence.month === start.month && occurrence.day === start.day;
  }

  const startAd = toGregorian(start);
  const occurrenceAd = toGregorian(occurrence);
  const startUtc = Date.UTC(startAd.year, startAd.month - 1, startAd.day);
  const occurrenceUtc = Date.UTC(
    occurrenceAd.year,
    occurrenceAd.month - 1,
    occurrenceAd.day,
  );
  const daysFromStart = (occurrenceUtc - startUtc) / 86_400_000;
  return daysFromStart >= 0 && daysFromStart % 7 === 0;
}

export function upcomingTaskOccurrences(
  task: TaskSchedule,
  from: BsDate,
  limit = 3,
): BsDate[] {
  const frequency = taskFrequency(task);
  const start = task.startDate ? parseBsDateKey(task.startDate) : null;
  const first = start && compareBsDates(start, from) > 0 ? start : from;
  const results: BsDate[] = [];
  let year = first.year;
  let month = first.month;
  const monthLimit = frequency === "yearly" ? 60 : frequency === "once" ? 24 : 36;

  for (let monthOffset = 0; monthOffset < monthLimit && results.length < limit; monthOffset += 1) {
    let days: number;
    try {
      days = bsMonthLength(year, month);
    } catch {
      break;
    }
    for (let day = 1; day <= days && results.length < limit; day += 1) {
      const date = { year, month, day };
      if (
        compareBsDates(date, first) >= 0 &&
        isTaskOccurrence(task, date)
      ) {
        results.push(date);
      }
    }
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }

  return results;
}

/** Enumerate a finite schedule for syncing its occurrences to an external calendar. */
export function listTaskOccurrences(
  task: TaskSchedule & { startDate: string; endDate?: string },
  limit = MAX_CALENDAR_SYNC_OCCURRENCES,
): BsDate[] {
  const start = parseBsDateKey(task.startDate);
  const end = task.endDate ? parseBsDateKey(task.endDate) : null;
  if (!start) throw new Error("Task schedule has an invalid start date.");
  if (taskFrequency(task) === "once") return [start];
  if (!end) throw new Error("Repeating tasks need an end date before calendar sync.");
  if (compareBsDates(end, start) < 0) throw new Error("Task end date precedes its start date.");

  const result: BsDate[] = [];
  const add = (date: BsDate) => {
    if (result.length >= limit) {
      throw new Error(`This schedule has more than ${limit} occurrences; shorten its end date before syncing.`);
    }
    result.push(date);
  };

  if (taskFrequency(task) === "weekly") {
    const firstAd = toGregorian(start);
    const lastAd = toGregorian(end);
    const lastUtc = Date.UTC(lastAd.year, lastAd.month - 1, lastAd.day);
    for (let currentUtc = Date.UTC(firstAd.year, firstAd.month - 1, firstAd.day); currentUtc <= lastUtc; currentUtc += 7 * 86_400_000) {
      const date = new Date(currentUtc);
      add(toBsDate({ year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() }));
    }
    return result;
  }

  if (taskFrequency(task) === "yearly") {
    for (let year = start.year; year <= end.year; year += 1) {
      const date = { year, month: start.month, day: start.day };
      if (isValidBsDate(date) && compareBsDates(date, end) <= 0) add(date);
    }
    return result;
  }

  let year = start.year;
  let month = start.month;
  while (year < end.year || (year === end.year && month <= end.month)) {
    try {
      if (start.day <= bsMonthLength(year, month)) {
        const date = { year, month, day: start.day };
        if (compareBsDates(date, end) <= 0) add(date);
      }
    } catch {
      // Let the converter's supported range bound the schedule naturally.
      break;
    }
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }
  return result;
}

export function parseBsDateKey(value: string): BsDate | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  return { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
}

export function subscribeToKathmanduDate(onChange: () => void) {
  const interval = window.setInterval(onChange, 60_000);
  return () => window.clearInterval(interval);
}

export function getKathmanduBsDateSnapshot() {
  try {
    return bsDateKey(toBsDate(kathmanduToday()));
  } catch {
    return "";
  }
}

export function getServerBsDateSnapshot() {
  return "";
}
