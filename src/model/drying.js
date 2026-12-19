// How long washing takes to dry on the line, from an energy balance.
//
// A wet garment dries like any wet surface: water leaves as fast as the
// sunshine and the air can carry it away. The rate per square metre of cloth
// comes from Penman's equation for a wet surface,
//
//     λE = (Δ·Rn + ρ·cp·VPD / ra) / (Δ + γ)
//
// where Rn is the radiation the cloth absorbs (sun on the face turned toward
// it, light from the sky and the ground, minus what it radiates away), VPD is
// how dry the air is, and ra is how hard it is for the wind to carry vapour
// off the surface (shorter in a breeze). Once the cloth is down to its last
// few tens of percent of water, the water has to travel from inside the
// fibres and the rate falls off in proportion: the familiar "nearly dry for
// ages" stretch. Rain on uncovered washing puts water back.
//
// Not calibrated against a laboratory; the physics is standard and the
// garment figures are typical. Treat the result as a good estimate, not a
// promise to the minute.

import { sunPosition, sunVector, cloudySky } from './sun.js';
import { sunlitFraction } from './shade.js';

const D2R = Math.PI / 180;
const SIGMA = 5.670e-8;
const LAMBDA = 2.45e6; // J/kg, latent heat of vaporisation
const GAMMA = 0.066; // kPa/K, psychrometric constant
const RHO_CP = 1206; // J/m³/K, air
const HANG_EXPOSURE = 0.75; // share of the cloth surface that really dries freely

/**
 * Typical garments. `area` is one side as it hangs, m²; `dry` is the dry mass,
 * kg; `critical` is the water fraction (of dry weight) below which water has
 * to come out of the fibres and drying slows. Thick weaves reach it sooner.
 * A sheet is folded over the line, so it hangs at half its size.
 */
export const GARMENTS = {
  tee: { label: 'T-shirts', dry: 0.16, area: 0.3, width: 0.5, length: 0.7, holds: 1.0, critical: 0.25 },
  jeans: { label: 'Jeans', dry: 0.65, area: 0.48, width: 0.45, length: 1.0, holds: 1.0, critical: 0.5 },
  towel: { label: 'Towels', dry: 0.5, area: 0.7, width: 0.7, length: 1.0, holds: 1.25, critical: 0.45 },
  sheet: { label: 'Bed sheet', dry: 0.7, area: 1.3, width: 1.6, length: 0.8, holds: 1.0, critical: 0.25 },
};

/**
 * Water left in cotton after the spin, as a fraction of dry weight. Roughly the
 * residual-moisture figures on EU washing machine labels.
 */
export const SPIN = { 0: 1.6, 800: 0.72, 1000: 0.62, 1200: 0.53, 1400: 0.48, 1600: 0.44 };

/** Fraction of sunlight the fabric absorbs. */
export const COLOURS = { light: 0.35, mid: 0.6, dark: 0.85 };

export function satVapour(t) {
  return 0.6108 * Math.exp((17.27 * t) / (t + 237.3)); // kPa
}

/**
 * Evaporation from one square metre of wet cloth, kg/s, with the parts of the
 * energy that drove it.
 *
 * w: { temp °C, rh 0–1, wind m/s at 10 m, cloud 0–1 }
 * light: { direct W/m² on the sunny face, dhi, ghi } (already shaded)
 * opts: { absorb, shelter }
 */
export function evaporationRate(w, light, opts) {
  const T = w.temp, Tk = T + 273.15;
  const es = satVapour(T);
  const vpd = es * (1 - w.rh);
  const delta = (4098 * es) / (T + 237.3) ** 2;

  // Wind at washing height, out of the open field and into a garden.
  const u = Math.max(0.2, w.wind * 0.7 * opts.shelter);
  const hc = 5.7 + 3.8 * u; // W/m²/K, McAdams, flat plate in wind
  const ra = RHO_CP / hc;

  // Shortwave, averaged over both faces: the beam on one, sky and ground
  // light on both (a vertical face sees half of each).
  const sw = opts.absorb * (light.direct / 2 + 0.5 * light.dhi + 0.5 * 0.2 * light.ghi);
  // Longwave: half of each face sees the sky, which is colder than the air
  // unless it is overcast.
  const eClear = 0.605 + 0.048 * Math.sqrt(10 * (w.rh * es)); // Brunt
  const eSky = Math.min(1, eClear * (1 + 0.22 * w.cloud ** 2));
  const lw = 0.5 * 0.95 * SIGMA * Tk ** 4 * (eSky - 1);
  const rn = sw + lw;

  const radiative = (delta * rn) / (delta + GAMMA);
  const aero = (RHO_CP * vpd) / ra / (delta + GAMMA);
  const le = Math.max(0, radiative + aero);
  return {
    rate: le / LAMBDA,
    sun: Math.max(0, radiative),
    air: aero,
    rn,
  };
}

/**
 * Run a load from `start` until dry (or for `hours`), in five-minute steps.
 *
 * weatherAt(date) → { temp, rh, wind, cloud, rain mm/h, dni?, dhi? }
 * Returns the time series, the moment it is dry (or null), and what did the
 * work.
 */
export function simulate({
  start, lat, lon, weatherAt, garment, count = 1, spin = 1000, colour = 'mid',
  line, obstacles, points, shelter = 1, hours = 24, stepMin = 5, covered = false,
}) {
  const g = GARMENTS[garment];
  const dry = g.dry * count;
  // One side. Cloth on a line folds over at the pegs and creases where it
  // hangs, and garments shelter each other, so not all of it is exposed.
  const area = g.area * count * HANG_EXPOSURE;
  const capacity = dry * 2.0 * g.holds; // cotton holds about twice its weight
  let water = Math.min(capacity, dry * (SPIN[spin] ?? 0.62) * g.holds);
  const startWater = water;
  const series = [];
  let doneAt = null;
  let sunJ = 0, airJ = 0, rained = false, sunMinutes = 0;
  const n = Math.round((hours * 60) / stepMin);
  const dt = stepMin * 60;
  const normalAz = line.rot + 90; // the line runs east–west at rot 0

  for (let i = 0; i <= n; i++) {
    const t = new Date(start.getTime() + i * dt * 1000);
    const w = weatherAt(t);
    const pos = sunPosition(t, lat, lon);
    const sunV = sunVector(pos);
    const sky = w.dni != null ? { dni: w.dni, dhi: w.dhi, ghi: w.ghi } : cloudySky(pos.alt, w.cloud);
    const lit = pos.alt > 0 ? sunlitFraction(points, sunV, obstacles) : 0;
    // Beam on the face turned to the sun.
    const cosInc = pos.alt > 0 ? Math.cos(pos.alt * D2R) * Math.abs(Math.cos((pos.az - normalAz) * D2R)) : 0;
    const direct = sky.dni * cosInc * lit;
    if (doneAt === null && pos.alt > 0 && lit > 0.5 && sky.dni > 120) sunMinutes += stepMin;

    // Equilibrium: cotton keeps a few percent of water from the air itself.
    const eq = dry * (0.02 + 0.09 * w.rh);
    const critical = dry * g.critical;
    const e = evaporationRate(w, { direct, dhi: sky.dhi, ghi: sky.ghi }, { absorb: COLOURS[colour], shelter });
    const falling = Math.max(0, Math.min(1, (water - eq) / Math.max(1e-6, critical - eq)));
    let dm = e.rate * 2 * area * falling * dt;

    const raining = !covered && (w.rain ?? 0) > 0.1;
    if (raining) {
      // Rain soaks what it lands on: a hanging garment catches roughly its
      // own area of slanting rain.
      dm = -Math.min(capacity - water, (w.rain / 3600) * area * dt);
      rained = true;
    } else if (doneAt === null) {
      const share = e.sun + e.air || 1;
      sunJ += (dm * e.sun) / share;
      airJ += (dm * e.air) / share;
    }

    series.push({
      t, water, pct: Math.max(0, Math.min(100, 100 * (1 - (water - eq) / Math.max(1e-6, startWater - eq)))),
      lit, alt: pos.alt, raining, ratePerHour: (dm / dt) * 3600,
    });

    if (doneAt === null && water <= eq + dry * 0.02) doneAt = t;
    // Keep going a little past dry, so a chart has somewhere to land.
    if (doneAt !== null && (t - doneAt >= 30 * 60000 || i * stepMin >= 60)) break;
    water = Math.max(eq, water - dm);
  }

  const total = sunJ + airJ || 1;
  return {
    series,
    doneAt,
    startWater,
    sunShare: sunJ / total,
    airShare: airJ / total,
    sunMinutes,
    rained,
  };
}

/** Weather as one fixed set of conditions, for the manual mode. */
export function constantWeather(w) {
  return () => w;
}

/**
 * Weather from Open-Meteo hourly arrays, interpolated between hours.
 * Radiation values there are averages over the preceding hour, so each is
 * centred half an hour earlier.
 */
export function forecastWeather(h) {
  const times = h.time.map((s) => new Date(s).getTime());
  return (date) => {
    const t = date.getTime();
    let i = times.findIndex((x) => x > t);
    if (i <= 0) i = i === 0 ? 1 : times.length - 1;
    const f = Math.max(0, Math.min(1, (t - times[i - 1]) / (times[i] - times[i - 1])));
    const lerp = (k) => h[k][i - 1] + (h[k][i] - h[k][i - 1]) * f;
    const rad = (k) => {
      const j = Math.min(times.length - 1, i + (f > 0.5 ? 1 : 0));
      const a = h[k][j - 1], b = h[k][j];
      const g = f > 0.5 ? f - 0.5 : f + 0.5;
      return a + (b - a) * g;
    };
    return {
      temp: lerp('temperature_2m'),
      rh: lerp('relative_humidity_2m') / 100,
      wind: lerp('wind_speed_10m'),
      cloud: lerp('cloud_cover') / 100,
      rain: h.precipitation[Math.max(0, i - 1 + (f > 0.5 ? 1 : 0))],
      dni: rad('direct_normal_irradiance'),
      dhi: rad('diffuse_radiation'),
      ghi: rad('shortwave_radiation'),
    };
  };
}

export const FORECAST_FIELDS = [
  'temperature_2m', 'relative_humidity_2m', 'wind_speed_10m', 'cloud_cover', 'precipitation',
  'shortwave_radiation', 'direct_normal_irradiance', 'diffuse_radiation',
];
