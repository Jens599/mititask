import { describe, expect, test } from "bun:test";
import {
  deleteTaskEvents,
  fetchCalendarEventPages,
  fetchTaskEvents,
  syncTaskEvents,
  type Fetcher,
  type GoogleCalendarEvent,
} from "./google-calendar-sync";

function jsonResponse(value: unknown, status = 200) {
  return new Response(JSON.stringify(value), {
    status,
    headers: { "content-type": "application/json" },
  });
}

describe("Google Calendar API synchronization", () => {
  test("loads every calendar-events page", async () => {
    const seenTokens: string[] = [];
    const fetcher: Fetcher = async (input) => {
      const url = new URL(String(input));
      const token = url.searchParams.get("pageToken") ?? "";
      seenTokens.push(token);
      return token
        ? jsonResponse({ items: [{ id: "second" }] })
        : jsonResponse({ items: [{ id: "first" }], nextPageToken: "next-page" });
    };

    const items = await fetchCalendarEventPages(
      new URL("https://www.googleapis.com/calendar/v3/calendars/main/events"),
      {},
      fetcher,
    );

    expect(items.map((item) => item.id)).toEqual(["first", "second"]);
    expect(seenTokens).toEqual(["", "next-page"]);
  });

  test("follows pagination while locating existing task events", async () => {
    const tokens: Array<string | null> = [];
    const fetcher: Fetcher = async (input) => {
      const url = new URL(String(input));
      tokens.push(url.searchParams.get("pageToken"));
      return url.searchParams.has("pageToken")
        ? jsonResponse({ items: [{ id: "found-on-page-two" }] })
        : jsonResponse({ items: [], nextPageToken: "task-page-two" });
    };

    const items = await fetchTaskEvents(
      "https://calendar.test/calendars/main/events",
      {},
      "task-12345",
      fetcher,
    );

    expect(items.map((item) => item.id)).toEqual(["found-on-page-two"]);
    expect(tokens).toEqual([null, "task-page-two"]);
  });

  test("keeps old events on partial failure and converges on retry", async () => {
    const taskId = "task-12345";
    const oldEvent: GoogleCalendarEvent = {
      id: "old-event",
      extendedProperties: { private: { mititaskKey: `${taskId}:2083-07-17` } },
    };
    const eventByKey = new Map<string, GoogleCalendarEvent>();
    eventByKey.set("old", oldEvent);
    let failSecondPost = true;
    const deleted: string[] = [];
    const methods: string[] = [];
    const fetcher: Fetcher = async (input, init) => {
      const method = init?.method ?? "GET";
      methods.push(method);
      const url = String(input);
      if (method === "GET") {
        return jsonResponse({
          items: [...eventByKey.values()],
        });
      }
      if (method === "POST" || method === "PUT") {
        const payload = JSON.parse(String(init?.body)) as {
          extendedProperties: { private: { mititaskKey: string } };
        };
        if (
          failSecondPost &&
          payload.extendedProperties.private.mititaskKey.endsWith("2083-08-01")
        ) {
          failSecondPost = false;
          return jsonResponse({ error: "temporary failure" }, 500);
        }
        const current = [...eventByKey.values()].find(
          (event) =>
            event.extendedProperties?.private?.mititaskKey ===
            payload.extendedProperties.private.mititaskKey,
        );
        const saved = {
          id: current?.id ?? `new-${payload.extendedProperties.private.mititaskKey}`,
          extendedProperties: payload.extendedProperties,
        };
        eventByKey.set(payload.extendedProperties.private.mititaskKey, saved);
        return jsonResponse(saved);
      }
      if (method === "DELETE") {
        deleted.push(url);
        eventByKey.delete("old");
        return new Response(null, { status: 204 });
      }
      return jsonResponse({}, 500);
    };

    const args = {
      base: "https://calendar.test/calendars/main/events",
      headers: {},
      taskId,
      dates: [
        { year: 2083, month: 7, day: 24 },
        { year: 2083, month: 8, day: 1 },
      ],
      title: "Pay rent",
    };

    await expect(syncTaskEvents(args, fetcher)).rejects.toThrow(
      "could not save every occurrence",
    );
    expect(deleted).toHaveLength(0);
    expect(eventByKey.has("old")).toBe(true);

    const count = await syncTaskEvents(args, fetcher);
    expect(count).toBe(2);
    expect(deleted).toEqual(["https://calendar.test/calendars/main/events/old-event"]);
    expect(eventByKey.size).toBe(2);
    expect(methods).toContain("PUT");
  });

  test("leaves failed cleanup retryable and removes the event on retry", async () => {
    let present = true;
    let failDelete = true;
    const fetcher: Fetcher = async (_input, init) => {
      if (!init?.method || init.method === "GET") {
        return jsonResponse({
          items: present
            ? [{ id: "calendar-event", extendedProperties: { private: { mititaskKey: "task-12345:2083-07-24" } } }]
            : [],
        });
      }
      if (init.method === "DELETE") {
        if (failDelete) {
          failDelete = false;
          return jsonResponse({ error: "temporary failure" }, 503);
        }
        present = false;
        return new Response(null, { status: 204 });
      }
      return jsonResponse({}, 500);
    };

    await expect(
      deleteTaskEvents("https://calendar.test/calendars/main/events", {}, "task-12345", fetcher),
    ).rejects.toThrow("Could not remove");
    expect(present).toBe(true);

    await expect(
      deleteTaskEvents("https://calendar.test/calendars/main/events", {}, "task-12345", fetcher),
    ).resolves.toBe(1);
    expect(present).toBe(false);
  });

  test("moves synced events only after saving them to the selected calendar", async () => {
    const previousEvent: GoogleCalendarEvent = {
      id: "previous-calendar-event",
      extendedProperties: { private: { mititaskKey: "task-12345:2083-07-24" } },
    };
    const calls: string[] = [];
    const fetcher: Fetcher = async (input, init) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      calls.push(`${method} ${url}`);
      if (method === "GET") {
        return url.includes("/old-calendar/")
          ? jsonResponse({ items: [previousEvent] })
          : jsonResponse({ items: [] });
      }
      if (method === "POST") return jsonResponse({ id: "new-calendar-event" });
      if (method === "DELETE") return new Response(null, { status: 204 });
      return jsonResponse({}, 500);
    };

    await syncTaskEvents({
      base: "https://calendar.test/calendars/new-calendar/events",
      previousBase: "https://calendar.test/calendars/old-calendar/events",
      headers: {},
      taskId: "task-12345",
      dates: [{ year: 2083, month: 7, day: 24 }],
      title: "Pay rent",
    }, fetcher);

    expect(calls.indexOf("POST https://calendar.test/calendars/new-calendar/events"))
      .toBeLessThan(calls.indexOf("DELETE https://calendar.test/calendars/old-calendar/events/previous-calendar-event"));
  });

  test("reports page failures instead of returning a partial list", async () => {
    const fetcher: Fetcher = async (input) => {
      const url = new URL(String(input));
      if (!url.searchParams.has("pageToken")) {
        return jsonResponse({ items: [{ id: "first" }], nextPageToken: "next" });
      }
      return jsonResponse({ error: "permission denied" }, 403);
    };

    await expect(
      fetchCalendarEventPages(
        new URL("https://www.googleapis.com/calendar/v3/calendars/main/events"),
        {},
        fetcher,
      ),
    ).rejects.toThrow("could not be loaded");
  });
});
