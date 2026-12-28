import {
  CanvasTexture, Color, DirectionalLight, DoubleSide, Group, HemisphereLight, LatheGeometry, MathUtils, Mesh, MeshPhysicalMaterial, MeshStandardMaterial,
  NeutralToneMapping, PCFShadowMap, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Quaternion, Scene, ShadowMaterial, SRGBColorSpace, Vector2, Vector3, WebGLRenderer, Euler,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

type Finish = 'steel' | 'dark' | 'orange';
interface Spec { r: number; w: number; finish: Finish; rest: [number, number, number]; axis: number; speed: number; step: number }
/** No two rings can touch: each radius clears the next, and the smallest clears the page's corners */
const RINGS: Spec[] = [
  { r: 3.02, w: 0.34, finish: 'steel', rest: [1.15, 0.1, 0.55], axis: 0.4, speed: 1.5, step: 1 },
  { r: 3.24, w: 0.5, finish: 'orange', rest: [1.32, 0, -0.62], axis: 1.7, speed: 1.15, step: 2 },
  { r: 3.48, w: 0.3, finish: 'dark', rest: [0.62, 0.2, 0.2], axis: 2.6, speed: 1.35, step: 3 },
  { r: 3.72, w: 0.62, finish: 'steel', rest: [1.02, -0.1, -0.18], axis: 0.9, speed: 0.9, step: 4 },
  { r: 4.02, w: 0.2, finish: 'steel', rest: [1.4, 0, 0.95], axis: 2.1, speed: 1.1, step: 4 },
];
const PAGE_W = 3.25, PAGE_H = PAGE_W * (841.89 / 595.28), LOCK = 1.7, T = Math.PI * 2;

/** A machined band: crisp edges across the band, smooth all the way round */
function band(r: number, w: number, detail: number) {
  const t = 0.1, c = t * 0.24, a = t / 2, b = w / 2;
  const p = ([[-a + c, -b], [a - c, -b], [a, -b + c], [a, b - c], [a - c, b], [-a + c, b], [-a, b - c], [-a, -b + c], [-a + c, -b]] as const).map(([x, y]) => new Vector2(r + x, y));
  const parts = p.slice(1).map((q, i) => new LatheGeometry([p[i], q], detail)), g = mergeGeometries(parts);
  parts.forEach(x => x.dispose());
  return g;
}

export interface Rings {
  /** Lock the rings for this many answers, 0 to 4 */
  lock(step: number): void;
  /** The page picture changed */
  redraw(): void;
  drift(on: boolean): void;
  destroy(): void;
}
interface Options { canvas: HTMLCanvasElement; stage: HTMLElement; page: HTMLCanvasElement; settled?: boolean; flat?: boolean; onLost?: () => void }

export function createRings({ canvas, stage, page, settled = false, flat = false, onLost }: Options): Rings {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.toneMapping = NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  const small = Math.min(innerWidth, innerHeight) < 600;
  const scene = new Scene(), camera = new PerspectiveCamera(28, 1, 1, 60);
  camera.position.z = 17;
  const room = new RoomEnvironment(), pmrem = new PMREMGenerator(renderer), env = pmrem.fromScene(room, 0.03);
  room.dispose(); pmrem.dispose();

  const key = new DirectionalLight('#fff', 2.1);
  key.position.set(-7, 9, 12);
  key.castShadow = true;
  key.shadow.mapSize.setScalar(small ? 1024 : 2048);
  Object.assign(key.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 34 });
  key.shadow.radius = small ? 6 : 11; key.shadow.intensity = 0.42; key.shadow.normalBias = 0.03; key.shadow.bias = -0.0006;
  scene.add(key, new HemisphereLight('#ffffff', '#cfd4d9', 1.75));

  const wall = new Mesh(new PlaneGeometry(60, 40), new ShadowMaterial({ color: new Color('#1c232c'), opacity: 0.36 }));
  wall.position.z = -5; wall.receiveShadow = true;
  scene.add(wall);

  const metal = (color: string, roughness: number, envMapIntensity: number) => new MeshStandardMaterial({ color, metalness: 1, roughness, envMap: env.texture, envMapIntensity, side: DoubleSide });
  const finishes = {
    steel: metal('#ccd1d7', 0.2, 1.3), dark: metal('#3b434e', 0.27, 1.35),
    orange: new MeshPhysicalMaterial({ color: '#f02c00', roughness: 0.42, clearcoat: 0.7, clearcoatRoughness: 0.18, envMap: env.texture, envMapIntensity: 0.22, side: DoubleSide }),
  };
  const body = new Group();
  scene.add(body);
  const flatQ = new Quaternion().setFromEuler(new Euler(Math.PI / 2, 0, 0));
  const rings = RINGS.map((s, i) => {
    const mesh = new Mesh(band(s.r, s.w, small ? 144 : 220), finishes[s.finish]);
    mesh.castShadow = mesh.receiveShadow = true;
    body.add(mesh);
    return { mesh, s, rest: new Quaternion().setFromEuler(new Euler(...s.rest)), axis: new Vector3(Math.cos(s.axis), 0, Math.sin(s.axis)), angle: settled ? 0 : 1.1 + i * 0.9, from: 0, to: 0, t: settled ? 1 : -1 };
  });

  const texture = new CanvasTexture(page);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const paper = new Group(), sheet = new Mesh(new RoundedBoxGeometry(PAGE_W, PAGE_H, 0.05, 3, 0.012), new MeshStandardMaterial({ color: '#fff', roughness: 0.9 }));
  const face = new Mesh(new PlaneGeometry(PAGE_W, PAGE_H), new MeshStandardMaterial({ map: texture, roughness: 0.95 }));
  face.position.z = 0.0262;
  sheet.castShadow = true; face.receiveShadow = true;
  paper.add(sheet, face);
  scene.add(paper);

  /* Fit: the canvas fills the whole opening, and the stage box says where the rings sit in it */
  let ratio = Math.min(devicePixelRatio, 2), seen = true, dirty = true, home = 0;
  function fit() {
    const w = canvas.clientWidth, h = canvas.clientHeight, c = canvas.getBoundingClientRect(), s = stage.getBoundingClientRect();
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(ratio, Math.sqrt(4.2e6 / (w * h))));
    renderer.setSize(w, h, false);
    const world = s.width < 560 ? 8.1 : 9;
    camera.fov = 2 * MathUtils.radToDeg(Math.atan((h * world) / s.width / 2 / 17));
    camera.aspect = w / h;
    camera.setViewOffset(w, h, w / 2 - (s.left - c.left + s.width / 2), h / 2 - (s.top - c.top + s.height / 2), w, h);
    home = Math.min(s.top + scrollY + s.height / 2, innerHeight * 0.55);
    dirty = true;
  }

  const aim = new Vector2(), lean = new Vector2(), q = new Quaternion(), turn = new Quaternion();
  let turned = flat ? 1 : 0, drifting = !settled, sway = 0, amount = 0, last = 0, frame = 0, slow = 0, count = 0;
  const goal = () => {
    if (flat) return 1;
    const s = stage.getBoundingClientRect();
    return MathUtils.smoothstep((home - (s.top + s.height / 2)) / (innerHeight * 0.55), 0.04, 1);
  };
  function draw(now: number) {
    frame = requestAnimationFrame(draw);
    const raw = (now - last) / 1000, dt = Math.min(raw, 0.05);
    last = now;
    // Weak graphics: first fewer pixels, then no idle motion
    if (raw < 0.5 && ++count > 12 && count < 200) { slow = slow * 0.9 + raw * 0.1; if (slow > 0.045) { count = 0; slow = 0; if (ratio > 1) { ratio = 1; fit(); } else drifting = false; } }
    const free = rings.some(r => r.t < 1), target = goal();
    lean.lerp(aim, 1 - Math.exp(-dt * 5));
    const was = turned;
    turned += (target - turned) * (1 - Math.exp(-dt * 9));
    amount += ((drifting && !free ? 1 : 0) - amount) * (1 - Math.exp(-dt * 1.6));
    if (!free && !dirty && amount < 0.002 && Math.abs(turned - was) < 1e-5 && lean.distanceToSquared(aim) < 1e-7) return;
    dirty = false;
    sway += dt * amount;
    rings.forEach((r, i) => {
      if (r.t < 0) r.angle += r.s.speed * dt;
      else if (r.t < 1) {
        r.t = Math.min(1, r.t + dt / LOCK);
        const u = 1 - r.t, e = 1 - u * u * u * Math.cos(r.t * 7.5); // quick turn, then two small settles
        r.angle = r.from + (r.to - r.from) * e;
        if (r.t === 1) r.angle = 0;
      }
      const wave = Math.sin(sway * (0.34 + i * 0.045) + i * 1.3) - Math.sin(i * 1.3);
      turn.setFromAxisAngle(r.axis, r.angle + wave * 0.2 + (lean.x - lean.y) * (0.05 + i * 0.045));
      r.mesh.quaternion.copy(q.copy(r.rest).multiply(turn)).slerp(flatQ, turned);
    });
    const open = 1 - turned;
    body.rotation.set(lean.y * 0.16 * open, lean.x * 0.22 * open, 0);
    paper.rotation.set((-0.04 + lean.y * 0.07) * open, (-0.2 + lean.x * 0.14) * open, 0);
    renderer.render(scene, camera);
  }
  const run = () => { cancelAnimationFrame(frame); if (seen && !document.hidden) { last = performance.now(); dirty = true; frame = requestAnimationFrame(draw); } };
  const watch = new IntersectionObserver(([e]) => { seen = e.isIntersecting; run(); }), size = new ResizeObserver(fit);
  const move = (e: PointerEvent) => { if (e.pointerType !== 'touch') aim.set((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1); };
  const lost = (e: Event) => { e.preventDefault(); onLost?.(); };
  fit();
  watch.observe(canvas); size.observe(canvas); size.observe(stage);
  if (!flat) addEventListener('pointermove', move, { passive: true });
  document.addEventListener('visibilitychange', run);
  canvas.addEventListener('webglcontextlost', lost);
  run();

  return {
    lock(step) { for (const r of rings) if (r.t < 0 && r.s.step <= step) { r.t = 0; r.from = r.angle; r.to = Math.ceil((r.angle + 1.2) / T) * T; } },
    redraw() { texture.needsUpdate = true; dirty = true; },
    drift(on) { drifting = on; },
    destroy() {
      cancelAnimationFrame(frame);
      watch.disconnect(); size.disconnect();
      removeEventListener('pointermove', move);
      document.removeEventListener('visibilitychange', run);
      canvas.removeEventListener('webglcontextlost', lost);
      scene.traverse(o => { if (o instanceof Mesh) { o.geometry.dispose(); (o.material as MeshStandardMaterial).dispose(); } });
      texture.dispose(); env.dispose(); key.shadow.dispose(); renderer.dispose(); renderer.forceContextLoss();
    },
  };
}
