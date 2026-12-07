# G1206 – Cryo Gyroscope

**Genre:** Strategy  
**Difficulty:** Medium  
**Game ID:** G1206  
**Platform:** Web Browser  
**Technology:** HTML5, CSS3, JavaScript, Canvas

## About the Game

Cryo Gyroscope is a 2D strategy game set inside futuristic cryogenic storage vaults.

Players control frost-valve gyroscope arrays by rotating gimbal rings and managing gyroscope precession. The main objective is to stabilize tilting platforms against external jolts while balancing supply throughput between two competing output chutes.

Players must also avoid brittle frost fractures and maintain system stability to complete all three levels.

## Gameplay Objective

- Control the frost-valve gyroscope.
- Rotate and align gimbal rings.
- Stabilize platforms against external jolts.
- Balance supply between two output chutes.
- Avoid dangerous brittle frost fractures.
- Complete all three levels successfully.

## Game Levels

### Level 1 – Cryogenic Training Vault

- Introduces basic gyroscope controls.
- Teaches gimbal ring alignment.
- Focuses on platform stabilization.
- Includes controlled external jolts.
- No active cycling frost fractures.

### Level 2 – Frost Fracture Vault

- Introduces moving brittle frost fractures.
- Requires improved gyroscope control.
- Increases external jolt intensity.
- Challenges players to balance both output chutes.

### Level 3 – Cryo Core Meltdown

- Provides the highest difficulty.
- Introduces multiple gyroscope control challenges.
- Includes faster moving frost fractures.
- Requires precise platform stabilization.
- Challenges players to maintain balanced supply throughput.

## Controls

| Key / Button | Action |
|---|---|
| A / Left Arrow | Rotate gyroscope left (tap or hold) |
| D / Right Arrow | Rotate gyroscope right (tap or hold) |
| Space | Activate frost valve |
| P / Escape | Pause or resume game |
| Enter | Start game / Play again |
| R | Restart current level |
| Left / Right Button (click or hold) | Rotate gyroscope left or right |
| Activate / Pause / Sound / Level Buttons | Activate valve, pause, toggle audio, or switch vault |
| Restart Button | Restart the current vault level |

## Features
- Three cryogenic vault levels with direct vault selection buttons.
- 2D HTML5 Canvas strategy gameplay with delta-time scaled physics.
- Gyroscope alignment arc and platform safe-tilt indicator.
- Balanced throughput tracking across competing Left and Right output chutes.
- Moving brittle frost fracture hazards with collision cooldowns and external jolts.
- Animated cryogenic mist, spinning inner gimbal ring, pulsing energy orb, screen shake, and floating popups.
- Synthesized Web Audio API cryo sound effects with mute toggle.
- Persistent Best Score saved in `localStorage`.
- Pause/resume overlay, ARIA live announcements, and `prefers-reduced-motion` support.

## Project Structure

```text
Cryo-Gyroscope/
│
├── index.html
├── style.css
├── game.js
├── README.md
├── .gitignore
└── tests/
    └── game.test.js
```

## Running Tests
Requires Node.js (v18+):

```bash
node --test tests/game.test.js
```
