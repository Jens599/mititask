import Link from "next/link";
import { MoonStar } from "lucide-react";
import { AuthGate } from "@/components/auth/auth-gate";
import { SignOutButton } from "@/components/auth/sign-out-button";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const authConfigured = Boolean(
    process.env.NEXT_PUBLIC_CONVEX_URL &&
      process.env.NEXT_PUBLIC_CONVEX_SITE_URL,
  );

  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-border">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-8">
          <Link href="/dashboard" className="flex items-center gap-3">
            <span className="grid size-8 place-items-center border border-primary/50 text-primary">
              <MoonStar aria-hidden="true" className="size-4" />
            </span>
            <span className="text-xs font-bold tracking-[0.18em]">MITITASK</span>
          </Link>
          <nav aria-label="Main navigation" className="flex items-center gap-6">
            <Link
              href="/dashboard"
              className="text-sm text-foreground hover:text-primary"
            >
              Tasks
            </Link>
            <Link
              href="/dashboard/calendar"
              className="text-sm text-muted-foreground hover:text-primary"
            >
              Calendar
            </Link>
            <Link
              href="/dashboard/settings/integrations"
              className="hidden text-sm text-muted-foreground hover:text-primary sm:inline"
            >
              Integrations
            </Link>
            <span className="font-mono text-[10px] tracking-wider text-muted-foreground uppercase">
              BS calendar
            </span>
            <SignOutButton configured={authConfigured} />
          </nav>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-5 py-10 sm:px-8 sm:py-14">
        <AuthGate configured={authConfigured}>{children}</AuthGate>
      </main>
      <footer className="border-t border-border px-5 py-4 text-center font-mono text-[10px] tracking-wider text-muted-foreground uppercase">
        MitiTask / month by month
      </footer>
    </div>
  );
}
