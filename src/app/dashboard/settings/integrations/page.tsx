import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowRight, CalendarDays, Check, ExternalLink, ShieldCheck } from "lucide-react";
import { GoogleServicesConnect } from "@/components/auth/google-services-connect";
import { GoogleCalendarDestination } from "@/components/auth/google-calendar-destination";

export const metadata: Metadata = { title: "Integrations" };

export default function IntegrationsPage() {
  return (
    <section className="mx-auto w-full max-w-5xl">
      <header className="mb-7 border-b border-border pb-6">
        <p className="font-mono text-[9px] tracking-[0.2em] text-primary uppercase">Connected services</p>
        <h1 className="mt-1 font-serif text-4xl tracking-tight sm:text-5xl">Integrations</h1>
        <p className="mt-2 max-w-xl text-sm leading-5 text-muted-foreground">
          Connect Google Calendar to see your events beside Bikram Sambat reminders. Your MitiTask account remains separate.
        </p>
      </header>
      <Link href="/dashboard/settings" className="mb-4 inline-flex items-center gap-2 text-sm text-primary hover:underline">
        <ArrowLeft aria-hidden="true" className="size-4" /> Settings
      </Link>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <article className="overflow-hidden rounded-2xl border border-border bg-card">
          <div className="flex flex-col gap-4 border-b border-border p-5 sm:flex-row sm:items-start sm:justify-between sm:p-6">
            <div className="flex gap-4">
              <span className="grid size-11 shrink-0 place-items-center border border-primary/40 bg-primary/5 text-primary">
                <CalendarDays aria-hidden="true" className="size-5" />
              </span>
              <div>
                <p className="font-mono text-[9px] tracking-[0.16em] text-muted-foreground uppercase">Calendar source</p>
                <h2 className="mt-1 font-serif text-2xl">Google Calendar</h2>
                <p className="mt-1 max-w-lg text-xs leading-5 text-muted-foreground">
                  View events from your selected calendars in the MitiTask agenda. MitiTask reminders are written to your Google primary calendar.
                </p>
              </div>
            </div>
            <span className="inline-flex w-fit items-center gap-1.5 border border-border px-2 py-1 font-mono text-[9px] tracking-wide text-muted-foreground uppercase">
              Optional connection
            </span>
          </div>
          <div className="p-5 sm:p-6">
            <GoogleServicesConnect />
            <GoogleCalendarDestination />
          </div>
        </article>

        <aside className="space-y-3">
          <div className="border border-border bg-card p-5">
            <div className="flex items-center gap-2 text-sm font-medium">
              <ShieldCheck aria-hidden="true" className="size-4 text-primary" />
              Your access, clearly
            </div>
            <ul className="mt-4 space-y-3 text-xs leading-5 text-muted-foreground">
              <li className="flex gap-2"><Check aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-primary" />MitiTask reminders sync to Google Calendar when connected.</li>
              <li className="flex gap-2"><Check aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-primary" />Other Google events are imported read-only.</li>
              <li className="flex gap-2"><Check aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-primary" />Google Tasks are not currently synced.</li>
            </ul>
          </div>
          <Link href="/dashboard/calendar" className="flex items-center justify-between border border-border bg-card p-4 text-xs transition-colors hover:border-primary/40">
            <span>Back to calendar</span><ArrowRight aria-hidden="true" className="size-4 text-primary" />
          </Link>
          <a href="https://myaccount.google.com/permissions" target="_blank" rel="noreferrer" className="flex items-center justify-between px-1 py-2 text-[10px] text-muted-foreground hover:text-foreground">
            Manage access in Google <ExternalLink aria-hidden="true" className="size-3" />
          </a>
        </aside>
      </div>
    </section>
  );
}
