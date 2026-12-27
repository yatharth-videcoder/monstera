# MONSTERA

A sleek, full-viewport dark-fantasy 2D action runner built with zero dependencies on HTML5 Canvas and Web Audio.

> *When the Dungeon Gate tears open above the city, your squad takes the high spire to shatter the Sovereign's seal. You step onto the lower road — drawing every monster's eyes onto you so they can reach the villain.*

## Features

- **Dynamic Full-Browser Viewport** — Adapts seamlessly to any desktop, ultrawide, laptop, or mobile screen with zero black bars and crisp HiDPI scaling.
- **Opening Animated Cutscene & Live Story** — Watch Kaelen, Lyra, and Renn split up at the breach (skippable via `Space` / `Enter` / button), with live squad-comms dialogue beats and distant allied silhouettes racing along the upper ruins.
- **Easy, Medium & Hard Difficulties** — Three distinct modes (*Scout*, *Hunter*, *Monarch*) with tailored enemy pacing, vitality, boss strength, score multipliers, and persistent per-difficulty high scores.
- **Overpowered Shadow & Lightning Abilities** — **Fang Slash** (rapid void-blades with passive **Chain Lightning** arcs on kill & every 3rd shot piercing!), **Blade Tempest** (`R` — 9 homing spectral daggers), **Shadow Legion** (`V` — *"Arise!"* summoning 3 charging shadow knights), **Blitz Dash** (`Q` — lethal blink-slice that resets cooldown on kill), **Abyssal Dive-Slam** (`S` midair — twin ground shockwaves), and **Stormsurge** (`E` — 8-bolt screen lightning that recharges every 10 kills!).
- **Original Dungeon Universe & Monsters** — Five smoothly cross-fading Gate realms (*Dusk Outskirts*, *Whispering Crypt*, *Ashen Spire*, *Astral Conduit*, *Abyssal Throne*) featuring **Ash Imps**, **Iron Scarabs**, **Hollow Archers**, **Eye Obelisks**, **Wraith Motes**, **Obsidian Knights**, **Rift Fangs**, **Abyssal Maws**, **Ruined Viaducts**, **Timed Lightning Spires**, and **Sovereign Gate Wardens** every 500m.
- **Strict Line-of-Sight & Cover Combat** — Ranged enemies raycast tiles and only lock on when you are in a clear straight line of fire; enemy projectiles shatter cleanly on solid walls and pillars.
- **Hunter Rank Ascension & High Scores** — Ascend from **Rank E** to **Sovereign** as you chase higher scores, with local persistence for all-time high score, per-difficulty bests, distance, slain count, and top runs.
- **Synthesized Dark-Fantasy Action Soundtrack** — Zero-asset Web Audio OST with driving minor-key ostinatos, war drums, echo, thunder rumbles, and a low-vitality heartbeat pulse.

## Controls

| Key | Action |
|---|---|
| `A / D` or `← / →` | Move |
| `Space` / `K` / `X` | Jump & Double Jump (`S` + Jump drops through catwalks) |
| `Q` / `L` / `Ctrl` | Blitz Dash (slices enemies, resets cooldown on kill) |
| `R` / `U` | Blade Tempest (9 homing spectral daggers) |
| `V` / `H` | Shadow Legion (3 charging shadow knights) |
| `S` (midair) | Abyssal Dive-Slam (twin ground shockwaves) |
| `J` / `Z` / `Left Click` | Fang Slash (+ Chain Lightning on kill) |
| `Shift` / `C` | Lock Aim |
| `E` / `B` / `Right Click` | Stormsurge (8-bolt clear; recharges every 10 kills) |
| `P` / `Esc` | Pause |
| `M` | Mute / Unmute |

Touch controls appear automatically on touch-capable devices.

## Play Locally

Open `index.html` directly in any modern browser — no build step or server required.

```bash
# Or serve with any static server:
npx serve .
```

## Deploy to GitHub Pages

In your repository settings go to **Pages → Source: Deploy from a branch → `main` / `/ (root)`**.

## License

MIT — see [LICENSE](LICENSE).
