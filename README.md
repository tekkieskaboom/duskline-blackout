# Duskline Blackout

A real-time zombie survival game for **1–5 players**, built with JavaScript, Node.js, WebSockets, Canvas 2D and Web Audio.

![Mara, Cal, June, Leon and Theo](public/portraits.png)

The lights are out at Mercy General. Your squad has to find a security badge, descend two floors and restart the generator. Ride the freight lift back up, defend the ambulance bay for 22 seconds and get every living teammate across the yard to Firehouse 9.

## Play locally

1. Install [Node.js](https://nodejs.org/) 22.4 or newer.
2. [Download the source ZIP](https://github.com/tekkieskaboom/duskline-blackout/archive/refs/heads/main.zip) and extract it.
3. Open a terminal in the folder containing `server.js` and run the command below. No package installation is needed.

~~~sh
node server.js
~~~

Open the **Local invite** URL printed in the terminal in a desktop browser. Enter a name, choose a survivor and start the escape. Keep the server running while you play. Press Ctrl+C to stop it.

The local invite works on the host computer. To play remotely, the host needs to provide a reachable HTTPS endpoint with WebSocket support. Share the room code only with your squad.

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
