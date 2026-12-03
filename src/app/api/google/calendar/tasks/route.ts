import { authRouteHandler } from "@/lib/auth-server";
import { isValidBsDate, isValidGregorianDate, listTaskOccurrences, parseBsDateKey, parseGregorianDateKey, type TaskDateSystem, type TaskFrequency } from "@/lib/bs-dates";
import { deleteTaskEvents, syncTaskEvents } from "@/lib/google-calendar-sync";

type Account = { id?: string; providerId?: string };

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
      dateSystem?: unknown;
      frequency?: unknown;
      reminderMinutes?: unknown;
      calendarId?: unknown;
      previousCalendarId?: unknown;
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
    if (body.dateSystem !== undefined && body.dateSystem !== "bs" && body.dateSystem !== "ad") {
      return Response.json({ error: "Choose BS or Gregorian dates for this task." }, { status: 400 });
    }
    const dateSystem = (body.dateSystem ?? "bs") as TaskDateSystem;
    if (typeof body.startDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(body.startDate)) {
      return Response.json({ error: "A valid start date is required." }, { status: 400 });
    }
    const start = dateSystem === "ad" ? parseGregorianDateKey(body.startDate) : parseBsDateKey(body.startDate);
    const validStart = dateSystem === "ad"
      ? Boolean(start && isValidGregorianDate(start))
      : Boolean(start && isValidBsDate(start));
    if (!start || !validStart) return Response.json({ error: `That ${dateSystem === "ad" ? "Gregorian" : "BS"} start date is not valid.` }, { status: 400 });
    const frequency = (body.frequency ?? "monthly") as TaskFrequency;
    if (!["once", "weekly", "monthly", "yearly"].includes(frequency)) {
      return Response.json({ error: "Unsupported recurrence frequency." }, { status: 400 });
    }
    const endDate = typeof body.endDate === "string" ? body.endDate : undefined;
    if (endDate) {
      const end = dateSystem === "ad" ? parseGregorianDateKey(endDate) : parseBsDateKey(endDate);
      const validEnd = dateSystem === "ad"
        ? Boolean(end && isValidGregorianDate(end))
        : Boolean(end && isValidBsDate(end));
      if (!end || !validEnd) return Response.json({ error: `That ${dateSystem === "ad" ? "Gregorian" : "BS"} repeat-until date is not valid.` }, { status: 400 });
    }
    const dates = listTaskOccurrences({
      bsDay: Number(body.startDate.slice(-2)),
      startDate: body.startDate,
      endDate,
      frequency,
      dateSystem,
    });
    const token = await getAccessToken(request);
    if (!token) return Response.json({ connected: false, syncedCount: 0 });
    const calendarId = typeof body.calendarId === "string" ? body.calendarId : "primary";
    const base = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events`;
    const previousCalendarId = typeof body.previousCalendarId === "string"
      ? body.previousCalendarId
      : calendarId;
    const previousBase = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(previousCalendarId)}/events`;
    const headers = new Headers({ authorization: `Bearer ${token}`, "content-type": "application/json" });
    const syncedCount = await syncTaskEvents({
      base,
      previousBase,
      headers,
      taskId,
      dates,
      title: body.title.trim(),
      description: typeof body.description === "string" ? body.description : undefined,
      reminderMinutes: body.reminderMinutes as number | undefined,
    });
    return Response.json({ connected: true, syncedCount }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Google Calendar sync failed." }, { status: 400 });
  }
}

export async function DELETE(request: Request) {
  try {
    const body = await request.json() as {
      taskId?: unknown;
      calendarId?: unknown;
      calendarIds?: unknown;
    };
    const taskId = validateTaskId(body.taskId);
    const token = await getAccessToken(request);
    if (!token) return Response.json({ connected: false, deletedCount: 0 });
    const calendarIds = Array.isArray(body.calendarIds) && body.calendarIds.every((id) => typeof id === "string")
      ? [...new Set(body.calendarIds as string[])]
      : [typeof body.calendarId === "string" ? body.calendarId : "primary"];
    const headers = new Headers({ authorization: `Bearer ${token}` });
    let deletedCount = 0;
    for (const calendarId of calendarIds) {
      const base = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events`;
      deletedCount += await deleteTaskEvents(base, headers, taskId);
    }
    return Response.json({ connected: true, deletedCount }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Google Calendar cleanup failed." }, { status: 400 });
  }
}
