import DateConverter from "@remotemerge/nepali-date-converter";
import { authRouteHandler } from "@/lib/auth-server";

type Account = { id?: string; providerId?: string };
type CalendarEvent = { id: string; extendedProperties?: { private?: Record<string, string> } };

async function accessToken(request: Request) {
  const accountsResponse = await authRouteHandler(new Request(new URL("/api/auth/list-accounts", request.url), { headers: request.headers }));
  if (!accountsResponse.ok) throw new Error("Sign in to sync tasks to Google Calendar.");
  const accounts = await accountsResponse.json() as Account[];
  const account = accounts.find((item) => item.providerId === "google");
  if (!account?.id) throw new Error("Connect Google Calendar in Integrations first.");
  const headers = new Headers(request.headers);
  headers.set("content-type", "application/json");
  const response = await authRouteHandler(new Request(new URL("/api/auth/get-access-token", request.url), {
    method: "POST", headers, body: JSON.stringify({ accountId: account.id }),
  }));
  if (!response.ok) throw new Error("Reconnect Google Calendar to authorize event changes.");
  const token = (await response.json() as { accessToken?: string }).accessToken;
  if (!token) throw new Error("Google did not provide a calendar access token.");
  return token;
}

function dateKey(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error("A valid BS date is required.");
  return value;
}

export async function POST(request: Request) {
  try {
    const body = await request.json() as { taskId?: string; title?: string; bsDate?: string };
    const taskId = body.taskId?.trim();
    const title = body.title?.trim();
    const bsDate = dateKey(body.bsDate ?? "");
    if (!taskId || !title || title.length > 120) return Response.json({ error: "Task details are required." }, { status: 400 });

    const converter = new DateConverter(bsDate).toAd();
    const start = new Date(Date.UTC(converter.year, converter.month - 1, converter.date));
    const end = new Date(start.getTime() + 86_400_000);
    const startDate = start.toISOString().slice(0, 10);
    const endDate = end.toISOString().slice(0, 10);
    const token = await accessToken(request);
    const base = "https://www.googleapis.com/calendar/v3/calendars/primary/events";
    const authHeaders = { authorization: `Bearer ${token}`, "content-type": "application/json" };
    const query = new URL(base);
    query.searchParams.set("privateExtendedProperty", `mititaskKey=${taskId}:${bsDate}`);
    query.searchParams.set("maxResults", "1");
    const existingResponse = await fetch(query, { headers: authHeaders, cache: "no-store" });
    if (!existingResponse.ok) return Response.json({ error: "Google Calendar could not be checked for an existing sync." }, { status: 502 });
    const items = (await existingResponse.json() as { items?: CalendarEvent[] }).items ?? [];
    const existing = items[0];
    const event = {
      summary: title,
      start: { date: startDate },
      end: { date: endDate },
      extendedProperties: { private: { mititaskKey: `${taskId}:${bsDate}`, mititaskTaskId: taskId, mititaskBsDate: bsDate } },
    };
    const target = existing ? `${base}/${encodeURIComponent(existing.id)}` : base;
    const saved = await fetch(target, {
      method: existing ? "PUT" : "POST",
      headers: authHeaders,
      body: JSON.stringify(event),
      cache: "no-store",
    });
    if (!saved.ok) return Response.json({ error: "Google Calendar could not save this task occurrence." }, { status: 502 });
    return Response.json({ synced: true, updated: Boolean(existing) }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Google Calendar sync failed." }, { status: 400 });
  }
}
