import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import { ConvexError } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel.d.ts";

// ── Upload URL ─────────────────────────────────────────────────────────────
export const generateUploadUrl = mutation({
  args: {},
  handler: async (ctx): Promise<string> => {
    return await ctx.storage.generateUploadUrl();
  },
});

// ── Save after upload ──────────────────────────────────────────────────────
export const saveMedia = mutation({
  args: {
    storageId: v.id("_storage"),
    title: v.string(),
    artist: v.optional(v.string()),
    album: v.optional(v.string()),
    mediaType: v.union(v.literal("audio"), v.literal("video")),
    format: v.string(),
    duration: v.optional(v.number()),
    fileSize: v.optional(v.number()),
    coverEmoji: v.optional(v.string()),
    color: v.optional(v.string()),
  },
  handler: async (ctx, args): Promise<Id<"mediaFiles">> => {
    const count = await ctx.db.query("mediaFiles").collect();
    return await ctx.db.insert("mediaFiles", {
      ...args,
      playCount: 0,
      isFavorite: false,
      sortOrder: count.length,
    });
  },
});

// ── List with URLs ─────────────────────────────────────────────────────────
type MediaWithUrl = Doc<"mediaFiles"> & { url: string | null };

export const list = query({
  args: { mediaType: v.optional(v.union(v.literal("audio"), v.literal("video"))) },
  handler: async (ctx, { mediaType }): Promise<MediaWithUrl[]> => {
    let q = ctx.db.query("mediaFiles");
    const all = await q.collect();
    const filtered = mediaType ? all.filter((m) => m.mediaType === mediaType) : all;
    const sorted = filtered.sort((a, b) => a.sortOrder - b.sortOrder);
    return await Promise.all(
      sorted.map(async (m) => ({
        ...m,
        url: await ctx.storage.getUrl(m.storageId),
      }))
    );
  },
});

// ── Update ─────────────────────────────────────────────────────────────────
export const update = mutation({
  args: {
    id: v.id("mediaFiles"),
    title: v.optional(v.string()),
    artist: v.optional(v.string()),
    album: v.optional(v.string()),
    coverEmoji: v.optional(v.string()),
    color: v.optional(v.string()),
    isFavorite: v.optional(v.boolean()),
  },
  handler: async (ctx, { id, ...rest }): Promise<null> => {
    const patch: Record<string, unknown> = {};
    for (const [k, val] of Object.entries(rest)) {
      if (val !== undefined) patch[k] = val;
    }
    await ctx.db.patch(id, patch);
    return null;
  },
});

export const incrementPlay = mutation({
  args: { id: v.id("mediaFiles") },
  handler: async (ctx, { id }): Promise<null> => {
    const m = await ctx.db.get(id);
    if (!m) return null;
    await ctx.db.patch(id, { playCount: m.playCount + 1 });
    return null;
  },
});

export const remove = mutation({
  args: { id: v.id("mediaFiles") },
  handler: async (ctx, { id }): Promise<null> => {
    const m = await ctx.db.get(id);
    if (!m) throw new ConvexError({ message: "Not found", code: "NOT_FOUND" });
    await ctx.storage.delete(m.storageId);
    await ctx.db.delete(id);
    return null;
  },
});

// ── Playlists ──────────────────────────────────────────────────────────────
export const listPlaylists = query({
  args: {},
  handler: async (ctx): Promise<Doc<"playlists">[]> => {
    return await ctx.db.query("playlists").collect();
  },
});

export const createPlaylist = mutation({
  args: {
    name: v.string(),
    description: v.optional(v.string()),
    emoji: v.optional(v.string()),
    color: v.optional(v.string()),
    trackIds: v.array(v.id("mediaFiles")),
  },
  handler: async (ctx, args): Promise<Id<"playlists">> => {
    return await ctx.db.insert("playlists", args);
  },
});

export const updatePlaylist = mutation({
  args: {
    id: v.id("playlists"),
    name: v.optional(v.string()),
    trackIds: v.optional(v.array(v.id("mediaFiles"))),
    emoji: v.optional(v.string()),
  },
  handler: async (ctx, { id, ...rest }): Promise<null> => {
    const patch: Record<string, unknown> = {};
    for (const [k, val] of Object.entries(rest)) {
      if (val !== undefined) patch[k] = val;
    }
    await ctx.db.patch(id, patch);
    return null;
  },
});

export const removePlaylist = mutation({
  args: { id: v.id("playlists") },
  handler: async (ctx, { id }): Promise<null> => {
    await ctx.db.delete(id);
    return null;
  },
});
