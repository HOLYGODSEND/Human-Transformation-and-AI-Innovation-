import Fastify, { type FastifyInstance } from "fastify";
import websocket from "@fastify/websocket";
import { z } from "zod";
import { makeNpcReply } from "./ai.js";
import { npcs, story, traitSchema } from "./content.js";
import { chooseStory, loadStory } from "./game.js";
import { MemoryGameStore, type GameStore } from "./store.js";

const idSchema = z.string().min(1).max(80).regex(/^[a-zA-Z0-9_-]+$/);
const sessionParams = z.object({ sessionId: idSchema });
const querySchema = z.object({ playerId: idSchema });
const choiceSchema = z.object({
  sessionId: idSchema,
  playerId: idSchema,
  nodeId: z.string().min(1),
  choiceId: z.string().min(1)
});
const replySchema = z.object({
  sessionId: idSchema,
  playerId: idSchema,
  npcId: z.string().min(1),
  message: z.string().trim().min(1).max(500)
});
const wsMessageSchema = z.object({ type: z.literal("choice"), nodeId: z.string(), choiceId: z.string() });

export type AppOptions = { store?: GameStore };
export async function buildApp(options: AppOptions = {}): Promise<FastifyInstance> {
  const store = options.store ?? new MemoryGameStore();
  const app = Fastify({ logger: false, bodyLimit: 16_384 });
  app.addHook("onClose", async () => store.close());
  await app.register(websocket);

  app.get("/health", async () => ({ status: "ok" }));
  app.get("/npcs", async () => [...npcs.values()]);

  app.get<{ Params: { entryNodeId: string } }>("/story/:entryNodeId", async (request, reply) => {
    const result = await loadStory(request.params.entryNodeId);
    if (!result) return reply.code(404).send({ error: "Story node not found" });
    return result;
  });

  app.post("/story/choice", async (request, reply) => {
    const parsed = choiceSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: "Invalid choice request" });
    const { sessionId, playerId, nodeId, choiceId } = parsed.data;
    const result = await chooseStory(store, sessionId, playerId, nodeId, choiceId);
    if (!result) return reply.code(400).send({ error: "Choice does not lead from this story node" });
    return { state: result.state, story: result.node };
  });

  app.post("/ai/npc/reply", async (request, reply) => {
    const parsed = replySchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: "Invalid NPC reply request" });
    const { sessionId, playerId, npcId, message } = parsed.data;
    const npc = npcs.get(npcId);
    if (!npc) return reply.code(404).send({ error: "NPC not found" });
    const answer = await makeNpcReply(npcId, message);
    const state = await store.getState(sessionId, playerId);
    const interaction = {
      npcId,
      nodeId: state.nodeId ?? npc.entryNodeId,
      choiceId: null,
      createdAt: new Date().toISOString()
    };
    state.history.push(interaction);
    await store.saveState(state, interaction);
    return { npcId, reply: answer.text, source: answer.source, offline: answer.offline, traits: state.traits };
  });

  app.get<{ Params: { sessionId: string }; Querystring: { playerId: string } }>(
    "/ws/:sessionId",
    { websocket: true },
    (socket, request) => {
      const params = sessionParams.safeParse(request.params);
      const query = querySchema.safeParse(request.query);
      if (!params.success || !query.success) {
        socket.close(1008, "Invalid session or player id");
        return;
      }
      const { sessionId } = params.data;
      const { playerId } = query.data;
      socket.on("message", async (raw: Buffer | ArrayBuffer | Buffer[]) => {
        try {
          const rawText = Array.isArray(raw)
            ? Buffer.concat(raw).toString()
            : Buffer.isBuffer(raw)
              ? raw.toString()
              : Buffer.from(raw).toString();
          const json: unknown = JSON.parse(rawText);
          const message = wsMessageSchema.parse(json);
          const result = await chooseStory(store, sessionId, playerId, message.nodeId, message.choiceId);
          if (!result) {
            socket.send(JSON.stringify({ type: "error", error: "Invalid story choice" }));
            return;
          }
          socket.send(JSON.stringify({ type: "story", state: result.state, story: result.node }));
        } catch {
          socket.send(JSON.stringify({ type: "error", error: "Invalid WebSocket message" }));
        }
      });
    }
  );

  return app;
}

export const schemas = { traitSchema, story };
