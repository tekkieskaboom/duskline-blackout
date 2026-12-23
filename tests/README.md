# Automated tests

From the repository root, run all six suites with Node.js 22.4 or newer.

```sh
node --test tests/*.test.js
```

The mission simulation plays through the escape. Other suites cover room access, multiplayer synchronization, team scaling, navigation, combat, animation and sound. The browser tests use a simulated canvas and audio environment.

For a manual playtest without speaker output, run `node tests/silent-room.js` and open the temporary local link it prints.
