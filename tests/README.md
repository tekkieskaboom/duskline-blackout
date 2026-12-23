# Automated tests

From the repository root, run all six suites with Node.js 22.4 or newer.

```sh
node --test tests/*.test.js
```

The mission simulation plays through the escape. Other suites cover room access, multiplayer synchronization, team scaling, navigation, combat, animation and sound. Client tests use a simulated canvas and mock audio in Node.js. No browser or ngrok session is started.
