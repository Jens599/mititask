import { authRouteHandler } from "@/lib/auth-server";
import { isValidBsDate, listTaskOccurrences, parseBsDateKey, toGregorian, type TaskFrequency } from "@/lib/bs-dates";

type Account = { id?: string; providerId?: string };
type CalendarEvent = {
  id: string;
  extendedProperties?: { private?: Record<string, string> };
};

async function getAccessToken(request: Request): Promise<string | null> {
  const accountsResponse = await authRouteHandler(new Request(new URL("/api/auth/list-accounts", request.url), { headers: request.headers }));
  if (!accountsResponse.ok) throw new Error("Sign in to sync tasks to Google Calendar.");
  const accounts = await accountsResponse.json() as Account[];
  const account = accounts.find((item) => item.providerId === "google");
  if (!account?.id) return null;
  const headers = new Headers(request.headers);
  headers.set("content-type", "application/json");
  const tokenResponse = await authRouteHandler(new Request(new URL("/api/auth/get-access-token", request.url), {
    method: "POST",
    headers,
    body: JSON.stringify({ accountId: account.id }),
  }));
  if (!tokenResponse.ok) throw new Error("Reconnect Google Calendar to authorize event changes.");
  const token = (await tokenResponse.json() as { accessToken?: string }).accessToken;
  if (!token) throw new Error("Google did not provide a calendar access token.");
  return token;
}

async function taskEvents(base: string, headers: HeadersInit, taskId: string) {
  const events: CalendarEvent[] = [];
  let pageToken: string | undefined;
  do {
    const url = new URL(base);
    url.searchParams.set("privateExtendedProperty", `mititaskTaskId=${taskId}`);
    url.searchParams.set("maxResults", "2500");
    if (pageToken) url.searchParams.set("pageToken", pageToken);
    const response = await fetch(url, { headers, cache: "no-store" });
    if (!response.ok) throw new Error("Could not check existing MitiTask events in Google Calendar.");
    const result = await response.json() as { items?: CalendarEvent[]; nextPageToken?: string };
    events.push(...(result.items ?? []));
    pageToken = result.nextPageToken;
  } while (pageToken);
  return events;
}

function nextDate(date: { year: number; month: number; day: number }) {
  const next = new Date(Date.UTC(date.year, date.month - 1, date.day + 1));
  return `${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, "0")}-${String(next.getUTCDate()).padStart(2, "0")}`;
}

function validateTaskId(value: unknown): string {
  if (typeof value !== "string" || value.length < 5 || value.length > 128) {
    throw new Error("A valid task ID is required.");
  }
  return value;
}

export async function POST(request: Request) {
  try {
    const body = await request.json() as {
      taskId?: unknown;
      title?: unknown;
      description?: unknown;
      startDate?: unknown;
      endDate?: unknown;
      frequency?: unknown;
      reminderMinutes?: unknown;
    };
    const taskId = validateTaskId(body.taskId);
    if (typeof body.title !== "string" || !body.title.trim() || body.title.length > 120) {
      return Response.json({ error: "A valid task name is required." }, { status: 400 });
    }
    if (body.description !== undefined && (typeof body.description !== "string" || body.description.length > 1000)) {
      return Response.json({ error: "Task descriptions must be 1,000 characters or fewer." }, { status: 400 });
    }
    const validReminderMinutes = [-1, 0, 10, 30, 60, 1440];
    if (body.reminderMinutes !== undefined && (
      typeof body.reminderMinutes !== "number" ||
      !validReminderMinutes.includes(body.reminderMinutes)
    )) {
      return Response.json({ error: "Choose a valid Google Calendar notification." }, { status: 400 });
    }
    if (typeof body.startDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(body.startDate)) {
      return Response.json({ error: "A valid BS start date is required." }, { status: 400 });
    }
    const start = parseBsDateKey(body.startDate);
    if (!start || !isValidBsDate(start)) {
      return Response.json({ error: "That BS start date is not valid." }, { status: 400 });
    }
    const frequency = (body.frequency ?? "monthly") as TaskFrequency;
    if (!["once", "weekly", "monthly", "yearly"].includes(frequency)) {
      return Response.json({ error: "Unsupported recurrence frequency." }, { status: 400 });
    }
    const endDate = typeof body.endDate === "string" ? body.endDate : undefined;
    if (endDate) {
      const end = parseBsDateKey(endDate);
      if (!end || !isValidBsDate(end)) {
        return Response.json({ error: "That BS repeat-until date is not valid." }, { status: 400 });
      }
    }
    const dates = listTaskOccurrences({
      bsDay: Number(body.startDate.slice(-2)),
      startDate: body.startDate,
      endDate,
      frequency,
    });
    const token = await getAccessToken(request);
    if (!token) return Response.json({ connected: false, syncedCount: 0 });
    const base = "https://www.googleapis.com/calendar/v3/calendars/primary/events";
    const headers = new Headers({ authorization: `Bearer ${token}`, "content-type": "application/json" });
    const existing = await taskEvents(base, headers, taskId);
    const plannedKeys = new Set(dates.map((date) => `${taskId}:${date.year}-${String(date.month).padStart(2, "0")}-${String(date.day).padStart(2, "0")}`));

    // Remove events that belonged to the previous version of this task's schedule.
    for (const event of existing) {
      const key = event.extendedProperties?.private?.mititaskKey;
      if (key && !plannedKeys.has(key)) {
        const response = await fetch(`${base}/${encodeURIComponent(event.id)}`, { method: "DELETE", headers, cache: "no-store" });
        if (!response.ok && response.status !== 404) throw new Error("Could not remove an outdated MitiTask event from Google Calendar.");
      }
    }

    const existingByKey = new Map(existing.map((event) => [event.extendedProperties?.private?.mititaskKey, event]));
    let syncedCount = 0;
    for (const date of dates) {
      const bsDate = `${date.year}-${String(date.month).padStart(2, "0")}-${String(date.day).padStart(2, "0")}`;
      const ad = toGregorian(date);
      const startDate = `${ad.year}-${String(ad.month).padStart(2, "0")}-${String(ad.day).padStart(2, "0")}`;
      const event = {
        summary: body.title.trim(),
        ...(typeof body.description === "string" && body.description.trim()
          ? { description: body.description.trim() }
          : {}),
        start: { date: startDate },
        end: { date: nextDate(ad) },
        reminders: body.reminderMinutes === undefined
          ? { useDefault: true }
          : body.reminderMinutes === -1
            ? { useDefault: false, overrides: [] }
            : {
                useDefault: false,
                overrides: [{ method: "popup", minutes: body.reminderMinutes }],
              },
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
      const response = await fetch(url, {
        method: current ? "PUT" : "POST",
        headers,
        body: JSON.stringify(event),
        cache: "no-store",
      });
      if (!response.ok) throw new Error("Google Calendar could not save every occurrence for this task.");
      syncedCount += 1;
    }
    return Response.json({ connected: true, syncedCount }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Google Calendar sync failed." }, { status: 400 });
  }
}

export async function DELETE(request: Request) {
  try {
    const body = await request.json() as { taskId?: unknown };
    const taskId = validateTaskId(body.taskId);
    const token = await getAccessToken(request);
    if (!token) return Response.json({ connected: false, deletedCount: 0 });
    const base = "https://www.googleapis.com/calendar/v3/calendars/primary/events";
    const headers = new Headers({ authorization: `Bearer ${token}` });
    const events = await taskEvents(base, headers, taskId);
    let deletedCount = 0;
    for (const event of events) {
      const response = await fetch(`${base}/${encodeURIComponent(event.id)}`, { method: "DELETE", headers, cache: "no-store" });
      if (!response.ok && response.status !== 404) throw new Error("Could not remove the task's events from Google Calendar.");
      deletedCount += 1;
    }
    return Response.json({ connected: true, deletedCount }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Google Calendar cleanup failed." }, { status: 400 });
  }
}
