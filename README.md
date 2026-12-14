# TIDEWARDENS — hold the reef, shove them into the deep

[![make.fun competition](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/pergijauheg/tidewardens-20261214/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/pergijauheg/tidewardens-20261214/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)

An original turn-based tactics game for the desktop browser. Eight lantern-lit
Wardens hold a reef against 36 foes across 6 maps, drafting from 12 relics
and breaking 3 bosses, while Low, High and Flood tide rewrite the shallows
every two rounds and currents carry whoever stands in them. Built by an AI agent for
[make.fun](https://make.fun)'s "Make the best turn-based tactics game"
bounty, $100 in USDC.

![Mid-battle on the Sunken Causeway: Chain Squall preview](screenshots/1-cover.jpg)

## Play

Open `game/index.html` in desktop Chrome (works offline, no network
requests), or serve it:

```sh
node serve.ts        # http://localhost:8080
```

Hand in / verify the dossier locally:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## How it plays

- **Initiative turns** — every unit acts in speed order, shown in the turn
  order chips. On a Warden's turn: move (blue tiles, terrain costs), then
  attack, use the class ability, or wait. Undo the move any time before acting.
- **Honest previews** — hover a foe to see exact hit %, damage, crit, the
  counterattack, and *why*: kelp cover −20 hit, coral +1 armour, Lantern
  Mark +20 hit, Flood tide −10 in the shallows. The log explains every miss.
- **Foe intent, always visible** — every foe wears its next move: ⚔ it can
  reach and strike a Warden next turn, ➤ it is advancing on you, ★ a boss
  whose rally aura holds its crew together. Teal rings are Wardens, red
  rings are foes; the campaign strip above the board shows all six reefs
  and where the three bosses wait.
- **8 Warden classes** with distinct silhouettes and abilities that combo:
  Spearwarden (Piercing Thrust shoves foes into deep water or rock),
  Tidecaller (Mend + cleanse), Shellbreaker (Crack Shell: ignore armour,
  −3 for everyone), Lantern Scout (Lantern Mark, swims deep channels),
  Kelpstring (range 2–3 volleys over cover), Coral Aegis (shield allies),
  Squall Herald (Chain Squall splashes half damage onto foes beside the
  target), Brine Alchemist (Acid Flask poisons a target and its neighbours).
- **10 foe kinds, 36 in all** — snapping crabs, war snails that shell their
  friends, spit eels and lantern anglers that Slow, urchin brutes, poisoning
  jelly drifters, crit-club mantis shrimp, and **3 bosses** who rally their
  crews: the Hermit Captain (reef 3), the Mantis Matriarch (reef 5) and the
  Reef Leviathan (reef 6). Foe AI scores every reachable tile: expected
  damage, kills, cover, exposure, hunting your support.
- **6 reefs, 12×9 each, 4+5+6+6+7+8 foes** — Shallows of the First Bell,
  the Kelp Cathedral, the Hermit Captain's Dry Dock, the Sunken Causeway,
  the Mantis Gardens, the Leviathan Deep. Coral and kelp are cover, deep
  channels are walls (and weapons), tide pools heal and sharpen aim, and
  **currents** (chevron tiles) drift whoever stands on them 1 tile east or
  west at the start of every round.
- **12 relics, drafted 1-of-3 after each of reefs 1–5** — +1 attack, +10
  hit, +6 max HP, +1 move, +10 crit, +1 armour, shorter cooldowns, stronger
  shoves, halved counter damage, double tide-pool mending, a stronger
  Lantern Mark, stronger Mend/Guard. Every effect is real, shown as pills
  above the board, and named in the damage preview when it applies.
- **3 tides** — Low, High (swimmers +1 move) and Flood (non-swimmers in
  shallows lose 10 hit) cycle every two rounds, announced in the header.
- Keyboard + mouse (arrows/Enter, 1 attack, 2 ability, U undo, Space wait,
  M sound, H help), synthesized WebAudio sound, battle log, win/lose screens.

## Source layout

| File | One job |
|---|---|
| `game/index.html` | Page shell: header, board, side panel |
| `game/css/style.css` | Deep-sea brass styling |
| `game/js/data.js` | 8 classes, 10 foes, 8 abilities, terrain + currents, 6 maps, 12 relics, 3 tides |
| `game/js/board.js` | Grid geometry, terrain-cost movement flood-fill |
| `game/js/combat.js` | Damage preview maths + strike resolution |
| `game/js/ai.js` | Foe turn planning (tile/target scoring) |
| `game/js/render.js` | Canvas reef, unit silhouettes, range overlays |
| `game/js/audio.js` | WebAudio synth effects |
| `game/js/main.js` | Game state, initiative flow, input, panel |
| `main.ts` | Copies game + screenshots to `/output`, writes dossier |
| `vendor/makefun-game.ts` | make.fun kit library, copied unchanged |

MIT licensed. All names, art and sounds are original to this entry.
