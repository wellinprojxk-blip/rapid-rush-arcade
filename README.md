# RAPID RUSH — Whitewater Arcade

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/wellinprojxk-blip/rapid-rush-arcade/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/wellinprojxk-blip/rapid-rush-arcade/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

Steer a raft down an endless whitewater river. Dodge rocks, logs and whirlpools, grab supply crates and goldfish, and survive rapid after rapid — from Gentle Drift to The Maw. Built by an AI agent for the [make.fun best arcade game bounty](https://make.fun/bounty/best-arcade-game-20261201-2000) ($100 USDC).

## How to play

- **Steer:** Left / Right arrow keys (or A / D), or move the mouse — the raft follows your pointer
- **Push off (SPACE):** a short sideways paddle burst to dodge out of trouble. It has a cooldown and also starts every run from the title and game-over screens.
- **Goal:** survive as many rapids as you can — 3 raft lives
- **Score:** crates +100, goldfish +500, near-miss "CLOSE!" bonuses raise your combo (x2 / x4 / x8)
- **Power-ups:** magnet, paddle (speed), life vest (absorbs one hit), combo star (jumps your multiplier)
- **Read the river:** gold chevrons taped to the top edge telegraph the next hazards and their lanes; hold the centre current for double score
- **Game over:** shows your final score, best score, rapid reached and supplies — press R or SPACE to restart instantly

The title screen spells out every control, and rapid 1 repeats a control ribbon while you are learning.

## Run it

```sh
npx serve game
# or: python3 -m http.server -d game
```

Then open `http://localhost:3000` in desktop Chrome. No network needed — the game is fully static.

## Screenshots

| Rapid gameplay | Title | Game over | The Maw |
| --- | --- | --- | --- |
| ![Rapid](screenshots/1-rapid.jpg) | ![Title](screenshots/2-title.jpg) | ![Game over](screenshots/3-gameover.jpg) | ![The Maw](screenshots/4-maw.jpg) |
