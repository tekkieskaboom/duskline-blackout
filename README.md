# Duskline Blackout

A real-time zombie survival game for **1–5 players**, built with JavaScript, Node.js, WebSockets, Canvas 2D and Web Audio.

![Mara, Cal, June, Leon and Theo](public/portraits.png)

The lights are out at Mercy General. Your squad has to find a security badge, descend two floors and restart the generator. Ride the freight lift back up, defend the ambulance bay for 22 seconds and get every living teammate across the yard to Firehouse 9.

## Choose how to play

| What you want to do | What you need | How to start |
| --- | --- | --- |
| Join a friend | A desktop browser | Open the host's current invite link. No install or ngrok account required. |
| Play locally or develop | Node.js 22.4+ | Run `node server.js`. No ngrok required. |
| Host online from Windows | Node.js 22.4+, ngrok and your own ngrok account | Open **Duskline Holdout.exe** and follow the setup below. |

## Host online on Windows

1. [Download the complete game ZIP](https://github.com/tekkieskaboom/duskline-blackout/archive/refs/heads/main.zip) and extract it to a writable folder, or clone the repository. **Keep the EXE in the game folder.** It launches the server and needs `host-online.js`, the other JavaScript files and `public/`.
2. Install [Node.js LTS](https://nodejs.org/) if needed. Open **Duskline Holdout.exe**, the Windows launcher for Blackout. The launcher is unsigned. Its source and build instructions are included below.
3. Click **Setup**. If ngrok is missing, click **Install ngrok** on 64-bit Windows or [install ngrok](https://ngrok.com/download) yourself. The launcher checks `tools/` and then your PATH for both Node.js and ngrok.
4. Click **Get My Auth Token**, sign in to your own [ngrok dashboard](https://dashboard.ngrok.com/get-started/your-authtoken), paste the token into the launcher's setup window and click **Save Setup**. Windows encrypts the saved token for your user account. Never put it in chat, Git, or an invite.
5. Click **Play**. Once the launcher verifies the public HTTPS tunnel, click **Copy Invite** and send the full link privately to up to four friends. **Open Game** opens your browser. The link contains the room code.
6. Click **Stop** or close the launcher to shut down both processes. Closing the browser leaves hosting active. Use **Clear Instances** if a previous session is stuck.

## Play locally

1. Install [Node.js](https://nodejs.org/) 22.4 or newer.
2. [Download the source ZIP](https://github.com/tekkieskaboom/duskline-blackout/archive/refs/heads/main.zip) and extract it.
3. Open a terminal in the folder containing `server.js` and run the command below. No package installation is needed.

~~~sh
node server.js
~~~

Open the **Local invite** URL printed in the terminal in a desktop browser. Enter a name, choose a survivor and start the escape. Keep the server running while you play. Press Ctrl+C to stop it.

The local invite works on the host computer. For remote co-op, use the Windows hosting steps above.

## Development and agent setup

Start with `node --version` and `node --test tests/*.test.js` from the repository root. For a silent browser test run `node tests/silent-room.js` and open the printed local link. The temporary room exits after five minutes. Neither the tests nor local play need an ngrok token. The launcher supplies the environment for `host-online.js`, so use `server.js` for local development.

To rebuild the Windows launcher, close it first and run this in Windows PowerShell from the repository root with the .NET Framework 4.x compiler installed.

~~~powershell
& "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:winexe /optimize+ "/out:Duskline Holdout.exe" /r:System.Security.dll /r:System.IO.Compression.dll /r:System.IO.Compression.FileSystem.dll DuskLauncher.cs DuskSetup.cs
~~~

## What runs under the hood

- **Multiplayer simulation** — The [server](game.js) resolves combat, collisions, revives and mission progress at 30 ticks per second. The browser predicts local movement and interpolates remote actors.
- **Pathfinding** — [Shared map code](public/world.js) caches distance fields that guide zombies around hospital equipment and lead each survivor to the next objective on their floor.
- **Character animation** — The [sprite renderer](public/figures.js) projects articulated characters into a depth buffer and caches poses by direction, motion and weapon.
- **Adaptive encounters** — Enemy health, speed and reinforcements scale with the standing squad. Walking past a sleeper can be safer than sprinting or firing a shot.
- **Procedural audio** — [Web Audio](public/audio.js) synthesizes the score, ambient sounds, weapon effects and character reactions.

## Choose a survivor

| Survivor | Role | Special attack |
| --- | --- | --- |
| Mara Vega | Paramedic | Scalpel fan |
| Cal Bell | Firefighter | Axe sweep |
| June Park | Bike courier | Spin kick |
| Leon Brooks | Deputy | Piercing shot |
| Theo Reed | Mechanic | Pipe bomb |

## Controls

| Action | Input |
| --- | --- |
| Move | WASD or arrow keys |
| Sprint / dodge | Shift / Space |
| Aim / fire | Mouse / left click |
| Melee / shove | Right click / F |
| Interact, change floors or revive | E |
| Special attack | Q |
| Reload / first aid | R / H |

## Tests

Run the [six test suites](tests/) from the project root. They cover the full escape, co-op synchronization, difficulty scaling, navigation, survivor abilities and client rendering.

~~~sh
node --test tests/*.test.js
~~~
