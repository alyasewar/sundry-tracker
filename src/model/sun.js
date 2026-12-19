// Solar position and clear-sky irradiance.
//
// Position follows the NOAA solar calculator (after Meeus), good to well under
// a degree, which is far finer than any shadow on a washing line needs.
// Azimuth is measured clockwise from north; altitude includes refraction.

const D2R = Math.PI / 180;
const R2D = 180 / Math.PI;

export function julianDay(date) {
  return date.getTime() / 86400000 + 2440587.5;
}

export function sunPosition(date, lat, lon) {
  const jc = (julianDay(date) - 2451545) / 36525;
  const L0 = (280.46646 + jc * (36000.76983 + jc * 0.0003032)) % 360;
  const M = 357.52911 + jc * (35999.05029 - 0.0001537 * jc);
  const e = 0.016708634 - jc * (0.000042037 + 0.0000001267 * jc);
  const C =
    Math.sin(M * D2R) * (1.914602 - jc * (0.004817 + 0.000014 * jc)) +
    Math.sin(2 * M * D2R) * (0.019993 - 0.000101 * jc) +
    Math.sin(3 * M * D2R) * 0.000289;
  const trueLong = L0 + C;
  const omega = 125.04 - 1934.136 * jc;
  const lambda = trueLong - 0.00569 - 0.00478 * Math.sin(omega * D2R);
  const eps0 = 23 + (26 + (21.448 - jc * (46.815 + jc * (0.00059 - jc * 0.001813))) / 60) / 60;
  const eps = eps0 + 0.00256 * Math.cos(omega * D2R);
  const decl = Math.asin(Math.sin(eps * D2R) * Math.sin(lambda * D2R)) * R2D;

  const y = Math.tan((eps / 2) * D2R) ** 2;
  const eqTime =
    4 * R2D *
    (y * Math.sin(2 * L0 * D2R) -
      2 * e * Math.sin(M * D2R) +
      4 * e * y * Math.sin(M * D2R) * Math.cos(2 * L0 * D2R) -
      0.5 * y * y * Math.sin(4 * L0 * D2R) -
      1.25 * e * e * Math.sin(2 * M * D2R));

  const utcMin = date.getUTCHours() * 60 + date.getUTCMinutes() + date.getUTCSeconds() / 60;
  let tst = (utcMin + eqTime + 4 * lon) % 1440;
  if (tst < 0) tst += 1440;
  let ha = tst / 4 - 180;

  const zen = Math.acos(
    Math.sin(lat * D2R) * Math.sin(decl * D2R) +
      Math.cos(lat * D2R) * Math.cos(decl * D2R) * Math.cos(ha * D2R),
  ) * R2D;
  let alt = 90 - zen;

  // Refraction (Saemundsson), so sunrise matches what you see.
  if (alt > -1) alt += 1.02 / Math.tan((alt + 10.3 / (alt + 5.11)) * D2R) / 60;

  const azRad = Math.atan2(
    Math.sin(ha * D2R),
    Math.cos(ha * D2R) * Math.sin(lat * D2R) - Math.tan(decl * D2R) * Math.cos(lat * D2R),
  );
  const az = (azRad * R2D + 180 + 360) % 360;
  return { alt, az, decl };
}

/** Unit vector toward the sun in the scene frame: x east, y up, z south. */
export function sunVector({ alt, az }) {
  const a = alt * D2R, z = az * D2R;
  return { x: Math.sin(z) * Math.cos(a), y: Math.sin(a), z: -Math.cos(z) * Math.cos(a) };
}

/**
 * Clear-sky beam and diffuse irradiance, W/m², from altitude alone.
 * Beam: Meinel's air-mass fit. Global: Haurwitz. Diffuse is the remainder.
 */
export function clearSky(alt) {
  if (alt <= 0) return { dni: 0, dhi: 0, ghi: 0 };
  const s = Math.sin(alt * D2R);
  const am = 1 / (s + 0.50572 * (alt + 6.07995) ** -1.6364); // Kasten & Young
  const dni = 1353 * 0.7 ** (am ** 0.678);
  const ghi = 1098 * s * Math.exp(-0.057 / s);
  const dhi = Math.max(0, ghi - dni * s);
  return { dni, dhi, ghi };
}

/**
 * Irradiance under a given cloud fraction (0–1). Global follows Kasten &
 * Czeplak; the beam is cut in proportion to the cloud cover and what it loses
 * partly returns as diffuse light.
 */
export function cloudySky(alt, cloud) {
  const c = clearSky(alt);
  if (c.ghi === 0) return c;
  const ghi = c.ghi * (1 - 0.75 * cloud ** 3.4);
  const dni = c.dni * Math.max(0, 1 - cloud) ** 1.5;
  const s = Math.sin(alt * D2R);
  const dhi = Math.max(0, ghi - dni * s);
  return { dni, dhi, ghi };
}

/** Sunrise and sunset for the local day containing `date`, by scanning. */
export function sunTimes(date, lat, lon) {
  const day = new Date(date);
  day.setHours(0, 0, 0, 0);
  let rise = null, set = null, prev = sunPosition(day, lat, lon).alt;
  for (let m = 5; m <= 1440; m += 5) {
    const t = new Date(day.getTime() + m * 60000);
    const a = sunPosition(t, lat, lon).alt;
    if (prev < -0.833 && a >= -0.833 && !rise) rise = t;
    if (prev >= -0.833 && a < -0.833) set = t;
    prev = a;
  }
  return { rise, set };
}
