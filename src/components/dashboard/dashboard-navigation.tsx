"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, ClipboardList, PlugZap } from "lucide-react";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { BrandIcon } from "@/components/brand-icon";
import { useGoogleCalendarPermission } from "@/hooks/use-google-calendar-permission";

const links = [
  { href: "/dashboard", label: "Tasks", icon: ClipboardList },
  { href: "/dashboard/calendar", label: "Calendar", icon: CalendarDays },
  { href: "/dashboard/settings/integrations", label: "Integrations", icon: PlugZap },
];

export function DashboardNavigation({ configured }: { configured: boolean }) {
  const pathname = usePathname();
  const needsGooglePermission = useGoogleCalendarPermission();
  const visibleLinks = needsGooglePermission
    ? links
    : links.filter((link) => link.href !== "/dashboard/settings/integrations");

  return (
    <>
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-border bg-card/80 p-5 lg:flex">
        <Link href="/dashboard" className="flex items-center gap-3 rounded-2xl border border-border bg-background px-3 py-3 shadow-[0_3px_0_rgb(197_29_100_/_8%)]">
          <BrandIcon size={36} className="size-9" />
          <span>
            <span className="block font-heading text-lg font-semibold tracking-tight text-primary">MITITASK</span>
            <span className="mt-0.5 block font-mono text-[9px] tracking-wider text-muted-foreground uppercase">Your date diary</span>
          </span>
        </Link>

        <p className="mb-3 mt-10 px-3 font-mono text-[9px] tracking-[0.18em] text-muted-foreground uppercase">
          Workspace
        </p>
        <nav aria-label="Main navigation" className="space-y-1">
          {visibleLinks.map(({ href, label, icon: Icon }) => {
            const active = pathname === href || (href !== "/dashboard" && pathname.startsWith(`${href}/`));
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex h-11 items-center gap-3 rounded-xl border px-3 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2 ${
                  active
                    ? "border-primary/20 bg-secondary font-medium text-primary shadow-[0_2px_0_rgb(197_29_100_/_10%)]"
                    : "border-transparent text-muted-foreground hover:border-border hover:bg-background hover:text-foreground"
                }`}
              >
                <Icon aria-hidden="true" className={`size-4 ${active ? "text-primary" : ""}`} />
                {label}
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto border-t border-border pt-4">
          <p className="px-3 font-mono text-[9px] tracking-wider text-muted-foreground uppercase">
            Dates · Asia/Kathmandu
          </p>
          <div className="mt-3 px-1">
            <SignOutButton configured={configured} />
          </div>
        </div>
      </aside>

      <div className="sticky top-0 z-30 border-b border-border bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/90 lg:hidden">
        <div className="flex h-14 items-center justify-between px-4">
          <Link href="/dashboard" className="flex items-center gap-2.5">
            <BrandIcon size={32} className="size-8" />
            <span className="font-heading text-lg font-semibold tracking-tight text-primary">MITITASK</span>
          </Link>
          <SignOutButton configured={configured} />
        </div>
        <nav aria-label="Main navigation" className="flex gap-1 overflow-x-auto px-3 pb-2">
          {visibleLinks.map(({ href, label, icon: Icon }) => {
            const active = pathname === href || (href !== "/dashboard" && pathname.startsWith(`${href}/`));
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`inline-flex h-10 shrink-0 items-center gap-2 border px-3 text-xs focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2 ${
                  active
                    ? "border-primary/40 bg-primary/10 text-foreground"
                    : "border-transparent text-muted-foreground hover:bg-muted"
                }`}
              >
                <Icon aria-hidden="true" className="size-3.5" />
                {label}
              </Link>
            );
          })}
        </nav>
      </div>
    </>
  );
}
