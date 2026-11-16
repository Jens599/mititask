import type { Metadata } from "next";
import { GoogleServicesConnect } from "@/components/auth/google-services-connect";

export const metadata: Metadata = {
  title: "Integrations",
};

export default function IntegrationsPage() {
  return (
    <section className="mx-auto w-full max-w-3xl">
      <div className="border-b border-border pb-6">
        <p className="font-mono text-xs tracking-[0.18em] text-primary uppercase">
          Your connected services
        </p>
        <h1 className="mt-3 font-serif text-5xl tracking-tight">Integrations</h1>
        <p className="mt-3 max-w-xl text-sm leading-6 text-muted-foreground">
          MitiTask sign-in is separate from permission to work with your Google
          tasks and calendar.
        </p>
      </div>

      <div className="mt-8 border border-border bg-card p-6 sm:p-8">
        <p className="font-mono text-[10px] tracking-[0.18em] text-muted-foreground uppercase">
          Google services
        </p>
        <h2 className="mt-3 font-serif text-3xl">Tasks + Calendar</h2>
        <p className="mt-3 mb-6 max-w-xl text-sm leading-6 text-muted-foreground">
          Connect Google to show events from your primary calendar alongside
          your MitiTask reminders. Imported events are read-only; MitiTask will
          not change your Google Calendar.
        </p>
        <GoogleServicesConnect />
      </div>
    </section>
  );
}
