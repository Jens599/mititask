"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useGoogleCalendarPermission } from "@/hooks/use-google-calendar-permission";

export function GoogleCalendarSettingsLink({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const needsPermission = useGoogleCalendarPermission();

  if (!needsPermission) return null;

  return (
    <Link href="/dashboard/settings/integrations" className={className}>
      {children}
    </Link>
  );
}
