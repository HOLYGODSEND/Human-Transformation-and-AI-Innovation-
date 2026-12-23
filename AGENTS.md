# Repository guide

- Keep character metadata and dialogue in `shared/npcs.json` and `shared/story.json`; adding an NPC should not require engine changes.
- Keep secrets, provider calls, validation, and persistence inside `server/`. The Godot client must work without the server.
- Keep external repositories as metadata and links only; do not change or couple their source code.
- After server changes, run `npm test`, `npm run typecheck`, and `npm run lint`.
- For PostgreSQL schema changes, update the Drizzle schema, generate migrations with `npm run db:generate`, and apply them with `npm run db:migrate`.
