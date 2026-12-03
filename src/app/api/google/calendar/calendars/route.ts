import { authRouteHandler } from "@/lib/auth-server";
import { fetchCalendarEventPages } from "@/lib/google-calendar-sync";

type LinkedAccount = { id?: string; providerId?: string };
type GoogleCalendar = {
  id: string;
  summary?: string;
  backgroundColor?: string;
  accessRole?: string;
  primary?: boolean;
  selected?: boolean;
  hidden?: boolean;
  deleted?: boolean;
};

export async function GET(request: Request) {
  const accountsResponse = await authRouteHandler(
    new Request(new URL("/api/auth/list-accounts", request.url), {
      headers: request.headers,
    }),
  );
  if (!accountsResponse.ok) {
    return Response.json({ error: "Sign in to load Google calendars." }, { status: 401 });
  }
  const accounts = await accountsResponse.json() as LinkedAccount[];
  const account = accounts.find((item) => item.providerId === "google");
  if (!account?.id) return Response.json({ connected: false, calendars: [] });

  const tokenHeaders = new Headers(request.headers);
  tokenHeaders.set("content-type", "application/json");
  const tokenResponse = await authRouteHandler(
    new Request(new URL("/api/auth/get-access-token", request.url), {
      method: "POST",
      headers: tokenHeaders,
      body: JSON.stringify({ accountId: account.id }),
    }),
  );
  if (!tokenResponse.ok) {
    return Response.json({ error: "Reconnect Google Calendar to choose a destination." }, { status: 409 });
  }
  const { accessToken } = await tokenResponse.json() as { accessToken?: string };
  if (!accessToken) {
    return Response.json({ error: "Google did not provide a calendar access token." }, { status: 409 });
  }

  const headers = { authorization: `Bearer ${accessToken}` };
  const url = new URL("https://www.googleapis.com/calendar/v3/users/me/calendarList");
  url.searchParams.set("maxResults", "250");
  let calendars: GoogleCalendar[];
  try {
    calendars = await fetchCalendarEventPages(url, headers) as GoogleCalendar[];
  } catch {
    return Response.json({ error: "Google calendars could not be loaded." }, { status: 502 });
  }

  return Response.json({
    connected: true,
    calendars: calendars
      .filter((calendar) =>
        calendar.id &&
        !calendar.hidden &&
        !calendar.deleted &&
        (calendar.primary || calendar.selected !== false),
      )
      .map((calendar) => ({
        id: calendar.primary ? "primary" : calendar.id,
        name: calendar.summary || (calendar.primary ? "Primary calendar" : calendar.id),
        color: calendar.backgroundColor ?? null,
        primary: Boolean(calendar.primary),
        writable: calendar.accessRole === "owner" || calendar.accessRole === "writer",
      })),
  }, { headers: { "Cache-Control": "private, no-store" } });
}
