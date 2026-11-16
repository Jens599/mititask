"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import type { Id } from "../../../convex/_generated/dataModel";
import { ArrowRight, Check, Pencil, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  bsDateKey,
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

function upcomingDates(bsDay: number, start: { year: number; month: number; day: number }) {
  const dates: { bs: { year: number; month: number; day: number }; gregorian: string }[] = [];
  let year = start.year;
  let month = start.month;

  for (let count = 0; count < 24 && dates.length < 3; count += 1) {
    try {
      if (bsDay <= bsMonthLength(year, month)) {
        const bs = { year, month, day: bsDay };
        if (compareBsDates(bs, start) >= 0) {
          const ad = toGregorian(bs);
          dates.push({
            bs,
            gregorian: `${ad.year}-${String(ad.month).padStart(2, "0")}-${String(ad.day).padStart(2, "0")}`,
          });
        }
      }
    } catch {
      // Unsupported months are skipped; the converter reports the boundary.
    }
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }

  return dates;
}

export function TaskList() {
  const tasks = useQuery(api.tasks.list, {});
  const completions = useQuery(api.tasks.listCompletions, {});
  const removeTask = useMutation(api.tasks.remove);
  const toggleCompletion = useMutation(api.tasks.toggleCompletion);
  const updateTask = useMutation(api.tasks.update);
  const todaySnapshot = useSyncExternalStore(
    subscribeToKathmanduDate,
    getKathmanduBsDateSnapshot,
    getServerBsDateSnapshot,
  );
  const today = parseBsDateKey(todaySnapshot);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState("");

  const completionKeys = new Set(
    (completions ?? []).map((item) => `${item.taskId}:${item.bsDate}`),
  );

  if (tasks === undefined || completions === undefined || !today) {
    return (
      <div role="status" className="py-12 text-center font-mono text-xs text-muted-foreground uppercase">
        Loading your tasks…
      </div>
    );
  }

  async function handleDelete(taskId: Id<"tasks">) {
    setError("");
    try {
      await removeTask({ taskId });
    } catch {
      setError("That task could not be deleted. Please try again.");
    }
  }

  return (
    <section className="mt-8 space-y-4" aria-label="Your recurring tasks">
      {error ? <p role="alert" className="border border-destructive/40 p-3 text-sm text-destructive">{error}</p> : null}
      {tasks.length === 0 ? (
        <div className="grid min-h-80 place-items-center border border-border bg-card p-8 text-center">
          <div className="max-w-md">
            <p className="font-mono text-[10px] tracking-[0.2em] text-primary uppercase">A clear page</p>
            <h2 className="mt-3 font-serif text-3xl">Nothing is scheduled yet.</h2>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              Create a monthly reminder on a Bikram Sambat day. Days that do not occur in a shorter month are skipped.
            </p>
            <Link href="/dashboard/tasks/new" className="mt-6 inline-flex items-center gap-2 border border-primary/40 px-4 py-2 text-sm hover:bg-primary/10">
              Create your first task <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          </div>
        </div>
      ) : (
        tasks.map((task) => (
          <article key={task._id} className="border border-border bg-card">
            {editingId === task._id ? (
              <TaskEditor
                title={task.title}
                bsDay={task.bsDay}
                onCancel={() => setEditingId(null)}
                onSave={async (title, bsDay) => {
                  await updateTask({ taskId: task._id, title, bsDay });
                  setEditingId(null);
                }}
              />
            ) : (
              <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-start sm:justify-between sm:p-6">
                <div>
                  <p className="font-mono text-[10px] tracking-[0.18em] text-primary uppercase">Monthly · BS day {task.bsDay}</p>
                  <h2 className="mt-2 font-serif text-2xl">{task.title}</h2>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {upcomingDates(task.bsDay, today).map(({ bs, gregorian }) => {
                      const key = bsDateKey(bs);
                      const completed = completionKeys.has(`${task._id}:${key}`);
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={async () => {
                            setError("");
                            try {
                              await toggleCompletion({ taskId: task._id, bsDate: key });
                            } catch {
                              setError("The occurrence could not be updated. Please try again.");
                            }
                          }}
                          aria-pressed={completed}
                          className={`border px-3 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-ring ${completed ? "border-primary/40 bg-primary/10 text-muted-foreground" : "border-border hover:border-primary/50"}`}
                        >
                          <span className="block font-mono text-[10px] uppercase">{MONTHS[bs.month - 1]} {bs.day}</span>
                          <span className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                            {completed ? <><Check aria-hidden="true" className="size-3" /> Complete</> : gregorian}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="flex shrink-0 gap-2">
                  <Button variant="outline" size="icon" aria-label={`Edit ${task.title}`} onClick={() => setEditingId(task._id)}>
                    <Pencil aria-hidden="true" />
                  </Button>
                  <Button variant="outline" size="icon" aria-label={`Delete ${task.title}`} onClick={() => void handleDelete(task._id)}>
                    <Trash2 aria-hidden="true" />
                  </Button>
                </div>
              </div>
            )}
          </article>
        ))
      )}
    </section>
  );
}

function TaskEditor({
  title: initialTitle,
  bsDay: initialDay,
  onCancel,
  onSave,
}: {
  title: string;
  bsDay: number;
  onCancel: () => void;
  onSave: (title: string, bsDay: number) => Promise<void>;
}) {
  const [title, setTitle] = useState(initialTitle);
  const [bsDay, setBsDay] = useState(String(initialDay));
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  return (
    <form
      className="grid gap-4 p-5 sm:grid-cols-[1fr_10rem_auto]"
      onSubmit={async (event) => {
        event.preventDefault();
        setPending(true);
        setError("");
        try {
          await onSave(title, Number(bsDay));
        } catch {
          setError("Changes could not be saved.");
          setPending(false);
        }
      }}
    >
      <label className="space-y-2 text-sm">
        Task name
        <input required maxLength={120} value={title} onChange={(event) => setTitle(event.target.value)} className="h-10 w-full border border-input bg-background px-3" />
      </label>
      <label className="space-y-2 text-sm">
        Repeat on BS day
        <input required type="number" min={1} max={32} value={bsDay} onChange={(event) => setBsDay(event.target.value)} className="h-10 w-full border border-input bg-background px-3" />
      </label>
      <div className="flex items-end gap-2">
        <Button type="submit" disabled={pending}>{pending ? "Saving…" : "Save"}</Button>
        <Button type="button" variant="ghost" onClick={onCancel}><X aria-hidden="true" className="size-4" /> Cancel</Button>
      </div>
      {error ? <p role="alert" className="text-sm text-destructive sm:col-span-3">{error}</p> : null}
    </form>
  );
}
