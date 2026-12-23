# Duskline Blackout

Every playable session requires ngrok. Follow [Host online on Windows](README.md#host-online-on-windows) for installation, authentication, hosting and shutdown. Use Duskline Holdout.exe only when the host requests a live session. Never launch a local game, open a browser for testing or start a separate tunnel.

Run `node --test tests/*.test.js` from the repository root with Node.js 22.4 or newer. Use tools/node.exe if present. Keep audio tests in memory and preserve player volume preferences.

Each host enters their own authtoken directly in Setup. Never request it in chat. Keep credentials, invites, logs and local tools out of Git.
