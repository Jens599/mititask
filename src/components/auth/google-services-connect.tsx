"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { useGoogleCalendarPermission } from "@/hooks/use-google-calendar-permission";

const GOOGLE_SERVICE_SCOPES = [
  "https://www.googleapis.com/auth/tasks",
  "https://www.googleapis.com/auth/calendar.events.owned",
  "https://www.googleapis.com/auth/calendar.calendarlist.readonly",
  "https://www.googleapis.com/auth/calendar.events.readonly",
];

export function GoogleServicesConnect() {
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const needsPermission = useGoogleCalendarPermission();

  async function connectGoogleServices() {
    setError("");
    setPending(true);

    try {
      const result = await authClient.linkSocial({
        provider: "google",
        scopes: GOOGLE_SERVICE_SCOPES,
        callbackURL: "/dashboard/settings/integrations",
        additionalParams: {
          access_type: "offline",
          prompt: "consent",
        },
      });

      if (result.error) {
        setError(result.error.message ?? "Google permissions could not be connected.");
        setPending(false);
      }
    } catch {
      setError("Google permissions could not be connected. Try again shortly.");
      setPending(false);
    }
  }

  return (
    <div>
      {needsPermission === false ? (
        <p role="status" className="text-sm text-primary">
          Google Calendar access is active.
        </p>
      ) : (
        <Button onClick={connectGoogleServices} disabled={pending}>
          {pending ? "Opening Google…" : "Connect Google Calendar"}
        </Button>
      )}
      {error ? (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {error}
        </p>
      ) : null}
      <p className="mt-3 text-xs leading-5 text-muted-foreground">
        MitiTask imports events from your Google calendars, including subscribed
        holiday calendars, and displays them beside your reminders. Imported
        events are read-only. This permission is separate from MitiTask sign-in;
        Google Tasks syncing is not available yet.
      </p>
    </div>
  );
}
