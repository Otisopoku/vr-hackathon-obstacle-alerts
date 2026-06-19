# VR Lab Assistant — Obstacle & Safety Warnings

A-Frame demo for proximity-based lab safety alerts. Walk toward hazards to see escalating warnings.

## Quick start

```bash
# From project root — any static server works
npx --yes serve .
# or: python -m http.server 8080
```

Open `http://localhost:3000` (or `:8080`), then:

- **Desktop:** WASD + mouse to move and look
- **VR headset:** Enter VR from the browser (WebXR)

## How it works

| Piece | Role |
|-------|------|
| `hazard-zone` | Invisible trigger on each hazard; detects camera distance |
| `safety-manager` | On `<a-scene>`; picks the highest-priority alert and updates HUD |
| Obstacle meshes | Visible lab objects (shelf, fume hood, hot plate, etc.) |
| `.hazard-indicator` | Semi-transparent sphere showing warning radius |

### Distance bands

- **Outer radius** — soft warning (“Approaching…”)
- **Inner radius** — strong warning (“Too close…”)

### Severity levels

- `info` — blue (wet floor, reminders)
- `caution` — orange (hot plate, centrifuge)
- `danger` — red (chemicals, fume hood, bio waste)

## Add a new obstacle

1. Copy any hazard block in `index.html` (visual mesh + `hazard-zone` entity).
2. Set `position`, `label`, `message`, `type`, `severity`, and radii.
3. Match the `hazard-zone` entity position to the obstacle center.

Example:

```html
<a-entity id="hazard-laser" position="1 1 0">
  <a-box width="0.4" height="0.4" depth="0.4" color="#e63946"></a-box>
  <a-sphere class="hazard-indicator" radius="2"
    material="color: #ef5350; transparent: true; opacity: 0.08; side: double"></a-sphere>
</a-entity>
<a-entity
  hazard-zone="
    type: radiation;
    severity: danger;
    label: Laser Table;
    message: Never look into the beam path. Wear assigned laser goggles.;
    outerRadius: 2;
    innerRadius: 0.8
  "
  position="1 1 0"
></a-entity>
```

## Team integration

- **Procedure steps:** Disable or mute hazards until the relevant lab step starts.
- **Incident log:** `#incident-log` lists recent warnings for demos.
- **Shared config:** Move hazard definitions to a JSON file if the team adds many scenes.

## Files

```
index.html          — Lab scene + obstacles
js/safety-system.js — hazard-zone & safety-manager components
css/styles.css      — HUD styling
```
