// The garden in three.js: sky, sun, washing line, garments and whatever
// stands between them and the sun. Imperative on purpose: React tells it what
// changed, it redraws, and nothing re-renders sixty times a second.

import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { sunVector } from '../model/sun.js';

const D2R = Math.PI / 180;

function canvasTexture(w, h, draw, repeat = 1) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = 4;
  return t;
}

function noise(ctx, w, h, base, spread, n = 9000, size = 2) {
  ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) {
    const v = (Math.random() - 0.5) * spread;
    ctx.fillStyle = `rgba(${v > 0 ? '255,255,255' : '0,0,0'},${Math.abs(v)})`;
    ctx.fillRect(Math.random() * w, Math.random() * h, size, size);
  }
}

// Garment silhouettes, drawn into an alpha mask so a finely divided plane can
// take the outline and still sway like cloth.
const SHAPES = {
  tee(ctx, w, h) {
    ctx.beginPath();
    ctx.moveTo(w * 0.36, 0); ctx.quadraticCurveTo(w * 0.5, h * 0.08, w * 0.64, 0);
    ctx.lineTo(w, h * 0.12); ctx.lineTo(w * 0.9, h * 0.34); ctx.lineTo(w * 0.79, h * 0.28);
    ctx.lineTo(w * 0.8, h); ctx.lineTo(w * 0.2, h); ctx.lineTo(w * 0.21, h * 0.28);
    ctx.lineTo(w * 0.1, h * 0.34); ctx.lineTo(0, h * 0.12); ctx.closePath(); ctx.fill();
  },
  jeans(ctx, w, h) {
    ctx.beginPath();
    ctx.moveTo(w * 0.08, 0); ctx.lineTo(w * 0.92, 0); ctx.lineTo(w, h);
    ctx.lineTo(w * 0.56, h); ctx.lineTo(w * 0.5, h * 0.3); ctx.lineTo(w * 0.44, h);
    ctx.lineTo(0, h); ctx.closePath(); ctx.fill();
  },
  towel(ctx, w, h) { ctx.fillRect(0, 0, w, h); },
  sheet(ctx, w, h) { ctx.fillRect(0, 0, w, h); },
};

const PALETTES = {
  light: ['#f3efe6', '#e9e4da', '#f6f1e7', '#dfe6ea'],
  mid: ['#6f93b8', '#c9785a', '#8aa77f', '#d7b25a'],
  dark: ['#283a57', '#2b2b2e', '#47343a', '#2f4436'],
};

export class Yard {
  constructor(canvas, { onSelect, onMove } = {}) {
    this.onSelect = onSelect;
    this.onMove = onMove;
    this.wind = 2;
    this.clock = new THREE.Clock();

    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true }));
    r.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.outputColorSpace = THREE.SRGBColorSpace;

    const scene = (this.scene = new THREE.Scene());
    scene.fog = new THREE.Fog(0xcfd8de, 40, 140);

    this.camera = new THREE.PerspectiveCamera(42, 1, 0.1, 2000);
    this.camera.position.set(7, 4.4, -12);
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.target.set(0, 1.2, 0);
    this.controls.enableDamping = true;
    this.controls.minDistance = 4;
    this.controls.maxDistance = 32;
    this.controls.maxPolarAngle = Math.PI * 0.49;

    this.sky = new Sky();
    this.sky.scale.setScalar(4000);
    Object.assign(this.sky.material.uniforms.turbidity, { value: 5 });
    this.sky.material.uniforms.rayleigh.value = 1.4;
    this.sky.material.uniforms.mieCoefficient.value = 0.004;
    this.sky.material.uniforms.mieDirectionalG.value = 0.82;
    scene.add(this.sky);

    this.hemi = new THREE.HemisphereLight(0xdfeaff, 0x5d6b3e, 0.9);
    scene.add(this.hemi);
    const sun = (this.sunLight = new THREE.DirectionalLight(0xfff1dc, 3));
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 120 });
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.03;
    sun.shadow.radius = 3;
    scene.add(sun, sun.target);

    this.buildGround();
    this.buildCompass();

    this.obstacleGroup = new THREE.Group();
    this.lineGroup = new THREE.Group();
    this.pathGroup = new THREE.Group();
    scene.add(this.obstacleGroup, this.lineGroup, this.pathGroup);
    this.ring = new THREE.Mesh(
      new THREE.RingGeometry(1, 1.08, 64),
      new THREE.MeshBasicMaterial({ color: 0xe8772e, transparent: true, opacity: 0.9 }),
    );
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.position.y = 0.02;
    this.ring.visible = false;
    scene.add(this.ring);

    this.sunDisc = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: canvasTexture(128, 128, (ctx) => {
          const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
          g.addColorStop(0, 'rgba(255,250,235,1)'); g.addColorStop(0.25, 'rgba(255,236,190,0.9)');
          g.addColorStop(1, 'rgba(255,220,160,0)');
          ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
        }),
        depthWrite: false, fog: false,
      }),
    );
    this.sunDisc.scale.setScalar(5);
    scene.add(this.sunDisc);

    this.uniforms = { uTime: { value: 0 }, uWind: { value: 0.3 }, uWet: { value: 1 } };
    this.setupPointer(canvas);
    this.resize = this.resize.bind(this);
    this.ro = new ResizeObserver(this.resize);
    this.ro.observe(canvas);
    this.resize();
    this.loop = this.loop.bind(this);
    this.raf = requestAnimationFrame(this.loop);
  }

  buildGround() {
    const grass = canvasTexture(512, 512, (ctx, w, h) => {
      noise(ctx, w, h, '#5f7a3c', 0.18, 30000, 2);
      for (let i = 0; i < 2200; i++) {
        ctx.strokeStyle = `rgba(${Math.random() > 0.5 ? '160,180,100' : '50,70,35'},0.25)`;
        const x = Math.random() * w, y = Math.random() * h;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.random() * 2 - 1, y - 4 - Math.random() * 4); ctx.stroke();
      }
    }, 24);
    const ground = new THREE.Mesh(
      new THREE.CircleGeometry(160, 64),
      new THREE.MeshStandardMaterial({ map: grass, roughness: 1 }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.scene.add(ground);
    this.ground = ground;
    this.buildGrass();

    const stone = canvasTexture(256, 256, (ctx, w, h) => {
      noise(ctx, w, h, '#d9d2c3', 0.08, 5000, 2);
      ctx.strokeStyle = 'rgba(120,110,95,0.35)'; ctx.lineWidth = 2;
      for (let i = 0; i <= 4; i++) {
        ctx.beginPath(); ctx.moveTo(0, (i * h) / 4); ctx.lineTo(w, (i * h) / 4); ctx.stroke();
        ctx.beginPath(); ctx.moveTo((i * w) / 4, 0); ctx.lineTo((i * w) / 4, h); ctx.stroke();
      }
    }, 2);
    const patio = new THREE.Mesh(new THREE.PlaneGeometry(6, 4.5), new THREE.MeshStandardMaterial({ map: stone, roughness: 0.95 }));
    patio.rotation.x = -Math.PI / 2;
    patio.position.y = 0.01;
    patio.receiveShadow = true;
    this.patio = patio;
    this.scene.add(patio);
  }

  buildGrass() {
    // Instanced blades over the lawn near the line; the texture carries the
    // rest out to the horizon.
    const blade = new THREE.PlaneGeometry(0.035, 0.22, 1, 3);
    blade.translate(0, 0.11, 0);
    const pos = blade.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      pos.setX(i, pos.getX(i) * (1 - y / 0.24));
    }
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, side: THREE.DoubleSide, roughness: 0.9 });
    const u = { uTime: { value: 0 } };
    this.grassUniforms = u;
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = u.uTime;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTime;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vec4 wp = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          float k = position.y / 0.22;
          transformed.x += k * k * 0.05 * sin(uTime * 1.6 + wp.x * 0.7 + wp.z * 0.4);
          transformed.z += k * k * 0.03 * sin(uTime * 1.3 + wp.z * 0.9);`);
    };
    const N = 60000;
    const mesh = new THREE.InstancedMesh(blade, mat, N);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), p = new THREE.Vector3();
    const c = new THREE.Color();
    for (let i = 0; i < N; i++) {
      const r = 15 * Math.sqrt(Math.random()), a = Math.random() * Math.PI * 2;
      p.set(Math.cos(a) * r, 0, Math.sin(a) * r);
      if (Math.abs(p.x) < 3.05 && Math.abs(p.z) < 2.3) { i--; continue; }
      e.set((Math.random() - 0.5) * 0.5, Math.random() * Math.PI, (Math.random() - 0.5) * 0.5);
      q.setFromEuler(e);
      const h = 0.55 + Math.random() * 0.9;
      sc.set(1, h, 1);
      m.compose(p, q, sc);
      mesh.setMatrixAt(i, m);
      c.setHSL(0.21 + Math.random() * 0.06, 0.38 + Math.random() * 0.2, 0.26 + Math.random() * 0.14);
      mesh.setColorAt(i, c);
    }
    mesh.receiveShadow = true;
    this.scene.add(mesh);
  }

  buildCompass() {
    for (const [label, ang] of [['N', 0], ['E', 90], ['S', 180], ['W', 270]]) {
      const tex = canvasTexture(128, 128, (ctx) => {
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.font = '600 84px Inter Tight, Helvetica, sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(label, 64, 68);
      });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
      m.rotation.x = -Math.PI / 2;
      m.rotation.z = -ang * D2R;
      const v = sunVector({ alt: 0, az: ang });
      m.position.set(v.x * 7.5, 0.03, v.z * 7.5);
      this.scene.add(m);
    }
  }

  /** Sun position: light, sky, exposure and the visible disc. */
  setSun(pos) {
    const v = sunVector(pos);
    const up = Math.max(0, Math.sin(pos.alt * D2R));
    this.sky.material.uniforms.sunPosition.value.set(v.x, v.y, v.z);
    this.sunLight.position.set(v.x * 40, Math.max(0.5, v.y * 40), v.z * 40);
    this.sunLight.target.position.set(0, 0, 0);
    this.sunLight.intensity = pos.alt > 0 ? 0.6 + 2.8 * Math.min(1, up * 2.2) : 0;
    const warm = new THREE.Color(0xffb36b).lerp(new THREE.Color(0xfff4e2), Math.min(1, up * 3));
    this.sunLight.color.copy(warm);
    this.hemi.intensity = 0.15 + 0.9 * Math.min(1, Math.max(0, (pos.alt + 6) / 20));
    this.renderer.toneMappingExposure = 0.32 + 0.38 * Math.min(1, Math.max(0, (pos.alt + 4) / 18));
    this.sunDisc.position.set(v.x * 60, v.y * 60, v.z * 60);
    this.sunDisc.visible = pos.alt > -1;
    this.scene.fog.color.set(pos.alt > 0 ? 0xd3dde3 : 0x2a3140);
  }

  /** The sun's arc for the day, with hour beads. */
  setSunPath(samples, formatHour) {
    this.pathGroup.clear();
    const pts = samples.filter((s) => s.alt > -2).map((s) => {
      const v = sunVector(s);
      return new THREE.Vector3(v.x * 26, Math.max(0, v.y) * 26, v.z * 26);
    });
    if (pts.length > 1) {
      const line = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(pts),
        new THREE.LineDashedMaterial({ color: 0xfff3d6, dashSize: 0.6, gapSize: 0.5, transparent: true, opacity: 0.85, fog: false }),
      );
      line.computeLineDistances();
      this.pathGroup.add(line);
    }
    for (const s of samples) {
      if (!s.onHour || s.alt < 1) continue;
      const v = sunVector(s);
      const bead = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8), new THREE.MeshBasicMaterial({ color: 0xfff3d6, fog: false }));
      bead.position.set(v.x * 26, v.y * 26, v.z * 26);
      this.pathGroup.add(bead);
      const tex = canvasTexture(128, 64, (ctx) => {
        ctx.fillStyle = 'rgba(255,255,255,0.92)';
        ctx.font = '500 40px JetBrains Mono, monospace';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(formatHour(s.t), 64, 34);
      });
      const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false, fog: false }));
      label.scale.set(1.6, 0.8, 1);
      label.position.set(v.x * 26, v.y * 26 + 0.9, v.z * 26);
      this.pathGroup.add(label);
    }
  }

  /** Line, posts and the garments pegged on it. */
  setLine(line, garmentKey, garment, count, colour) {
    this.lineGroup.clear();
    this.cloth = [];
    const span = Math.max(2.4, count * (garment.width + 0.08) + 0.6);
    const g = this.lineGroup;
    g.position.set(line.x, 0, line.z);
    g.rotation.y = line.rot * D2R;

    const metal = new THREE.MeshStandardMaterial({ color: 0x8b8e8f, roughness: 0.45, metalness: 0.6 });
    for (const sx of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, line.height + 0.15, 12), metal);
      post.position.set((sx * span) / 2, (line.height + 0.15) / 2, 0);
      post.castShadow = true;
      g.add(post);
    }
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(-span / 2, line.height, 0),
      new THREE.Vector3(0, line.height - 0.08, 0),
      new THREE.Vector3(span / 2, line.height, 0),
    );
    const rope = new THREE.Mesh(new THREE.TubeGeometry(curve, 32, 0.007, 6), new THREE.MeshStandardMaterial({ color: 0xf2f0ea }));
    rope.castShadow = true;
    g.add(rope);

    const mask = canvasTexture(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#fff'; SHAPES[garmentKey](ctx, w, h);
    });
    const weave = canvasTexture(256, 256, (ctx, w, h) => {
      noise(ctx, w, h, '#ffffff', 0.12, 9000, 1);
      if (garmentKey === 'towel') {
        ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fillRect(0, h * 0.82, w, h * 0.05);
      }
    });
    const palette = PALETTES[colour];
    const total = count * (garment.width + 0.08);
    for (let i = 0; i < count; i++) {
      const geo = new THREE.PlaneGeometry(garment.width, garment.length, 14, 18);
      geo.translate(0, -garment.length / 2, 0);
      const mat = new THREE.MeshStandardMaterial({
        color: palette[i % palette.length], map: weave, alphaMap: mask, alphaTest: 0.5,
        side: THREE.DoubleSide, roughness: 0.95,
      });
      const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, alphaMap: mask, alphaTest: 0.5 });
      for (const m of [mat, depth]) this.addSway(m, garment.length, i);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.customDepthMaterial = depth;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      const x = -total / 2 + i * (garment.width + 0.08) + garment.width / 2;
      mesh.position.set(x, line.height - 0.04, 0);
      g.add(mesh);
      this.cloth.push(mesh);
      for (const px of [-0.42, 0.42]) {
        const peg = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.07, 0.025), new THREE.MeshStandardMaterial({ color: 0xd9b46a }));
        peg.position.set(x + px * garment.width, line.height - 0.01, 0);
        g.add(peg);
      }
    }
  }

  addSway(material, length, seed) {
    const u = this.uniforms;
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, u);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>
          uniform float uTime; uniform float uWind;`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          float hang = clamp(-position.y / ${length.toFixed(3)}, 0.0, 1.0);
          float k = hang * hang;
          transformed.z += k * uWind * (0.55 + 0.35 * sin(uTime * 1.7 + ${seed}.0 * 1.3 + position.x * 3.0));
          transformed.z += k * 0.04 * sin(uTime * 4.3 + position.x * 9.0 + position.y * 6.0) * uWind;
          transformed.x += k * 0.03 * sin(uTime * 2.1 + ${seed}.0) * uWind;`);
      if (shader.fragmentShader.includes('#include <color_fragment>')) {
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <common>', `#include <common>
            uniform float uWet;`)
          .replace('#include <color_fragment>', `#include <color_fragment>
            diffuseColor.rgb *= 1.0 - 0.26 * uWet;`);
      }
    };
  }

  setWind(ms) { this.uniforms.uWind.value = Math.min(0.55, 0.05 + ms * 0.06); }
  /** 1 = soaking, 0 = dry: wet cloth reads darker. */
  setWet(f) { this.uniforms.uWet.value = Math.max(0, Math.min(1, f)); }

  setObstacles(list, selectedId) {
    this.obstacleGroup.clear();
    this.pickables = [];
    for (const o of list) {
      const grp = this.buildObstacle(o);
      grp.userData.id = o.id;
      grp.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; m.userData.id = o.id; this.pickables.push(m); } });
      this.obstacleGroup.add(grp);
    }
    const sel = list.find((o) => o.id === selectedId);
    this.ring.visible = !!sel;
    if (sel) {
      const rad = sel.type === 'tree' ? sel.r + 0.3 : Math.hypot(sel.w, sel.d) / 2 + 0.3;
      this.ring.scale.setScalar(rad);
      this.ring.position.set(sel.x, 0.02, sel.z);
    }
  }

  buildObstacle(o) {
    const g = new THREE.Group();
    g.position.set(o.x, 0, o.z);
    g.rotation.y = (o.rot || 0) * D2R;
    const plaster = (c) => new THREE.MeshStandardMaterial({
      color: c, roughness: 0.9,
      map: canvasTexture(128, 128, (ctx, w, h) => noise(ctx, w, h, '#ffffff', 0.08, 3000, 2), 2),
    });
    if (o.type === 'house') {
      const body = new THREE.Mesh(new THREE.BoxGeometry(o.w, o.h, o.d), plaster(0xeee6d8));
      body.position.y = o.h / 2;
      g.add(body);
      const roofH = Math.min(o.w, o.d) * 0.35;
      const shape = new THREE.Shape();
      shape.moveTo(-o.d / 2 - 0.25, 0); shape.lineTo(0, roofH); shape.lineTo(o.d / 2 + 0.25, 0); shape.closePath();
      const roof = new THREE.Mesh(
        new THREE.ExtrudeGeometry(shape, { depth: o.w + 0.4, bevelEnabled: false }),
        new THREE.MeshStandardMaterial({ color: 0xb4593b, roughness: 0.8 }),
      );
      roof.rotation.y = Math.PI / 2;
      roof.position.set(-o.w / 2 - 0.2, o.h, 0);
      g.add(roof);
      const glass = new THREE.MeshStandardMaterial({ color: 0x2d3b46, roughness: 0.2, metalness: 0.3 });
      for (const fx of [-0.28, 0.28]) {
        for (const side of [-1, 1]) {
          const win = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.1), glass);
          win.position.set(fx * o.w, o.h * 0.58, side * (o.d / 2 + 0.01));
          if (side < 0) win.rotation.y = Math.PI;
          g.add(win);
        }
      }
    } else if (o.type === 'wall') {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(o.w, o.h, o.d), plaster(0xd8cdb8));
      wall.position.y = o.h / 2;
      g.add(wall);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(o.w + 0.06, 0.06, o.d + 0.06), plaster(0xc9bda6));
      cap.position.y = o.h + 0.03;
      g.add(cap);
    } else if (o.type === 'fence') {
      const wood = new THREE.MeshStandardMaterial({ color: 0x9c7451, roughness: 0.9 });
      const n = Math.max(2, Math.round(o.w / 0.16));
      const slat = new THREE.BoxGeometry(0.1, o.h, 0.025);
      const inst = new THREE.InstancedMesh(slat, wood, n);
      const m = new THREE.Matrix4();
      for (let i = 0; i < n; i++) {
        m.makeTranslation(-o.w / 2 + (i + 0.5) * (o.w / n), o.h / 2, 0);
        inst.setMatrixAt(i, m);
      }
      g.add(inst);
      for (const y of [0.25, o.h - 0.25]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(o.w, 0.08, 0.05), wood);
        rail.position.set(0, y, -0.04);
        g.add(rail);
      }
    } else if (o.type === 'tree') {
      const trunkH = o.h - o.r * 1.4;
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.2, trunkH + 0.4, 10),
        new THREE.MeshStandardMaterial({ color: 0x6a4a33, roughness: 1 }),
      );
      trunk.position.y = (trunkH + 0.4) / 2;
      g.add(trunk);
      const greens = [0x557a35, 0x628a3c, 0x6f9845, 0x4b6d30, 0x7aa24c];
      const rng = (i) => Math.abs(Math.sin(i * 12.9898 + o.r * 78.233 + o.x * 3.1) * 43758.5453) % 1;
      const cy = o.h - o.r;
      const leaf = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
      for (let i = 0; i < 22; i++) {
        const s = o.r * (0.3 + rng(i) * 0.28);
        const geo = new THREE.IcosahedronGeometry(s, 3);
        const pa = geo.attributes.position;
        const cols = [];
        const base = new THREE.Color(greens[i % greens.length]);
        for (let k = 0; k < pa.count; k++) {
          const v = new THREE.Vector3().fromBufferAttribute(pa, k);
          const n = Math.sin(v.x * 9 + i) * Math.sin(v.y * 11) * Math.sin(v.z * 7 + i * 2);
          v.multiplyScalar(1 + n * 0.1 + (rng(k + i) - 0.5) * 0.025);
          pa.setXYZ(k, v.x, v.y, v.z);
          const lit = 0.75 + 0.35 * (v.y / s);
          cols.push(base.r * lit, base.g * lit, base.b * lit);
        }
        geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
        geo.computeVertexNormals();
        const blob = new THREE.Mesh(geo, leaf);
        const a = rng(i + 3) * Math.PI * 2, el = (rng(i + 5) - 0.5) * Math.PI, d = (o.r - s * 0.8) * Math.sqrt(rng(i + 7));
        blob.position.set(Math.cos(a) * Math.cos(el) * d, cy + Math.sin(el) * d * 0.8, Math.sin(a) * Math.cos(el) * d);
        g.add(blob);
      }
    } else if (o.type === 'sail') {
      const cloth = new THREE.Mesh(
        new THREE.PlaneGeometry(o.w, o.d),
        new THREE.MeshStandardMaterial({ color: 0xece4d2, side: THREE.DoubleSide, roughness: 0.9, transparent: true, opacity: 0.95 }),
      );
      cloth.rotation.x = -Math.PI / 2;
      cloth.position.y = o.h;
      g.add(cloth);
      const metal = new THREE.MeshStandardMaterial({ color: 0x7d8081, metalness: 0.5, roughness: 0.5 });
      for (const [sx, sz] of [[-1, -1], [1, 1]]) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, o.h, 8), metal);
        pole.position.set((sx * o.w) / 2, o.h / 2, (sz * o.d) / 2);
        g.add(pole);
      }
    }
    return g;
  }

  setupPointer(canvas) {
    const ray = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const hit = new THREE.Vector3();
    let drag = null, downAt = null;
    const toNdc = (e) => {
      const r = canvas.getBoundingClientRect();
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, this.camera);
    };
    canvas.addEventListener('pointerdown', (e) => {
      downAt = { x: e.clientX, y: e.clientY };
      toNdc(e);
      const hits = ray.intersectObjects(this.pickables || [], false);
      if (hits.length) {
        const id = hits[0].object.userData.id;
        ray.ray.intersectPlane(plane, hit);
        const o = this.obstacleGroup.children.find((c) => c.userData.id === id);
        drag = { id, dx: o.position.x - hit.x, dz: o.position.z - hit.z };
        this.controls.enabled = false;
        canvas.setPointerCapture(e.pointerId);
        this.onSelect?.(id);
      }
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!drag) return;
      toNdc(e);
      if (ray.ray.intersectPlane(plane, hit)) {
        const x = Math.max(-14, Math.min(14, hit.x + drag.dx));
        const z = Math.max(-14, Math.min(14, hit.z + drag.dz));
        this.onMove?.(drag.id, Math.round(x * 10) / 10, Math.round(z * 10) / 10);
      }
    });
    canvas.addEventListener('pointerup', (e) => {
      const moved = downAt && Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > 4;
      if (!drag && !moved) this.onSelect?.(null);
      drag = null;
      this.controls.enabled = true;
    });
  }

  /** Point the camera at the sunny side: looking toward the noon sun. */
  frameFor(lat) {
    const north = lat >= 0;
    this.camera.position.set(6.5, 4.2, north ? -11.5 : 11.5);
    this.controls.target.set(0, 1.1, north ? 1 : -1);
  }

  resize() {
    const c = this.renderer.domElement;
    const w = c.clientWidth, h = c.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  loop() {
    this.uniforms.uTime.value = this.clock.getElapsedTime();
    if (this.grassUniforms) this.grassUniforms.uTime.value = this.uniforms.uTime.value;
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
    this.raf = requestAnimationFrame(this.loop);
  }

  snapshot() {
    return this.renderer.domElement.toDataURL('image/png');
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    this.controls.dispose();
    this.renderer.dispose();
  }
}

