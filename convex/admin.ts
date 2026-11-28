import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

const SESSION_TTL_MS = 4 * 60 * 60 * 1000; // 4 hours

// ── Auth ─────────────────────────────────────────────────────────────────────

export const login = mutation({
  args: { password: v.string() },
  handler: async (ctx, args) => {
    // Password lives in the ADMIN_PASSWORD secret so it never appears in source code.
    // Fail closed if the secret is missing.
    const adminPassword = process.env.ADMIN_PASSWORD;
    if (!adminPassword || args.password !== adminPassword) {
      await ctx.db.insert("adminLogs", {
        type: "warning",
        message: "Failed admin login attempt",
        details: "Wrong password",
      });
      return { success: false, token: null };
    }

    const token = crypto.randomUUID();
    const now = Date.now();
    await ctx.db.insert("adminSessions", {
      token,
      createdAt: now,
      expiresAt: now + SESSION_TTL_MS,
      twoFaEnabled: false,
      twoFaVerified: false,
    });

    await ctx.db.insert("adminLogs", {
      type: "login",
      message: "Admin logged in",
    });

    return { success: true, token };
  },
});

export const logout = mutation({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    const session = await ctx.db
      .query("adminSessions")
      .withIndex("by_token", (q) => q.eq("token", args.token))
      .unique();
    if (session) await ctx.db.delete(session._id);
    await ctx.db.insert("adminLogs", { type: "logout", message: "Admin logged out" });
  },
});

export const validateSession = query({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    const session = await ctx.db
      .query("adminSessions")
      .withIndex("by_token", (q) => q.eq("token", args.token))
      .unique();
    if (!session) return false;
    if (Date.now() > session.expiresAt) return false;
    return true;
  },
});

// ── Logs ─────────────────────────────────────────────────────────────────────

export const getLogs = query({
  args: {},
  handler: async (ctx) => {
    return await ctx.db
      .query("adminLogs")
      .order("desc")
      .take(100);
  },
});

export const addLog = mutation({
  args: {
    type: v.union(
      v.literal("login"), v.literal("logout"), v.literal("action"),
      v.literal("error"), v.literal("warning"), v.literal("info")
    ),
    message: v.string(),
    details: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await ctx.db.insert("adminLogs", args);
  },
});

export const clearLogs = mutation({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    const session = await ctx.db
      .query("adminSessions")
      .withIndex("by_token", (q) => q.eq("token", args.token))
      .unique();
    if (!session || Date.now() > session.expiresAt) return;

    const logs = await ctx.db.query("adminLogs").collect();
    await Promise.all(logs.map((l) => ctx.db.delete(l._id)));
    await ctx.db.insert("adminLogs", { type: "action", message: "Logs cleared by admin" });
  },
});

// ── Stats ─────────────────────────────────────────────────────────────────────

export const getStats = query({
  args: {},
  handler: async (ctx) => {
    const [users, aiMessages, logs] = await Promise.all([
      ctx.db.query("users").collect(),
      ctx.db.query("aiMessages").collect(),
      ctx.db.query("adminLogs").collect(),
    ]);
    return {
      totalUsers: users.length,
      totalAiMessages: aiMessages.length,
      totalLogs: logs.length,
    };
  },
});

// ── Settings ──────────────────────────────────────────────────────────────────

export const getSetting = query({
  args: { key: v.string() },
  handler: async (ctx, args) => {
    const s = await ctx.db
      .query("adminSettings")
      .withIndex("by_key", (q) => q.eq("key", args.key))
      .unique();
    return s?.value ?? null;
  },
});

export const setSetting = mutation({
  args: { token: v.string(), key: v.string(), value: v.string() },
  handler: async (ctx, args) => {
    const session = await ctx.db
      .query("adminSessions")
      .withIndex("by_token", (q) => q.eq("token", args.token))
      .unique();
    if (!session || Date.now() > session.expiresAt) return;

    const existing = await ctx.db
      .query("adminSettings")
      .withIndex("by_key", (q) => q.eq("key", args.key))
      .unique();
    if (existing) {
      await ctx.db.patch(existing._id, { value: args.value });
    } else {
      await ctx.db.insert("adminSettings", { key: args.key, value: args.value });
    }
  },
});
