/* Runs the 3D world behind the page: camera, scrolling, screen sizes, slow devices and pausing.
   A scene calls Portfolio.scene(build). build returns { stop, frame }:
     stop(spot)  where the camera stands for one part of the page: { eye: [x, y, z], look: [x, y, z] }
     frame(view) called before each picture is drawn */
(function () {
  'use strict';
  const canvas = document.getElementById('world'), page = document.documentElement, button = document.getElementById('still');
  const data = JSON.parse(document.getElementById('portfolio-data').textContent);
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  /** The same words always give the same random numbers, so a portfolio looks the same on every visit */
  function random(seed) {
    let h = 2166136261;
    for (const c of String(seed)) h = Math.imul(h ^ c.codePointAt(0), 16777619);
    return () => { h = Math.imul(h ^ (h >>> 15), h | 1); h ^= h + Math.imul(h ^ (h >>> 7), h | 61); return ((h ^ (h >>> 14)) >>> 0) / 4294967296; };
  }

  function scene(build) {
    const THREE = window.THREE;
    let renderer;
    const plain = () => { page.classList.add('no-3d'); canvas.hidden = true; if (button) button.hidden = true; };
    try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); }
    catch { plain(); return; }
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    const world = new THREE.Scene(), camera = new THREE.PerspectiveCamera(38, 1, 0.1, 600);
    const spots = [...document.querySelectorAll('[data-spot]')].map((el, i) => ({ el, i, kind: el.dataset.spot, index: Number(el.dataset.index) }));
    let ratio = Math.min(devicePixelRatio || 1, 1.75), dirty = true, running = true, still = false;

    const tools = {
      camera,
      clamp, mix, smooth, random,
      color: (name, or) => new THREE.Color(data.colours[name] || or || '#888888'),
      /** A picture drawn with canvas, for signs and labels */
      drawn(width, height, draw) {
        const c = document.createElement('canvas'); c.width = width; c.height = height;
        const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
        const again = () => { const g = c.getContext('2d'); g.clearRect(0, 0, width, height); draw(g, width, height); t.needsUpdate = true; dirty = true; };
        again();
        // Signs use the page's own font, which may load later
        if (document.fonts) document.fonts.ready.then(again);
        t.again = again;
        return t;
      },
      /** Text that shrinks and wraps until it fits a box */
      write(g, text, x, y, w, h, { font, size, weight = 700, lines = 3, align = 'left', leading = 1.05 }) {
        const words = String(text).split(/\s+/).filter(Boolean);
        for (let s = size; s >= 10; s -= Math.max(1, size * 0.05)) {
          g.font = `${weight} ${s}px ${font}`;
          const out = [''];
          for (const word of words) { const next = out[out.length - 1] ? `${out[out.length - 1]} ${word}` : word; if (g.measureText(next).width <= w || !out[out.length - 1]) out[out.length - 1] = next; else out.push(word); }
          if (s > 11 && (out.length > lines || out.length * s * leading > h || out.some(l => g.measureText(l).width > w))) continue;
          g.textAlign = align; g.textBaseline = 'middle';
          out.slice(0, lines).forEach((l, i, all) => g.fillText(l, align === 'center' ? x + w / 2 : x, y + h / 2 + (i - (all.length - 1) / 2) * s * leading, w));
          return;
        }
      },
      /** The user's picture, cropped to fill. Calls back only when the browser allows it in 3D. */
      photo(src, done) {
        if (!src) return;
        const img = new Image();
        img.onload = () => {
          try {
            // Browsers refuse pictures from a folder on the computer. Reading one pixel finds out safely.
            const test = document.createElement('canvas').getContext('2d'); test.drawImage(img, 0, 0, 1, 1); test.getImageData(0, 0, 1, 1);
            done(img); dirty = true;
          } catch { /* The page itself still shows the picture. */ }
        };
        // A downloaded site carries its pictures in pictures.js too, so they also work from a folder
        img.src = (window.PICTURES || {})[src] || src;
      },
      cover(g, img, x, y, w, h) {
        const s = Math.max(w / img.width, h / img.height), a = w / s, b = h / s;
        g.drawImage(img, (img.width - a) / 2, (img.height - b) / 2, a, b, x, y, w, h);
      },
      redraw: () => { dirty = true; },
      /** A box one unit big that stands on its base, to be stretched */
      box: new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0),
      matte: (color, more) => new THREE.MeshLambertMaterial({ color, ...more }),
      add(parent, shape, material, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) {
        const m = new THREE.Mesh(shape, material); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = m.receiveShadow = true; parent.add(m);
        return m;
      },
      /** A box with soft corners, standing on its base */
      soft(w, h, d, r) {
        const s = new THREE.Shape(), a = w / 2 - r, b = d / 2 - r;
        s.absarc(a, b, r, 0, Math.PI / 2); s.absarc(-a, b, r, Math.PI / 2, Math.PI); s.absarc(-a, -b, r, Math.PI, Math.PI * 1.5); s.absarc(a, -b, r, Math.PI * 1.5, Math.PI * 2);
        return new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 5 }).rotateX(-Math.PI / 2);
      },
      /** The same shape many times, drawn at once. Each entry is { at, size, turn, color }. */
      many(parent, shape, material, list) {
        const m = new THREE.InstancedMesh(shape, material, Math.max(1, list.length)), o = new THREE.Object3D(), c = new THREE.Color();
        m.count = list.length;
        list.forEach((e, i) => { o.position.set(...e.at); o.scale.set(...(e.size || [1, 1, 1])); o.rotation.set(...(e.turn || [0, 0, 0])); o.updateMatrix(); m.setMatrixAt(i, o.matrix); if (e.color) m.setColorAt(i, c.set(e.color)); });
        m.castShadow = m.receiveShadow = true; m.frustumCulled = false; parent.add(m);
        return m;
      },
    };

    let made;
    try { made = build({ THREE, scene: world, camera, renderer, data, spots, tools }); }
    catch (e) { console.error(e); plain(); return; }
    const stops = spots.map(s => { const p = made.stop(s); return { eye: new THREE.Vector3(...p.eye), look: new THREE.Vector3(...p.look), far: p.far }; });

    const view = { t: 0, dt: 0, at: 0, part: 0, x: 0, y: 0, narrow: false, calm: calm.matches, spots };
    const pointer = { x: 0, y: 0 }, eye = new THREE.Vector3(), look = new THREE.Vector3();
    /** Which part of the page is in the middle of the screen: 2.5 is half way from the third to the fourth */
    let middles = [];
    function measure() { middles = spots.map(s => { const r = s.el.getBoundingClientRect(); return { top: r.top + scrollY, bottom: r.bottom + scrollY }; }); }
    function target() {
      const line = scrollY + innerHeight * (view.narrow ? 0.62 : 0.5);
      if (!middles.length || line <= middles[0].bottom) return 0;
      for (let i = 1; i < middles.length; i++) {
        if (line < middles[i].top) return i - 1 + smooth(0, 1, (line - middles[i - 1].bottom) / Math.max(1, middles[i].top - middles[i - 1].bottom));
        if (line <= middles[i].bottom) return i;
      }
      return middles.length - 1;
    }

    function resize() {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return;
      view.narrow = w < 860;
      renderer.setPixelRatio(ratio); renderer.setSize(w, h, false);
      camera.aspect = w / h;
      // A tall screen sees less of the sides, so it looks a little wider
      camera.fov = w / h < 1 ? 50 : 38;
      // The words stand on the left of a wide screen and low on a phone. The subject moves into the free part.
      if (view.narrow) camera.setViewOffset(w, h, 0, h * 0.2, w, h); else camera.setViewOffset(w, h, -w * 0.17, 0, w, h);
      camera.updateProjectionMatrix();
      measure(); dirty = true;
    }

    let last = performance.now(), slow = 0, asked = 0, first = true;
    function draw(now) {
      asked = 0;
      if (!running) return;
      const dt = Math.min(0.05, (now - last) / 1000), gap = now - last; last = now;
      const moving = !still && !view.calm, to = view.calm ? Math.round(target()) : target();
      view.at = first || view.calm ? to : mix(view.at, to, 1 - Math.exp(-dt * 5));
      if (Math.abs(view.at - to) < 0.0004) view.at = to;
      view.dt = moving ? dt : 0; view.t += view.dt;
      const px = moving ? pointer.x : 0, py = moving ? pointer.y : 0;
      view.x = mix(view.x, px, 1 - Math.exp(-dt * 4)); view.y = mix(view.y, py, 1 - Math.exp(-dt * 4));
      const travelling = view.at !== to || Math.abs(view.x - px) + Math.abs(view.y - py) > 0.002;
      if (dirty || moving || travelling || first) {
        const i = Math.min(stops.length - 1, Math.floor(view.at)), n = Math.min(stops.length - 1, i + 1), f = view.at - i;
        view.part = stops.length > 1 ? view.at / (stops.length - 1) : 0;
        eye.lerpVectors(stops[i].eye, stops[n].eye, f); look.lerpVectors(stops[i].look, stops[n].look, f);
        if (made.path) made.path(eye, look, f, i, view);
        const away = eye.distanceTo(look);
        if (view.narrow) eye.sub(look).multiplyScalar(1.12).add(look);
        eye.x += view.x * away * 0.05; eye.y += view.y * away * 0.03;
        camera.position.copy(eye); camera.lookAt(look);
        dirty = false;
        made.frame(view);
        renderer.render(world, camera);
        if (first) { first = false; page.classList.add('ready'); }
        // Too slow for this device: fewer pixels first, then no shadows
        slow = moving && gap > 45 && gap < 400 ? slow + 1 : Math.max(0, slow - 1);
        if (slow > 40) { slow = 0; if (ratio > 1) { ratio = 1; resize(); } else if (renderer.shadowMap.enabled) { renderer.shadowMap.enabled = false; world.traverse(o => { if (o.material) [].concat(o.material).forEach(m => { m.needsUpdate = true; }); }); } }
      }
      next();
    }
    // With nothing moving, look only now and then instead of sixty times a second
    function next() { if (!asked && running) asked = requestAnimationFrame(draw); }

    addEventListener('resize', resize);
    new ResizeObserver(() => { measure(); dirty = true; }).observe(document.body);
    addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { pointer.x = (e.clientX / innerWidth) * 2 - 1; pointer.y = 1 - (e.clientY / innerHeight) * 2; } }, { passive: true });
    document.addEventListener('visibilitychange', () => { running = !document.hidden; last = performance.now(); next(); });
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); running = false; plain(); });
    const setCalm = () => { view.calm = calm.matches; if (button) button.hidden = calm.matches; dirty = true; };
    calm.addEventListener('change', setCalm); setCalm();
    if (button) button.addEventListener('click', () => { still = !still; button.textContent = still ? 'Play motion' : 'Pause motion'; });
    if (document.fonts) document.fonts.ready.then(() => { measure(); dirty = true; });
    if (made.press) canvas.addEventListener('click', made.press);
    resize(); view.at = target(); next();
  }

  window.Portfolio = { scene };
})();
