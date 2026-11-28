import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import { ConvexError } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel.d.ts";

const MAX_ACCOUNTS = 20;

export const list = query({
  args: {},
  handler: async (ctx): Promise<Doc<"accounts">[]> => {
    return await ctx.db
      .query("accounts")
      .withIndex("by_sort")
      .order("asc")
      .collect();
  },
});

export const create = mutation({
  args: {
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
  },
  handler: async (ctx, args): Promise<Id<"accounts">> => {
    const existing = await ctx.db.query("accounts").collect();
    if (existing.length >= MAX_ACCOUNTS) {
      throw new ConvexError({ message: "Maximum 20 accounts reached.", code: "BAD_REQUEST" });
    }
    const sortOrder = existing.length;
    return await ctx.db.insert("accounts", {
      ...args,
      isPinned: false,
      isActive: true,
      sortOrder,
    });
  },
});

export const update = mutation({
  args: {
    id: v.id("accounts"),
    label: v.optional(v.string()),
    type: v.optional(v.union(
      v.literal("email"),
      v.literal("social"),
      v.literal("streaming"),
      v.literal("shopping"),
      v.literal("news"),
      v.literal("education"),
      v.literal("finance"),
      v.literal("other")
    )),
    username: v.optional(v.string()),
    email: v.optional(v.string()),
    website: v.optional(v.string()),
    notes: v.optional(v.string()),
    avatar: v.optional(v.string()),
    color: v.optional(v.string()),
    isPinned: v.optional(v.boolean()),
    isActive: v.optional(v.boolean()),
  },
  handler: async (ctx, { id, ...rest }): Promise<null> => {
    const account = await ctx.db.get(id);
    if (!account) throw new ConvexError({ message: "Account not found", code: "NOT_FOUND" });
    // Filter out undefined values
    const patch: Partial<typeof rest> = {};
    for (const [k, val] of Object.entries(rest)) {
      if (val !== undefined) (patch as Record<string, unknown>)[k] = val;
    }
    await ctx.db.patch(id, patch);
    return null;
  },
});

export const remove = mutation({
  args: { id: v.id("accounts") },
  handler: async (ctx, { id }): Promise<null> => {
    await ctx.db.delete(id);
    return null;
  },
});

export const reorder = mutation({
  args: { ids: v.array(v.id("accounts")) },
  handler: async (ctx, { ids }): Promise<null> => {
    await Promise.all(
      ids.map((id, i) => ctx.db.patch(id, { sortOrder: i }))
    );
    return null;
  },
});
