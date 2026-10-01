# SunDry

An interactive laundry-drying simulator with a warm, sunny interface and an illustrated terrace. Explore how sunlight, shade, fabric, and manually set weather affect a drying day.

## Run locally

Requires Node.js 20.19+ or 22.12+ and npm.

```sh
npm ci
npm run dev
```

```sh
npm run build
npm run preview
```

## Explore a drying day

1. Choose an **Everyday mix**, **Light cotton**, **Towels & denim**, or **Delicates** load.
2. Try an **Open terrace** or **With obstacles**. Add, remove, or edit the height, distance, width, direction, and color of nearby obstacles.
3. Set temperature, humidity, cloud cover, and wind. Sunny, Breezy, and Overcast presets provide quick comparisons.
4. **Start simulation** advances solar time and accumulates drying progress. **Pause simulation** holds the load.
5. Scrub the clock to inspect sunlight at another time. Scrubbing pauses simulation without adding drying time.
6. **Reset** starts a fresh load at the configured start hour. Changing fabric also resets the load.

The timeline shows sunrise and sunset for the selected day of year at latitude 25° N. Simulation speeds range from 15 to 60 scenario minutes per real second. It stops one hour after sunset. Progress pauses overnight in this model, while daytime shade still contributes at a reduced rate. The direct-sun counter records only unblocked sunlight.

Sound alerts are off by default and can be enabled from the laundry card. The **How it works** panel explains the controls and model.

## What the readout means

The ring shows accumulated drying progress. **Est. remaining** is an estimate using the current weather and shadow state; conditions can change as the sun moves. **Direct sunshine** counts exposure to unblocked sunlight. Completed loads stay ready when they move into shade.

This is an illustrative software model, not a measured drying forecast. Weather is entered manually. There is no live feed or hardware connection, and the model has not been calibrated against laundry measurements. The terrace illustration reflects day/night and obstacle changes but is not a to-scale site plan. Solar noon is fixed at 12:00.

## Implementation

```text
src/App.jsx                       Simulation state and dashboard
src/App.css                       Interface design and responsive layout
src/components/Icon.jsx           Shared vector icons
src/components/controls/          Weather and timeline controls
src/components/simulation/        SVG terrace and obstacle editor
src/utils/                        Sun, shadow, and drying calculations
tests/                            Model and time-format regression checks
```

Built with React and Vite. The scene uses SVG rather than a continuous canvas-rendering loop. Motion is limited to a slight breeze in the laundry illustration and respects reduced-motion preferences.

```sh
npm run lint
npm test
```

The checks cover drying estimates, shade, changing conditions, fabric baselines, completion in shade, and minute rounding. Browser interaction checks cover the timeline, weather presets, fabric selection, adding obstacles, help, and responsive layout.

A measured calibration dataset would be needed before using the model for real-world timing.
