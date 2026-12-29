# Sundry

**How long will my washing take to dry?** Sundry puts your washing line in a 3D garden: the sun at its real position for your town and time, the shadows of your trees, walls and house, and today's forecast. Then it works out when the load will be dry.

![Sundry: a garden with a washing line, a care label of settings, and the drying time along the bottom](docs/screenshot.jpg)

## Using it

1. Search your town. The hourly forecast comes from [Open-Meteo](https://open-meteo.com): temperature, humidity, wind, cloud, rain, and the direct and diffuse sunshine.
2. The settings read like a care label. Press any line to change it: what's on the line and how many, the spin speed, the colour, when you hang it out.
3. Turn the line and add whatever stands near it: trees, walls, fences, a house, a shade sail. Drag them around and size them. The shade you see is the shade the model counts.
4. Read **Dry by** along the bottom. The curve shows the water left over time, above the stretches spent in sun, part shade, shade, night and rain. Drag it, use the arrow keys, or press play to watch the day go by.

If the forecast can't be reached, or you want to try a what-if, press the weather line and choose **Set it myself**.

## How it works out the time

Wet cloth dries like any wet surface: water leaves as fast as sunshine and air can carry it away. Every five minutes Sundry:

- **Places the sun** with the NOAA solar position equations, so altitude and azimuth match your town and date.
- **Checks for shade** by casting rays from points on every garment toward the sun and testing them against the trees (spheres), walls, fences, house and sail (boxes). Each lets a different share of the light through: a tree's canopy about a fifth, a fence about a third, a wall none.
- **Takes the sunshine** from the forecast's direct and diffuse radiation. In manual mode it uses a clear-sky model, with the air mass of [Kasten and Young](https://doi.org/10.1364/AO.28.004735) (1989), reduced for cloud after [Kasten and Czeplak](https://doi.org/10.1016/0038-092X(80)90391-6) (1980). The direct beam counts by the angle it strikes the face of the cloth, so the line's direction matters.
- **Computes evaporation** with [Penman's equation](https://doi.org/10.1098/rspa.1948.0037) (1948) for a wet surface: the radiation the cloth absorbs (more for dark colours), minus what it radiates to a cold clear sky, plus the drying power of the air. That depends on how far it is from saturated and on the wind at line height, which you set with **Exposure**.
- **Slows down at the end**: below a critical moisture (higher for thick weaves like denim and towelling) water has to travel out of the fibres, and the rate falls off. This is the familiar "nearly dry for ages" stretch.
- **Adds rain back** when it falls on uncovered washing.

The rate for each square metre of cloth is

$$\lambda E = \frac{\Delta\,R_n + \rho c_p\,D/r_a}{\Delta + \gamma}$$

where $R_n$ is the radiation the cloth keeps, $D$ is how far the air is from saturated, $r_a$ is how hard it is for wind to carry vapour away, $\Delta$ is the slope of the saturation curve, and $\gamma$ is the psychrometric constant.

The load starts with the water a washing machine leaves at that spin speed, from the residual-moisture figures on EU energy labels. It counts as dry when it's within 2% of what cotton holds from the air anyway.

The physics is standard. The garment figures are typical rather than measured, and no laundry was weighed to calibrate it. Treat the answer as a good estimate, not a promise to the minute.

## Run it

Requires Node.js 20.19+ or 22.12+.

```sh
npm ci
npm run dev
```

```sh
npm test        # sun position, shade and drying-time checks
npm run build
```

## Layout

```text
src/model/sun.js       Solar position, clear-sky and cloudy-sky radiation
src/model/shade.js     Ray-cast shade on the garments
src/model/drying.js    Energy-balance drying simulation, forecast adapter
src/scene/Yard.js      The three.js garden: sky, light, cloth, obstacles
src/App.jsx            Interface
tests/model.test.js    Model checks
```

Built with React, three.js and Vite. Weather and place search by Open-Meteo (CC BY 4.0).
