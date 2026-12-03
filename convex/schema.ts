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
    dateSystem: v.optional(v.union(v.literal("bs"), v.literal("ad"))),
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
    calendarSyncStatus: v.optional(
      v.union(
        v.literal("needs_sync"),
        v.literal("synced"),
        v.literal("not_connected"),
        v.literal("failed"),
      ),
    ),
    calendarSyncError: v.optional(v.string()),
    calendarEverSynced: v.optional(v.boolean()),
    calendarId: v.optional(v.string()),
    calendarPendingId: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_owner", ["ownerId"]),
  // Keep completion history while its task exists so old calendar months remain
  // accurate. Task deletion removes all of that task's completion records.
  taskCompletions: defineTable({
    ownerId: v.string(),
    taskId: v.id("tasks"),
    bsDate: v.string(),
    completedAt: v.number(),
  })
    .index("by_owner", ["ownerId"])
    .index("by_task", ["taskId"])
    .index("by_owner_task_date", ["ownerId", "taskId", "bsDate"])
    .index("by_owner_date", ["ownerId", "bsDate"]),
  calendarCleanupJobs: defineTable({
    ownerId: v.string(),
    taskId: v.string(),
    calendarIds: v.optional(v.array(v.string())),
    createdAt: v.number(),
    lastError: v.optional(v.string()),
  }).index("by_owner", ["ownerId"]),
  calendarPreferences: defineTable({
    ownerId: v.string(),
    targetCalendarId: v.string(),
    dateSystem: v.optional(v.union(v.literal("bs"), v.literal("ad"))),
    updatedAt: v.number(),
  }).index("by_owner", ["ownerId"]),
});
