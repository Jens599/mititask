"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, ClipboardList, Settings2 } from "lucide-react";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { BrandIcon } from "@/components/brand-icon";

const links = [
  { href: "/dashboard/calendar", label: "Calendar", icon: CalendarDays },
  { href: "/dashboard/tasks", label: "Tasks", icon: ClipboardList },
  { href: "/dashboard/settings", label: "Settings", icon: Settings2 },
];

export function DashboardNavigation({ configured }: { configured: boolean }) {
  const pathname = usePathname();

  return (
    <>
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-border bg-sidebar p-4 lg:flex">
        <Link href="/dashboard/calendar" className="flex items-center gap-3 px-2 py-3">
          <BrandIcon size={36} className="size-9" />
          <span>
            <span className="block text-sm font-semibold tracking-tight">MitiTask</span>
            <span className="mt-1 block text-[11px] text-muted-foreground">Your calendar, your rhythm</span>
          </span>
        </Link>

        <Link href="/dashboard/tasks/new" className="mt-7 flex h-12 items-center gap-3 self-start rounded-2xl border border-border bg-background px-5 text-sm font-medium shadow-sm transition hover:bg-muted">
          <span className="text-xl leading-none text-primary">+</span> Create
        </Link>
        <nav aria-label="Main navigation" className="mt-6 space-y-1">
          {links.map(({ href, label, icon: Icon }) => {
            const active = pathname === href || pathname.startsWith(`${href}/`);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex h-11 items-center gap-4 rounded-full px-4 text-sm transition-colors ${
                  active
                    ? "bg-secondary font-medium text-secondary-foreground"
                    : "text-foreground hover:bg-muted"
                }`}
              >
                <Icon aria-hidden="true" className={`size-4 ${active ? "text-primary" : ""}`} />
                {label}
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto border-t border-border pt-4">
          <p className="px-3 text-[11px] text-muted-foreground">Dates · Asia/Kathmandu</p>
          <div className="mt-3 px-1">
            <SignOutButton configured={configured} />
          </div>
        </div>
      </aside>

      <div className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur lg:hidden">
        <div className="flex h-14 items-center justify-between px-4">
          <Link href="/dashboard/calendar" className="flex items-center gap-2.5">
            <BrandIcon size={30} className="size-[30px]" />
            <span className="text-sm font-semibold tracking-tight">MitiTask</span>
          </Link>
          <SignOutButton configured={configured} />
        </div>
      </div>
      <nav aria-label="Main navigation" className="fixed inset-x-0 bottom-0 z-40 flex justify-around border-t border-border bg-background/95 px-2 pb-[max(env(safe-area-inset-bottom),8px)] pt-2 backdrop-blur lg:hidden">
          {links.map(({ href, label, icon: Icon }) => {
            const active = pathname === href || pathname.startsWith(`${href}/`);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex min-w-20 flex-col items-center gap-1 rounded-full px-4 py-1.5 text-[10px] ${
                  active
                    ? "bg-secondary font-medium text-secondary-foreground"
                    : "text-muted-foreground hover:bg-muted"
                }`}
              >
                <Icon aria-hidden="true" className="size-5" />
                {label}
              </Link>
            );
          })}
      </nav>
    </>
  );
}
