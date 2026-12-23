# Architecture

## Boundaries

- `game/` is a Godot 4.4 client. It reads shared story data and remains playable offline. Optional AI dialogue is requested from the server; provider credentials never enter the client.
- `shared/npcs.json` and `shared/story.json` are the data-first content contract. New repository-linked characters are registry records plus story nodes, not engine imports or hard-coded integrations.
- `server/` owns input validation, story transitions, trait updates, persistence, WebSocket messages, and the AI adapter.
- `server/src/db/` contains the PostgreSQL/Drizzle schema and store. Schema changes are managed with Drizzle Kit: generate migrations with `npm run db:generate` and apply them with `npm run db:migrate`. The interaction-history foreign key deliberately has no cascade delete, so deleting a session cannot silently erase its history. A no-database local run uses an in-memory adapter; configure `DATABASE_URL` for durable sessions, traits, and interaction history.

The `sessionId` and `playerId` pair scopes saves and WebSocket messages. There is intentionally no login, matchmaking, or cross-player shared state yet.

## Adding a repository as an NPC

1. Add an NPC record with `id`, `displayName`, `role`, `linkedRepo`, `externalUrl`, `personaSummary`, `entryNodeId`, and trait weights.
2. Add nodes with matching `npcId`, text, and choices. Every choice must point to a node for the same NPC.
3. Run `npm test` and `npm run typecheck`; server startup also validates content references.

Keep external projects as links/lore metadata; do not make the game import code from them.

## Data flow

The client sends a selected choice and its source node to `POST /story/choice` or `/ws/:sessionId?playerId=...`. The server validates the transition against shared content, applies bounded trait changes, records the interaction and returns the next node. `POST /ai/npc/reply` sends a bounded player message to the server-only adapter, which returns a deterministic persona-specific mock without a key or uses the configured provider. If that provider is unavailable, the mock remains available.

Database tables store the current session state and append-only interaction history. This slice has no authentication and is intended for local testing; do not expose the server to untrusted networks until authentication and rate limits are added.
