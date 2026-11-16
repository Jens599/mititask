import { authRouteHandler } from "@/lib/auth-server";

type LinkedAccount = {
  id?: string;
  providerId?: string;
};

type GoogleEvent = {
  id: string;
  summary: string;
  start: { date?: string; dateTime?: string };
  end: { date?: string; dateTime?: string };
  htmlLink?: string;
};

type GoogleCalendar = {
  id: string;
  summary?: string;
  backgroundColor?: string;
  selected?: boolean;
  hidden?: boolean;
  primary?: boolean;
  deleted?: boolean;
};

function kathmanduDateTime(value: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kathmandu",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  })
    .formatToParts(new Date(value))
    .reduce<Record<string, string>>((result, part) => {
      result[part.type] = part.value;
      return result;
    }, {});
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

function safeCalendarUrl(value?: string) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname === "calendar.google.com"
      ? url.toString()
      : null;
  } catch {
    return null;
  }
}

function jsonError(message: string, status: number) {
  return Response.json({ error: message }, { status });
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const timeMin = url.searchParams.get("timeMin");
  const timeMax = url.searchParams.get("timeMax");
  const startMs = timeMin ? Date.parse(timeMin) : Number.NaN;
  const endMs = timeMax ? Date.parse(timeMax) : Number.NaN;

  if (
    !Number.isFinite(startMs) ||
    !Number.isFinite(endMs) ||
    endMs <= startMs ||
    endMs - startMs > 45 * 24 * 60 * 60 * 1000
  ) {
    return jsonError("Choose a valid calendar month range.", 400);
  }

  const listAccountsRequest = new Request(
    new URL("/api/auth/list-accounts", request.url),
    { headers: request.headers },
  );
  const accountsResponse = await authRouteHandler(listAccountsRequest);
  if (!accountsResponse.ok) {
    return jsonError("Sign in to load your Google Calendar.", 401);
  }

  const accounts = (await accountsResponse.json()) as LinkedAccount[];
  const googleAccount = accounts.find((account) => account.providerId === "google");
  if (!googleAccount?.id) {
    return Response.json({ connected: false, events: [] });
  }

  const tokenHeaders = new Headers(request.headers);
  tokenHeaders.set("content-type", "application/json");
  const tokenRequest = new Request(
    new URL("/api/auth/get-access-token", request.url),
    {
      method: "POST",
      headers: tokenHeaders,
      body: JSON.stringify({ accountId: googleAccount.id }),
    },
  );
  const tokenResponse = await authRouteHandler(tokenRequest);
  if (!tokenResponse.ok) {
    return jsonError("Reconnect Google Calendar to refresh its permission.", 409);
  }

  const tokenResult = (await tokenResponse.json()) as { accessToken?: string };
  if (!tokenResult.accessToken) {
    return jsonError("Google did not provide a calendar access token.", 409);
  }

  const authorization = { authorization: `Bearer ${tokenResult.accessToken}` };
  const calendarListUrl = new URL("https://www.googleapis.com/calendar/v3/users/me/calendarList");
  calendarListUrl.searchParams.set("maxResults", "250");
  const calendarListResponse = await fetch(calendarListUrl, {
    headers: authorization,
    cache: "no-store",
  });
  if (!calendarListResponse.ok) {
    return jsonError(
      calendarListResponse.status === 403
        ? "Google Calendar needs permission to read your selected calendars. Reconnect Google Calendar."
        : "Your Google calendars could not be loaded. Try again shortly.",
      calendarListResponse.status === 403 ? 403 : 502,
    );
  }

  const calendarList = (await calendarListResponse.json()) as { items?: GoogleCalendar[] };
  const calendars = (calendarList.items ?? []).filter(
    (calendar) =>
      calendar.id &&
      !calendar.deleted &&
      !calendar.hidden &&
      (calendar.primary || calendar.selected !== false),
  );
  const calendarResults = await Promise.all(
    calendars.map(async (calendar) => {
      const googleUrl = new URL(
        `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendar.id)}/events`,
      );
      googleUrl.searchParams.set("timeMin", timeMin!);
      googleUrl.searchParams.set("timeMax", timeMax!);
      googleUrl.searchParams.set("singleEvents", "true");
      googleUrl.searchParams.set("orderBy", "startTime");
      googleUrl.searchParams.set("maxResults", "2500");
      const response = await fetch(googleUrl, {
        headers: authorization,
        cache: "no-store",
      });
      if (!response.ok) return { calendar, items: [] as GoogleEvent[], failed: true };
      const data = (await response.json()) as { items?: GoogleEvent[] };
      return { calendar, items: data.items ?? [], failed: false };
    }),
  );
  if (calendarResults.every((result) => result.failed)) {
    return jsonError("Google Calendar events could not be loaded. Reconnect Google Calendar and try again.", 502);
  }

  const importedEvents = calendarResults.flatMap(({ calendar, items }) =>
    items
      .filter((event) => event.id && (event.start?.date || event.start?.dateTime))
      .map((event) => ({
        id: `${calendar.id}:${event.id}`,
        googleEventId: event.id,
        calendarId: calendar.id,
        calendarName: calendar.summary?.trim() || (calendar.primary ? "Primary calendar" : "Google Calendar"),
        calendarColor: calendar.backgroundColor ?? null,
        title: event.summary?.trim() || "Untitled event",
        start: event.start.date ?? kathmanduDateTime(event.start.dateTime!),
        end: event.end?.date ?? kathmanduDateTime(event.end?.dateTime ?? event.start.dateTime!),
        allDay: Boolean(event.start.date),
        url: safeCalendarUrl(event.htmlLink),
      })),
  );
  const uniqueEvents = new Map<string, (typeof importedEvents)[number]>();
  for (const event of importedEvents) {
    const duplicateKey = [
      event.title.normalize("NFKC").trim().toLocaleLowerCase(),
      event.start,
      event.end,
      event.allDay ? "all-day" : "timed",
    ].join("|");
    if (!uniqueEvents.has(duplicateKey)) uniqueEvents.set(duplicateKey, event);
  }
  const events = [...uniqueEvents.values()];

  return Response.json(
    { connected: true, calendars: calendars.map(({ id, summary, backgroundColor }) => ({ id, name: summary ?? id, color: backgroundColor ?? null })), events },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
