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
    const { streamResponse, GatewayError } = await import("@lovable.dev/ai-gateway");
    let text = "";
    let incomplete = false;
    try {
      const stream = await streamResponse({
        model: "openai/gpt-6-astra",
        input: data.prompt,
        instructions: `You are Mise, a professional kitchen assistant. Respond in ${data.language}.
Give concise, practical culinary advice. Ask for missing yield or servings rather than inventing quantities.
Never claim to have changed recipes, tasks, shopping or inventory; you have no tools or access to those records.
Highlight allergens and food safety uncertainty. Do not guarantee unsafe food is safe. Never request passwords or credentials.`,
      });
      for await (const event of stream) {
        if (event.type === "response.output_text.delta" || event.type === "response.refusal.delta") text += event.delta;
        if (event.type === "response.incomplete") incomplete = true;
      }
      return { text, failed: incomplete || !text.trim() };
    } catch (error) {
      if (error instanceof GatewayError) console.error("Mise assistant", error.code, error.ids);
      return { text, failed: true };
    }
  });