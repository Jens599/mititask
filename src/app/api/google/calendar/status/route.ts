import { authRouteHandler } from "@/lib/auth-server";

const REQUIRED_SCOPES = [
  "https://www.googleapis.com/auth/calendar.events.owned",
  "https://www.googleapis.com/auth/calendar.calendarlist.readonly",
  "https://www.googleapis.com/auth/calendar.events.readonly",
];

type LinkedAccount = {
  id?: string;
  providerId?: string;
  scopes?: string[];
};

function status(needsConnection: boolean) {
  return Response.json(
    { needsConnection },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

export async function GET(request: Request) {
  const accountsResponse = await authRouteHandler(
    new Request(new URL("/api/auth/list-accounts", request.url), {
      headers: request.headers,
    }),
  );

  if (!accountsResponse.ok) {
    return Response.json({ error: "Could not check Google Calendar access." }, { status: accountsResponse.status });
  }

  const accounts = (await accountsResponse.json()) as LinkedAccount[];
  const googleAccount = accounts.find((account) => account.providerId === "google");

  if (!googleAccount?.id || !REQUIRED_SCOPES.every((scope) => googleAccount.scopes?.includes(scope))) {
    return status(true);
  }

  const tokenHeaders = new Headers(request.headers);
  tokenHeaders.set("content-type", "application/json");
  const tokenResponse = await authRouteHandler(
    new Request(new URL("/api/auth/get-access-token", request.url), {
      method: "POST",
      headers: tokenHeaders,
      body: JSON.stringify({ accountId: googleAccount.id }),
    }),
  );

  if (!tokenResponse.ok) return status(true);

  const { accessToken } = (await tokenResponse.json()) as { accessToken?: string };
  if (!accessToken) return status(true);

  const calendarsResponse = await fetch(
    "https://www.googleapis.com/calendar/v3/users/me/calendarList?maxResults=1",
    {
      headers: { authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    },
  );

  if (calendarsResponse.status === 401 || calendarsResponse.status === 403) {
    return status(true);
  }

  if (!calendarsResponse.ok) {
    return Response.json(
      { error: "Could not verify Google Calendar access." },
      { status: 502, headers: { "Cache-Control": "private, no-store" } },
    );
  }

  return status(false);
}
