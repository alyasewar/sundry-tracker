// Shade on the washing, by casting rays from points on the garments toward
// the sun and testing them against the obstacles. The scene draws the same
// shapes, so what you see shaded is what the model counts as shaded.
//
// Frame: x east, y up, z south, metres. Rotations are about y, in degrees.

const D2R = Math.PI / 180;

/** How much light each kind of obstacle lets through. */
export const TRANSMISSION = { house: 0, wall: 0, fence: 0.35, tree: 0.22, sail: 0.12 };

/** The parts that cast shade, as oriented boxes and spheres. */
export function shadowShapes(o) {
  switch (o.type) {
    case 'tree':
      return [{ kind: 'sphere', cx: o.x, cy: o.h - o.r, cz: o.z, r: o.r }];
    case 'house': {
      const roof = Math.min(o.w, o.d) * 0.35;
      return [
        { kind: 'box', cx: o.x, cy: o.h / 2, cz: o.z, hx: o.w / 2, hy: o.h / 2, hz: o.d / 2, rot: o.rot },
        // The pitched roof, approximated by a box half as wide on top.
        { kind: 'box', cx: o.x, cy: o.h + roof / 2, cz: o.z, hx: o.w / 2, hy: roof / 2, hz: o.d / 4, rot: o.rot },
      ];
    }
    case 'sail':
      return [{ kind: 'box', cx: o.x, cy: o.h, cz: o.z, hx: o.w / 2, hy: 0.03, hz: o.d / 2, rot: o.rot }];
    default:
      return [{ kind: 'box', cx: o.x, cy: o.h / 2, cz: o.z, hx: o.w / 2, hy: o.h / 2, hz: o.d / 2, rot: o.rot }];
  }
}

function hitsBox(p, v, b) {
  // Into the box's own frame, where it is axis-aligned.
  const c = Math.cos(-b.rot * D2R), s = Math.sin(-b.rot * D2R);
  const px = p.x - b.cx, pz = p.z - b.cz;
  const ox = px * c - pz * s, oz = px * s + pz * c, oy = p.y - b.cy;
  const dx = v.x * c - v.z * s, dz = v.x * s + v.z * c, dy = v.y;
  let tmin = 1e-6, tmax = Infinity;
  for (const [o, d, h] of [[ox, dx, b.hx], [oy, dy, b.hy], [oz, dz, b.hz]]) {
    if (Math.abs(d) < 1e-12) {
      if (Math.abs(o) > h) return false;
    } else {
      let t1 = (-h - o) / d, t2 = (h - o) / d;
      if (t1 > t2) [t1, t2] = [t2, t1];
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) return false;
    }
  }
  return true;
}

function hitsSphere(p, v, s) {
  const ox = p.x - s.cx, oy = p.y - s.cy, oz = p.z - s.cz;
  const b = ox * v.x + oy * v.y + oz * v.z;
  const c = ox * ox + oy * oy + oz * oz - s.r * s.r;
  const disc = b * b - c;
  if (disc < 0) return false;
  return -b + Math.sqrt(disc) > 1e-6; // some of the sphere lies sunward
}

/** Fraction of direct sun reaching one point (1 = full sun). */
export function sunAtPoint(p, sun, obstacles) {
  if (sun.y <= 0) return 0;
  let light = 1;
  for (const o of obstacles) {
    const hit = shadowShapes(o).some((sh) => (sh.kind === 'box' ? hitsBox(p, sun, sh) : hitsSphere(p, sun, sh)));
    if (hit) light *= TRANSMISSION[o.type] ?? 0;
    if (light === 0) break;
  }
  return light;
}

/**
 * Points spread over the hanging garments: a grid across each garment's face,
 * from the line down to its hem.
 */
export function garmentPoints(line, garment, count) {
  const pts = [];
  const c = Math.cos(line.rot * D2R), s = Math.sin(line.rot * D2R);
  const span = count * (garment.width + 0.08);
  for (let g = 0; g < count; g++) {
    const left = -span / 2 + g * (garment.width + 0.08);
    for (const fx of [0.2, 0.5, 0.8]) {
      for (const fy of [0.15, 0.5, 0.85]) {
        const along = left + fx * garment.width;
        pts.push({
          x: line.x + along * c,
          y: line.height - fy * garment.length,
          z: line.z - along * s,
        });
      }
    }
  }
  return pts;
}

export function sunlitFraction(points, sun, obstacles) {
  if (sun.y <= 0 || points.length === 0) return 0;
  let sum = 0;
  for (const p of points) sum += sunAtPoint(p, sun, obstacles);
  return sum / points.length;
}
