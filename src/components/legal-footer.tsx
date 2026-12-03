import Link from "next/link";

export function LegalFooter() {
  return (
    <nav aria-label="Legal" className="flex items-center gap-4">
      <Link
        href="/privacy"
        className="underline decoration-border underline-offset-4 transition-colors hover:text-foreground"
      >
        Privacy
      </Link>
      <Link
        href="/terms"
        className="underline decoration-border underline-offset-4 transition-colors hover:text-foreground"
      >
        Terms
      </Link>
    </nav>
  );
}
