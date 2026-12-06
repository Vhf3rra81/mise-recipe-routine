import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

const request = z.object({
  prompt: z.string().trim().min(1).max(4000),
  language: z.enum(["pt-PT", "en", "es"]),
});

export const askKitchenAssistant = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => request.parse(input))
  .handler(async ({ data }) => {
    const { streamChatCompletion, GatewayError } = await import("@lovable.dev/ai-gateway");
    let text = "";
    let incomplete = false;
    try {
      const stream = await streamChatCompletion({
        model: "google/gemini-3-flash-preview",
        messages: [{ role: "system", content: `You are Mise, a professional kitchen assistant. Respond in ${data.language}.
Give concise, practical culinary advice. Ask for missing yield or servings rather than inventing quantities.
Never claim to have changed recipes, tasks, shopping or inventory; you have no tools or access to those records.
Highlight allergens and food safety uncertainty. Do not guarantee unsafe food is safe. Never request passwords or credentials.` }, { role: "user", content: data.prompt }],
      });
      for await (const event of stream) {
        const choice = event.choices[0];
        text += choice?.delta.content ?? "";
        if (choice?.finish_reason === "length") incomplete = true;
      }
      return { text, failed: incomplete || !text.trim() };
    } catch (error) {
      if (error instanceof GatewayError) console.error("Mise assistant", error.code, error.ids);
      return { text, failed: true };
    }
  });