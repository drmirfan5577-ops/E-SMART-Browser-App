import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import { ConvexError } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel.d.ts";

const statusValidator = v.union(
  v.literal("draft"),
  v.literal("in_progress"),
  v.literal("review"),
  v.literal("complete"),
  v.literal("archived")
);

const categoryValidator = v.union(
  v.literal("document"),
  v.literal("note"),
  v.literal("code"),
  v.literal("email"),
  v.literal("idea"),
  v.literal("research"),
  v.literal("project"),
  v.literal("other")
);

function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

// ── Queries ────────────────────────────────────────────────────────────────
export const list = query({
  args: {},
  handler: async (ctx): Promise<Doc<"drafts">[]> => {
    return await ctx.db
      .query("drafts")
      .withIndex("by_updated")
      .order("desc")
      .collect();
  },
});

export const getById = query({
  args: { id: v.id("drafts") },
  handler: async (ctx, { id }): Promise<Doc<"drafts"> | null> => {
    return await ctx.db.get(id);
  },
});

// ── Mutations ──────────────────────────────────────────────────────────────
export const create = mutation({
  args: {
    title: v.string(),
    content: v.string(),
    category: categoryValidator,
    tags: v.array(v.string()),
    emoji: v.optional(v.string()),
    color: v.optional(v.string()),
    status: statusValidator,
    language: v.optional(v.string()),
  },
  handler: async (ctx, args): Promise<Id<"drafts">> => {
    if (!args.title.trim()) throw new ConvexError({ message: "Title required", code: "BAD_REQUEST" });
    return await ctx.db.insert("drafts", {
      ...args,
      isPinned: false,
      wordCount: countWords(args.content),
      updatedAt: new Date().toISOString(),
    });
  },
});

export const update = mutation({
  args: {
    id: v.id("drafts"),
    title: v.optional(v.string()),
    content: v.optional(v.string()),
    category: v.optional(categoryValidator),
    tags: v.optional(v.array(v.string())),
    emoji: v.optional(v.string()),
    color: v.optional(v.string()),
    status: v.optional(statusValidator),
    isPinned: v.optional(v.boolean()),
    language: v.optional(v.string()),
  },
  handler: async (ctx, { id, content, ...rest }): Promise<null> => {
    const existing = await ctx.db.get(id);
    if (!existing) throw new ConvexError({ message: "Draft not found", code: "NOT_FOUND" });
    const patch: Record<string, unknown> = { updatedAt: new Date().toISOString() };
    if (content !== undefined) {
      patch.content = content;
      patch.wordCount = countWords(content);
    }
    for (const [k, val] of Object.entries(rest)) {
      if (val !== undefined) patch[k] = val;
    }
    await ctx.db.patch(id, patch);
    return null;
  },
});

export const remove = mutation({
  args: { id: v.id("drafts") },
  handler: async (ctx, { id }): Promise<null> => {
    await ctx.db.delete(id);
    return null;
  },
});

export const duplicate = mutation({
  args: { id: v.id("drafts") },
  handler: async (ctx, { id }): Promise<Id<"drafts">> => {
    const source = await ctx.db.get(id);
    if (!source) throw new ConvexError({ message: "Draft not found", code: "NOT_FOUND" });
    return await ctx.db.insert("drafts", {
      ...source,
      title: `${source.title} (copy)`,
      status: "draft",
      isPinned: false,
      updatedAt: new Date().toISOString(),
    });
  },
});
