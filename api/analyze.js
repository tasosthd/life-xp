import OpenAI from "openai";

const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
const allowedCategories = ["career", "money", "health", "skills", "social", "discipline"];

export default async function handler(request, response) {
  if (request.method !== "POST") {
    response.setHeader("Allow", "POST");
    return response.status(405).json({ error: "Method not allowed" });
  }

  if (!process.env.OPENAI_API_KEY) {
    return response.status(503).json({ error: "OPENAI_API_KEY is not configured" });
  }

  const text = typeof request.body?.text === "string" ? request.body.text.trim() : "";
  if (text.length < 5 || text.length > 1000) {
    return response.status(400).json({ error: "Entry must contain 5–1000 characters" });
  }

  try {
    const result = await client.responses.create({
      model: process.env.OPENAI_MODEL || "gpt-5",
      instructions: [
        "You score real-life progress for a productivity RPG.",
        "Extract only actions the user clearly says they completed.",
        "Do not award XP for vague intentions, fantasies, or repeated wording.",
        "Use 10–100 XP per action. Normal routine actions: 15–30. Focused effort: 35–60. Major difficult completion: 65–100.",
        "Keep titles concise, factual, and non-judgmental.",
        `Categories must be one of: ${allowedCategories.join(", ")}.`,
        "Return no more than six activities."
      ].join(" "),
      input: text,
      text: {
        format: {
          type: "json_schema",
          name: "life_xp_analysis",
          strict: true,
          schema: {
            type: "object",
            additionalProperties: false,
            properties: {
              activities: {
                type: "array",
                minItems: 1,
                maxItems: 6,
                items: {
                  type: "object",
                  additionalProperties: false,
                  properties: {
                    title: { type: "string", minLength: 3, maxLength: 90 },
                    category: { type: "string", enum: allowedCategories },
                    xp: { type: "integer", minimum: 10, maximum: 100 },
                    reason: { type: "string", minLength: 3, maxLength: 140 }
                  },
                  required: ["title", "category", "xp", "reason"]
                }
              },
              summary: { type: "string", minLength: 3, maxLength: 180 }
            },
            required: ["activities", "summary"]
          }
        }
      }
    });

    const parsed = JSON.parse(result.output_text);
    return response.status(200).json(parsed);
  } catch (error) {
    console.error("OpenAI analysis failed", error);
    return response.status(500).json({ error: "AI analysis failed" });
  }
}
