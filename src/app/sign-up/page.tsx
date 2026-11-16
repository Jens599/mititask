import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, MoonStar } from "lucide-react";
import { AuthForm } from "@/components/auth/auth-form";

export const metadata: Metadata = {
  title: "Create account",
};

export default function SignUpPage() {
  const configured = Boolean(
    process.env.NEXT_PUBLIC_CONVEX_URL &&
      process.env.NEXT_PUBLIC_CONVEX_SITE_URL,
  );

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-6xl flex-col px-6 sm:px-10">
      <header className="flex h-20 items-center border-b border-border">
        <Link
          href="/"
          className="flex items-center gap-3 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          <span className="grid size-8 place-items-center border border-primary/50 text-primary">
            <MoonStar aria-hidden="true" className="size-4" />
          </span>
          <span className="font-bold tracking-[0.18em] text-foreground">MITITASK</span>
        </Link>
      </header>
      <section className="grid flex-1 place-items-center py-12">
        <AuthForm mode="sign-up" configured={configured} />
      </section>
    </main>
  );
}
