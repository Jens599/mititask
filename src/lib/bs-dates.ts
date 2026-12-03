import DateConverter from "@remotemerge/nepali-date-converter";

export type BsDate = { year: number; month: number; day: number };
export type GregorianDate = { year: number; month: number; day: number };
export type TaskFrequency = "once" | "weekly" | "monthly" | "yearly";
export type TaskDateSystem = "bs" | "ad";
export type TaskPriority = "normal" | "high";
export const MAX_CALENDAR_SYNC_OCCURRENCES = 500;

export type TaskSchedule = {
  bsDay: number;
  startDate?: string;
  endDate?: string;
  frequency?: TaskFrequency;
  dateSystem?: TaskDateSystem;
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

export function parseGregorianDateKey(value: string): GregorianDate | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const date = { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
  return isValidGregorianDate(date) ? date : null;
}

export function isValidGregorianDate(date: GregorianDate) {
  if (!Number.isInteger(date.year) || date.year < 1 || date.month < 1 || date.month > 12 || date.day < 1 || date.day > 31) return false;
  const candidate = new Date(Date.UTC(date.year, date.month - 1, date.day));
  if (candidate.getUTCFullYear() !== date.year || candidate.getUTCMonth() + 1 !== date.month || candidate.getUTCDate() !== date.day) return false;
  try {
    const bs = toBsDate(date);
    return isValidBsDate(bs);
  } catch {
    return false;
  }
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

export function endDateForGregorianDuration(start: GregorianDate, durationMonths: number): GregorianDate {
  const nextMonth = new Date(Date.UTC(start.year, start.month - 1 + durationMonths, 1));
  const last = new Date(Date.UTC(nextMonth.getUTCFullYear(), nextMonth.getUTCMonth(), 0));
  return { year: last.getUTCFullYear(), month: last.getUTCMonth() + 1, day: last.getUTCDate() };
}

export function endDateForDuration(start: BsDate | GregorianDate, durationMonths: number, dateSystem: TaskDateSystem): BsDate | GregorianDate {
  return dateSystem === "ad"
    ? endDateForGregorianDuration(start as GregorianDate, durationMonths)
    : endDateForBsDuration(start as BsDate, durationMonths);
}

export function taskFrequency(task: TaskSchedule): TaskFrequency {
  return task.frequency ?? "monthly";
}

export function isTaskOccurrence(task: TaskSchedule, occurrence: BsDate) {
  const frequency = taskFrequency(task);
  const dateSystem = task.dateSystem ?? "bs";
  const bsOccurrence = occurrence;
  const adOccurrence = toGregorian(bsOccurrence);
  const occurrenceInSystem = dateSystem === "ad" ? adOccurrence : bsOccurrence;
  const start = task.startDate
    ? dateSystem === "ad" ? parseGregorianDateKey(task.startDate) : parseBsDateKey(task.startDate)
    : null;
  const end = task.endDate
    ? dateSystem === "ad" ? parseGregorianDateKey(task.endDate) : parseBsDateKey(task.endDate)
    : null;
  const compare = (left: BsDate | GregorianDate, right: BsDate | GregorianDate) =>
    dateSystem === "ad"
      ? Date.UTC(left.year, left.month - 1, left.day) - Date.UTC(right.year, right.month - 1, right.day)
      : compareBsDates(left as BsDate, right as BsDate);

  if (start && compare(occurrenceInSystem, start) < 0) return false;
  if (end && compare(occurrenceInSystem, end) > 0) return false;

  if (frequency === "once") {
    return Boolean(start && compare(occurrenceInSystem, start) === 0);
  }

  if (frequency === "monthly") {
    return occurrenceInSystem.day === (start?.day ?? task.bsDay);
  }

  if (!start) return false;
  if (frequency === "yearly") {
    return occurrenceInSystem.month === start.month && occurrenceInSystem.day === start.day;
  }

  const startAd = dateSystem === "ad" ? start as GregorianDate : toGregorian(start as BsDate);
  const occurrenceAd = adOccurrence;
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
  const dateSystem = task.dateSystem ?? "bs";
  const sourceStart = task.startDate
    ? dateSystem === "ad" ? parseGregorianDateKey(task.startDate) : parseBsDateKey(task.startDate)
    : null;
  const start = sourceStart
    ? dateSystem === "ad" ? toBsDate(sourceStart) : sourceStart
    : null;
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
  const dateSystem = task.dateSystem ?? "bs";
  const start = dateSystem === "ad" ? parseGregorianDateKey(task.startDate) : parseBsDateKey(task.startDate);
  const end = task.endDate ? dateSystem === "ad" ? parseGregorianDateKey(task.endDate) : parseBsDateKey(task.endDate) : null;
  if (!start) throw new Error("Task schedule has an invalid start date.");
  const asBs = (date: BsDate | GregorianDate) => dateSystem === "ad" ? toBsDate(date as GregorianDate) : date as BsDate;
  const asAd = (date: BsDate | GregorianDate) => dateSystem === "ad" ? date as GregorianDate : toGregorian(date as BsDate);
  const compare = (left: BsDate | GregorianDate, right: BsDate | GregorianDate) =>
    dateSystem === "ad"
      ? Date.UTC(left.year, left.month - 1, left.day) - Date.UTC(right.year, right.month - 1, right.day)
      : compareBsDates(left as BsDate, right as BsDate);
  if (taskFrequency(task) === "once") return [asBs(start)];
  if (!end) throw new Error("Repeating tasks need an end date before calendar sync.");
  if (compare(start, end) > 0) throw new Error("Task end date precedes its start date.");

  const result: BsDate[] = [];
  const add = (date: BsDate) => {
    if (result.length >= limit) {
      throw new Error(`This schedule has more than ${limit} occurrences; shorten its end date before syncing.`);
    }
    result.push(date);
  };

  if (taskFrequency(task) === "weekly") {
    const firstAd = asAd(start);
    const lastAd = asAd(end);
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
      const valid = dateSystem === "ad" ? isValidGregorianDate(date) : isValidBsDate(date);
      if (valid && compare(date, end) <= 0) add(asBs(date));
    }
    return result;
  }

  let year = start.year;
  let month = start.month;
  while (year < end.year || (year === end.year && month <= end.month)) {
    const date = { year, month, day: start.day };
    const valid = dateSystem === "ad" ? isValidGregorianDate(date) : isValidBsDate(date);
    if (valid && compare(date, end) <= 0) add(asBs(date));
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
