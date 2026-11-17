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
    <header className="sticky top-0 z-30 border-b border-border bg-card/95 shadow-[0_3px_0_rgb(197_29_100_/_6%)] backdrop-blur supports-[backdrop-filter]:bg-card/90">
      <div className="mx-auto flex w-full max-w-[1600px] flex-wrap items-center gap-x-8 gap-y-0 px-4 sm:px-8 xl:px-12">
        <Link href="/dashboard" className="flex min-h-[4.25rem] shrink-0 items-center gap-3">
          <BrandIcon size={38} className="size-[38px]" />
          <span>
            <span className="block font-heading text-lg font-semibold leading-none tracking-tight text-primary">MITITASK</span>
            <span className="mt-1 block font-mono text-[8px] tracking-[0.12em] text-muted-foreground uppercase">Your date diary</span>
          </span>
        </Link>

        <nav aria-label="Main navigation" className="order-3 -mx-1 flex w-full gap-1 overflow-x-auto pb-2 sm:order-none sm:mx-0 sm:w-auto sm:flex-1 sm:pb-0">
          {visibleLinks.map(({ href, label, icon: Icon }) => {
            const active = pathname === href || (href !== "/dashboard" && pathname.startsWith(`${href}/`));
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`inline-flex h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2 ${
                  active
                    ? "border-primary bg-primary text-primary-foreground shadow-[0_3px_0_rgb(117_20_61_/_20%)]"
                    : "border-transparent text-muted-foreground hover:border-border hover:bg-background hover:text-foreground"
                }`}
              >
                <Icon aria-hidden="true" className="size-3.5" />
                {label}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex shrink-0 items-center gap-2 sm:ml-0">
          <span className="hidden font-mono text-[9px] tracking-wide text-muted-foreground uppercase xl:block">
            BS · Kathmandu
          </span>
          <SignOutButton configured={configured} />
        </div>
      </div>
    </header>
  );
}
