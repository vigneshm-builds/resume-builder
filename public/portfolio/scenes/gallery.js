/* Gallery: a walk along a painted museum wall. Projects hang in frames, and those without a picture get a painting of their own. */
Portfolio.scene(({ THREE, scene, data, spots, tools }) => {
  const { mix, box, matte, add } = tools, FONT = '"Young Serif", Georgia, serif', BAY = 25, HIGH = 15;
  const walls = [tools.color('sky'), tools.color('wall2'), tools.color('wall3')], wood = tools.color('wood'), pale = new THREE.Color('#f6f3ee'), key = tools.color('key'), dark = tools.color('ink');
  scene.background = walls[0].clone().multiplyScalar(0.5); scene.fog = new THREE.Fog(scene.background, 45, 110);
  scene.add(new THREE.HemisphereLight('#fff', wood, 1.5)); const sun = new THREE.DirectionalLight('#fff3df', 1.9); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.04; sun.shadow.radius = 4;
  Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 26, bottom: -20, near: 1, far: 80 }); scene.add(sun, sun.target);
  const long = spots.length * BAY + 60, mid = (spots.length - 1) * BAY / 2, white = matte(pale), black = matte(dark);

  // ---- Floor of oak blocks, wall, skirting and ceiling lights
  const oak = tools.drawn(512, 512, (g, W) => { const r = tools.random('oak'), n = 8, w = W / n; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) for (let k = 0; k < 4; k++) { const c = wood.clone().offsetHSL(0, 0, (r() - 0.5) * 0.075); g.fillStyle = `#${c.getHexString()}`; if ((x + y) % 2) g.fillRect(x * w, y * w + k * w / 4, w, w / 4 - 1); else g.fillRect(x * w + k * w / 4, y * w, w / 4 - 1, w); } });
  oak.wrapS = oak.wrapT = THREE.RepeatWrapping; oak.repeat.set(long / 14, 4);
  const floor = add(scene, new THREE.PlaneGeometry(long, 56).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: oak, roughness: 0.45 }), mid, 0, 24); floor.castShadow = false;
  const glowMap = tools.drawn(256, 256, g => { const c = g.createRadialGradient(128, 70, 10, 128, 110, 128); c.addColorStop(0, 'rgba(255,240,210,.75)'); c.addColorStop(0.55, 'rgba(255,236,200,.22)'); c.addColorStop(1, 'rgba(255,236,200,0)'); g.fillStyle = c; g.fillRect(0, 0, 256, 256); });
  spots.forEach((s, i) => {
    const x = i * BAY, first = i === 0, last = i === spots.length - 1, w = first || last ? BAY + 60 : BAY, cx = x + (first ? -30 : last ? 30 : 0), paint = walls[i % walls.length];
    add(scene, box, matte(paint), cx, 0, -0.5, w, HIGH + 6, 1); add(scene, box, white, cx, 0, 0.12, w, 0.8, 0.25);
    if (!first) { add(scene, box, matte(paint.clone().multiplyScalar(0.94)), x - BAY / 2, 0, 3.4, 1.1, HIGH + 6, 7.4); add(scene, box, white, x - BAY / 2, 0, 3.5, 1.35, 0.8, 7.6); }
    add(scene, box, black, x, HIGH + 1.2, 8, BAY - 2, 0.2, 0.2).castShadow = false;
    for (const d of [-5, 0, 5]) { const l = add(scene, new THREE.CylinderGeometry(0.3, 0.45, 1.3, 14), black, x + d, HIGH + 0.4, 7.8); l.rotation.x = 0.6; l.castShadow = false; }
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(19, 17), new THREE.MeshBasicMaterial({ map: glowMap, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.42 })); pool.position.set(x, 7.6, 0.04); scene.add(pool);
  });

  // ---- Paintings made from a project's name. The same name always paints the same picture.
  const paints = [data.colours.key, data.colours.art1, data.colours.art2, data.colours.art3, '#f6f3ee', data.colours.ink];
  function painting(title, n) {
    return (g, W, H) => {
      const r = tools.random(title + n), pick = () => paints[Math.floor(r() * paints.length)], ground = paints[(1 + Math.floor(r() * 4)) % paints.length]; g.fillStyle = ground; g.fillRect(0, 0, W, H);
      const other = () => { let c = pick(); while (c === ground) c = pick(); return c; }, style = (n + Math.floor(r() * 2)) % 4;
      if (style === 0) { const c = 4, s = W / c, rows = Math.ceil(H / s); for (let y = 0; y < rows; y++) for (let x = 0; x < c; x++) { g.fillStyle = other(); const q = Math.floor(r() * 4), px = x * s, py = y * s; g.beginPath(); if (r() < 0.25) g.arc(px + s / 2, py + s / 2, s / 2, 0, 7); else { g.moveTo(px + (q % 2) * s, py + (q > 1 ? s : 0)); g.arc(px + (q % 2) * s, py + (q > 1 ? s : 0), s, [0, Math.PI / 2, -Math.PI / 2, Math.PI][q], [0, Math.PI / 2, -Math.PI / 2, Math.PI][q] + Math.PI / 2); } g.fill(); } }
      else if (style === 1) { for (let k = 0; k < 9; k++) { g.fillStyle = other(); g.beginPath(); let y = H * (0.12 + k * 0.105); g.moveTo(0, H); g.lineTo(0, y); for (let x = 0; x <= W; x += W / 24) g.lineTo(x, y + Math.sin(x / W * (3 + r() * 0.2) + k * 1.3) * H * 0.07); g.lineTo(W, H); g.fill(); } g.fillStyle = paints[0]; g.beginPath(); g.arc(W * (0.25 + r() * 0.5), H * 0.2, H * 0.12, 0, 7); g.fill(); }
      else if (style === 2) { for (let k = 0; k < 8; k++) { g.fillStyle = other(); const s = H * (1.05 - k * 0.125); g.beginPath(); g.arc(W / 2 + (r() - 0.5) * W * 0.05, H / 2, s / 2 * 1.25, 0, 7); g.fill(); } g.fillStyle = other(); g.fillRect(0, H * 0.5, W, H * 0.06); }
      else { let x = 0; while (x < W) { const w = W * (0.03 + r() * 0.13); g.fillStyle = other(); g.fillRect(x, 0, w, H); if (r() < 0.5) { g.fillStyle = other(); g.fillRect(x, H * r() * 0.7, w, H * 0.3); } x += w; } }
    };
  }
  function frame(g, w, h, y, draw, { src, mount = 0.9, rim } = {}) {
    const face = tools.drawn(1024, Math.round(1024 * h / w), draw), rims = rim || black, t = 0.42, M = mount;
    if (src) tools.photo(src, img => { const map = tools.drawn(1024, Math.round(1024 * h / w), (c, W, H) => tools.cover(c, img, 0, 0, W, H)); pic.material.map = map; pic.material.emissiveMap = map; pic.material.needsUpdate = true; });
    const W = w + M * 2 + t * 2, H = h + M * 2 + t * 2; add(g, box, rims, 0, y - H / 2, 0.45, W, H, 0.8); add(g, box, white, 0, y - H / 2 + t, 0.5, W - t * 2, H - t * 2, 0.8);
    const pic = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: face, emissive: '#fff', emissiveMap: face, emissiveIntensity: 0.16 })); pic.position.set(0, y, 0.94); g.add(pic); return pic;
  }
  const words = (g, text, w, h, x, y, z, color, size = 0.8, lines = 2, align = 'center') => { const map = tools.drawn(1024, Math.round(1024 * h / w), (c, W, H) => { c.fillStyle = color; tools.write(c, text, W * 0.02, 0, W * 0.96, H, { font: FONT, size: H * size, weight: 400, lines, align, leading: 1 }); }); const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map, transparent: true, depthWrite: false })); m.position.set(x, y, z); g.add(m); return m; };
  const stand = (g, x, z, h, w = 3) => { add(g, box, white, x, 0, z, w, h, w); add(g, box, white, x, h, z, w + 0.3, 0.2, w + 0.3); return h + 0.2; };
  const bench = (g, x, z) => { add(g, tools.soft(7, 0.55, 2, 0.25), matte(key), x, 1.5, z); for (const s of [-2.6, 2.6]) add(g, box, black, x + s, 0, z, 0.3, 1.5, 1.6); };
  const turning = [], on = data.colours.onwall;
  const make = {
    top(g) { words(g, data.name || 'My work', 17, 8, 1.5, 8.6, 0.06, on, 0.46, 2); const r = matte(key); for (let k = 0; k < 4; k++) { add(g, new THREE.CylinderGeometry(0.12, 0.12, 3, 12).translate(0, 1.5, 0), new THREE.MeshStandardMaterial({ color: '#d8b36a', metalness: 0.7, roughness: 0.3 }), -6 + k * 5, 0, 5); add(g, new THREE.CylinderGeometry(0.6, 0.7, 0.15, 20), black, -6 + k * 5, 0.08, 5); if (k) { const c = new THREE.CatmullRomCurve3([[-11 + k * 5, 2.8, 5], [-9.6 + k * 5, 2, 5], [-7.4 + k * 5, 2, 5], [-6 + k * 5, 2.8, 5]].map(p => new THREE.Vector3(...p))); add(g, new THREE.TubeGeometry(c, 16, 0.13, 8), r); } } },
    projects(g, n) { const p = data.projects[n] || { title: 'Project' }, tall = !p.image && n % 3 === 1; frame(g, tall ? 6.4 : 11, tall ? 8.4 : 6.9, 7.7, painting(p.title, n), { src: p.image, rim: n % 2 ? matte(wood.clone().multiplyScalar(0.55)) : black }); if (n % 2 === 0) bench(g, 1, 9.5); else { const h = stand(g, tall ? 7.4 : 9.2, 4, 3.6, 2.2), s = add(g, [new THREE.TorusKnotGeometry(0.75, 0.26, 90, 14), new THREE.IcosahedronGeometry(1.1, 0), new THREE.TorusGeometry(0.85, 0.34, 18, 40)][n % 3], new THREE.MeshStandardMaterial({ color: key, roughness: 0.35, flatShading: n % 3 === 1 }), tall ? 7.4 : 9.2, h + 1.4, 4); turning.push(s); } },
    experience(g, n) { const e = data.experience[n]?.title || 'Work'; frame(g, 6.6, 8.8, 7.9, (c, W, H) => { c.fillStyle = [data.colours.key, data.colours.art1, data.colours.art3][n % 3]; c.fillRect(0, 0, W, H); c.fillStyle = '#fff'; c.fillRect(W * 0.08, H * 0.62, W * 0.84, H * 0.3); c.beginPath(); c.arc(W / 2, H * 0.32, W * 0.24, 0, 7); c.fill(); c.fillStyle = data.colours.ink; tools.write(c, e, W * 0.13, H * 0.64, W * 0.74, H * 0.26, { font: FONT, size: H * 0.1, weight: 400, lines: 3, align: 'center' }); tools.write(c, [...e][0] || 'W', W * 0.3, H * 0.2, W * 0.4, H * 0.25, { font: FONT, size: W * 0.3, weight: 400, lines: 1, align: 'center' }); }, { mount: 0.5 }); bench(g, 0, 9.5); },
    skills(g) {
      // A hanging mobile with one shape for each skill
      const all = data.skills.flatMap((s, i) => s.items.slice(0, 6).map(() => i)).slice(0, 18), tops = data.skills.slice(0, 5), m = new THREE.Group(); m.position.set(0, HIGH, 5); g.add(m); turning.push(m); const rod = matte(dark), cols = [key, tools.color('art1'), tools.color('art2'), tools.color('art3'), pale]; add(m, box, rod, 0, -1.4, 0, 0.05, 1.5, 0.05); const n = Math.max(2, tops.length);
      for (let k = 0; k < n; k++) { const arm = new THREE.Group(); arm.position.y = -1.4 - k * 1.7; arm.rotation.y = k * 1.25; m.add(arm); const half = 4.6 - k * 0.35; const bar = add(arm, new THREE.CylinderGeometry(0.05, 0.05, half * 2, 8), rod); bar.rotation.z = Math.PI / 2; add(arm, box, rod, 0, -1.7, 0, 0.04, 1.7, 0.04); const mine = all.filter(i => i === k).length || 2; for (let j = 0; j < mine; j++) { const a = mine === 1 ? 1 : j / (mine - 1) * 2 - 1, x = a * half, drop = 0.7 + (j % 3) * 0.55; if (Math.abs(x) < 0.4) continue; add(arm, box, rod, x, -drop, 0, 0.03, drop, 0.03); const s = add(arm, [new THREE.CylinderGeometry(0.72, 0.72, 0.08, 28).rotateX(Math.PI / 2), new THREE.SphereGeometry(0.5, 20, 14), new THREE.CylinderGeometry(0.72, 0.72, 0.08, 3).rotateX(Math.PI / 2)][(j + k) % 3], matte(cols[(k + (j % 2) * 2) % 5], { side: THREE.DoubleSide }), x, -drop - 0.55, 0); s.rotation.y = j; } }
      const label = data.skills.map(s => s.title).filter(Boolean).slice(0, 3).join(', '); if (label) words(g, label, 14, 2.4, 1, 3.2, 0.06, on, 0.42);
    },
    education(g) { const all = data.education.length ? data.education.slice(0, 3) : [{ title: 'Education' }]; all.forEach((e, i) => { const x = (i - (all.length - 1) / 2) * 6.6 + 1, h = stand(g, x, 4, 5.4 - i * 1.1, 3.4); for (let k = 0; k < 4 - i; k++) { const b = add(g, box, matte([key, tools.color('art1'), tools.color('art2'), tools.color('art3')][(k + i) % 4]), x, h + k * 0.52, 4, 2.5 - k * 0.2, 0.44, 1.9); b.rotation.y = (k % 2 ? 0.25 : -0.12) + i * 0.2; const pg = add(g, box, white, x, h + k * 0.52 + 0.06, 4, 2.42 - k * 0.2, 0.32, 1.96); pg.rotation.y = b.rotation.y; } if (!i) { const c = new THREE.Group(); c.position.set(x, h + 2.35, 4); c.rotation.y = 0.4; g.add(c); add(c, new THREE.CylinderGeometry(0.75, 0.85, 0.6, 20), black); add(c, box, black, 0, 0.3, 0, 2.3, 0.12, 2.3).rotation.y = Math.PI / 4; add(c, box, matte(key), 1.2, -0.7, 0.5, 0.1, 1.1, 0.1); } }); words(g, all[0].title, 17, 2.6, 1, 11.6, 0.06, on, 0.5); },
    awards(g) {
      const gold = new THREE.MeshStandardMaterial({ color: '#dba63c', metalness: 0.6, roughness: 0.28, side: THREE.DoubleSide }), h = stand(g, 1, 4.4, 4.2, 4.2), t = new THREE.Group(); t.position.set(1, h, 4.4); g.add(t); turning.push(t);
      add(t, new THREE.LatheGeometry([[0, 0], [1.1, 0], [1.1, 0.3], [0.3, 0.6], [0.26, 1.5], [1, 2], [1.55, 3.1], [1.7, 4.3], [1.55, 4.3], [1.2, 2.9], [0, 2.2]].map(p => new THREE.Vector2(...p)), 36), gold); for (const s of [-1, 1]) add(t, new THREE.TorusGeometry(0.75, 0.13, 10, 24, Math.PI), gold, s * 1.55, 3.3, 0).rotation.z = -s * Math.PI / 2;
      const glass = add(g, box, new THREE.MeshPhysicalMaterial({ color: '#fff', transparent: true, opacity: 0.13, roughness: 0.05 }), 1, h, 4.4, 4.2, 5.4, 4.2); glass.castShadow = false;
      const n = Math.min(4, Math.max(0, data.awards.length - 1)); for (let k = 0; k < n; k++) { const x = (k < 2 ? -6.5 : 6) + (k % 2) * 2.6 - 0.4; add(g, new THREE.CylinderGeometry(0.95, 0.95, 0.16, 32).rotateX(Math.PI / 2), gold, x, 6.6, 0.3); for (const s of [-1, 1]) { const r = add(g, box, matte(key), x + s * 0.36, 7.3, 0.22, 0.5, 2.6, 0.06); r.rotation.z = s * 0.22; } }
    },
    contact(g) {
      // The way out, with daylight behind it
      const day = tools.drawn(256, 512, (c, W, H) => { const s = c.createLinearGradient(0, 0, 0, H); s.addColorStop(0, '#8cc4ea'); s.addColorStop(0.72, '#fdf0d5'); s.addColorStop(1, '#fdf0d5'); c.fillStyle = s; c.fillRect(0, 0, W, H); c.fillStyle = '#7fa86f'; c.beginPath(); c.moveTo(0, H * 0.8); c.bezierCurveTo(W * 0.3, H * 0.66, W * 0.6, H * 0.86, W, H * 0.72); c.lineTo(W, H); c.lineTo(0, H); c.fill(); c.fillStyle = '#d9c9a5'; c.beginPath(); c.moveTo(W * 0.4, H); c.lineTo(W * 0.62, H); c.lineTo(W * 0.56, H * 0.78); c.lineTo(W * 0.53, H * 0.78); c.fill(); });
      const view = new THREE.Mesh(new THREE.PlaneGeometry(9, 12), new THREE.MeshBasicMaterial({ map: day })); view.position.set(1, 6, 0.06); g.add(view); add(g, box, white, -3.8, 0, 0.3, 0.7, 12, 0.9); add(g, box, white, 5.8, 0, 0.3, 0.7, 12, 0.9); add(g, box, white, 1, 12, 0.3, 10.3, 0.7, 0.9);
      for (const s of [-1, 1]) { const d = new THREE.Group(); d.position.set(1 + s * 4.5, 0, 0.6); d.rotation.y = s * 1.95; g.add(d); add(d, box, matte(wood.clone().multiplyScalar(0.62)), -s * 2.2, 0, 0, 4.4, 12, 0.3); add(d, new THREE.SphereGeometry(0.22, 12, 8), new THREE.MeshStandardMaterial({ color: '#d8b36a', metalness: 0.7, roughness: 0.3 }), -s * 3.9, 5.6, 0.3); }
      const ray = new THREE.Mesh(new THREE.PlaneGeometry(9, 13).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff0cc', transparent: true, opacity: 0.34, depthWrite: false })); ray.position.set(1, 0.03, 6.8); g.add(ray);
    },
  };
  spots.forEach((s, i) => { const g = new THREE.Group(); g.position.x = i * BAY; (make[s.kind] || make.projects)(g, s.index); scene.add(g); });
  return {
    stop: ({ i, kind }) => ({ eye: [i * BAY + (i % 2 ? -2.5 : 3), kind === 'contact' ? 6 : 6.6, kind === 'top' ? 33 : 26], look: [i * BAY + 0.6, kind === 'education' ? 6.2 : 7, 0] }),
    path(eye, look, f) { eye.z += Math.sin(f * Math.PI) * 5; },
    frame({ at, t }) { const x = at * BAY; sun.position.set(x - 9, 27, 24); sun.target.position.set(x + 1, 3, 0); turning.forEach((o, i) => { o.rotation.y = t * 0.22 * (i % 2 ? -1 : 1) + i; }); scene.background.copy(walls[Math.round(at) % walls.length]).multiplyScalar(mix(0.5, 0.52, 1)); },
  };
});
