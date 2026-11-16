import { AuthGate } from "@/components/auth/auth-gate";
import { DashboardNavigation } from "@/components/dashboard/dashboard-navigation";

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
        <footer className="border-t border-border px-4 py-1.5 text-center font-mono text-[8px] tracking-[0.12em] text-muted-foreground uppercase sm:px-7 lg:text-left">
          MitiTask <span className="mx-1 text-border">/</span> Bikram Sambat · Asia/Kathmandu
        </footer>
      </div>
    </div>
  );
}
