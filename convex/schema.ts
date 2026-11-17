import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  tasks: defineTable({
    ownerId: v.string(),
    title: v.string(),
    description: v.optional(v.string()),
    bsDay: v.number(),
    startDate: v.optional(v.string()),
    endDate: v.optional(v.string()),
    frequency: v.optional(
      v.union(
        v.literal("once"),
        v.literal("weekly"),
        v.literal("monthly"),
        v.literal("yearly"),
      ),
    ),
    priority: v.optional(v.union(v.literal("normal"), v.literal("high"))),
    reminderMinutes: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_owner", ["ownerId"]),
  taskCompletions: defineTable({
    ownerId: v.string(),
    taskId: v.id("tasks"),
    bsDate: v.string(),
    completedAt: v.number(),
  })
    .index("by_owner", ["ownerId"])
    .index("by_task", ["taskId"])
    .index("by_owner_task_date", ["ownerId", "taskId", "bsDate"]),
});
