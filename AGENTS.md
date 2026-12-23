# Game testing

Keep all automated and interactive testing silent. Use Node.js 22.4 or newer from PATH, or tools\node.exe if present. Run `node --test tests/*.test.js` from the repository root. No npm install, ngrok account or tunnel is needed for development.

Use `node tests/silent-room.js` for local browser playtests. This temporary room disconnects audio output before the first sound. Use in-memory buffers for audio tests. Preserve normal player volume preferences. Close test tabs and stop the temporary room when finished.

For online hosting, follow the Windows launcher instructions in README.md. Start a public tunnel only when the host requests it. The host enters their own ngrok token in Setup. Keep credentials, session invites, logs and local tools out of Git.
