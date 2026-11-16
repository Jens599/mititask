import { ConvexError, v } from "convex/values";
import type { GenericCtx } from "@convex-dev/better-auth";
import { authComponent } from "./auth";
import type { DataModel } from "./_generated/dataModel";
import { mutation, query } from "./_generated/server";

async function requireUser(ctx: GenericCtx<DataModel>) {
  const user = await authComponent.getAuthUser(ctx);
  if (!user) throw new ConvexError("You must be signed in to manage tasks.");
  return user;
}

function validateTask(title: string, bsDay: number) {
  const cleanTitle = title.trim();
  if (!cleanTitle || cleanTitle.length > 120) {
    throw new ConvexError("Task names must be between 1 and 120 characters.");
  }
  if (!Number.isInteger(bsDay) || bsDay < 1 || bsDay > 32) {
    throw new ConvexError("Choose a valid Bikram Sambat day from 1 to 32.");
  }
  return cleanTitle;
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
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx);
    return await ctx.db
      .query("taskCompletions")
      .withIndex("by_owner", (q) => q.eq("ownerId", user._id))
      .collect();
  },
});

export const create = mutation({
  args: { title: v.string(), bsDay: v.number() },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const title = validateTask(args.title, args.bsDay);
    const now = Date.now();
    return await ctx.db.insert("tasks", {
      ownerId: user._id,
      title,
      bsDay: args.bsDay,
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const update = mutation({
  args: { taskId: v.id("tasks"), title: v.string(), bsDay: v.number() },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const task = await ctx.db.get(args.taskId);
    if (!task || task.ownerId !== user._id) {
      throw new ConvexError("Task not found.");
    }
    await ctx.db.patch(args.taskId, {
      title: validateTask(args.title, args.bsDay),
      bsDay: args.bsDay,
      updatedAt: Date.now(),
    });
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
    await ctx.db.delete(args.taskId);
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
    if (!/^\d{4}-\d{2}-\d{2}$/.test(args.bsDate)) {
      throw new ConvexError("Choose a valid occurrence date.");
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
