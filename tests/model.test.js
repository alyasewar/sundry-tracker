import process from 'node:process';
import test from 'node:test';
import assert from 'node:assert/strict';
import { sunPosition, sunTimes, clearSky, sunVector } from '../src/model/sun.js';
import { sunlitFraction, garmentPoints } from '../src/model/shade.js';
import { simulate, constantWeather, GARMENTS } from '../src/model/drying.js';

const AUH = { lat: 24.45, lon: 54.37 };
const line = { x: 0, z: 0, rot: 0, height: 1.8 };

test('sun at solar noon in Abu Dhabi, 19 December', () => {
  // Solar noon there is about 08:21 UTC.
  const p = sunPosition(new Date('2026-12-19T08:21:00Z'), AUH.lat, AUH.lon);
  assert.ok(Math.abs(p.alt - 42.2) < 0.6, `alt ${p.alt}`);
  assert.ok(Math.abs(p.az - 180) < 3, `az ${p.az}`);
});

test('sunrise in Abu Dhabi on 19 December is just before 07:00 local', () => {
  process.env.TZ = 'Asia/Dubai';
  const { rise, set } = sunTimes(new Date('2026-12-19T06:00:00Z'), AUH.lat, AUH.lon);
  const local = (d) => d.getUTCHours() + 4 + d.getUTCMinutes() / 60;
  assert.ok(local(rise) > 6.7 && local(rise) < 7.1, `rise ${rise.toISOString()}`);
  assert.ok(local(set) > 17.4 && local(set) < 17.7, `set ${set.toISOString()}`);
});

test('clear-sky beam is around 900 W/m² with the sun high', () => {
  const { dni } = clearSky(70);
  assert.ok(dni > 800 && dni < 1000, `dni ${dni}`);
});

test('a tall wall due south shades the line at noon', () => {
  const sun = sunVector({ alt: 40, az: 180 });
  const pts = garmentPoints(line, GARMENTS.tee, 3);
  const wall = { type: 'wall', x: 0, z: 1.5, w: 6, d: 0.3, h: 3, rot: 0 };
  assert.equal(sunlitFraction(pts, sun, [wall]), 0);
  assert.equal(sunlitFraction(pts, sun, []), 1);
  // The same wall on the north side casts its shadow away from the line.
  assert.equal(sunlitFraction(pts, sun, [{ ...wall, z: -1.5 }]), 1);
});

const pts = garmentPoints(line, GARMENTS.tee, 3);
function run(weather, extra = {}) {
  return simulate({
    start: new Date('2026-06-20T07:00:00Z'), lat: 51.5, lon: -0.1, // London, midsummer, 08:00 BST
    weatherAt: constantWeather(weather), garment: 'tee', count: 3, line, obstacles: [], points: pts, ...extra,
  });
}
const hours = (r) => (r.doneAt - r.series[0].t) / 3600000;
const sunny = { temp: 26, rh: 0.45, wind: 3, cloud: 0.05, rain: 0 };
const dull = { temp: 13, rh: 0.85, wind: 2, cloud: 1, rain: 0 };

test('T-shirts dry in about an hour or two on a warm sunny day', () => {
  const h = hours(run(sunny));
  assert.ok(h > 0.4 && h < 2.5, `${h} h`);
});

test('a cool overcast day takes several times longer', () => {
  const a = hours(run(sunny)), b = hours(run(dull));
  assert.ok(b > a * 2.5, `${a} vs ${b}`);
});

test('dark cloth, wind and a faster spin all help; shade hurts', () => {
  const base = hours(run(sunny));
  assert.ok(hours(run(sunny, { colour: 'dark' })) < base);
  assert.ok(hours(run({ ...sunny, wind: 7 })) < base);
  assert.ok(hours(run(sunny, { spin: 1400 })) < base);
  const wall = { type: 'house', x: 0, z: 2, w: 12, d: 4, h: 8, rot: 0 };
  assert.ok(hours(run(sunny, { obstacles: [wall] })) > base);
});

test('rain puts water back', () => {
  let n = 0;
  const showery = () => ({ ...sunny, rain: n++ > 2 && n < 8 ? 3 : 0 });
  const r = simulate({
    start: new Date('2026-06-20T07:00:00Z'), lat: 51.5, lon: -0.1, weatherAt: showery,
    garment: 'tee', count: 3, line, obstacles: [], points: pts,
  });
  assert.ok(r.rained);
  assert.ok(hours(r) > hours(run(sunny)));
});
