import { AuthGate } from "@/components/auth/auth-gate";
import { DashboardNavigation } from "@/components/dashboard/dashboard-navigation";
import { LegalFooter } from "@/components/legal-footer";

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
    <div className="min-h-screen bg-background lg:flex">
      <DashboardNavigation configured={authConfigured} />
      <div className="flex min-h-screen min-w-0 flex-1 flex-col">
        <main className="mx-auto flex w-full max-w-[1600px] flex-1 flex-col px-4 py-6 sm:px-7 sm:py-9 xl:px-10">
          <AuthGate configured={authConfigured}>{children}</AuthGate>
        </main>
        <footer className="flex flex-col items-center justify-between gap-2 border-t border-border px-4 py-2 text-center font-mono text-[8px] tracking-[0.12em] text-muted-foreground uppercase sm:flex-row sm:px-7 lg:text-left">
          <span>MitiTask <span className="mx-1 text-border">/</span> Bikram Sambat · Asia/Kathmandu</span>
          <LegalFooter />
        </footer>
      </div>
    </div>
  );
}
