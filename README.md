# Emberfall Vale — The Lantern Road

An original open-world game that runs offline in a desktop browser from
static files. Five road-beacons went dark in the ember rain; you are the
lantern-bearer who carries the last living flame across a whole valley —
Bramblewick Meadows, the Whispering Pinewood, Mirrorlake, the Saffron
Dunes and the Frostwatch Heights — on foot or aboard a sail-rigged
wind-cart, relighting every beacon so every road home is lit.

## Play

Serve the `game/` folder with any static HTTP server and open
`index.html`, for example:

```sh
python3 -m http.server --directory game 8080
# then open http://localhost:8080
```

No build step, no network requests, no external assets: every sprite is
drawn with canvas vector shapes and every sound is procedural WebAudio.

## Controls

| Input | Action |
| --- | --- |
| WASD / arrows | Move; steer the wind-cart |
| Shift | Sprint (stamina) |
| E | Talk, light beacons, board / leave the wind-cart |
| Mouse click / F | Swing your sword |
| Space | Wind-cart handbrake (drift) |
| M | Full parchment map with your route |
| H | Help |
| P / Esc | Pause |
| N | Mute |

## The world and its systems

- **A traversable valley** (3600×3600 units) with six regions, eight named
  landmarks (Bramblewick Village, the Lantern Spire, the Sunken Chapel,
  the Ember Observatory, Frostwatch Keep, Port Saffron, Pinegate Lodge,
  the Nine Standing Stones), a lake you can swim, a river, dunes, snow.
- **Route choice matters**: packed roads are faster for boots and wheels;
  snow and sand drag, pinewood slows you, water is slow but a shortcut.
  A golden dotted route, a compass ribbon, a circular minimap and a full
  parchment map (M) all agree with the world.
- **Quest chain**: eight stages from Wren's request in Bramblewick to the
  final return, with coin rewards and a victory state, then free-roam.
- **The wind-cart**: drift physics, terrain grip, dust and spray, a sail
  that billows with speed; it scatters thorn-sprites at pace.
- **Discovery**: 24 sky shards and 8 places to find off the beaten road.
- **Living world**: villagers with gossip, deer and hares that flee,
  birds, thorn-sprites that hunt harder at night, a full day-night cycle,
  passing rain, lantern light at dusk.
- **Sound**: procedural wind, birdsong, crickets, footsteps, cart creaks,
  chimes and a slow pentatonic motif — no audio files.
- **Progress** saves automatically to `localStorage` (R on the title
  screen starts anew).

## Source layout

`game/src/` is split by job: `config.js` (tunables), `world-data.js`
(geography), `terrain.js` (height/biome/props), `player.js`,
`vehicle.js`, `quests.js`, `entities.js` (villagers/wildlife/sprites),
`render.js` (world drawing), `map.js` (minimap + parchment map),
`hud.js` (quest card/compass/overlays), `audio.js`, `input.js`, and
`main.js` (loop, state, saving, screenshot staging via `?shot=`).

`main.ts` at the root hands the entry in: it copies `game/` and
`screenshots/` to `/output` (or `MAKEFUN_OUTPUT_DIR`) and writes
`dossier.json` with the vendored `vendor/makefun-game.ts`.

## License

MIT — see `LICENSE`.
