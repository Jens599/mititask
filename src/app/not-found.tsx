import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { BrandIcon } from "@/components/brand-icon";

export default function NotFound() {
  return (
    <main className="grid min-h-[80vh] place-items-center px-6 py-16">
      <section className="max-w-lg text-center">
        <BrandIcon size={64} className="mx-auto size-16" />
        <p className="mt-7 font-mono text-xs tracking-[0.2em] text-primary uppercase">
          404 / Lost in the night
        </p>
        <h1 className="mt-3 font-serif text-5xl">This page isn’t here.</h1>
        <p className="mt-4 text-sm leading-6 text-muted-foreground">
          The address may be wrong, or the page may have moved. Head back to
          your tasks to find your way.
        </p>
        <Link
          href="/dashboard"
          className={buttonVariants({ variant: "outline", className: "mt-7" })}
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          Back to tasks
        </Link>
      </section>
    </main>
  );
}
