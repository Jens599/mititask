import Link from "next/link";
import type { ReactNode } from "react";
import { BrandIcon } from "@/components/brand-icon";
import { LegalFooter } from "@/components/legal-footer";

export function LegalPage({
  title,
  updated,
  children,
}: {
  title: string;
  updated: string;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto flex min-h-screen w-full max-w-5xl flex-col px-6 sm:px-10">
      <header className="flex h-20 items-center justify-between border-b border-border">
        <Link href="/" className="flex items-center gap-3" aria-label="MitiTask home">
          <BrandIcon size={32} className="size-8" />
          <span className="text-sm font-bold tracking-[0.2em]">MITITASK</span>
        </Link>
        <Link href="/" className="text-sm text-muted-foreground hover:text-foreground">
          Back to home
        </Link>
      </header>
      <main className="flex-1 py-12 sm:py-16">
        <article className="max-w-3xl">
          <h1 className="font-serif text-4xl tracking-tight sm:text-5xl">{title}</h1>
          <p className="mt-3 text-sm text-muted-foreground">Last updated {updated}</p>
          <div className="mt-10 space-y-8 text-sm leading-7 text-muted-foreground [&_h2]:mb-2 [&_h2]:font-sans [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:text-foreground [&_a]:text-primary [&_a]:underline [&_a]:underline-offset-4 [&_li]:ml-5 [&_li]:list-disc [&_ul]:mt-3 [&_ul]:space-y-2">
            {children}
          </div>
        </article>
      </main>
      <footer className="flex flex-col gap-3 border-t border-border py-5 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
        <span>MITITASK / A little order, month by month.</span>
        <LegalFooter />
      </footer>
    </div>
  );
}
