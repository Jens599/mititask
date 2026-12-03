"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { Button } from "@/components/ui/button";

type CalendarOption = {
  id: string;
  name: string;
  primary: boolean;
  writable: boolean;
};

export function GoogleCalendarDestination() {
  const preference = useQuery(api.tasks.getCalendarPreference, {});
  const savePreference = useMutation(api.tasks.setCalendarPreference);
  const [calendars, setCalendars] = useState<CalendarOption[]>([]);
  const [connected, setConnected] = useState(false);
  const [selectedId, setSelectedId] = useState<string>();
  const [savedId, setSavedId] = useState<string>();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    void fetch("/api/google/calendar/calendars", {
      credentials: "same-origin",
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        const result = await response.json() as {
          connected?: boolean;
          calendars?: CalendarOption[];
          error?: string;
        };
        if (!response.ok) throw new Error(result.error ?? "Calendars could not be loaded.");
        setConnected(Boolean(result.connected));
        setCalendars((result.calendars ?? []).filter((calendar) => calendar.writable));
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) {
          setError(cause instanceof Error ? cause.message : "Calendars could not be loaded.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  async function save() {
    const targetCalendarId = selectedId ?? preference?.targetCalendarId ?? "primary";
    setSaving(true);
    setError("");
    setMessage("");
    try {
      await savePreference({ targetCalendarId });
      setSelectedId(targetCalendarId);
      setSavedId(targetCalendarId);
      setMessage("Destination saved. Existing tasks can be moved from their task cards.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Destination could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  const effectiveSelectedId = selectedId ?? preference?.targetCalendarId ?? "primary";
  const effectiveSavedId = savedId ?? preference?.targetCalendarId ?? "primary";

  return (
    <section className="mt-5 border-t border-border pt-5">
      <h3 className="text-sm font-medium">Task event destination</h3>
      <p className="mt-1 text-xs leading-5 text-muted-foreground">
        Choose where MitiTask creates task events. Imported events remain read-only.
      </p>
      {loading || preference === undefined ? (
        <p role="status" className="mt-3 text-xs text-muted-foreground">Loading calendar destinations…</p>
      ) : !connected ? (
        <p className="mt-3 text-xs text-muted-foreground">Connect Google Calendar above to select a destination.</p>
      ) : calendars.length === 0 ? (
        <p className="mt-3 text-xs text-muted-foreground">No calendars with write access were found on this Google account.</p>
      ) : (
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <label className="sr-only" htmlFor="google-calendar-destination">Destination calendar</label>
          <select
            id="google-calendar-destination"
            value={effectiveSelectedId}
            onChange={(event) => setSelectedId(event.target.value)}
            className="h-10 min-w-0 flex-1 border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-ring"
          >
            {calendars.map((calendar) => (
              <option key={calendar.id} value={calendar.id}>
                {calendar.name}{calendar.primary ? " · Primary" : ""}
              </option>
            ))}
          </select>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={saving || effectiveSelectedId === effectiveSavedId}
            onClick={() => void save()}
          >
            {saving ? "Saving…" : "Save destination"}
          </Button>
        </div>
      )}
      {error ? <p role="alert" className="mt-2 text-xs text-destructive">{error}</p> : null}
      {message ? <p role="status" className="mt-2 text-xs text-primary">{message}</p> : null}
    </section>
  );
}
