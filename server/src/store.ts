import type { Trait } from "./content.js";

export type TraitState = Record<Trait, number>;
export type GameState = {
  sessionId: string;
  playerId: string;
  nodeId: string | null;
  traits: TraitState;
  history: Array<{ npcId: string; nodeId: string; choiceId: string | null; createdAt: string }>;
};
export type Interaction = GameState["history"][number];

export interface GameStore {
  getState(sessionId: string, playerId: string): Promise<GameState>;
  saveState(state: GameState, interaction?: Interaction): Promise<void>;
  close(): Promise<void>;
}

export const initialTraits = (): TraitState => ({
  discernment: 0,
  craftsmanship: 0,
  innovationStewardship: 0
});

export class MemoryGameStore implements GameStore {
  private readonly states = new Map<string, GameState>();

  async getState(sessionId: string, playerId: string): Promise<GameState> {
    const key = `${sessionId}:${playerId}`;
    const state = this.states.get(key);
    if (!state) return { sessionId, playerId, nodeId: null, traits: initialTraits(), history: [] };
    return structuredClone(state);
  }

  async saveState(state: GameState): Promise<void> {
    this.states.set(`${state.sessionId}:${state.playerId}`, structuredClone(state));
  }

  async close(): Promise<void> {}
}
