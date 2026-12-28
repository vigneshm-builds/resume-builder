/* Circuit: a board seen up close. Scrolling sends a signal along the main line, and each part wakes up as it arrives. */
Portfolio.scene(({ THREE, scene, data, spots, tools }) => {
  const { clamp, mix, smooth, box, matte, add } = tools, rand = tools.random(data.name || 'board'), FONT = 'Saira, "Arial Narrow", sans-serif', STEP = 27;
  const board = tools.color('sky'), metal = tools.color('metal'), print = tools.color('print'), live = tools.color('live'), part = tools.color('part');
  const edge = board.clone().multiplyScalar(0.55); scene.background = edge; scene.fog = new THREE.Fog(edge, 40, 95);
  const sun = new THREE.DirectionalLight('#fff', 2.7), fill = new THREE.HemisphereLight('#fff', board, 1.7); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 90 }); scene.add(sun, sun.target, fill);
  const length = spots.length * STEP, floor = add(scene, new THREE.PlaneGeometry(220, length + 160).rotateX(-Math.PI / 2), matte(board), 0, 0, -length / 2 + 30);
  floor.castShadow = false;
  const places = spots.map((s, i) => ({ ...s, x: i % 2 ? 5.5 : -5.5, z: -i * STEP }));
  const silver = new THREE.MeshStandardMaterial({ color: metal, metalness: 0.55, roughness: 0.32 }), black = matte(part), soft = matte(part.clone().lerp(new THREE.Color('#fff'), 0.16)), ink = `#${print.getHexString()}`;

  // ---- Lines on the board. The main line goes through every part of the page.
  const main = [new THREE.Vector2(places[0].x, 44)];
  places.forEach((p, i) => { const q = places[i + 1]; main.push(new THREE.Vector2(p.x, p.z)); if (q) { const mid = (p.z + q.z) / 2, d = Math.abs(q.x - p.x) / 2; main.push(new THREE.Vector2(p.x, mid + d), new THREE.Vector2(q.x, mid - d)); } });
  const lines = [], dots = [];
  const line = (a, b, w, shade) => { const d = b.clone().sub(a), l = d.length(); if (l > 0.01) lines.push({ at: [(a.x + b.x) / 2, 0.03, (a.y + b.y) / 2], size: [w, 1, l + w * 0.4], turn: [0, Math.atan2(d.x, d.y), 0], color: shade }); };
  const trace = board.clone().lerp(new THREE.Color('#fff'), 0.2), faint = board.clone().lerp(new THREE.Color('#fff'), 0.11);
  for (const side of [-4, -3, -2, -1, 1, 2, 3, 4]) for (let i = 1; i < main.length; i++) { const off = side * 0.75 + Math.sign(side) * 0.3; line(main[i - 1].clone().setX(main[i - 1].x + off), main[i].clone().setX(main[i].x + off), 0.2, Math.abs(side) < 3 ? trace : faint); }
  for (let k = 0; k < spots.length * 26; k++) {
    let x = (rand() < 0.5 ? -1 : 1) * (14 + rand() * 40), z = 30 - rand() * (length + 40), way = rand() < 0.5 ? 0 : Math.PI / 2; dots.push({ at: [x, 0.05, z] });
    for (let n = 0; n < 3; n++) { const l = 2 + rand() * 8, nx = x + Math.sin(way) * l, nz = z - Math.cos(way) * l; if (Math.abs(nx) < 13) break; line(new THREE.Vector2(x, z), new THREE.Vector2(nx, nz), 0.18, faint); x = nx; z = nz; way += (rand() < 0.5 ? -1 : 1) * Math.PI / 4; } dots.push({ at: [x, 0.05, z] });
  }
  tools.many(scene, new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), matte('#fff'), lines).castShadow = false;
  tools.many(scene, new THREE.CylinderGeometry(0.34, 0.34, 0.06, 14), silver, dots).castShadow = false;
  // Short pieces that light up one after another
  const curve = new THREE.CurvePath(); for (let i = 1; i < main.length; i++) curve.add(new THREE.LineCurve(main[i - 1], main[i]));
  const total = curve.getLength(), pieces = Math.min(900, Math.floor(total / 0.5)), beads = [], along = [];
  for (let i = 0; i < pieces; i++) { const u = (i + 0.5) / pieces, p = curve.getPoint(u), g = curve.getTangent(u); beads.push({ at: [p.x, 0.06, p.y], size: [0.42, 1, total / pieces + 0.14], turn: [0, Math.atan2(g.x, g.y), 0], color: metal }); along.push(u * total); }
  const wire = tools.many(scene, new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial(), beads); wire.castShadow = false;
  const reach = places.map(p => { let best = 0, near = 1e9; along.forEach((d, i) => { const b = beads[i].at, g = Math.hypot(b[0] - p.x, b[2] - p.z); if (g < near) { near = g; best = d; } }); return best; });

  // ---- Small parts everywhere else
  const chips = [], ends = [], cans = [], caps = [];
  for (let k = 0; k < spots.length * 30; k++) {
    const x = (rand() - 0.5) * 90, z = 32 - rand() * (length + 40); if (places.some(p => Math.hypot(p.x - x, p.z - z) < 12) || Math.abs(x) < 11.5) continue;
    const turned = rand() < 0.5, r = rand();
    if (r < 0.62) { chips.push({ at: [x, 0.05, z], size: turned ? [1.5, 0.5, 0.8] : [0.8, 0.5, 1.5], color: rand() < 0.5 ? part : metal.clone().lerp(part, 0.45) }); for (const s of [-1, 1]) ends.push({ at: turned ? [x + s * 0.85, 0.05, z] : [x, 0.05, z + s * 0.85], size: turned ? [0.3, 0.52, 0.84] : [0.84, 0.52, 0.3] }); }
    else if (r < 0.86) { const h = 1.6 + rand() * 1.8; cans.push({ at: [x, 0, z], size: [1, h, 1], color: live.clone().lerp(part, 0.35) }); caps.push({ at: [x, h, z] }); }
    else chips.push({ at: [x, 0.05, z], size: [3.4, 0.7, 3.4], color: part });
  }
  tools.many(scene, box, matte('#fff'), chips); tools.many(scene, box, silver, ends);
  tools.many(scene, new THREE.CylinderGeometry(0.85, 0.85, 1, 20).translate(0, 0.5, 0), matte('#fff'), cans); tools.many(scene, new THREE.CylinderGeometry(0.8, 0.85, 0.08, 20), silver, caps);

  // ---- The part for each stop
  const lamps = [], label = (g, words, w, h, x, y, z, { color = ink, size = 0.8, weight = 650, align = 'center' } = {}) => {
    const map = tools.drawn(1024, Math.round(1024 * h / w), (c, W, H) => { c.fillStyle = color; tools.write(c, words, W * 0.03, 0, W * 0.94, H, { font: FONT, size: H * size, weight, lines: 2, align }); });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map, transparent: true, polygonOffset: true, polygonOffsetFactor: -2 })); m.position.set(x, y, z); g.add(m); return m;
  };
  const lamp = (g, x, y, z, i, r = 0.42) => { const m = new THREE.MeshStandardMaterial({ color: live, emissive: live, emissiveIntensity: 0, roughness: 0.3 }), l = add(g, new THREE.SphereGeometry(r, 16, 10, 0, 6.3, 0, 1.7), m, x, y, z); add(g, new THREE.CylinderGeometry(r * 1.15, r * 1.15, 0.2, 18), silver, x, y - 0.02, z); lamps.push({ m, i }); return l; };
  const legs = (g, w, d, n) => { const list = []; for (let k = 0; k < n; k++) { const a = (k - (n - 1) / 2) * (w * 0.86 / n), b = (k - (n - 1) / 2) * (d * 0.86 / n), s = w / n * 0.4; for (const e of [-1, 1]) list.push({ at: [a, 0.02, e * (d / 2 + 0.45)], size: [s, 0.22, 1.1] }, { at: [e * (w / 2 + 0.45), 0.02, b], size: [1.1, 0.22, s] }); } tools.many(g, box, silver, list); };
  const chip = (g, w, d, words, i, { h = 1.1, size = 0.5 } = {}) => { legs(g, w, d, Math.round(w * 1.5)); add(g, tools.soft(w, h, d, 0.25), black, 0, 0.15, 0); label(g, words, w * 0.84, d * 0.5, 0, h + 0.17, 0, { color: '#fff', size }); add(g, new THREE.CylinderGeometry(0.22, 0.22, 0.03, 16), soft, -w / 2 + 0.7, h + 0.16, d / 2 - 0.7); lamp(g, w / 2 + 2.3, 0.2, -d / 2 + 0.6, i); };
  const make = {
    top(g, i) { chip(g, 13, 11, data.name || 'Portfolio', i, { h: 1.4, size: 0.62 }); },
    projects(g, i, n) {
      const p = data.projects[n] || {}, w = [10, 11.5, 9][n % 3], d = [8.5, 7, 9][n % 3]; chip(g, w, d, p.image ? '' : p.title || 'Project', i);
      if (p.image) tools.photo(p.image, img => { const map = tools.drawn(960, 600, (c, W, H) => tools.cover(c, img, 0, 0, W, H)), s = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.86, d * 0.74).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map, emissive: '#fff', emissiveMap: map, emissiveIntensity: 0.35 })); s.position.set(0, 1.28, 0); g.add(s); });
      if (p.image) label(g, p.title || '', 11, 1.5, 0, 0.09, d / 2 + 2.3, { size: 0.86 });
      for (let k = 0; k < 4; k++) { add(g, box, soft, -w / 2 - 2.6, 0.04, -2.4 + k * 1.6, 1.3, 0.45, 0.7); }
    },
    experience(g, i, n) {
      const words = data.experience[n]?.title || 'Work'; add(g, tools.soft(11, 1.7, 7, 0.3), silver, 0, 0.1, 0); label(g, words, 9.4, 4, 0, 1.84, 0, { color: `#${part.getHexString()}`, size: 0.55 }); legs(g, 11, 7, 12); lamp(g, 7.6, 0.2, 2.4, i);
      for (const s of [-1, 1]) add(g, new THREE.TorusGeometry(0.5, 0.13, 8, 20), silver, s * 4.6, 0.12, -4.9).rotation.x = Math.PI / 2;
    },
    skills(g, i) {
      // Sockets of pins: one row for each group, one pin for each skill
      const groups = data.skills.slice(0, 7), n = groups.length || 1; groups.forEach((s, r) => { const c = Math.min(12, s.items.length), z = (r - (n - 1) / 2) * 2.5; add(g, tools.soft(c * 1.05 + 0.5, 0.9, 1.35, 0.15), black, c * 0.52 - 2.8, 0.05, z); for (let k = 0; k < c; k++) { add(g, box, silver, k * 1.05 - 2.28, 0.9, z, 0.32, 1.7, 0.32); } label(g, s.title || 'Skills', 5.4, 1.2, -6, 0.09, z, { size: 0.82, align: 'right' }); }); lamp(g, 3, 0.2, -n * 1.25 - 1.6, i);
    },
    education(g, i) {
      // Memory: everything learned so far
      const all = data.education.length ? data.education : [{ title: 'Education' }]; all.slice(0, 4).forEach((e, k) => { const z = (k - (Math.min(4, all.length) - 1) / 2) * 3.1, s = new THREE.Group(); s.position.set(0, 0.1, z); s.rotation.x = -0.62; g.add(s); add(s, box, matte(live.clone().lerp(part, 0.55)), 0, 0, 0, 13, 3.4, 0.22); for (let c = 0; c < 6; c++) add(s, box, black, -5 + c * 2, 1.1, 0.2, 1.5, 1.5, 0.25); add(s, box, silver, 0, 0.02, 0.02, 12.4, 0.5, 0.3); add(g, box, black, 0, 0, z + 0.2, 14.2, 0.7, 1.2); }); lamp(g, 8.6, 0.2, 0, i);
    },
    awards(g, i) {
      add(g, new THREE.CylinderGeometry(4.6, 4.8, 0.7, 48), black, 0, 0.35, 0); add(g, new THREE.CylinderGeometry(4.1, 4.1, 0.9, 48), silver, 0, 0.9, 0); label(g, '+', 3, 3, 0, 1.38, -1.7, { color: `#${part.getHexString()}`, size: 1.1 }); label(g, `${data.awards.length || 1}`, 4, 4, 0, 1.38, 1.1, { color: `#${part.getHexString()}`, size: 0.8 });
      for (const s of [-1, 1]) add(g, box, silver, s * 4.4, 0.3, 0, 1.2, 1.3, 2.4); lamp(g, 6.4, 0.2, -3.4, i);
    },
    contact(g, i) {
      add(g, box, silver, 0, 0.3, 0, 7, 3, 8); add(g, box, black, 0, 0.75, 3.7, 6, 2.1, 0.7); add(g, box, matte('#fff'), 0, 1.6, 4.06, 5, 0.55, 0.2); for (let k = 0; k < 4; k++) add(g, box, silver, -1.8 + k * 1.2, 1.5, 4.12, 0.6, 0.1, 0.2);
      for (const s of [-1, 1]) for (const z of [-2, 2]) add(g, box, silver, s * 3.7, 0, z, 0.5, 1.4, 1.2); const wave = [1, 2, 3].map(k => { const r = add(g, new THREE.TorusGeometry(k * 1.35, 0.13, 8, 32, Math.PI * 0.66), new THREE.MeshStandardMaterial({ color: live, emissive: live, emissiveIntensity: 0 }), 0, 4.1, -1); r.rotation.z = Math.PI * 0.17; lamps.push({ m: r.material, i, k }); return r; }); wave.length = 0;
    },
  };
  for (const p of places) { const g = new THREE.Group(); g.position.set(p.x, 0, p.z); add(g, new THREE.PlaneGeometry(17, 15).rotateX(-Math.PI / 2), matte(board), 0, 0.075, 0).castShadow = false; (make[p.kind] || make.projects)(g, p.i, p.index); scene.add(g); }

  const shade = new THREE.Color(), hot = live.clone().lerp(new THREE.Color('#fff'), 0.55);
  return {
    stop({ i, kind }) {
      const p = places[i], s = Math.sign(p.x); if (kind === 'top') return { eye: [p.x + 11, 17, p.z + 25], look: [p.x, 0, p.z] };
      return { eye: [p.x + s * (i % 3 === 0 ? 4 : 10), kind === 'contact' ? 11 : 16, p.z + (kind === 'contact' ? 25 : 20)], look: [p.x, kind === 'contact' ? 2 : 0.4, p.z + 0.3] };
    },
    frame({ at, t }) {
      const i = Math.floor(at), here = mix(reach[i], reach[Math.min(reach.length - 1, i + 1)], at - i) + 1.5;
      for (let k = 0; k < along.length; k++) {
        const d = along[k], lit = smooth(here + 1, here - 2, d), run = d < here ? Math.pow(Math.max(0, Math.sin((d - t * 9) * 0.21)), 22) : 0, head = Math.exp(-Math.abs(d - here) * 0.7);
        shade.copy(metal).lerp(live, lit).lerp(hot, clamp(run + head, 0, 1)); wire.setColorAt(k, shade);
      }
      wire.instanceColor.needsUpdate = true;
      for (const l of lamps) l.m.emissiveIntensity = smooth(l.i - 0.25, l.i - 0.02, at) * (l.k ? 0.35 + 1.1 * Math.max(0, Math.sin(t * 3 - l.k)) : 1.5);
      const z = -at * STEP; sun.position.set(-18, 34, z + 14); sun.target.position.set(0, 0, z - 4);
    },
  };
});
