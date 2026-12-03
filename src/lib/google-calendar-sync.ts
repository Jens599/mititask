import { toGregorian, type BsDate } from "@/lib/bs-dates";

export type GoogleCalendarEvent = {
  id: string;
  extendedProperties?: { private?: Record<string, string> };
};

export type Fetcher = (
  input: RequestInfo | URL,
  init?: RequestInit,
) => Promise<Response>;

function nextDate(date: { year: number; month: number; day: number }) {
  const next = new Date(Date.UTC(date.year, date.month - 1, date.day + 1));
  return `${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, "0")}-${String(next.getUTCDate()).padStart(2, "0")}`;
}

export async function fetchCalendarEventPages(
  url: URL,
  headers: HeadersInit,
  fetcher: Fetcher = fetch,
) {
  const items: Array<Record<string, unknown>> = [];
  let pageToken: string | undefined;
  do {
    if (pageToken) url.searchParams.set("pageToken", pageToken);
    const response = await fetcher(url, { headers, cache: "no-store" });
    if (!response.ok) throw new Error("Google Calendar data could not be loaded.");
    const result = await response.json() as {
      items?: Array<Record<string, unknown>>;
      nextPageToken?: string;
    };
    items.push(...(result.items ?? []));
    pageToken = result.nextPageToken;
  } while (pageToken);
  return items;
}

export async function fetchTaskEvents(
  base: string,
  headers: HeadersInit,
  taskId: string,
  fetcher: Fetcher = fetch,
): Promise<GoogleCalendarEvent[]> {
  const events: GoogleCalendarEvent[] = [];
  let pageToken: string | undefined;
  do {
    const url = new URL(base);
    url.searchParams.set("privateExtendedProperty", `mititaskTaskId=${taskId}`);
    url.searchParams.set("maxResults", "2500");
    if (pageToken) url.searchParams.set("pageToken", pageToken);
    const response = await fetcher(url, { headers, cache: "no-store" });
    if (!response.ok) throw new Error("Could not check existing MitiTask events in Google Calendar.");
    const result = await response.json() as {
      items?: GoogleCalendarEvent[];
      nextPageToken?: string;
    };
    events.push(...(result.items ?? []));
    pageToken = result.nextPageToken;
  } while (pageToken);
  return events;
}

export async function syncTaskEvents({
  base,
  previousBase,
  headers,
  taskId,
  dates,
  title,
  description,
  reminderMinutes,
}: {
  base: string;
  previousBase?: string;
  headers: HeadersInit;
  taskId: string;
  dates: BsDate[];
  title: string;
  description?: string;
  reminderMinutes?: number;
}, fetcher: Fetcher = fetch) {
  const existing = await fetchTaskEvents(base, headers, taskId, fetcher);
  const previousEvents =
    previousBase && previousBase !== base
      ? await fetchTaskEvents(previousBase, headers, taskId, fetcher)
      : [];
  const plannedKeys = new Set(
    dates.map((date) => `${taskId}:${date.year}-${String(date.month).padStart(2, "0")}-${String(date.day).padStart(2, "0")}`),
  );
  const existingByKey = new Map(
    existing.map((event) => [event.extendedProperties?.private?.mititaskKey, event]),
  );
  let syncedCount = 0;
  for (const date of dates) {
    const bsDate = `${date.year}-${String(date.month).padStart(2, "0")}-${String(date.day).padStart(2, "0")}`;
    const ad = toGregorian(date);
    const startDate = `${ad.year}-${String(ad.month).padStart(2, "0")}-${String(ad.day).padStart(2, "0")}`;
    const event = {
      summary: title,
      ...(description?.trim() ? { description: description.trim() } : {}),
      start: { date: startDate },
      end: { date: nextDate(ad) },
      reminders: reminderMinutes === undefined
        ? { useDefault: true }
        : reminderMinutes === -1
          ? { useDefault: false, overrides: [] }
          : { useDefault: false, overrides: [{ method: "popup", minutes: reminderMinutes }] },
      extendedProperties: {
        private: {
          mititaskKey: `${taskId}:${bsDate}`,
          mititaskTaskId: taskId,
          mititaskBsDate: bsDate,
        },
      },
    };
    const current = existingByKey.get(`${taskId}:${bsDate}`);
    const url = current ? `${base}/${encodeURIComponent(current.id)}` : base;
    const response = await fetcher(url, {
      method: current ? "PUT" : "POST",
      headers,
      body: JSON.stringify(event),
      cache: "no-store",
    });
    if (!response.ok) throw new Error("Google Calendar could not save every occurrence for this task.");
    syncedCount += 1;
  }

  // Only remove the old schedule after every event in the replacement schedule
  // has been saved. A retry then updates existing events by their stable key.
  for (const event of existing) {
    const key = event.extendedProperties?.private?.mititaskKey;
    if (key && !plannedKeys.has(key)) {
      const response = await fetcher(`${base}/${encodeURIComponent(event.id)}`, {
        method: "DELETE",
        headers,
        cache: "no-store",
      });
      if (!response.ok && response.status !== 404) {
        throw new Error("New events were saved, but outdated calendar events could not be removed.");
      }
    }
  }
  for (const event of previousEvents) {
    const response = await fetcher(`${previousBase}/${encodeURIComponent(event.id)}`, {
      method: "DELETE",
      headers,
      cache: "no-store",
    });
    if (!response.ok && response.status !== 404) {
      throw new Error("Events were saved to the selected calendar, but the previous calendar could not be cleaned up.");
    }
  }
  return syncedCount;
}

export async function deleteTaskEvents(
  base: string,
  headers: HeadersInit,
  taskId: string,
  fetcher: Fetcher = fetch,
) {
  const events = await fetchTaskEvents(base, headers, taskId, fetcher);
  let deletedCount = 0;
  for (const event of events) {
    const response = await fetcher(`${base}/${encodeURIComponent(event.id)}`, {
      method: "DELETE",
      headers,
      cache: "no-store",
    });
    if (!response.ok && response.status !== 404) {
      throw new Error("Could not remove the task's events from Google Calendar.");
    }
    deletedCount += 1;
  }
  return deletedCount;
}
