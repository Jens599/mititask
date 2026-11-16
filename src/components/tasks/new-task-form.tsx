"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore, type FormEvent } from "react";
import { useMutation } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { ArrowLeft, MoonStar } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  bsMonthLength,
  compareBsDates,
  getKathmanduBsDateSnapshot,
  getServerBsDateSnapshot,
  parseBsDateKey,
  subscribeToKathmanduDate,
  toGregorian,
} from "@/lib/bs-dates";

const MONTHS = [
  "Baishakh", "Jestha", "Ashadh", "Shrawan", "Bhadra", "Ashwin",
  "Kartik", "Mangsir", "Poush", "Magh", "Falgun", "Chaitra",
];

export function NewTaskForm() {
  const router = useRouter();
  const createTask = useMutation(api.tasks.create);
  const [title, setTitle] = useState("");
  const [bsDay, setBsDay] = useState("");
  const todaySnapshot = useSyncExternalStore(
    subscribeToKathmanduDate,
    getKathmanduBsDateSnapshot,
    getServerBsDateSnapshot,
  );
  const today = parseBsDateKey(todaySnapshot);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  const parsedDay = Number(bsDay);
  let preview: { year: number; month: number; day: number; ad: ReturnType<typeof toGregorian> } | null = null;
  if (today && Number.isInteger(parsedDay) && parsedDay >= 1 && parsedDay <= 32) {
    let year = today.year;
    let month = today.month;
    for (let count = 0; count < 24; count += 1) {
      try {
        if (parsedDay <= bsMonthLength(year, month)) {
          const candidate = { year, month, day: parsedDay };
          if (compareBsDates(candidate, today) >= 0) {
            preview = { ...candidate, ad: toGregorian(candidate) };
            break;
          }
        }
      } catch {
        // The converter's supported range may end before the preview horizon.
        break;
      }
      month += 1;
      if (month > 12) {
        month = 1;
        year += 1;
      }
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    try {
      await createTask({ title, bsDay: parsedDay });
      router.replace("/dashboard");
      router.refresh();
    } catch {
      setError("The task could not be saved. Check the details and try again.");
      setPending(false);
    }
  }

  return (
    <section className="mx-auto w-full max-w-2xl">
      <Link
        href="/dashboard"
        className="inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft aria-hidden="true" className="size-4" />
        Back to tasks
      </Link>

      <div className="mt-8 border-b border-border pb-6">
        <p className="font-mono text-xs tracking-[0.18em] text-primary uppercase">
          Begin a new rhythm
        </p>
        <h1 className="mt-3 font-serif text-5xl tracking-tight">New task</h1>
        <p className="mt-3 max-w-lg text-sm leading-6 text-muted-foreground">
          Choose a day of the Bikram Sambat month. If a month is shorter than
          that day, the occurrence is skipped for that month.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="mt-8 space-y-7">
        <div className="space-y-2">
          <label htmlFor="task-title" className="text-sm font-medium">Task name</label>
          <input
            id="task-title"
            name="title"
            required
            maxLength={120}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="What do you want to remember?"
            className="h-12 w-full border border-input bg-card px-4 text-sm outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40"
          />
        </div>

        <div className="space-y-2">
          <label htmlFor="bs-day" className="text-sm font-medium">Repeat on BS day</label>
          <input
            id="bs-day"
            name="bsDay"
            type="number"
            min={1}
            max={32}
            required
            inputMode="numeric"
            value={bsDay}
            onChange={(event) => setBsDay(event.target.value)}
            placeholder="For example, 12"
            className="h-12 w-full border border-input bg-card px-4 text-sm outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40"
          />
          <p className="text-xs leading-5 text-muted-foreground">
            Repeats monthly on this BS day. Months without that day are skipped.
          </p>
        </div>

        {preview ? (
          <div className="flex items-start gap-4 border border-primary/30 bg-primary/5 p-5">
            <MoonStar aria-hidden="true" className="mt-1 size-5 shrink-0 text-primary" />
            <div>
              <p className="font-mono text-[10px] tracking-[0.18em] text-primary uppercase">Next occurrence</p>
              <p className="mt-2 font-serif text-2xl">{MONTHS[preview.month - 1]} {preview.day}, {preview.year}</p>
              <p className="mt-1 font-mono text-xs text-muted-foreground">
                Gregorian {preview.ad.year}-{String(preview.ad.month).padStart(2, "0")}-{String(preview.ad.day).padStart(2, "0")}
              </p>
            </div>
          </div>
        ) : bsDay ? (
          <p role="status" className="border border-border p-4 text-sm text-muted-foreground">
            No upcoming date could be previewed in the converter’s supported range.
          </p>
        ) : null}

        {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}

        <div className="flex flex-wrap items-center gap-3 border-t border-border pt-6">
          <Button type="submit" disabled={pending || !today} size="lg" className="h-11 px-5">
            {pending ? "Saving…" : "Save task"}
          </Button>
          <Link href="/dashboard" className="text-sm text-muted-foreground hover:text-foreground">Cancel</Link>
        </div>
      </form>
    </section>
  );
}
