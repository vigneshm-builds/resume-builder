/* Blocks: 1,200 cubes spell your first name, then rebuild themselves into something new for each part of the page. */
Portfolio.scene(({ THREE, scene, data, spots, tools }) => {
  const { clamp, mix, smooth } = tools, rand = tools.random(data.name || 'blocks'), COUNT = 1200, FONT = 'Rubik, "Arial Black", sans-serif';
  const back = tools.color('sky'), key = tools.color('key'), other = tools.color('other'), pale = tools.color('pale');
  scene.background = back; scene.fog = new THREE.Fog(back, 70, 120);
  const sun = new THREE.DirectionalLight('#fff', 2.6), fill = new THREE.HemisphereLight('#fff', back.clone().lerp(key, 0.25), 1.9);
  sun.position.set(-22, 34, 34); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.05;
  Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 34, bottom: -30, near: 1, far: 120 }); scene.add(sun, fill);
  const under = new THREE.Mesh(new THREE.PlaneGeometry(300, 300).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ color: tools.color('ink'), opacity: 0.2 })); under.position.y = -13; under.receiveShadow = true; scene.add(under);

  const W = 34, H = 22;
  /** Reads a drawing as a grid of cubes, as fine as the number of cubes allows */
  function build(draw) {
    let best = [];
    for (let rows = 10; rows <= 40; rows += 1) {
      const cols = Math.round(rows * W / H), c = document.createElement('canvas'); c.width = cols * 6; c.height = rows * 6;
      const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#000'; draw(g, c.width, c.height);
      const px = g.getImageData(0, 0, c.width, c.height).data, cell = H / rows, list = [];
      for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
        let a = 0; for (let v = 1; v < 6; v += 2) for (let u = 1; u < 6; u += 2) a += px[((y * 6 + v) * c.width + x * 6 + u) * 4 + 3];
        if (a > 9 * 255 * 0.5) list.push({ x: (x - (cols - 1) / 2) * cell, y: ((rows - 1) / 2 - y) * cell, z: 0, s: cell * 0.93 });
      }
      if (list.length > COUNT * 0.94) break;
      best = list;
    }
    return best;
  }
  const letters = text => build((g, w, h) => tools.write(g, text, 0, 0, w, h * 1.04, { font: FONT, size: h * 1.15, weight: 800, lines: 2, align: 'center', leading: 0.86 }));
  const star = () => build((g, w, h) => { g.beginPath(); for (let i = 0; i < 10; i++) { const r = (i % 2 ? 0.21 : 0.5) * h, a = -Math.PI / 2 + i * Math.PI / 5; g.lineTo(w / 2 + Math.cos(a) * r, h * 0.53 + Math.sin(a) * r); } g.fill(); });
  const cap = () => build((g, w, h) => { g.beginPath(); g.moveTo(w * 0.5, h * 0.12); g.lineTo(w * 0.93, h * 0.36); g.lineTo(w * 0.5, h * 0.6); g.lineTo(w * 0.07, h * 0.36); g.fill(); g.beginPath(); g.moveTo(w * 0.25, h * 0.54); g.lineTo(w * 0.5, h * 0.68); g.lineTo(w * 0.75, h * 0.54); g.lineTo(w * 0.75, h * 0.76); g.quadraticCurveTo(w * 0.5, h * 0.95, w * 0.25, h * 0.76); g.fill(); g.fillRect(w * 0.87, h * 0.38, w * 0.035, h * 0.34); g.beginPath(); g.arc(w * 0.887, h * 0.76, h * 0.06, 0, 7); g.fill(); });
  const bars = () => build((g, w, h) => { const all = data.skills.length ? data.skills : [{ items: [1, 2] }], most = Math.max(...all.map(s => s.items.length), 1), n = Math.max(3, all.length); for (let i = 0; i < n; i++) { const v = (all[i % all.length].items.length / most) * (i < all.length ? 1 : 0.6), b = w * 0.84 / n, top = h * clamp(1 - v * 0.9, 0.06, 0.8); g.fillRect(w * 0.08 + i * b, top, b * 0.76, h * 0.96 - top); } });
  /** A project's picture, one coloured cube for each piece of it */
  function mosaic(img) {
    const cols = 45, rows = 26, c = document.createElement('canvas'); c.width = cols; c.height = rows;
    const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; tools.cover(g, img, 0, 0, cols, rows);
    const px = g.getImageData(0, 0, cols, rows).data, cell = W / cols, out = [];
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) { const i = (y * cols + x) * 4, color = new THREE.Color().setRGB(px[i] / 255, px[i + 1] / 255, px[i + 2] / 255, THREE.SRGBColorSpace); out.push({ x: (x - (cols - 1) / 2) * cell, y: ((rows - 1) / 2 - y) * cell, z: (px[i] + px[i + 1] + px[i + 2]) / 765 * 2.2, s: cell * 0.96, color }); }
    return out;
  }

  // Loose cubes wait on the ground around the shape
  const cubes = Array.from({ length: COUNT }, () => { const a = rand() * 6.28, r = 12 + rand() * 26; return { loose: { x: Math.cos(a) * r, y: -13, z: Math.sin(a) * r * 0.6 - 6, s: 0.35 + rand() * 0.75, turn: rand() * 3 }, late: rand(), out: rand(), tone: rand() }; });
  const order = cubes.map((_, i) => i); for (let i = COUNT - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  const plan = list => { const out = Array(COUNT).fill(null); list.slice(0, COUNT).forEach((p, i) => { out[order[i]] = p; }); return out; };
  const first = String(data.name).trim().split(/\s+/)[0] || 'Hi', initial = t => ([...String(t || '')].find(c => /[\p{L}\p{N}]/u.test(c)) || '?').toUpperCase();
  const shapeOf = s => s.kind === 'top' ? letters([...first].length > 9 ? data.name.split(/\s+/).map(initial).join('').slice(0, 3) : first)
    : s.kind === 'projects' ? letters(initial(data.projects[s.index]?.title)) : s.kind === 'experience' ? letters(initial(data.experience[s.index]?.title))
    : s.kind === 'skills' ? bars() : s.kind === 'education' ? cap() : s.kind === 'awards' ? star() : letters('@');
  let shapes = [];
  const pictures = new Map(), prepare = () => { shapes = spots.map(s => plan(pictures.has(s.i) ? mosaic(pictures.get(s.i)) : shapeOf(s))); tools.redraw(); };
  prepare();
  if (document.fonts) document.fonts.load(`800 40px ${FONT}`).then(prepare, () => undefined);
  for (const s of spots) if (s.kind === 'projects') tools.photo(data.projects[s.index]?.image, img => { pictures.set(s.i, img); shapes[s.i] = plan(mosaic(img)); });

  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial(), COUNT), o = new THREE.Object3D(), paint = new THREE.Color(), next = new THREE.Color();
  mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; scene.add(mesh);
  const own = cubes.map(c => (c.tone < 0.8 ? key : c.tone < 0.93 ? other : pale).clone().offsetHSL(0, 0, (c.out - 0.5) * 0.05));
  const ray = new THREE.Vector3();
  return {
    stop: ({ i, kind }) => ({ eye: [kind === 'top' ? 7 : (i % 2 ? -13 : 13), kind === 'top' ? 4 : 5 + (i % 3) * 2, 56], look: [0, -0.6, 0] }),
    frame({ at, t, x, y, calm, narrow }) {
      mesh.scale.setScalar(narrow ? 0.86 : 1);
      const i = Math.min(shapes.length - 1, Math.floor(at)), n = Math.min(shapes.length - 1, i + 1), f = at - i, A = shapes[i], B = shapes[n];
      ray.set(x * 20, y * 13, 0);
      for (let k = 0; k < COUNT; k++) {
        const c = cubes[k], a = A[k] || c.loose, b = B[k] || c.loose, m = smooth(0, 1, clamp(f * 1.7 - c.late * 0.7, 0, 1)), fly = Math.sin(m * Math.PI);
        o.position.set(mix(a.x, b.x, m), mix(a.y, b.y, m), mix(a.z, b.z, m) + fly * (4 + c.out * 13));
        const s = mix(a.s, b.s, m), here = m < 0.5 ? A[k] : B[k];
        if (a === c.loose && m === 0 || b === c.loose && m === 1) o.position.y += s / 2;
        // The cubes near the pointer come forward, and the rest breathe a little
        if (here && !calm) { const d = Math.hypot(o.position.x - ray.x, o.position.y - ray.y); o.position.z += (1 - fly) * (Math.max(0, 1 - d / 5.5) ** 2 * 4.5 * Math.min(1, Math.abs(x) + Math.abs(y)) + Math.sin(t * 0.9 + o.position.x * 0.28 + o.position.y * 0.18) * 0.32); }
        o.rotation.set(fly * c.out * 5, mix(a.turn || 0, b.turn || 0, m) + fly * c.late * 4, 0); o.scale.setScalar(s); o.updateMatrix(); mesh.setMatrixAt(k, o.matrix);
        paint.copy(a.color || own[k]).lerp(next.copy(b.color || own[k]), m); mesh.setColorAt(k, paint);
      }
      mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true;
    },
  };
});
