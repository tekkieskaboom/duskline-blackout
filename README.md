# Duskline Blackout

A real-time zombie survival game for **1–5 players**, built with JavaScript, Node.js, WebSockets, Canvas 2D and Web Audio.

![Mara, Cal, June, Leon and Theo](public/portraits.png)

The host chooses a level in the lobby before everyone readies up. Changing levels resets ready checks and switches the whole squad to the new roster.

## Level 0 · Mercy General

The lobby barricade at Mercy General just gave way. Fight through Security for a stairwell badge, climb to fire control on 3F and release the east door. Hold the top floor while the roof lock cycles, then get every living teammate to the hatch.

The ground floor connects reception, emergency care and Security. On 2F, the ward corridors loop around the nurses' station between radiology and the pharmacy. The 3F route crosses pre-op, two operating rooms and surgical intensive care. On 4F, the blood bank and microbiology lab flank the pathology override. The roof hatch is west of decontamination.

Look for infected patients in gowns, doctors in coats, nurses in scrubs and janitors in reflective workwear. Some are slumped beside the waiting seats. Sprinting or firing nearby wakes them.

## Level 1 · Cedar Courts

Search homes and garages for a working car battery. Open the town gate, reach County Auto and install the battery in the van. Each living teammate must board to escape. The battery location and roadblocks can change between runs.

## Host online on Windows

**Every session requires a verified ngrok connection**, including a solo run. Only the host needs to install anything. Friends join from a desktop browser using the current invite.

### Get the game

Collaborators should accept their GitHub invitation to enable pushes, then clone the repository in PowerShell.

~~~powershell
git clone https://github.com/tekkieskaboom/duskline-blackout.git
cd duskline-blackout
~~~

For an existing clone, close the launcher and run `git pull --ff-only` from the project folder. You can also [download the ZIP](https://github.com/tekkieskaboom/duskline-blackout/archive/refs/heads/main.zip) and extract everything into a writable folder. Keep **Duskline Holdout.exe** with the scripts and `public/` assets. This is the unsigned Windows launcher for Blackout.

### Set up each host once

1. On 64-bit Windows, install [Node.js LTS](https://nodejs.org/) and verify that `node --version` reports 22.4 or newer. No npm packages are needed.
2. Create your own [ngrok account](https://dashboard.ngrok.com/signup) or sign in. Complete any account verification prompts.
3. Open **Duskline Holdout.exe** and select **Setup**. Click **Install ngrok** if enabled. If the download fails, install [ngrok v3 for Windows](https://ngrok.com/download/windows) and reopen the launcher. It looks for `ngrok.exe` and `node.exe` in `tools/` and on PATH.
4. Click **Get My Auth Token**. Copy just the [authtoken](https://dashboard.ngrok.com/get-started/your-authtoken) into **NGROK AUTH TOKEN**, then click **Save Setup**. The field rejects a full shell command. An API key will not work.
5. Windows encrypts the token for your user account. Keep it out of Git, chat, screenshots and invites. Each collaborator who hosts uses their own token. The launcher configures and starts ngrok automatically. Leave other ngrok sessions closed.

### Start and join a session

1. Click **Play** and wait for **Online and ready**. The launcher checks that the public HTTPS address reaches this specific game before it enables the invite.
2. The game opens automatically unless you unchecked **Open game in browser when ready**. Use **Open Game** to reopen it. Enter your name and join first.
3. Click **Copy Invite** and privately send the entire link, including `#code=...`, to up to four friends. Anyone with the link can attempt to join. If ngrok displays a warning, confirm the address with the host before continuing.
4. Friends open that link, enter their names and join. Choose survivors, ready up and start the mission. Keep the launcher running for the entire session.
5. Click **Stop** or exit the launcher to end hosting. Closing a game tab leaves the host running. After restarting, send a fresh invite.

### Mission comics

The 18-second lobby breach and 21-second rooftop ending play in sync for the squad. Cedar Courts has its own opening and van departure. Combat pauses during cutscenes. The host can check **Skip all cutscenes** in survivor selection for repeat runs. This setting lasts for the room session. Use **Skip intro** or **Skip ending** to skip just the current scene for everyone.

### If hosting fails

- **Authentication rejected** (4018, 105, 107). Verify your ngrok account and save a fresh authtoken in **Setup**.
- **Session or endpoint in use** (108, 334). Stop your previous ngrok session. Use **Clear Instances** for a stuck Duskline session.
- **Verification failed or connection lost**. Check internet access, retry **Play** and wait for **Online and ready** before sharing the new link.

## Development and agent setup

Read [AGENTS.md](AGENTS.md). Run `node --test tests/*.test.js` for automated checks. Only launch a game when the host requests it, using the online steps above. Running either server script directly without the launcher setup exits with instructions.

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
| Leon Brooks | Deputy | Riot shotgun blast |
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
