# HYPERDRIFT AG — Anti-Gravity Multiplayer Kart Racing (2–10 Players)

A complete, 3D browser-based online multiplayer anti-gravity kart racing game powered by **Three.js**, **React + Vite + TypeScript**, **Node.js + Express + Socket.io**, and procedural **Web Audio API** synthesis — with zero external asset dependencies.

## Features
- **All 10 Procedural Anti-Gravity Tracks** (`client/src/maps/`): Neon Loopway (360° magnetic loop + split boost rails), Mirage Solar Canyon (wall-rides + solar flares + quicksand), Bio-Dome Canopy (corkscrew + bounce mushrooms), Magma Foundry (upside-down ceiling tunnel + molten slag geysers), Cloudburst Spire (zero-G glide ramps + crosswinds), Cryo Glacier Tube (ice half-pipe + falling icicles), Sunken Atlantis Trench (glass underwater speed tubes + alternating currents), Orbital Ring Station (low-G mega-jumps + sliding blast doors), Clockwork Citadel (sideways vertical brass gears + swinging pendulums), and Quantum Prism Grid (disappearing holo-tiles + phase-shift portals).
- **All 18 Playable 3D Cartoon Characters** (`client/src/characters/`): Expressive studio-lit 3D drivers (Baby Turbo, Baby Tiara, Spooky Boo, Shell Hopper, Shroomie, Berry Cap, Red Ace, Green Dash, Princess Aura, Princess Ember, Dino Hop, Spike Jr., Gold Wrek, Violet Sly, Kong Smash, King Draco, Phantom King, and Chomp Bloom) seated live inside every kart with animated steering, head-turning, boost cheers, and real 3D rendered roster portraits.
- **All 20 Playable Sculpted Kart Models** (`client/src/karts/`): 5 Featherweight, 5 All-Rounder, 5 Heavyweight, and 5 Anti-Grav Tech karts with rounded clearcoat bodywork, custom racing liveries & checkered pods, chunky treaded tires with sidewall lettering, suspension coils, rotating steering wheels, twin chrome exhausts, animated wheel-to-hover transformations, exact 1–10 `SPD / ACC / DRF / WGT` stats, and a PBR studio-lit 3D garage showcase.
- **All 10 Combat Weapons & Power-Ups** (`client/src/weapons/`): EMP Pulse Mine (3 charges), Aegis Holo-Shield, Homing Plasma Orb, Ricochet Disc, Gravity Bomb, Polarity Scrambler, Overdrive Nitro, Grapple Tether, Apex Strike Drone, and Hyper-Warp Phantom with percentile-based drop scaling.
- **All 4 Multiplayer Game Modes**: Grand Prix Cup (4-race cumulative `15→1` pts), Knockout Elimination (30s or per-lap elimination + Spectator Drone Cam), Team Clash (Cyan vs Magenta up to 5v5, no friendly fire, shield sharing), and Chaos Customizer (100cc/150cc/200cc, 1–9 laps, 4 weapon presets).
- **30-Second Between-Race Loop**: 10s Podium & Scoreboard (with **Most Hits Landed** & **Drift King** awards) → 15s Simultaneous Map Vote Roulette + Quick Kart Swap Drawer → 5s Starting Grid Countdown.

## Controls
| Action | Keyboard | Gamepad |
| :--- | :--- | :--- |
| Drive / Accelerate | `W` or `↑` | `RT` / `A` |
| Brake / Reverse | `S` or `↓` | `LT` / `B` |
| Steer | `A` / `D` or `←` / `→` | Left Stick |
| Hop & 3-Tier Drift | `Space` or `Shift` | `RB` / `LB` |
| Fire / Use Weapon | `E` or `F` | `X` / `Y` |
| Drop / Fire Backward | `S` + `E` | `LT` + `X` |
| Respawn on Track | `R` | `Back` / `Select` |
| Spectator Drone Cam (Knockout) | `Q` / `]` Cycle, `C` Orbit | — |

## Quick Start

### 1. Install Dependencies
```bash
npm run install:all
```

### 2. Development Mode (Client + Server with Hot Reload)
```bash
npm run dev
```
- Client dev server: `http://localhost:5173`
- Socket.io & Express server: `http://localhost:3000`

### 3. Production Build & Single-Port Server
```bash
npm run build
npm start
```
Open `http://localhost:3000` in your browser. Express serves both the compiled static client bundle (`/client/dist`) and Socket.io multiplayer on **port 3000** (or `$PORT`).

### 4. Deploy Free on Render (Single Web Service)
Push this repository to GitHub and create a **New Web Service** on Render:
- **Runtime:** `Node`
- **Build Command:** `npm run render-build`
- **Start Command:** `npm start`
- **Plan:** `Free`

Render injects `PORT` automatically; Express binds `0.0.0.0:$PORT`, serves the compiled `/client/dist` frontend and Socket.io multiplayer on the same origin, and supports instant `?room=XXXXX` friend invite URLs.

### 5. Play Online Locally via Cloudflare Tunnel (Optional)
With `npm start` running on port `3000`, open a second terminal and run:
```bash
npx cloudflared tunnel --url http://localhost:3000
```
Share the generated `https://*.trycloudflare.com` URL (or click **COPY INVITE URL** inside the Lobby) — friends who open the `?room=XXXXX` invite link will have your room code pre-filled automatically!
