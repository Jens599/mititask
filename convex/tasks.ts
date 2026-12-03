import { ConvexError, v } from "convex/values";
import DateConverter from "@remotemerge/nepali-date-converter";
import type { GenericCtx } from "@convex-dev/better-auth";
import { authComponent } from "./auth";
import type { DataModel } from "./_generated/dataModel";
import { mutation, query } from "./_generated/server";

type Frequency = "once" | "weekly" | "monthly" | "yearly";
type DateSystem = "bs" | "ad";
type Priority = "normal" | "high";
type BsDate = { year: number; month: number; day: number };

async function requireUser(ctx: GenericCtx<DataModel>) {
  const user = await authComponent.getAuthUser(ctx);
  if (!user) throw new ConvexError("You must be signed in to manage tasks.");
  return user;
}

function dateKey(date: BsDate) {
  return `${date.year}-${String(date.month).padStart(2, "0")}-${String(date.day).padStart(2, "0")}`;
}

function parseBsDate(value: string): BsDate {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) throw new ConvexError("Choose a valid Bikram Sambat date.");
  const date = {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
  };
  try {
    const ad = new DateConverter(dateKey(date)).toAd();
    const roundTrip = new DateConverter(
      `${ad.year}-${String(ad.month).padStart(2, "0")}-${String(ad.date).padStart(2, "0")}`,
    ).toBs();
    if (
      roundTrip.year !== date.year ||
      roundTrip.month !== date.month ||
      roundTrip.date !== date.day
    ) {
      throw new Error("Date does not round-trip.");
    }
  } catch {
    throw new ConvexError("That Bikram Sambat date is not valid.");
  }
  return date;
}

function parseAdDate(value: string): BsDate {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) throw new ConvexError("Choose a valid Gregorian date.");
  const date = { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
  const checked = new Date(Date.UTC(date.year, date.month - 1, date.day));
  if (checked.getUTCFullYear() !== date.year || checked.getUTCMonth() + 1 !== date.month || checked.getUTCDate() !== date.day) {
    throw new ConvexError("That Gregorian date is not valid.");
  }
  try {
    new DateConverter(dateKey(date)).toBs();
  } catch {
    throw new ConvexError("That Gregorian date is outside the supported calendar range.");
  }
  return date;
}

function parseDate(value: string, dateSystem: DateSystem) {
  return dateSystem === "ad" ? parseAdDate(value) : parseBsDate(value);
}

function compareSystemDates(left: BsDate, right: BsDate, dateSystem: DateSystem) {
  if (dateSystem === "bs") return compareDates(left, right);
  return Date.UTC(left.year, left.month - 1, left.day) - Date.UTC(right.year, right.month - 1, right.day);
}

function toAdDate(date: BsDate, dateSystem: DateSystem): BsDate {
  if (dateSystem === "ad") return date;
  const converted = new DateConverter(dateKey(date)).toAd();
  return { year: converted.year, month: converted.month, day: converted.date };
}

function compareDates(left: BsDate, right: BsDate) {
  return left.year - right.year || left.month - right.month || left.day - right.day;
}

function isOccurrence(
  task: {
    bsDay: number;
    startDate?: string;
    endDate?: string;
    frequency?: Frequency;
    dateSystem?: DateSystem;
  },
  occurrence: BsDate,
) {
  const frequency = task.frequency ?? "monthly";
  const dateSystem = task.dateSystem ?? "bs";
  const convertedOccurrence = dateSystem === "ad" ? new DateConverter(dateKey(occurrence)).toAd() : null;
  const occurrenceInSystem = convertedOccurrence
    ? { year: convertedOccurrence.year, month: convertedOccurrence.month, day: convertedOccurrence.date }
    : occurrence;
  const start = task.startDate ? parseDate(task.startDate, dateSystem) : null;
  const end = task.endDate ? parseDate(task.endDate, dateSystem) : null;
  if (start && compareSystemDates(occurrenceInSystem, start, dateSystem) < 0) return false;
  if (end && compareSystemDates(occurrenceInSystem, end, dateSystem) > 0) return false;

  if (frequency === "once") {
    return Boolean(start && compareSystemDates(occurrenceInSystem, start, dateSystem) === 0);
  }
  if (frequency === "monthly") {
    return occurrenceInSystem.day === (start?.day ?? task.bsDay);
  }
  if (!start) return false;
  if (frequency === "yearly") {
    return occurrenceInSystem.month === start.month && occurrenceInSystem.day === start.day;
  }

  const startAd = toAdDate(start, dateSystem);
  const occurrenceAd = new DateConverter(dateKey(occurrence)).toAd();
  const startMs = Date.UTC(startAd.year, startAd.month - 1, startAd.day);
  const occurrenceMs = Date.UTC(
    occurrenceAd.year,
    occurrenceAd.month - 1,
    occurrenceAd.date,
  );
  const days = (occurrenceMs - startMs) / 86_400_000;
  return days >= 0 && days % 7 === 0;
}

function addBsMonths(date: BsDate, months: number) {
  const monthIndex = date.year * 12 + date.month - 1 + months;
  const year = Math.floor(monthIndex / 12);
  const month = ((monthIndex % 12) + 12) % 12 + 1;
  let lastDay = 0;
  for (let day = 1; day <= 32; day += 1) {
    try {
      new DateConverter(dateKey({ year, month, day })).toAd();
      lastDay = day;
    } catch {
      break;
    }
  }
  if (!lastDay) throw new ConvexError("Could not extend through that BS month.");
  return { year, month, day: Math.min(date.day, lastDay) };
}

function addAdMonths(date: BsDate, months: number) {
  const target = new Date(Date.UTC(date.year, date.month - 1 + months, 1));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  return {
    year: target.getUTCFullYear(),
    month: target.getUTCMonth() + 1,
    day: Math.min(date.day, lastDay),
  };
}

function validateTask(
  title: string,
  description: string | undefined,
  startDate: string,
  frequency: Frequency,
  endDate: string | undefined,
  dateSystem: DateSystem,
  priority: Priority,
  reminderMinutes: number | undefined,
) {
  const cleanTitle = title.trim();
  if (!cleanTitle || cleanTitle.length > 120) {
    throw new ConvexError("Task names must be between 1 and 120 characters.");
  }
  const start = parseDate(startDate, dateSystem);
  if (endDate) {
    const end = parseDate(endDate, dateSystem);
    if (compareSystemDates(end, start, dateSystem) < 0) {
      throw new ConvexError("The repeat-until date must be on or after the start date.");
    }
  }
  if (frequency === "once" && endDate) {
    throw new ConvexError("One-time tasks do not need an end date.");
  }
  if (priority !== "normal" && priority !== "high") {
    throw new ConvexError("Choose a valid task priority.");
  }
  const cleanDescription = description?.trim();
  if (cleanDescription && cleanDescription.length > 1000) {
    throw new ConvexError("Task descriptions must be 1,000 characters or fewer.");
  }
  if (
    reminderMinutes !== undefined &&
    ![-1, 0, 10, 30, 60, 1440].includes(reminderMinutes)
  ) {
    throw new ConvexError("Choose a valid reminder setting.");
  }
  return { title: cleanTitle, description: cleanDescription || undefined, start, endDate };
}

export const list = query({
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx);
    return await ctx.db
      .query("tasks")
      .withIndex("by_owner", (q) => q.eq("ownerId", user._id))
      .order("desc")
      .collect();
  },
});

export const listCompletions = query({
  args: { startDate: v.string(), endDate: v.string() },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    return await ctx.db
      .query("taskCompletions")
      .withIndex("by_owner_date", (q) =>
        q.eq("ownerId", user._id).gte("bsDate", args.startDate).lte("bsDate", args.endDate),
      )
      .collect();
  },
});

export const listCalendarCleanupJobs = query({
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx);
    return await ctx.db
      .query("calendarCleanupJobs")
      .withIndex("by_owner", (q) => q.eq("ownerId", user._id))
      .collect();
  },
});

export const getCalendarPreference = query({
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx);
    const preference = await ctx.db
      .query("calendarPreferences")
      .withIndex("by_owner", (q) => q.eq("ownerId", user._id))
      .first();
    return {
      targetCalendarId: preference?.targetCalendarId ?? "primary",
      dateSystem: preference?.dateSystem ?? "bs",
    };
  },
});

export const setCalendarPreference = mutation({
  args: {
    targetCalendarId: v.optional(v.string()),
    dateSystem: v.optional(v.union(v.literal("bs"), v.literal("ad"))),
  },
  handler: async (ctx, args) => {
    if (args.targetCalendarId === undefined && args.dateSystem === undefined) {
      throw new ConvexError("Choose a calendar preference to save.");
    }
    const user = await requireUser(ctx);
    const preference = await ctx.db
      .query("calendarPreferences")
      .withIndex("by_owner", (q) => q.eq("ownerId", user._id))
      .first();
    if (preference) {
      await ctx.db.patch(preference._id, {
        ...(args.targetCalendarId !== undefined ? { targetCalendarId: args.targetCalendarId } : {}),
        ...(args.dateSystem !== undefined ? { dateSystem: args.dateSystem } : {}),
        updatedAt: Date.now(),
      });
    } else {
      await ctx.db.insert("calendarPreferences", {
        ownerId: user._id,
        targetCalendarId: args.targetCalendarId ?? "primary",
        dateSystem: args.dateSystem ?? "bs",
        updatedAt: Date.now(),
      });
    }
  },
});

export const resolveCalendarCleanupJob = mutation({
  args: { jobId: v.id("calendarCleanupJobs") },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const job = await ctx.db.get(args.jobId);
    if (job?.ownerId === user._id) await ctx.db.delete(args.jobId);
  },
});

export const updateCalendarCleanupJob = mutation({
  args: { jobId: v.id("calendarCleanupJobs"), error: v.string() },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const job = await ctx.db.get(args.jobId);
    if (job?.ownerId !== user._id) {
      throw new ConvexError("Cleanup request not found.");
    }
    await ctx.db.patch(args.jobId, { lastError: args.error.slice(0, 300) });
  },
});

export const create = mutation({
  args: {
    title: v.string(),
    description: v.optional(v.string()),
    startDate: v.string(),
    frequency: v.union(
      v.literal("once"),
      v.literal("weekly"),
      v.literal("monthly"),
      v.literal("yearly"),
    ),
    endDate: v.optional(v.string()),
    dateSystem: v.optional(v.union(v.literal("bs"), v.literal("ad"))),
    priority: v.union(v.literal("normal"), v.literal("high")),
    reminderMinutes: v.optional(v.number()),
    calendarId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const validated = validateTask(
      args.title,
      args.description,
      args.startDate,
      args.frequency,
      args.endDate,
      args.dateSystem ?? "bs",
      args.priority,
      args.reminderMinutes,
    );
    const now = Date.now();
    return await ctx.db.insert("tasks", {
      ownerId: user._id,
      title: validated.title,
      description: validated.description,
      bsDay: validated.start.day,
      startDate: args.startDate,
      frequency: args.frequency,
      endDate: validated.endDate,
      dateSystem: args.dateSystem ?? "bs",
      priority: args.priority,
      reminderMinutes: args.reminderMinutes,
      calendarSyncStatus: "needs_sync",
      calendarId: args.calendarId ?? "primary",
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const update = mutation({
  args: {
    taskId: v.id("tasks"),
    title: v.string(),
    description: v.optional(v.string()),
    startDate: v.string(),
    frequency: v.union(
      v.literal("once"),
      v.literal("weekly"),
      v.literal("monthly"),
      v.literal("yearly"),
    ),
    endDate: v.optional(v.string()),
    dateSystem: v.optional(v.union(v.literal("bs"), v.literal("ad"))),
    priority: v.union(v.literal("normal"), v.literal("high")),
    reminderMinutes: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const task = await ctx.db.get(args.taskId);
    if (!task || task.ownerId !== user._id) {
      throw new ConvexError("Task not found.");
    }
    const validated = validateTask(
      args.title,
      args.description,
      args.startDate,
      args.frequency,
      args.endDate,
      args.dateSystem ?? task.dateSystem ?? "bs",
      args.priority,
      args.reminderMinutes,
    );
    await ctx.db.patch(args.taskId, {
      title: validated.title,
      description: validated.description,
      bsDay: validated.start.day,
      startDate: args.startDate,
      frequency: args.frequency,
      endDate: validated.endDate,
      dateSystem: args.dateSystem ?? task.dateSystem ?? "bs",
      priority: args.priority,
      reminderMinutes: args.reminderMinutes,
      calendarSyncStatus: "needs_sync",
      calendarSyncError: undefined,
      updatedAt: Date.now(),
    });
  },
});

export const setCalendarSyncStatus = mutation({
  args: {
    taskId: v.id("tasks"),
    status: v.union(
      v.literal("synced"),
      v.literal("not_connected"),
      v.literal("failed"),
    ),
    error: v.optional(v.string()),
    calendarId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const task = await ctx.db.get(args.taskId);
    if (!task || task.ownerId !== user._id) {
      throw new ConvexError("Task not found.");
    }
    await ctx.db.patch(args.taskId, {
      calendarSyncStatus: args.status,
      calendarSyncError: args.error?.slice(0, 300),
      ...(args.status === "synced" ||
      (args.status === "not_connected" && task.calendarSyncStatus === undefined)
        ? { calendarEverSynced: true }
        : {}),
      ...(args.status === "synced" && args.calendarId
        ? { calendarId: args.calendarId, calendarPendingId: undefined }
        : {}),
      ...(args.status === "failed" && args.calendarId
        ? { calendarPendingId: args.calendarId }
        : {}),
      updatedAt: Date.now(),
    });
  },
});

export const extend = mutation({
  args: {
    taskId: v.id("tasks"),
    months: v.union(v.literal(1), v.literal(3), v.literal(6), v.literal(12)),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const task = await ctx.db.get(args.taskId);
    if (!task || task.ownerId !== user._id) {
      throw new ConvexError("Task not found.");
    }
    if (!task.endDate || (task.frequency ?? "monthly") === "once") {
      throw new ConvexError("This task does not have a repeat-until date to extend.");
    }
    const dateSystem = task.dateSystem ?? "bs";
    const end = parseDate(task.endDate, dateSystem);
    const extended = dateSystem === "ad" ? addAdMonths(end, args.months) : addBsMonths(end, args.months);
    await ctx.db.patch(args.taskId, {
      endDate: dateKey(extended),
      calendarSyncStatus: "needs_sync",
      calendarSyncError: undefined,
      updatedAt: Date.now(),
    });
    return dateKey(extended);
  },
});

export const remove = mutation({
  args: { taskId: v.id("tasks") },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const task = await ctx.db.get(args.taskId);
    if (!task || task.ownerId !== user._id) {
      throw new ConvexError("Task not found.");
    }
    const completions = await ctx.db
      .query("taskCompletions")
      .withIndex("by_task", (q) => q.eq("taskId", args.taskId))
      .collect();
    await Promise.all(completions.map((completion) => ctx.db.delete(completion._id)));
    const cleanupJobId =
      task.calendarSyncStatus === "not_connected" && !task.calendarEverSynced
        ? null
        : await ctx.db.insert("calendarCleanupJobs", {
            ownerId: user._id,
            taskId: String(args.taskId),
            calendarIds: [...new Set([task.calendarId ?? "primary", task.calendarPendingId].filter((id): id is string => Boolean(id)))],
            createdAt: Date.now(),
          });
    await ctx.db.delete(args.taskId);
    return cleanupJobId;
  },
});

export const toggleCompletion = mutation({
  args: { taskId: v.id("tasks"), bsDate: v.string() },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const task = await ctx.db.get(args.taskId);
    if (!task || task.ownerId !== user._id) {
      throw new ConvexError("Task not found.");
    }
    const occurrence = parseBsDate(args.bsDate);
    if (!isOccurrence(task, occurrence)) {
      throw new ConvexError("That date is not an occurrence of this task.");
    }
    const existing = await ctx.db
      .query("taskCompletions")
      .withIndex("by_owner_task_date", (q) =>
        q.eq("ownerId", user._id).eq("taskId", args.taskId).eq("bsDate", args.bsDate),
      )
      .unique();
    if (existing) {
      await ctx.db.delete(existing._id);
      return false;
    }
    await ctx.db.insert("taskCompletions", {
      ownerId: user._id,
      taskId: args.taskId,
      bsDate: args.bsDate,
      completedAt: Date.now(),
    });
    return true;
  },
});
