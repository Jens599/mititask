"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

const START_PAGE_KEY = "mititask.startPage";

export function StartPageRedirect() {
  const router = useRouter();

  useEffect(() => {
    if (localStorage.getItem(START_PAGE_KEY) === "tasks") {
      router.replace("/dashboard/tasks");
    } else {
      router.replace("/dashboard/calendar");
    }
  }, [router]);

  return (
    <div role="status" className="grid min-h-48 place-items-center text-sm text-muted-foreground">
      Opening your workspace…
    </div>
  );
}
