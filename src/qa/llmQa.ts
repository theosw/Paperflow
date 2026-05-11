import fs from "node:fs/promises";

export async function runLlmQa(sourceScreenshot: string, convertedScreenshot: string, metadata: unknown): Promise<string | null> {
  if (!process.env.OPENAI_API_KEY) return null;
  const { default: OpenAI } = await import("openai");
  const client = new OpenAI();
  const [source, converted] = await Promise.all([
    fs.readFile(sourceScreenshot, "base64"),
    fs.readFile(convertedScreenshot, "base64")
  ]);
  const response = await client.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [{
      role: "user",
      content: [
        { type: "text", text: `Compare these two renderings of the same academic paper section. Identify missing equations, missing figures, broken math, strange spacing, missing headings, or content loss. Do not judge typography unless it affects readability.\n\nMetadata:\n${JSON.stringify(metadata, null, 2)}` },
        { type: "image_url", image_url: { url: `data:image/png;base64,${source}` } },
        { type: "image_url", image_url: { url: `data:image/png;base64,${converted}` } }
      ]
    }]
  });
  return response.choices[0]?.message.content ?? null;
}
