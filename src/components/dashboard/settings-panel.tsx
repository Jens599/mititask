"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { ArrowRight, CalendarDays, ChevronRight, ClipboardList, Home, Settings2 } from "lucide-react";

const START_PAGE_KEY = "mititask.startPage";
type StartPage = "calendar" | "tasks";
const START_PAGE_EVENT = "mititask:start-page";

function getStartPage(): StartPage {
  return localStorage.getItem(START_PAGE_KEY) === "tasks" ? "tasks" : "calendar";
}

function subscribeToStartPage(onChange: () => void) {
  window.addEventListener(START_PAGE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(START_PAGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

export function SettingsPanel() {
  const startPage = useSyncExternalStore(subscribeToStartPage, getStartPage, () => "calendar");
  const [saved, setSaved] = useState(false);

  function updateStartPage(value: StartPage) {
    localStorage.setItem(START_PAGE_KEY, value);
    window.dispatchEvent(new Event(START_PAGE_EVENT));
    setSaved(true);
    window.setTimeout(() => setSaved(false), 1800);
  }

  return (
    <section className="mx-auto w-full max-w-4xl">
      <header className="mb-7">
        <p className="text-xs font-medium text-muted-foreground">Personalize MitiTask</p>
        <h1 className="mt-1 text-3xl font-normal tracking-tight">Settings</h1>
        <p className="mt-2 max-w-xl text-sm text-muted-foreground">
          Choose how your calendar opens and manage connected services.
        </p>
      </header>

      <section aria-labelledby="start-page-heading" className="overflow-hidden rounded-2xl border border-border bg-card">
        <header className="flex items-center gap-3 border-b border-border px-5 py-4">
          <span className="grid size-10 place-items-center rounded-full bg-secondary text-primary"><Home aria-hidden="true" className="size-5" /></span>
          <div>
            <h2 id="start-page-heading" className="text-sm font-medium">Start page</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">Choose what opens when you sign in.</p>
          </div>
        </header>
        <div className="grid gap-2 p-4 sm:grid-cols-2 sm:p-5">
          {([
            ["calendar", "Calendar", "See your month and upcoming events", CalendarDays],
            ["tasks", "Tasks", "See your recurring task list", ClipboardList],
          ] as const).map(([value, title, detail, Icon]) => (
            <button
              key={value}
              type="button"
              aria-pressed={startPage === value}
              onClick={() => updateStartPage(value)}
              className={`flex min-h-20 items-center gap-3 rounded-xl border px-4 py-3 text-left transition ${
                startPage === value ? "border-primary bg-secondary/60" : "border-border hover:bg-muted"
              }`}
            >
              <Icon aria-hidden="true" className={`size-5 ${startPage === value ? "text-primary" : "text-muted-foreground"}`} />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium">{title}</span>
                <span className="mt-1 block text-xs text-muted-foreground">{detail}</span>
              </span>
              <span className={`size-4 rounded-full border ${startPage === value ? "border-[5px] border-primary" : "border-muted-foreground/50"}`} />
            </button>
          ))}
        </div>
        <p aria-live="polite" className="min-h-8 px-5 pb-3 text-xs text-muted-foreground">
          {saved ? "Start page saved on this device." : "This preference is saved on this device."}
        </p>
      </section>

      <section aria-labelledby="calendar-settings-heading" className="mt-5 overflow-hidden rounded-2xl border border-border bg-card">
        <header className="flex items-center gap-3 border-b border-border px-5 py-4">
          <span className="grid size-10 place-items-center rounded-full bg-secondary text-primary"><Settings2 aria-hidden="true" className="size-5" /></span>
          <div>
            <h2 id="calendar-settings-heading" className="text-sm font-medium">Calendar settings</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">Connect and manage calendar sources.</p>
          </div>
        </header>
        <Link href="/dashboard/settings/integrations" className="flex items-center gap-3 px-5 py-4 transition hover:bg-muted">
          <span className="grid size-9 place-items-center rounded-full bg-muted text-foreground"><CalendarDays aria-hidden="true" className="size-4" /></span>
          <span className="flex-1">
            <span className="block text-sm font-medium">Google Calendar</span>
            <span className="mt-1 block text-xs text-muted-foreground">Connect calendars, choose a destination, and review access.</span>
          </span>
          <ChevronRight aria-hidden="true" className="size-4 text-muted-foreground" />
        </Link>
      </section>
      <Link href="/dashboard/calendar" className="mt-5 inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm text-primary hover:bg-secondary">
        Back to calendar <ArrowRight aria-hidden="true" className="size-4" />
      </Link>
    </section>
  );
}
