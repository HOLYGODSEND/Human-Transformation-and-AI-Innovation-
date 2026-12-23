import { foreignKey, integer, jsonb, pgTable, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";

export const sessions = pgTable("sessions", {
  id: integer("id").generatedAlwaysAsIdentity().primaryKey(),
  sessionId: text("session_id").notNull(),
  playerId: text("player_id").notNull(),
  nodeId: text("node_id"),
  traits: jsonb("traits").$type<Record<string, number>>().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull()
}, (table) => [uniqueIndex("sessions_session_player_unique").on(table.sessionId, table.playerId)]);

export const interactions = pgTable("interactions", {
  id: integer("id").generatedAlwaysAsIdentity().primaryKey(),
  sessionId: text("session_id").notNull(),
  playerId: text("player_id").notNull(),
  npcId: text("npc_id").notNull(),
  nodeId: text("node_id").notNull(),
  choiceId: text("choice_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull()
}, (table) => [foreignKey({
  columns: [table.sessionId, table.playerId],
  foreignColumns: [sessions.sessionId, sessions.playerId],
  name: "interactions_session_player_fk"
})]);
