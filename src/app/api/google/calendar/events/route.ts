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

  const googleUrl = new URL(
    "https://www.googleapis.com/calendar/v3/calendars/primary/events",
  );
  googleUrl.searchParams.set("timeMin", timeMin!);
  googleUrl.searchParams.set("timeMax", timeMax!);
  googleUrl.searchParams.set("singleEvents", "true");
  googleUrl.searchParams.set("orderBy", "startTime");
  googleUrl.searchParams.set("maxResults", "2500");

  const googleResponse = await fetch(googleUrl, {
    headers: { authorization: `Bearer ${tokenResult.accessToken}` },
    cache: "no-store",
  });
  if (!googleResponse.ok) {
    return jsonError(
      googleResponse.status === 403
        ? "Google Calendar permission is missing. Reconnect Google Calendar."
        : "Google Calendar could not be loaded. Try again shortly.",
      googleResponse.status === 403 ? 403 : 502,
    );
  }

  const googleData = (await googleResponse.json()) as { items?: GoogleEvent[] };
  const events = (googleData.items ?? [])
    .filter((event) => event.id && (event.start?.date || event.start?.dateTime))
    .map((event) => ({
      id: event.id,
      title: event.summary?.trim() || "Untitled event",
      start: event.start.date ?? kathmanduDateTime(event.start.dateTime!),
      end: event.end?.date ?? kathmanduDateTime(event.end?.dateTime ?? event.start.dateTime!),
      allDay: Boolean(event.start.date),
      url: safeCalendarUrl(event.htmlLink),
    }));

  return Response.json(
    { connected: true, events },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
