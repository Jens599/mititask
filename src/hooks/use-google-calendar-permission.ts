"use client";

import { useEffect, useState } from "react";

export function useGoogleCalendarPermission() {
  const [needsPermission, setNeedsPermission] = useState<boolean | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    fetch("/api/google/calendar/status", {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) return null;
        return (await response.json()) as { needsConnection?: boolean };
      })
      .then((result) => {
        if (result && typeof result.needsConnection === "boolean") {
          setNeedsPermission(result.needsConnection);
        }
      })
      .catch(() => {
        // Keep the integration link hidden unless missing access is confirmed.
      });

    return () => controller.abort();
  }, []);

  return needsPermission;
}
