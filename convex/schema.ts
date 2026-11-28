import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  users: defineTable({
    tokenIdentifier: v.string(),
    name: v.optional(v.string()),
    email: v.optional(v.string()),
  }).index("by_token", ["tokenIdentifier"]),

  aiMessages: defineTable({
    sessionId: v.string(),
    role: v.union(v.literal("user"), v.literal("assistant")),
    content: v.string(),
    language: v.string(),
  }).index("by_session", ["sessionId"]),

  adminSessions: defineTable({
    token: v.string(),
    createdAt: v.number(),
    expiresAt: v.number(),
    twoFaEnabled: v.boolean(),
    twoFaVerified: v.boolean(),
  }).index("by_token", ["token"]),

  adminLogs: defineTable({
    type: v.union(
      v.literal("login"),
      v.literal("logout"),
      v.literal("action"),
      v.literal("error"),
      v.literal("warning"),
      v.literal("info")
    ),
    message: v.string(),
    details: v.optional(v.string()),
  }),

  adminSettings: defineTable({
    key: v.string(),
    value: v.string(),
  }).index("by_key", ["key"]),

  accounts: defineTable({
    label: v.string(),
    type: v.union(
      v.literal("email"),
      v.literal("social"),
      v.literal("streaming"),
      v.literal("shopping"),
      v.literal("news"),
      v.literal("education"),
      v.literal("finance"),
      v.literal("other")
    ),
    username: v.optional(v.string()),
    email: v.optional(v.string()),
    website: v.optional(v.string()),
    notes: v.optional(v.string()),
    avatar: v.optional(v.string()),
    color: v.optional(v.string()),
    isPinned: v.boolean(),
    isActive: v.boolean(),
    sortOrder: v.number(),
  }).index("by_sort", ["sortOrder"]),

  prompts: defineTable({
    title: v.string(),
    content: v.string(),
    category: v.union(
      v.literal("writing"),
      v.literal("coding"),
      v.literal("creative"),
      v.literal("business"),
      v.literal("research"),
      v.literal("education"),
      v.literal("image"),
      v.literal("other")
    ),
    tags: v.array(v.string()),
    emoji: v.optional(v.string()),
    color: v.optional(v.string()),
    isFavorite: v.boolean(),
    usageCount: v.number(),
    language: v.optional(v.string()),
  }).index("by_category", ["category"])
    .index("by_favorite", ["isFavorite"]),

  drafts: defineTable({
    title: v.string(),
    content: v.string(),
    category: v.union(
      v.literal("document"),
      v.literal("note"),
      v.literal("code"),
      v.literal("email"),
      v.literal("idea"),
      v.literal("research"),
      v.literal("project"),
      v.literal("other")
    ),
    tags: v.array(v.string()),
    emoji: v.optional(v.string()),
    color: v.optional(v.string()),
    status: v.union(
      v.literal("draft"),
      v.literal("in_progress"),
      v.literal("review"),
      v.literal("complete"),
      v.literal("archived")
    ),
    isPinned: v.boolean(),
    wordCount: v.number(),
    updatedAt: v.string(),
    language: v.optional(v.string()),
  }).index("by_status", ["status"])
    .index("by_updated", ["updatedAt"]),

  mediaFiles: defineTable({
    storageId: v.id("_storage"),
    title: v.string(),
    artist: v.optional(v.string()),
    album: v.optional(v.string()),
    mediaType: v.union(v.literal("audio"), v.literal("video")),
    format: v.string(),        // e.g. "mp3", "mp4", "wav"
    duration: v.optional(v.number()),  // seconds
    fileSize: v.optional(v.number()),  // bytes
    coverEmoji: v.optional(v.string()),
    color: v.optional(v.string()),
    playCount: v.number(),
    isFavorite: v.boolean(),
    sortOrder: v.number(),
  }).index("by_type", ["mediaType"])
    .index("by_favorite", ["isFavorite"]),

  playlists: defineTable({
    name: v.string(),
    description: v.optional(v.string()),
    emoji: v.optional(v.string()),
    color: v.optional(v.string()),
    trackIds: v.array(v.id("mediaFiles")),
  }),
});
