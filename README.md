# Human Transformation and AI Innovation

A small, choice-driven story about practical craft, wisdom, and responsible AI. The hub introduces two repository-linked characters: the Builder, inspired by Leewayshandyman.info, and the Chronicler of Stars, inspired by The Covenant: The Book of Stars. Those projects are referenced as world lore only; this game has no runtime dependency on either repository.

## Play the Godot slice

Open the repository-root `project.godot` with Godot 4.4 or newer and run the project. The hub is playable without a server; dialogue choices update the visible traits on screen. To use server dialogue, start the API as described below, then set the `GAME_API_URL` environment variable before launching Godot (default: `http://127.0.0.1:3000`).

## Run the API

Requires Node.js 22+ and npm.

```sh
npm ci
cp server/.env.example server/.env
npm run dev
```

The API uses an in-memory store when `DATABASE_URL` is unset, which is useful for a local story demo. For durable saves, run `docker compose up -d postgres` and set `DATABASE_URL=postgres://game:game@localhost:5432/game` in `server/.env`. Apply schema changes with `npm run db:migrate`.

Useful endpoints:

- `GET /health`
- `GET /npcs`
- `GET /story/:entryNodeId`
- `POST /story/choice`
- `POST /ai/npc/reply`
- WebSocket `/ws/:sessionId?playerId=...`

## Checks

```sh
npm test
npm run typecheck
npm run lint
```

## Extend the world

Add a registry record and story nodes in `shared/npcs.json` and `shared/story.json`; keep personas and external repository references in data rather than importing or coupling to those projects. The API validates the registry and every choice transition at startup. See [architecture](docs/architecture.md) for boundaries and persistence details.

Godot web export instructions are in [docs/web-export.md](docs/web-export.md). Export templates are installed through the Godot editor and are not committed.
