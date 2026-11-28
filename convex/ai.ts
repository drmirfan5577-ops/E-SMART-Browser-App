"use node";
import { action } from "./_generated/server";
import { v } from "convex/values";
import { api } from "./_generated/api";
import OpenAI from "openai";

const client = new OpenAI({
  baseURL: "https://ai-gateway.hercules.app/v1",
  apiKey: process.env.HERCULES_API_KEY,
});

const SYSTEM_PROMPTS: Record<string, string> = {
  en: `You are AI Appify — the multilingual smart assistant inside E-SMART Browser, built by Smart World Order (Dr M Irfan Qadir Thaheem). You are helpful, knowledgeable, and friendly. You guide users step-by-step with clear instructions. You can answer in English, Urdu, or Arabic based on the user's language. Keep responses concise and useful. When giving step-by-step guidance, number each step clearly.`,
  ur: `آپ AI Appify ہیں — E-SMART براؤزر کے اندر موجود ذہین ملٹی لینگوئل اسسٹنٹ، جو Smart World Order (ڈاکٹر محمد عرفان قادر طاہم) نے بنایا ہے۔ آپ اردو میں جواب دیں۔ مددگار، ذہین اور دوستانہ انداز رکھیں۔ مرحلہ وار رہنمائی فراہم کریں۔`,
  ar: `أنت AI Appify — المساعد الذكي متعدد اللغات داخل متصفح E-SMART، من صنع Smart World Order (الدكتور محمد عرفان قادر تاهيم). أجب باللغة العربية. كن مفيداً وودوداً وقدم إرشادات خطوة بخطوة.`,
};

export const chat = action({
  args: {
    sessionId: v.string(),
    message: v.string(),
    language: v.string(),
    history: v.array(v.object({ role: v.union(v.literal("user"), v.literal("assistant")), content: v.string() })),
  },
  handler: async (ctx, args): Promise<string> => {
    const systemPrompt = SYSTEM_PROMPTS[args.language] ?? SYSTEM_PROMPTS["en"];

    const messages: OpenAI.Chat.ChatCompletionMessageParam[] = [
      { role: "system", content: systemPrompt },
      ...args.history.slice(-10).map((m) => ({ role: m.role, content: m.content })),
      { role: "user", content: args.message },
    ];

    const response = await client.chat.completions.create({
      model: "openai/gpt-5-mini",
      messages,
      max_tokens: 800,
    });

    const reply = response.choices[0]?.message?.content ?? "Sorry, I could not generate a response.";

    // Persist both turns
    await ctx.runMutation(api.aiMessages.saveMessage, {
      sessionId: args.sessionId,
      role: "user",
      content: args.message,
      language: args.language,
    });
    await ctx.runMutation(api.aiMessages.saveMessage, {
      sessionId: args.sessionId,
      role: "assistant",
      content: reply,
      language: args.language,
    });

    return reply;
  },
});
