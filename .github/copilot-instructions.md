# Copilot instructions

- Treat `shared/npcs.json` and `shared/story.json` as the data-first content contract. Validate node IDs, NPC references, and same-NPC transitions.
- Keep Godot client code under `game/`; it must remain playable offline and must never receive AI credentials.
- Keep HTTP/WebSocket validation, AI-provider integration, and persistence inside `server/`.
- Linked repositories are external story references, not source dependencies. Do not edit them from this project.
- Run `npm test`, `npm run typecheck`, and `npm run lint` for server changes.
