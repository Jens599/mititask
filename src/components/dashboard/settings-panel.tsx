"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { ArrowRight, CalendarDays, ChevronRight, ClipboardList, Home, Monitor, Moon, Settings2, Sun } from "lucide-react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { getThemePreference, setThemePreference, subscribeToThemePreference, type ThemePreference } from "@/lib/theme";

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
  const theme = useSyncExternalStore(subscribeToThemePreference, getThemePreference, () => "system");
  const preference = useQuery(api.tasks.getCalendarPreference, {});
  const savePreference = useMutation(api.tasks.setCalendarPreference);
  const [saved, setSaved] = useState(false);
  const [savingSystem, setSavingSystem] = useState(false);
  const [systemMessage, setSystemMessage] = useState("");

  function updateStartPage(value: StartPage) {
    localStorage.setItem(START_PAGE_KEY, value);
    window.dispatchEvent(new Event(START_PAGE_EVENT));
    setSaved(true);
    window.setTimeout(() => setSaved(false), 1800);
  }

  async function updateDateSystem(value: "bs" | "ad") {
    setSavingSystem(true);
    setSystemMessage("");
    try {
      await savePreference({ dateSystem: value });
      setSystemMessage(`Default date system saved as ${value === "bs" ? "Bikram Sambat" : "Gregorian (AD)"}.`);
    } catch (error) {
      setSystemMessage(error instanceof Error ? error.message : "Date system could not be saved.");
    } finally {
      setSavingSystem(false);
    }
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

      <section aria-labelledby="appearance-heading" className="mb-5 overflow-hidden rounded-2xl border border-border bg-card">
        <header className="flex items-center gap-3 border-b border-border px-5 py-4">
          <span className="grid size-10 place-items-center rounded-full bg-secondary text-primary"><Moon aria-hidden="true" className="size-5" /></span>
          <div>
            <h2 id="appearance-heading" className="text-sm font-medium">Appearance</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">Use your device setting by default, or choose a theme.</p>
          </div>
        </header>
        <div className="grid gap-2 p-4 sm:grid-cols-3 sm:p-5">
          {([
            ["system", "System", "Follow your device", Monitor],
            ["light", "Light", "Bright surfaces", Sun],
            ["dark", "Dark", "Night-slate surfaces", Moon],
          ] as const satisfies readonly [ThemePreference, string, string, typeof Monitor][]).map(([value, label, detail, Icon]) => (
            <button
              key={value}
              type="button"
              aria-pressed={theme === value}
              onClick={() => setThemePreference(value)}
              className={`flex min-h-16 items-center gap-3 rounded-xl border px-4 py-3 text-left transition ${
                theme === value ? "border-primary bg-secondary/60" : "border-border hover:bg-muted"
              }`}
            >
              <Icon aria-hidden="true" className={`size-5 ${theme === value ? "text-primary" : "text-muted-foreground"}`} />
              <span className="min-w-0">
                <span className="block text-sm font-medium">{label}</span>
                <span className="mt-1 block text-xs text-muted-foreground">{detail}</span>
              </span>
            </button>
          ))}
        </div>
        <p className="px-5 pb-4 text-xs text-muted-foreground" aria-live="polite">
          {theme === "system" ? "Theme follows your device and updates when its setting changes." : `${theme === "dark" ? "Dark" : "Light"} theme is saved on this device.`}
        </p>
      </section>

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

      <section aria-labelledby="date-system-heading" className="mt-5 overflow-hidden rounded-2xl border border-border bg-card">
        <header className="flex items-center gap-3 border-b border-border px-5 py-4">
          <span className="grid size-10 place-items-center rounded-full bg-secondary text-primary"><CalendarDays aria-hidden="true" className="size-5" /></span>
          <div>
            <h2 id="date-system-heading" className="text-sm font-medium">Default date system</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">New tasks use this date system. Existing tasks keep their own.</p>
          </div>
        </header>
        <div className="flex flex-wrap gap-2 p-4 sm:p-5">
          {([
            ["bs", "Bikram Sambat (BS)", "Nepali calendar dates"],
            ["ad", "Gregorian (AD)", "Gregorian calendar dates"],
          ] as const).map(([value, label, detail]) => (
            <button key={value} type="button" disabled={preference === undefined || savingSystem}
              aria-pressed={preference?.dateSystem === value}
              onClick={() => void updateDateSystem(value)}
              className={`min-h-16 flex-1 rounded-xl border px-4 py-3 text-left transition disabled:opacity-50 ${
                preference?.dateSystem === value ? "border-primary bg-secondary/60" : "border-border hover:bg-muted"
              }`}>
              <span className="block text-sm font-medium">{label}</span>
              <span className="mt-1 block text-xs text-muted-foreground">{detail}</span>
            </button>
          ))}
        </div>
        <p role="status" aria-live="polite" className="min-h-8 px-5 pb-3 text-xs text-muted-foreground">
          {systemMessage || "BS and AD tasks can coexist; each recurrence follows its selected system."}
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
