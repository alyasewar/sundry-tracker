# SunDry Tracker

A browser simulator for exploring how sunlight, nearby obstacles, and weather affect a clothes-drying scenario. A canvas scene shows the sun and shadows while an LCD-style panel tracks drying progress and direct sun exposure.

## Try it locally

Requires Node.js 20.19+ or 22.12+ and npm.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. To check a production build:

```sh
npm run build
npm run preview
```

## Explore a scenario

1. Set the day of year and start hour, then press **Reset**.
2. Add or edit obstacles to change shadows around the clothes hanger.
3. Adjust temperature, humidity, wind, and cloud cover.
4. Press **Simulate** to advance the clock; **Pause** stops it.
5. Use the time slider to inspect a different time of day. This pauses simulation without adding exposure. **Reset** clears accumulated progress.

Sound alerts can be turned off. During simulation, three minutes of scenario time pass every 100 milliseconds. Drying progresses more slowly in shade; the sun counter records only direct sunlight.

## What this demonstrates

- React state and simulation controls
- Canvas rendering of sun position, obstacles, and shadows
- An environmental drying-rate model and progress display
- Editable scenarios and synthesized audio alerts

This is a software prototype using an illustrative model. Weather is entered manually; there is no live weather feed or Raspberry Pi connection. The model estimates relative behavior and has not been calibrated against measured laundry drying times. **Est. Time** is the approximate total duration for a fresh load under the current conditions, rather than the time remaining for the current load.

## Project structure

```text
src/App.jsx                       Simulation state and controls
src/components/controls/          Time and weather inputs
src/components/lcd/               LCD display
src/components/simulation/        Scene and obstacle controls
src/utils/                        Sun, shadow, and drying calculations
tests/                            Drying-model regression checks
```

```sh
npm run lint
npm test
```

## Remaining polish

- Keyboard and screen-reader labels for the weather and obstacle controls
- Validation of empty numeric inputs
- A measured calibration dataset if the model is developed further
