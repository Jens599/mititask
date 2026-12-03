import { describe, expect, test } from "bun:test";
import {
  bsDateKey,
  bsMonthLength,
  endDateForBsDuration,
  endDateForGregorianDuration,
  gregorianDateKey,
  isTaskOccurrence,
  isValidBsDate,
  listTaskOccurrences,
  MAX_CALENDAR_SYNC_OCCURRENCES,
  parseBsDateKey,
  toGregorian,
  toBsDate,
  parseGregorianDateKey,
  upcomingTaskOccurrences,
} from "./bs-dates";
import { dedupeGoogleCalendarEvents } from "./google-calendar";

describe("Bikram Sambat date helpers", () => {
  test("converts dates both ways without shifting a day", () => {
    const bs = { year: 2083, month: 7, day: 24 };
    const gregorian = toGregorian(bs);
    expect(gregorian).toEqual({ year: 2026, month: 11, day: 10 });
    expect(toBsDate(gregorian)).toEqual(bs);
  });

  test("rejects malformed and impossible BS dates", () => {
    expect(parseBsDateKey("2083-7-24")).toBeNull();
    expect(isValidBsDate({ year: 2083, month: 13, day: 1 })).toBe(false);
    expect(isValidBsDate({ year: 2081, month: 11, day: 30 })).toBe(false);
  });

  test("duration presets count BS months inclusively", () => {
    const start = { year: 2083, month: 7, day: 24 };
    expect(bsDateKey(endDateForBsDuration(start, 1))).toBe("2083-07-30");
    expect(bsDateKey(endDateForBsDuration(start, 12))).toBe("2084-06-30");
  });
});

describe("task recurrence", () => {
  test("one-time tasks have exactly their start-date occurrence", () => {
    const dates = listTaskOccurrences({
      bsDay: 24,
      startDate: "2083-07-24",
      frequency: "once",
    });
    expect(dates.map(bsDateKey)).toEqual(["2083-07-24"]);
    expect(isTaskOccurrence({ bsDay: 24, startDate: "2083-07-24", frequency: "once" }, { year: 2083, month: 7, day: 25 })).toBe(false);
  });

  test("weekly dates are exactly seven Gregorian days apart", () => {
    const start = { year: 2083, month: 7, day: 24 };
    const firstAd = toGregorian(start);
    const lastAd = new Date(Date.UTC(firstAd.year, firstAd.month - 1, firstAd.day + 21));
    const end = toBsDate({ year: lastAd.getUTCFullYear(), month: lastAd.getUTCMonth() + 1, day: lastAd.getUTCDate() });
    const dates = listTaskOccurrences({
      bsDay: start.day,
      startDate: bsDateKey(start),
      endDate: bsDateKey(end),
      frequency: "weekly",
    });
    expect(dates).toHaveLength(4);
    const gregorian = dates.map(toGregorian).map((date) => Date.UTC(date.year, date.month - 1, date.day));
    expect(gregorian.slice(1).map((date, index) => date - gregorian[index])).toEqual([7, 7, 7].map((days) => days * 86_400_000));
  });

  test("monthly recurrence skips months shorter than the chosen BS day", () => {
    const dates = listTaskOccurrences({
      bsDay: 30,
      startDate: "2080-11-30",
      endDate: "2081-11-29",
      frequency: "monthly",
    });
    expect(dates.every((date) => date.day === 30 && date.day <= bsMonthLength(date.year, date.month))).toBe(true);
    expect(dates.some((date) => date.year === 2081 && date.month === 11)).toBe(false);
  });

  test("yearly recurrence skips an invalid date in a shorter BS month", () => {
    const dates = listTaskOccurrences({
      bsDay: 30,
      startDate: "2080-11-30",
      endDate: "2082-11-30",
      frequency: "yearly",
    });
    expect(dates.map(bsDateKey)).toEqual(["2080-11-30", "2082-11-30"]);
  });

  test("legacy tasks without a frequency still behave as monthly", () => {
    expect(isTaskOccurrence({ bsDay: 12 }, { year: 2083, month: 7, day: 12 })).toBe(true);
    expect(isTaskOccurrence({ bsDay: 12 }, { year: 2083, month: 7, day: 13 })).toBe(false);
  });

  test("upcoming recurrence respects its start date and end date", () => {
    const dates = upcomingTaskOccurrences({
      bsDay: 24,
      startDate: "2083-07-24",
      endDate: "2083-09-24",
      frequency: "monthly",
    }, { year: 2083, month: 8, day: 1 });
    expect(dates.map(bsDateKey)).toEqual(["2083-08-24", "2083-09-24"]);
  });

  test("rejects infinite recurring schedules for calendar sync", () => {
    expect(() => listTaskOccurrences({
      bsDay: 12,
      startDate: "2083-07-12",
      frequency: "monthly",
    })).toThrow("need an end date");
  });

  test("calendar sync accepts 500 occurrences and rejects the 501st", () => {
    const start = { year: 2083, month: 7, day: 24 };
    const startAd = toGregorian(start);
    const dateAfterWeeks = (weeks: number) => {
      const value = new Date(Date.UTC(startAd.year, startAd.month - 1, startAd.day + weeks * 7));
      return toBsDate({
        year: value.getUTCFullYear(),
        month: value.getUTCMonth() + 1,
        day: value.getUTCDate(),
      });
    };
    const schedule = (weeks: number) => ({
      bsDay: start.day,
      startDate: bsDateKey(start),
      endDate: bsDateKey(dateAfterWeeks(weeks)),
      frequency: "weekly" as const,
    });

    expect(MAX_CALENDAR_SYNC_OCCURRENCES).toBe(500);
    expect(listTaskOccurrences(schedule(499))).toHaveLength(MAX_CALENDAR_SYNC_OCCURRENCES);
    expect(() => listTaskOccurrences(schedule(500))).toThrow(
      `more than ${MAX_CALENDAR_SYNC_OCCURRENCES} occurrences`,
    );
  });

  test("Gregorian one-time tasks are stored on the matching BS calendar occurrence", () => {
    const ad = parseGregorianDateKey("2026-11-10");
    expect(ad).toEqual({ year: 2026, month: 11, day: 10 });
    const bs = toBsDate(ad!);
    expect(bsDateKey(bs)).toBe("2083-07-24");
    expect(isTaskOccurrence({
      bsDay: bs.day,
      startDate: "2026-11-10",
      frequency: "once",
      dateSystem: "ad",
    }, bs)).toBe(true);
    expect(listTaskOccurrences({
      bsDay: bs.day,
      startDate: "2026-11-10",
      frequency: "once",
      dateSystem: "ad",
    }).map(bsDateKey)).toEqual(["2083-07-24"]);
  });

  test("Gregorian monthly recurrences use AD month/day and skip unavailable dates", () => {
    const dates = listTaskOccurrences({
      bsDay: 31,
      startDate: "2026-01-31",
      endDate: "2026-04-30",
      frequency: "monthly",
      dateSystem: "ad",
    });
    expect(dates.map(toGregorian).map(gregorianDateKey)).toEqual([
      "2026-01-31",
      "2026-03-31",
    ]);
  });

  test("Gregorian weekly recurrences remain seven AD days apart", () => {
    const dates = listTaskOccurrences({
      bsDay: 10,
      startDate: "2026-11-10",
      endDate: "2026-11-24",
      frequency: "weekly",
      dateSystem: "ad",
    });
    expect(dates.map(toGregorian).map(gregorianDateKey)).toEqual([
      "2026-11-10",
      "2026-11-17",
      "2026-11-24",
    ]);
  });

  test("Gregorian yearly recurrence skips non-leap years for February 29", () => {
    const dates = listTaskOccurrences({
      bsDay: 29,
      startDate: "2024-02-29",
      endDate: "2028-02-29",
      frequency: "yearly",
      dateSystem: "ad",
    });
    expect(dates.map(toGregorian).map(gregorianDateKey)).toEqual([
      "2024-02-29",
      "2028-02-29",
    ]);
    expect(parseGregorianDateKey("2026-02-29")).toBeNull();
  });

  test("upcoming Gregorian recurrences are ordered and returned in canonical BS dates", () => {
    const dates = upcomingTaskOccurrences({
      bsDay: 10,
      startDate: "2026-11-10",
      endDate: "2027-01-10",
      frequency: "monthly",
      dateSystem: "ad",
    }, { year: 2083, month: 7, day: 24 });
    expect(dates.map(toGregorian).map(gregorianDateKey)).toEqual([
      "2026-11-10",
      "2026-12-10",
      "2027-01-10",
    ]);
  });

  test("Gregorian duration ends at the final day of the inclusive month range", () => {
    expect(gregorianDateKey(endDateForGregorianDuration(
      { year: 2026, month: 1, day: 31 },
      3,
    ))).toBe("2026-03-31");
  });
});

describe("Google calendar event de-duplication", () => {
  test("collapses the same holiday from multiple calendars but keeps distinct dates", () => {
    const events = [
      { id: "nepali", title: "Dashain", start: "2026-10-20", end: "2026-10-21", allDay: true, calendarName: "Nepal holidays" },
      { id: "global", title: "  DASHAIN  ", start: "2026-10-20", end: "2026-10-21", allDay: true, calendarName: "Other holidays" },
      { id: "next-year", title: "Dashain", start: "2027-10-10", end: "2027-10-11", allDay: true, calendarName: "Nepal holidays" },
    ];
    expect(dedupeGoogleCalendarEvents(events).map((event) => event.id)).toEqual(["nepali", "next-year"]);
  });
});
