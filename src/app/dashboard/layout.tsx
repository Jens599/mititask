import Link from "next/link";
import { MoonStar } from "lucide-react";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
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
            <span className="font-mono text-[10px] tracking-wider text-muted-foreground uppercase">
              BS calendar
            </span>
          </nav>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-5 py-10 sm:px-8 sm:py-14">
        {children}
      </main>
      <footer className="border-t border-border px-5 py-4 text-center font-mono text-[10px] tracking-wider text-muted-foreground uppercase">
        MitiTask / month by month
      </footer>
    </div>
  );
}
