/* Skyline: a model city. Each project is a tower with its own billboard, and the day passes as you scroll. */
Portfolio.scene(({ THREE, scene, renderer, data, spots, tools }) => {
  const { mix, smooth, clamp } = tools, rand = tools.random(data.name || 'city'), FONT = '"Big Shoulders", Impact, sans-serif';
  const colour = { sky: tools.color('sky'), low: tools.color('low'), build: tools.color('build'), build2: tools.color('build2'), ground: tools.color('ground'), tree: tools.color('tree'), key: tools.color('key'), ink: tools.color('ink') };
  const STEP = 34, NIGHT = new THREE.Color('#10183a'), DUSK = new THREE.Color('#f0906a'), LAMP = new THREE.Color('#ffc46b');
  const night = { value: 0 };

  // ---- Light and sky
  scene.fog = new THREE.Fog(colour.sky.clone(), 60, 210);
  const sun = new THREE.DirectionalLight('#fff', 3), fill = new THREE.HemisphereLight('#fff', '#888', 1.6);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.08;
  Object.assign(sun.shadow.camera, { left: -58, right: 58, top: 58, bottom: -58, near: 1, far: 220 });
  scene.add(sun, sun.target, fill);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(400, 24, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { high: { value: new THREE.Color() }, low: { value: new THREE.Color() }, night },
    vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 p; uniform vec3 high, low; uniform float night;
      float h(vec2 v){ return fract(sin(dot(v, vec2(127.1, 311.7))) * 43758.5); }
      void main(){ float y = clamp(p.y * 2.2 + .04, 0., 1.); vec3 c = mix(low, high, pow(y, .6));
        vec2 g = vec2(atan(p.x, p.z) * 90., p.y * 90.); float s = step(.992, h(floor(g))) * smoothstep(.5, .1, length(fract(g) - .5));
        c += s * night * smoothstep(.05, .3, p.y); gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`,
  }));
  scene.add(dome);

  /** Walls get windows from the shader, so thousands of them cost nothing. They light up at night. */
  function wall(color, { size = 1.5, glass = 0.62 } = {}) {
    const m = new THREE.MeshLambertMaterial({ color });
    m.onBeforeCompile = s => {
      s.uniforms.night = night; s.uniforms.lamp = { value: LAMP };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 wp; varying vec3 wn;').replace('#include <begin_vertex>', `#include <begin_vertex>
        vec4 q = vec4(position, 1.); vec3 nn = normal;
        #ifdef USE_INSTANCING
          q = instanceMatrix * q; nn = mat3(instanceMatrix) * nn;
        #endif
        wp = (modelMatrix * q).xyz; wn = normalize(mat3(modelMatrix) * nn);`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 wp; varying vec3 wn; uniform float night; uniform vec3 lamp;
        float hash(vec3 v){ return fract(sin(dot(v, vec3(12.98, 78.23, 37.71))) * 43758.55); }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
        float side = step(abs(wn.y), .4); vec2 uvw = vec2(abs(wn.x) > .5 ? wp.z : wp.x, wp.y) / ${size.toFixed(2)};
        vec2 cell = floor(uvw), f = fract(uvw);
        float pane = side * step(.2, f.x) * step(f.x, .8) * step(.2, f.y) * step(f.y, .78) * step(1., uvw.y);
        // Far away the windows blend into the wall instead of flickering
        pane *= smoothstep(.6, .25, max(fwidth(uvw.x), fwidth(uvw.y)));
        diffuseColor.rgb *= mix(1., ${glass.toFixed(2)}, pane);`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float r = hash(vec3(cell, floor(wn.x * 2. + wn.z * 3.)));
        totalEmissiveRadiance += lamp * pane * step(.55, r) * smoothstep(r * .8, r * .8 + .2, night) * (.6 + r * .6);`);
    };
    return m;
  }
  const box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const plain = (color, more) => new THREE.MeshLambertMaterial({ color, ...more });
  const add = (parent, geo, mat, x, y, z, sx = 1, sy = 1, sz = 1) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };

  // ---- The ground, with an avenue the camera follows
  const length = (spots.length + 5) * STEP;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(420, length + 260).rotateX(-Math.PI / 2), plain(colour.ground));
  floor.position.set(0, 0, -length / 2 + 60); floor.receiveShadow = true; scene.add(floor);
  const road = new THREE.Mesh(new THREE.PlaneGeometry(7, length + 200).rotateX(-Math.PI / 2), plain(colour.ground.clone().lerp(colour.ink, 0.62)));
  road.position.set(0, 0.03, -length / 2 + 60); road.receiveShadow = true; scene.add(road);
  const dash = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.22, 2.2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff' }), Math.floor(length / 5) + 24), put = new THREE.Object3D();
  for (let i = 0; i < dash.count; i++) { put.position.set(0, 0.06, 50 - i * 5); put.updateMatrix(); dash.setMatrixAt(i, put.matrix); }
  scene.add(dash);

  // ---- Where each part of the page stands
  const places = spots.map((s, i) => ({ ...s, x: i === 0 ? 0 : (i % 2 ? 11.5 : -11.5), z: -i * STEP }));
  const lots = places.slice(1);

  // ---- The rest of the city
  const blocks = [], trees = [];
  for (let z = 44; z > -length - 40; z -= 9) for (let col = -9; col <= 9; col++) {
    if (!col) continue;
    const x = Math.sign(col) * (8.5 + (Math.abs(col) - 1) * 9.5), px = x + (rand() - 0.5) * 1.6, pz = z + (rand() - 0.5) * 1.6;
    // Room for the towers that matter, and an open view from the first camera
    if (lots.some(l => Math.abs(l.x - px) < 9.5 && Math.abs(l.z - pz) < 10)) continue;
    const far = Math.abs(col), roll = rand();
    if (roll < 0.16) { for (let k = 0; k < 4; k++) trees.push([px + (rand() - 0.5) * 6, pz + (rand() - 0.5) * 6, 0.8 + rand() * 0.7]); continue; }
    const h = far === 1 ? 3 + rand() * 4 : 4 + rand() * rand() * (10 + far * 2.6);
    blocks.push({ x: px, z: pz, w: 5 + rand() * 2.4, d: 5 + rand() * 2.4, h, tone: rand() });
    if (h > 9 && rand() > 0.4) blocks.push({ x: px, z: pz, w: 3.4, d: 3.2, h: h + 2 + rand() * 4, tone: rand() });
  }
  for (let z = 40; z > -length; z -= 6) for (const x of [-4.6, 4.6]) if (rand() > 0.35) trees.push([x, z, 0.7 + rand() * 0.3]);
  const city = new THREE.InstancedMesh(box, wall('#ffffff'), blocks.length), tint = new THREE.Color();
  blocks.forEach((b, i) => {
    put.position.set(b.x, 0, b.z); put.scale.set(b.w, b.h, b.d); put.updateMatrix(); city.setMatrixAt(i, put.matrix);
    city.setColorAt(i, tint.copy(b.tone > 0.8 ? colour.build2 : colour.build).offsetHSL(0, 0, (b.tone - 0.5) * 0.07));
  });
  city.castShadow = city.receiveShadow = true; city.frustumCulled = false; scene.add(city);
  put.scale.set(1, 1, 1);
  const wood = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), plain(colour.tree, { flatShading: true }), trees.length);
  trees.forEach(([x, z, s], i) => { put.position.set(x, s * 1.3, z); put.scale.set(s, s * 1.25, s); put.rotation.y = i; put.updateMatrix(); wood.setMatrixAt(i, put.matrix); });
  wood.castShadow = true; wood.frustumCulled = false; scene.add(wood);
  put.rotation.y = 0; put.scale.set(1, 1, 1);

  // ---- Signs
  const glow = [];
  function sign(parent, title, w, h, x, y, z, { image, strong } = {}) {
    const W = 1024, H = Math.round(W * h / w), back = `#${(strong ? colour.key : colour.ink).getHexString()}`;
    let photo = null;
    const face = tools.drawn(W, H, g => {
      g.fillStyle = back; g.fillRect(0, 0, W, H);
      if (photo) { tools.cover(g, photo, 0, 0, W, H); return; }
      g.fillStyle = strong ? data.colours.onkey : '#fff';
      tools.write(g, title, W * 0.07, H * 0.08, W * 0.86, H * 0.84, { font: FONT, size: H * 0.5, weight: 800, lines: 3, leading: 0.92, align: 'center' });
    });
    if (image) tools.photo(image, img => { photo = img; face.again(); });
    const m = new THREE.MeshLambertMaterial({ map: face, emissive: '#fff', emissiveMap: face, emissiveIntensity: 0.1 });
    glow.push(m);
    const frame = add(parent, box, plain(colour.ink), x, y - h / 2 - 0.2, z - 0.28, w + 0.4, h + 0.4, 0.4);
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); panel.position.set(x, y, z - 0.05); parent.add(panel);
    for (const px of [-w * 0.32, w * 0.32]) add(parent, box, plain(colour.ink), x + px, y - h / 2 - 1.7, z - 0.4, 0.22, 1.7, 0.22);
    return frame;
  }

  // ---- One landmark for each part of the page
  const key = wall(colour.key.clone(), { glass: 0.55 }), light = wall(colour.build.clone()), warm = wall(colour.build2.clone()), dark = plain(colour.ink), leaf = plain(colour.key);
  const spinners = [], beacons = [];
  const beacon = (g, x, y, z) => { const b = add(g, new THREE.SphereGeometry(0.32, 12, 8), new THREE.MeshBasicMaterial({ color: '#ff4a3c' }), x, y, z); b.castShadow = false; beacons.push(b); };
  const tower = {
    projects(g, i) {
      const title = data.projects[i]?.title || 'Project', image = data.projects[i]?.image, shape = i % 4, main = [key, light, warm][i % 3];
      let top;
      if (shape === 0) { add(g, box, main, 0, 0, 0, 9, 4, 9); add(g, box, main, 0, 4, 0, 7, 9, 7); add(g, box, main, 0, 13, 0, 5.4, 3, 5.4); top = 16; }
      else if (shape === 1) { for (let k = 0; k < 5; k++) { const b = add(g, box, main, 0, k * 3.1, 0, 7.2, 3, 7.2); b.rotation.y = (k - 2) * 0.13; } top = 15.5; }
      else if (shape === 2) { add(g, box, main, -2, 0, 0, 4.4, 15.5, 7); add(g, box, key, 2.6, 0, 0, 4, 10, 6.4); add(g, box, dark, 0.4, 10.6, 0, 4, 0.7, 3); top = 15.5; }
      else { add(g, new THREE.CylinderGeometry(4, 4, 14, 28).translate(0, 7, 0), main, 0, 0, 0); add(g, new THREE.CylinderGeometry(4.5, 4.5, 0.6, 28), dark, 0, 14, 0); top = 14.4; }
      sign(g, title, image ? 9.2 : 8.6, image ? 5.2 : 3.8, 0, top + (image ? 4.5 : 3.8), shape === 2 ? 1 : 2, { image, strong: main !== key });
    },
    experience(g, i) {
      const h = 11 + (i % 3) * 2; add(g, box, light, -1.6, 0, 0, 6, h, 7); add(g, box, warm, 3.2, 0, 0.6, 4, h * 0.6, 6);
      add(g, box, dark, 3.2, h * 0.6, 0.6, 4.3, 0.35, 6.3);
      sign(g, data.experience[i]?.title || 'Work', 7.4, 2.6, -0.6, h + 2.9, 2);
    },
    skills(g) {
      // One tower for each group. More skills make it taller.
      const groups = data.skills.slice(0, 6); if (!groups.length) groups.push({ title: 'Skills', items: ['', '', ''] });
      groups.forEach((s, i) => {
        const a = (i - (groups.length - 1) / 2) * 3.5, h = clamp(5 + s.items.length * 1.5, 6, 18), back = i % 2 ? -2.4 : 1;
        add(g, box, [key, light, warm][i % 3], a, 0, back, 3, h, 3); add(g, box, dark, a, h, back, 2, 0.5, 2);
        if (h > 11) { add(g, box, dark, a, h, back, 0.14, 3, 0.14); beacon(g, a, h + 3, back); }
      });
    },
    education(g) {
      add(g, box, light, 0, 0, -1, 13, 5, 6); const roof = add(g, new THREE.CylinderGeometry(0.01, 4.6, 2.6, 4, 1).rotateY(Math.PI / 4), leaf, 0, 6.3, -1, 2, 1, 0.95); roof.castShadow = true;
      for (let i = 0; i < 6; i++) add(g, new THREE.CylinderGeometry(0.32, 0.36, 4.6, 12).translate(0, 2.3, 0), plain('#fff'), -5 + i * 2, 0, 2.9);
      add(g, box, plain('#fff'), 0, 4.6, 2.6, 12.4, 0.6, 1.6); for (let k = 0; k < 3; k++) add(g, box, plain('#fff'), 0, 0, 3.6 - k * 0.5, 12.4 - k * 0.6, 0.25 * (k + 1), 1.6);
      add(g, box, warm, 0, 5, -1.4, 2.6, 7, 2.6); add(g, new THREE.ConeGeometry(2.2, 2.8, 4).rotateY(Math.PI / 4), leaf, 0, 13.4, -1.4);
      const clock = tools.drawn(128, 128, c => { c.fillStyle = '#fff'; c.beginPath(); c.arc(64, 64, 62, 0, 7); c.fill(); c.strokeStyle = data.colours.ink; c.lineWidth = 8; c.lineCap = 'round'; c.beginPath(); c.moveTo(64, 26); c.lineTo(64, 64); c.lineTo(88, 76); c.stroke(); });
      const f = new THREE.Mesh(new THREE.CircleGeometry(0.95, 24), new THREE.MeshLambertMaterial({ map: clock })); f.position.set(0, 10.4, 0); g.add(f);
    },
    awards(g) {
      const step = plain('#fff'); add(g, box, step, 0, 0, 0, 10, 0.6, 10); add(g, box, step, 0, 0.6, 0, 7.5, 0.6, 7.5); add(g, box, light, 0, 1.2, 0, 3.6, 5, 3.6); add(g, box, dark, 0, 6.2, 0, 4.2, 0.5, 4.2);
      const cup = new THREE.LatheGeometry([[0, 0], [1.5, 0], [1.5, 0.35], [0.4, 0.7], [0.35, 1.9], [1.3, 2.6], [2.1, 4], [2.3, 5.6], [2.05, 5.6], [1.6, 3.6], [0, 2.7]].map(p => new THREE.Vector2(...p)), 32);
      const gold = new THREE.MeshStandardMaterial({ color: colour.key, metalness: 0.25, roughness: 0.35, side: THREE.DoubleSide }), t = new THREE.Group(); t.position.y = 6.7; g.add(t);
      add(t, cup, gold, 0, 0, 0); for (const s of [-1, 1]) { const ear = add(t, new THREE.TorusGeometry(1.05, 0.2, 10, 24, Math.PI), gold, s * 2.05, 4.3, 0); ear.rotation.z = -s * Math.PI / 2; }
      spinners.push(t);
    },
    contact(g) {
      const h = 24; for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const leg = add(g, box, leaf, x * 2.4, 0, z * 2.4, 0.34, h, 0.34); leg.rotation.set(-z * 0.092, 0, x * 0.092); }
      for (let k = 1; k < 8; k++) { const w = 4.9 * (1 - k / 8.6); add(g, box, leaf, 0, k * 2.9, 0, w, 0.22, w); }
      add(g, box, plain('#fff'), 0, h - 0.6, 0, 0.28, 6, 0.28); beacon(g, 0, h + 5.6, 0);
      for (let k = 0; k < 3; k++) { const dish = add(g, new THREE.SphereGeometry(1, 20, 8, 0, 6.3, 0, 1.1), plain('#fff', { side: THREE.DoubleSide }), 0, 12 + k * 4, 0); dish.position.x = Math.cos(k * 2) * 1.8; dish.position.z = Math.abs(Math.sin(k * 2)) * 1.8 + 0.5; dish.rotation.set(-1.4, 0, k * 0.6 - 0.5); }
    },
  };
  for (const l of lots) { const g = new THREE.Group(); g.position.set(l.x, 0, l.z); g.rotation.y = -Math.sign(l.x) * 0.42; add(g, box, plain(colour.ground.clone().lerp(new THREE.Color('#fff'), 0.45)), 0, 0, 0, 14, 0.18, 14); (tower[l.kind] || tower.projects)(g, l.index); scene.add(g); }

  // ---- Clouds and traffic
  const clouds = new THREE.Group(), puff = new THREE.IcosahedronGeometry(1, 2), white = plain('#ffffff', { emissive: '#ffffff', emissiveIntensity: 0.25 });
  for (let i = 0; i < 9; i++) { const c = new THREE.Group(); for (let k = 0; k < 4; k++) { const m = new THREE.Mesh(puff, white); m.position.set(k * 2.4 - 3.6, rand() * 0.8, rand() * 1.4); m.scale.set(2.2 + rand(), 1.1 + rand() * 0.9, 1.7); c.add(m); } c.position.set((rand() - 0.5) * 120, 27 + rand() * 12, 10 - rand() * length); clouds.add(c); }
  scene.add(clouds);
  const paints = [colour.key, new THREE.Color('#fff'), colour.build2, colour.ink], cars = Array.from({ length: 26 }, (_, i) => {
    const g = new THREE.Group(), p = plain(paints[i % 4]), way = i % 2 ? 1 : -1;
    add(g, box, p, 0, 0.25, 0, 1.15, 0.55, 2.5); add(g, box, dark, 0, 0.8, -0.1, 1, 0.45, 1.3);
    for (const x of [-0.38, 0.38]) { const l = add(g, box, new THREE.MeshBasicMaterial({ color: '#fff3cf' }), x, 0.4, 1.26, 0.24, 0.2, 0.05); l.castShadow = false; const b = add(g, box, new THREE.MeshBasicMaterial({ color: '#ff3b2f' }), x, 0.4, -1.26, 0.24, 0.16, 0.05); b.castShadow = false; }
    g.position.x = way * 1.75; g.rotation.y = way > 0 ? Math.PI : 0; g.userData = { way, speed: 5 + rand() * 4, z: rand() * (length + 60) }; scene.add(g); return g;
  });

  const high = dome.material.uniforms.high.value, low = dome.material.uniforms.low.value, a = new THREE.Color(), focus = new THREE.Vector3();
  return {
    stop({ i, kind }) {
      const p = places[i];
      if (i === 0) return { eye: [16, 25, 50], look: [2, 6, 0] };
      const side = Math.sign(p.x);
      if (kind === 'contact') return { eye: [-side * 13, 17, p.z + 58], look: [p.x * 0.8, 14.5, p.z] };
      const tall = kind === 'projects' ? 11.5 : kind === 'experience' ? 8.5 : kind === 'skills' ? 7 : 6.5;
      return { eye: [-side * 9, tall + 3.5, p.z + (kind === 'projects' ? 34 : 30)], look: [p.x, tall, p.z] };
    },
    frame({ part, t, at }) {
      // 0 is morning, 0.6 the last sun, 1 night
      const evening = smooth(0.42, 0.72, part), dark01 = smooth(0.66, 0.95, part), angle = mix(0.95, 0.16, evening);
      night.value = dark01;
      high.copy(colour.sky).lerp(a.copy(colour.sky).lerp(DUSK, 0.35), evening).lerp(NIGHT, dark01);
      low.copy(colour.low).lerp(DUSK, evening).lerp(a.copy(NIGHT).lerp(DUSK, 0.22), dark01);
      scene.fog.color.copy(low).lerp(high, 0.35);
      focus.set(0, 0, -at * STEP - 6);
      sun.target.position.copy(focus); sun.position.set(focus.x - 70 * Math.cos(angle), 85 * Math.sin(angle) + 8, focus.z + 48);
      sun.color.set('#fff1dc').lerp(a.set('#ff9a5c'), evening).lerp(a.set('#7f95ff'), dark01); sun.intensity = mix(mix(3.1, 2.7, evening), 0.75, dark01);
      fill.color.copy(high).lerp(a.set('#fff'), 0.5 * (1 - dark01)); fill.groundColor.copy(colour.ground); fill.intensity = mix(1.75, 0.7, dark01);
      dome.position.set(0, -6, focus.z);
      for (const m of glow) m.emissiveIntensity = mix(0.12, 0.95, dark01);
      for (const b of beacons) b.material.color.setRGB(1, 0.16, 0.12).multiplyScalar(dark01 < 0.1 ? 0.8 : 0.6 + 0.6 * Math.max(0, Math.sin(t * 2.4)));
      for (const s of spinners) s.rotation.y = t * 0.35;
      clouds.position.x = Math.sin(t * 0.03) * 14; clouds.visible = dark01 < 0.9; white.emissiveIntensity = mix(0.3, 0, dark01);
      for (const c of cars) { const u = c.userData; c.position.z = 50 - ((u.z + u.way * t * u.speed) % (length + 60) + (length + 60)) % (length + 60); }
    },
  };
});
