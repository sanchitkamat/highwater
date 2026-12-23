# Highwater

A battle royale for phones, set in a flooding city, with your own room as the sky. Play alone against bots or with up to five family phones. No install, no accounts.

**Play:** https://sanchitkamat.github.io/highwater/

- **Last one dry**: glide in, find guns, get higher than the flood.
- **Salvage run**: grab valuables, reach the rescue before it leaves.
- **Team fight**, **Gun ladder** and a **Target range** with a 30-second drill.

Sixteen guns, seven attachments, bullet travel and drop, damage that fades with distance, recoil patterns, boats, umbrella shield, revives.

## How it is built

Plain ES modules, no build step. `js/game.js` is the referee and runs in a worker on the host's phone. `js/play.js` is your own body and guns. `js/world.js` and `js/shaders.js` draw it with three.js. The city in `js/map.js` is seeded, so every phone builds the same one; its light in `data/` was baked ahead of time, which is why it runs smoothly. Phones link directly through PeerJS, with a public MQTT relay as a backup. The camera picture never leaves the phone.
