# ISOTOPE

Cyclotron Half-Life Gyroscope Containment Game.

## Overview

Operate half-life gyroscope rigs mounted across concentric cyclotron containment rings. Precess nested 3D gimbal rings inside each unit to stabilize tilting platforms against external jolts and chain resonance combos.

## Core Mechanics

- **Half-Life Spin Decay (`T½`)**: Each gyroscope rotor loses angular momentum exponentially over time, reducing gyroscopic stiffness.
- **Gimbal Precession**: Target a rig and drag toward the cyan counter-tilt arc (or use `WASD` / Arrow keys) to precess the outer and inner gimbal rings into phase lock.
- **External Jolts & Parries**: Telegraphed sector jolts, ring shockwaves, beam shears, and quench surges disturb platforms. Stabilizing within `0.75s` of impact triggers a **Jolt Parry**.
- **Combo Chains**: Rapidly stabilizing rigs in sequence sends resonance damping waves across containment rings.

## Controls

- `Click / Drag` on a rig: Precess gimbals toward counter-tilt arc
- `1`–`6` or `Tab` / `Q` / `E`: Select or cycle gyroscope rigs
- `W A S D` or `Arrow Keys`: Apply precession torque
- `Space`: Harmonic Snap / Excite
- `P` / `Esc`: Pause
- `M`: Mute audio

## Running Locally

```powershell
python -m http.server 8080
```

Then open `http://localhost:8080` in your browser.
