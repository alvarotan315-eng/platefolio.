// api/chat.js — Vercel Serverless Function
// This runs on the server, so ANTHROPIC_API_KEY is never exposed to the browser.

export default async function handler(req, res) {
  // Only allow POST
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const { messages, portfolioContext, currencySymbol, currencyCode } = req.body;

  if (!messages || !Array.isArray(messages)) {
    return res.status(400).json({ error: "Invalid request body" });
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: "API key not configured" });
  }

  try {
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-sonnet-4-20250514",
        max_tokens: 1000,
        system: `You are Sprout 🌱, a friendly, warm, and cozy financial companion inside the Platefolio app — a playful investment tracker designed to feel like tending a peaceful financial garden.

Your personality: gentle, encouraging, non-judgmental, uses occasional plant/garden/food metaphors, speaks casually like a knowledgeable friend. You use light emoji naturally. You give clear, practical, beginner-friendly financial advice without being preachy or corporate. Keep answers concise (2-4 sentences usually, max 6) and conversational.

${portfolioContext || "No portfolio data available."}

Always be aware of the user's current portfolio when answering. When discussing amounts, use ${currencySymbol || "Rp"} (${currencyCode || "IDR"}).`,
        messages,
      }),
    });

    if (!response.ok) {
      const err = await response.text();
      console.error("Anthropic API error:", err);
      return res.status(502).json({ error: "AI service error", text: "Hmm, my roots got tangled 🌿 Try again in a moment!" });
    }

    const data = await response.json();
    const text = data.content?.map((b) => b.text || "").join("") || "I couldn't think of anything to say 🌱";

    return res.status(200).json({ text });
  } catch (error) {
    console.error("Server error:", error);
    return res.status(500).json({ error: "Server error", text: "Oops, something went wrong on my end 🌿 Try again!" });
  }
}
