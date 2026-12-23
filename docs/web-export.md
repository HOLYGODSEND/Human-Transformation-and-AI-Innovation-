# Godot web export

1. Install the matching Godot 4.4+ export templates through **Editor → Manage Export Templates**.
2. Open the repository-root `project.godot`, then choose **Project → Export** and add a **Web** preset.
3. Export the project into `web/` and publish that directory with GitHub Pages or another static host.
4. If the hosted game should request server dialogue, set the API URL in `game/scripts/main.gd` to a public HTTPS API origin before export. The API must allow the game's origin in CORS; never place an AI key in the exported client.

Godot web builds require a web server; opening the exported HTML with `file://` is not supported. Exported WebSocket/HTTP traffic must use secure `wss://`/`https://` when hosted over HTTPS. This repository does not include an export preset or deploy workflow yet.
