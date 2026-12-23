# Browser client

Run the server from the repository root. It serves the client and accepts WebSocket connections at `/socket`.

- `app.js` handles the lobby, input, movement prediction, camera, map and HUD.
- `world.js` shares floor layouts, collision tests, pathfinding and survivor definitions with the server.
- `figures.js` builds and caches character sprites from articulated poses.
- `audio.js` synthesizes music, ambience and combat effects with Web Audio.
