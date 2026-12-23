import { afterEach, describe, expect, it } from "vitest";
import { buildApp } from "../src/app.js";
import { npcs, story } from "../src/content.js";
import { MemoryGameStore } from "../src/store.js";

describe("story API", () => {
  const apps: Array<Awaited<ReturnType<typeof buildApp>>> = [];
  afterEach(async () => {
    await Promise.all(apps.splice(0).map((app) => app.close()));
  });
  async function makeApp() {
    const app = await buildApp({ store: new MemoryGameStore() });
    apps.push(app);
    return app;
  }

  it("serves health and a validated NPC registry", async () => {
    const app = await makeApp();
    expect((await app.inject({ method: "GET", url: "/health" })).json()).toEqual({ status: "ok" });
    const response = await app.inject({ method: "GET", url: "/npcs" });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toHaveLength(2);
    expect(response.json().map((npc: { id: string }) => npc.id)).toEqual(["builder", "chronicler"]);
  });

  it("rejects unknown story nodes and invalid transitions", async () => {
    const app = await makeApp();
    expect((await app.inject({ method: "GET", url: "/story/missing" })).statusCode).toBe(404);
    const response = await app.inject({
      method: "POST",
      url: "/story/choice",
      payload: { sessionId: "s1", playerId: "p1", nodeId: "builder-arrival", choiceId: "bogus" }
    });
    expect(response.statusCode).toBe(400);
  });

  it("applies a valid choice and returns bounded trait state", async () => {
    const app = await makeApp();
    const response = await app.inject({
      method: "POST",
      url: "/story/choice",
      payload: { sessionId: "s1", playerId: "p1", nodeId: "builder-arrival", choiceId: "inspect" }
    });
    expect(response.statusCode).toBe(200);
    expect(response.json().story.nodeId).toBe("builder-inspect");
    expect(response.json().state.traits).toMatchObject({ discernment: 1, craftsmanship: 1 });
    expect(response.json().state.history).toHaveLength(1);
  });

  it("validates every registry and story transition at module load", () => {
    expect(npcs.size).toBe(2);
    for (const [nodeId, node] of story) {
      expect(npcs.has(node.npcId)).toBe(true);
      for (const choice of node.choices) {
        expect(story.has(choice.nextNodeId), `${nodeId}:${choice.id}`).toBe(true);
      }
    }
  });

  it("serves a deterministic in-character mock when no provider key is configured", async () => {
    const app = await makeApp();
    const response = await app.inject({
      method: "POST",
      url: "/ai/npc/reply",
      payload: { sessionId: "s1", playerId: "p1", npcId: "builder", message: "How do I repair this?" }
    });
    expect(response.statusCode).toBe(200);
    expect(response.json().source).toBe("mock");
    expect(response.json().reply).toContain("diagnosis");
  });
});
