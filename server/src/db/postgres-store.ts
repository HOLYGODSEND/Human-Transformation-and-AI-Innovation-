import { and, desc, eq } from "drizzle-orm";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { interactions, sessions } from "./schema.js";
import { initialTraits, type GameState, type GameStore, type Interaction } from "../store.js";
import * as schema from "./schema.js";

export class PostgresGameStore implements GameStore {
  private constructor(
    private readonly pool: Pool,
    private readonly db: NodePgDatabase<typeof schema>
  ) {}

  static async connect(connectionString: string): Promise<PostgresGameStore> {
    const pool = new Pool({ connectionString });
    const db = drizzle(pool, { schema });
    await pool.query("select 1");
    return new PostgresGameStore(pool, db);
  }

  async getState(sessionId: string, playerId: string): Promise<GameState> {
    const [saved] = await this.db.select().from(sessions).where(
      and(eq(sessions.sessionId, sessionId), eq(sessions.playerId, playerId))
    ).limit(1);
    const historyRows = await this.db.select().from(interactions).where(
      and(eq(interactions.sessionId, sessionId), eq(interactions.playerId, playerId))
    ).orderBy(desc(interactions.id)).limit(200);
    return {
      sessionId,
      playerId,
      nodeId: saved?.nodeId ?? null,
      traits: saved?.traits ? { ...initialTraits(), ...saved.traits } : initialTraits(),
      history: historyRows.reverse().map((row) => ({
        npcId: row.npcId,
        nodeId: row.nodeId,
        choiceId: row.choiceId,
        createdAt: row.createdAt.toISOString()
      }))
    };
  }

  async saveState(state: GameState, interaction?: Interaction): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.insert(sessions).values({
        sessionId: state.sessionId,
        playerId: state.playerId,
        nodeId: state.nodeId,
        traits: state.traits
      }).onConflictDoUpdate({
        target: [sessions.sessionId, sessions.playerId],
        set: { nodeId: state.nodeId, traits: state.traits, updatedAt: new Date() }
      });

      if (interaction) {
        await tx.insert(interactions).values({
          sessionId: state.sessionId,
          playerId: state.playerId,
          npcId: interaction.npcId,
          nodeId: interaction.nodeId,
          choiceId: interaction.choiceId,
          createdAt: new Date(interaction.createdAt)
        });
      }
    });
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}
