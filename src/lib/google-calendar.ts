export type CalendarEventSummary = {
  title: string;
  start: string;
  end: string;
  allDay: boolean;
  [key: string]: unknown;
};

/** Avoid showing the same subscribed holiday more than once across calendars. */
export function dedupeGoogleCalendarEvents<T extends CalendarEventSummary>(events: T[]): T[] {
  const unique = new Map<string, T>();
  for (const event of events) {
    const key = [
      event.title.normalize("NFKC").trim().toLocaleLowerCase(),
      event.start,
      event.end,
      event.allDay ? "all-day" : "timed",
    ].join("|");
    if (!unique.has(key)) unique.set(key, event);
  }
  return [...unique.values()];
}
