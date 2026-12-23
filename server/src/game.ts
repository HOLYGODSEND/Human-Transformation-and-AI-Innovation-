import { npcs, story } from "./content.js";
import type { GameState, GameStore } from "./store.js";
import { initialTraits } from "./store.js";

export async function loadStory(nodeId: string) {
  const node = story.get(nodeId);
  if (!node) return null;
  const npc = npcs.get(node.npcId);
  if (!npc) throw new Error(`Missing NPC data for ${node.npcId}`);
  return { nodeId, node, npc };
}

export async function chooseStory(
  store: GameStore,
  sessionId: string,
  playerId: string,
  nodeId: string,
  choiceId: string
): Promise<{ state: GameState; node: NonNullable<Awaited<ReturnType<typeof loadStory>>> } | null> {
  const current = story.get(nodeId);
  if (!current) return null;
  const choice = current.choices.find((candidate) => candidate.id === choiceId);
  if (!choice) return null;

  const state = await store.getState(sessionId, playerId);
  const npc = npcs.get(current.npcId);
  if (!npc || (state.nodeId === null ? nodeId !== npc.entryNodeId : state.nodeId !== nodeId)) return null;
  for (const [trait, change] of Object.entries(choice.traitChanges)) {
    const key = trait as keyof typeof state.traits;
    state.traits[key] = Math.max(-10, Math.min(10, state.traits[key] + change));
  }
  state.nodeId = choice.nextNodeId;
  const interaction = {
    npcId: current.npcId,
    nodeId,
    choiceId,
    createdAt: new Date().toISOString()
  };
  state.history.push(interaction);
  const next = await loadStory(choice.nextNodeId);
  if (!next) throw new Error(`Story data references missing node ${choice.nextNodeId}`);
  await store.saveState(state, interaction);
  return { state, node: next };
}

export async function enterStory(store: GameStore, sessionId: string, playerId: string, npcId: string) {
  const npc = npcs.get(npcId);
  if (!npc) return null;
  const state = await store.getState(sessionId, playerId);
  if (!state.nodeId) {
    state.nodeId = npc.entryNodeId;
    await store.saveState(state);
  }
  const node = story.get(state.nodeId);
  if (!node || node.npcId !== npcId) return null;
  return { state, story: await loadStory(state.nodeId) };
}

export function newPlayerTraits() {
  return initialTraits();
}
