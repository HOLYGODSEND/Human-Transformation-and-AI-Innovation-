import { npcs } from "./content.js";

export type AiReply = { text: string; source: "mock" | "openai"; offline: boolean };
type AiConfig = { provider: string; model: string; apiKey: string | undefined };

function mockReply(npcId: string, playerMessage: string): string {
  const normalized = playerMessage.trim().toLowerCase();
  if (npcId === "builder") {
    return normalized.includes("repair") || normalized.includes("fix")
      ? "Start by observing what is loose, damaged, and safe to touch. A careful diagnosis is part of the repair."
      : "What do you already know, and what could you inspect safely before choosing a tool?";
  }
  return normalized.includes("harm") || normalized.includes("risk")
    ? "Name who may bear the risk, then look for evidence and invite their perspective before deciding."
    : "What would help you distinguish a useful innovation from a merely fast one?";
}

export async function makeNpcReply(
  npcId: string,
  playerMessage: string,
  config: AiConfig = {
    provider: process.env.AI_PROVIDER ?? "mock",
    model: process.env.AI_MODEL ?? "mock",
    apiKey: process.env.AI_API_KEY
  }
): Promise<AiReply> {
  const npc = npcs.get(npcId);
  if (!npc) throw new Error(`Unknown NPC: ${npcId}`);
  const localReply = mockReply(npcId, playerMessage);
  if (config.provider === "mock" || !config.apiKey) {
    return { text: localReply, source: "mock", offline: false };
  }
  if (config.provider !== "openai") throw new Error(`Unsupported AI_PROVIDER: ${config.provider}`);

  try {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        authorization: `Bearer ${config.apiKey}`,
        "content-type": "application/json"
      },
      body: JSON.stringify({
        model: config.model,
        temperature: 0.6,
        max_tokens: 120,
        messages: [
          { role: "system", content: `Reply in one or two concise sentences as ${npc.displayName}. Persona: ${npc.personaSummary} Stay within this character and do not claim to perform real-world actions.` },
          { role: "user", content: playerMessage }
        ]
      }),
      signal: AbortSignal.timeout(8000)
    });
    if (!response.ok) throw new Error(`AI provider returned HTTP ${response.status}`);
    const payload: unknown = await response.json();
    if (
      typeof payload !== "object" || payload === null ||
      !("choices" in payload) || !Array.isArray(payload.choices) ||
      typeof payload.choices[0] !== "object" || payload.choices[0] === null ||
      !("message" in payload.choices[0]) || typeof payload.choices[0].message !== "object" ||
      payload.choices[0].message === null || !("content" in payload.choices[0].message) ||
      typeof payload.choices[0].message.content !== "string"
    ) throw new Error("AI provider returned an invalid response");
    return { text: payload.choices[0].message.content, source: "openai", offline: false };
  } catch {
    return { text: localReply, source: "mock", offline: true };
  }
}
