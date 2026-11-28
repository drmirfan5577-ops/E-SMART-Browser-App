import { query, mutation, action } from "./_generated/server";
import { v } from "convex/values";
import { ConvexError } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel.d.ts";
import { api } from "./_generated/api.js";
import OpenAI from "openai";

// ── Queries ────────────────────────────────────────────────────────────────
export const list = query({
  args: {},
  handler: async (ctx): Promise<Doc<"prompts">[]> => {
    return await ctx.db.query("prompts").order("desc").collect();
  },
});

export const getById = query({
  args: { id: v.id("prompts") },
  handler: async (ctx, { id }): Promise<Doc<"prompts"> | null> => {
    return await ctx.db.get(id);
  },
});

// ── Mutations ──────────────────────────────────────────────────────────────
const categoryValidator = v.union(
  v.literal("writing"),
  v.literal("coding"),
  v.literal("creative"),
  v.literal("business"),
  v.literal("research"),
  v.literal("education"),
  v.literal("image"),
  v.literal("other")
);

export const create = mutation({
  args: {
    title: v.string(),
    content: v.string(),
    category: categoryValidator,
    tags: v.array(v.string()),
    emoji: v.optional(v.string()),
    color: v.optional(v.string()),
    language: v.optional(v.string()),
  },
  handler: async (ctx, args): Promise<Id<"prompts">> => {
    if (!args.title.trim()) throw new ConvexError({ message: "Title required", code: "BAD_REQUEST" });
    if (!args.content.trim()) throw new ConvexError({ message: "Content required", code: "BAD_REQUEST" });
    return await ctx.db.insert("prompts", {
      ...args,
      isFavorite: false,
      usageCount: 0,
    });
  },
});

export const update = mutation({
  args: {
    id: v.id("prompts"),
    title: v.optional(v.string()),
    content: v.optional(v.string()),
    category: v.optional(categoryValidator),
    tags: v.optional(v.array(v.string())),
    emoji: v.optional(v.string()),
    color: v.optional(v.string()),
    language: v.optional(v.string()),
    isFavorite: v.optional(v.boolean()),
  },
  handler: async (ctx, { id, ...rest }): Promise<null> => {
    const existing = await ctx.db.get(id);
    if (!existing) throw new ConvexError({ message: "Prompt not found", code: "NOT_FOUND" });
    const patch: Partial<typeof rest> = {};
    for (const [k, val] of Object.entries(rest)) {
      if (val !== undefined) (patch as Record<string, unknown>)[k] = val;
    }
    await ctx.db.patch(id, patch);
    return null;
  },
});

export const remove = mutation({
  args: { id: v.id("prompts") },
  handler: async (ctx, { id }): Promise<null> => {
    await ctx.db.delete(id);
    return null;
  },
});

export const incrementUsage = mutation({
  args: { id: v.id("prompts") },
  handler: async (ctx, { id }): Promise<null> => {
    const p = await ctx.db.get(id);
    if (!p) return null;
    await ctx.db.patch(id, { usageCount: p.usageCount + 1 });
    return null;
  },
});

// ── AI Generator Action ────────────────────────────────────────────────────
export const generatePrompt = action({
  args: {
    topic: v.string(),
    category: categoryValidator,
    language: v.optional(v.string()),
  },
  handler: async (_ctx, { topic, category, language }): Promise<{ title: string; content: string; tags: string[]; emoji: string }> => {
    const client = new OpenAI({
      baseURL: "https://ai-gateway.hercules.app/v1",
      apiKey: process.env.HERCULES_API_KEY,
    });

    const langNote = language === "ur" ? " (respond in Urdu)" : language === "ar" ? " (respond in Arabic)" : "";

    const sysPrompt = `You are an expert AI prompt engineer specializing in the "${category}" category. Generate a high-quality, detailed AI prompt based on the user's topic. Return ONLY valid JSON with these fields:
- title: short catchy title (max 50 chars)
- content: the full AI prompt (100-300 words, actionable and specific)
- tags: array of 3-5 relevant tags (lowercase, single words)
- emoji: one relevant emoji${langNote}

Respond ONLY with JSON, no markdown.`;

    const res = await client.chat.completions.create({
      model: "openai/gpt-5-mini",
      messages: [
        { role: "system", content: sysPrompt },
        { role: "user", content: `Topic: ${topic}\nCategory: ${category}` },
      ],
      temperature: 0.85,
    });

    const raw = res.choices[0]?.message?.content ?? "{}";
    try {
      const parsed = JSON.parse(raw) as { title: string; content: string; tags: string[]; emoji: string };
      return {
        title: parsed.title ?? topic,
        content: parsed.content ?? raw,
        tags: Array.isArray(parsed.tags) ? parsed.tags : [],
        emoji: parsed.emoji ?? "✨",
      };
    } catch {
      return { title: topic, content: raw, tags: [], emoji: "✨" };
    }
  },
});
