/* Lacko logo drips, v2 ("trim path + goo").
   Long drips draw on like After Effects Trim Paths: quick start, long slow finish, the longest drip slowest.
   A blur + threshold "goo" filter (Gaussian Blur + Simple Choker) rounds every tip and fuses each drip into
   the paint above it, so drips pull out of the outline and loose drops stretch a neck, snap off and fall.
   render(t) is a pure function of t = seconds since LACKO popped in (t < 0 hides everything). */
(function () {
  const M = {"W":1765,"H":974,"cres":[{"n":"c0","x":45,"y":618,"w":390,"h":247,"L":25,"dmax":20.6},{"n":"c1","x":1225,"y":648,"w":516,"h":211,"L":168,"dmax":17.0}],"fing":[{"n":"f00","x":136,"y":780,"w":48,"h":100,"L":88},{"n":"f01","x":201,"y":825,"w":40,"h":130,"L":126},{"n":"f02","x":248,"y":850,"w":40,"h":47,"L":49},{"n":"f10","x":1519,"y":829,"w":47,"h":61,"L":64},{"n":"f11","x":1575,"y":827,"w":59,"h":70,"L":72}],"loose":[{"n":"d1","x":113,"y":835,"w":19,"h":39,"kind":"drop","ay":767,"cx":122,"fa":null},{"n":"d2","x":1673,"y":836,"w":13,"h":18,"kind":"dot","ay":810,"cx":1679,"fa":null},{"n":"d3","x":1471,"y":856,"w":20,"h":21,"kind":"dot","ay":832,"cx":1481,"fa":null},{"n":"d4","x":1643,"y":856,"w":19,"h":40,"kind":"drop","ay":825,"cx":1652,"fa":null},{"n":"d5","x":297,"y":877,"w":15,"h":16,"kind":"dot","ay":861,"cx":304,"fa":null},{"n":"d6","x":1443,"y":888,"w":14,"h":15,"kind":"dot","ay":846,"cx":1450,"fa":null},{"n":"d7","x":151,"y":896,"w":19,"h":21,"kind":"dot","ay":878,"cx":160,"fa":"f00"},{"n":"d8","x":1571,"y":911,"w":21,"h":44,"kind":"drop","ay":895,"cx":1581,"fa":"f11"}]};
  const BASE = 'img/logo/drip/', NS = 'http://www.w3.org/2000/svg', CREAM = '#ffefd2';
  // [start, duration] for each long drip (seconds)
  const FING_T = { f00: [0.62, 2.0], f01: [0.55, 2.6], f02: [0.75, 1.6], f10: [0.68, 1.8], f11: [0.58, 2.2] };
  const CRES_T = { c0: [0.40, 0.55], c1: [0.44, 0.55] };
  const DROPS_FROM = Math.max(...Object.values(FING_T).map(([a, b]) => a + b)) + 0.15;
  const FINAL_AT = 28.4, END = 30.4;   // clock starts when LACKO pops; the colour roll ends at ~30.7s

  const pct = (v, of) => (v / of * 100) + '%';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function bez(x1, y1, x2, y2) { return t => { let lo = 0, hi = 1, u; for (let i = 0; i < 30; i++) { u = (lo + hi) / 2; const x = 3 * (1 - u) * (1 - u) * u * x1 + 3 * (1 - u) * u * u * x2 + u * u * u; if (x < t) lo = u; else hi = u; } u = (lo + hi) / 2; return 3 * (1 - u) * (1 - u) * u * y1 + 3 * (1 - u) * u * u * y2 + u * u * u; }; }
  const trimEase = bez(0.3, 0.12, 0.12, 1);     // quick start, long settling finish (F9 easy-ease, pulled)
  const swell = bez(0.42, 0, 0.58, 1);
  const easeOutBack = p => { const c = 1.4; return 1 + (c + 1) * Math.pow(p - 1, 3) + c * Math.pow(p - 1, 2); };
  function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const el = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };

  let cres = [], gooCres = [], fings = [], exact = [], loose = [], plan = [], uid = Math.random().toString(36).slice(2, 7);

  function init(lk) {
    // 1) pooled paint along the outline: grows outward from the letters' edge, following its curve
    const back = document.createElement('div'); back.className = 'drips';
    M.cres.forEach(s => {
      const cv = document.createElement('canvas'); cv.width = s.w; cv.height = s.h; cv.className = 'pool';
      Object.assign(cv.style, { left: pct(s.x, M.W), top: pct(s.y, M.H), width: pct(s.w, M.W), height: pct(s.h, M.H) });
      back.appendChild(cv);
      const c = { s, cv, ctx: cv.getContext('2d'), art: null, dist: null, out: null, last: -1 };
      const load = (src, key) => { const im = new Image(); im.onload = () => { const t = document.createElement('canvas'); t.width = s.w; t.height = s.h; const x = t.getContext('2d'); x.drawImage(im, 0, 0, s.w, s.h); c[key] = x.getImageData(0, 0, s.w, s.h).data; c.last = -1; }; im.src = src; };
      load(BASE + s.n + '.webp', 'art'); load(BASE + s.n + 'd.png', 'dist');
      cres.push(c);
    });
    // 2) the goo layer: drips + drops fused by blur/threshold, plus the exact art that settles in at the end
    const svg = el('svg', { viewBox: `0 0 ${M.W} ${M.H}`, class: 'goo', 'aria-hidden': 'true' });
    const defs = el('defs', {}, svg);
    const f = el('filter', { id: 'goo' + uid, filterUnits: 'userSpaceOnUse', x: 0, y: 560, width: M.W, height: 640, 'color-interpolation-filters': 'sRGB' }, defs);
    el('feGaussianBlur', { in: 'SourceAlpha', stdDeviation: 4.5, result: 'b' }, f);
    el('feColorMatrix', { in: 'b', values: '0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 24 -11', result: 'm' }, f);
    el('feFlood', { 'flood-color': CREAM, result: 'c' }, f);
    el('feComposite', { in: 'c', in2: 'm', operator: 'in' }, f);
    const g = el('g', { filter: `url(#goo${uid})` }, svg);
    M.cres.forEach(s => gooCres.push(el('image', { href: BASE + s.n + '.webp', x: s.x, y: s.y, width: s.w, height: s.h, opacity: 0 }, g)));
    M.fing.forEach(s => {
      const cp = el('clipPath', { id: `cp${uid}${s.n}` }, defs);
      const r = el('rect', { x: s.x - 4, y: s.y - 8, width: s.w + 8, height: 0 }, cp);
      const im = el('image', { href: BASE + s.n + '.webp', x: s.x, y: s.y, width: s.w, height: s.h, 'clip-path': `url(#cp${uid}${s.n})` }, g);
      fings.push({ s, r, im });
    });
    M.loose.forEach(d => { const im = el('image', { href: BASE + d.n + '.webp', x: d.x, y: d.y, width: d.w, height: d.h, opacity: 0 }, g); loose.push({ d, im }); });
    // exact final art fades in over the goo version at the very end, so the freeze frame matches the artwork
    [...M.fing, ...M.loose].forEach(s => exact.push(el('image', { href: BASE + s.n + '.webp', x: s.x, y: s.y, width: s.w, height: s.h, opacity: 0 }, svg)));
    lk.insertBefore(svg, lk.firstChild);
    lk.insertBefore(back, lk.firstChild);
    reseed(7);
  }

  function fingP(n, t) { const [st, dur] = FING_T[n]; return t < st ? 0 : trimEase(clamp((t - st) / dur, 0, 1)); }
  function tipY(d, t) {                      // where a loose drop hangs from right now
    if (!d.fa) return d.ay;
    const f = M.fing.find(x => x.n === d.fa); return f.y - 8 + (f.h + 8) * fingP(f.n, t) - 3;
  }

  function reseed(seed) {
    const r = rng(seed);
    plan = M.loose.map(d => {
      const drop = d.kind === 'drop', cyc = [];
      let t = DROPS_FROM + r() * (drop ? 1.6 : 4.5);   // drops and dots only start once the big drips have stopped
      while (true) {
        const c = { t,
          bulge: drop ? 1.1 + r() * 0.5 : 1.3 + r() * 0.6,   // swell at the edge of the paint
          neck: drop ? 0.35 + r() * 0.2 : 0.5 + r() * 0.3,   // stretch until the neck snaps
          fall: drop ? 0.36 + r() * 0.1 : 0.55 + r() * 0.15,
          dist: drop ? 120 + r() * 50 : 40 + r() * 25 };     // heavy drops fall faster and farther
        if (t + c.bulge + c.neck + c.fall > FINAL_AT - 0.3) break;
        cyc.push(c);
        t += c.bulge + c.neck + c.fall + (drop ? 1.2 + r() * 2.2 : 4.0 + r() * 4.0);
      }
      return { cyc, final: FINAL_AT + r() * 1.0 };
    });
  }

  function blob(im, d, cy, sx, sy, vis) {  // cy = y of the drop's top edge
    im.setAttribute('opacity', vis ? 1 : 0);
    const cx = d.x + d.w / 2;
    im.setAttribute('transform', `translate(${cx} ${cy}) scale(${sx} ${sy}) translate(${-cx} ${-d.y})`);
  }

  function drawPool(c, p) {                 // reveal the lip by distance from the letters' edge
    const q = Math.round(p * 400) / 400;
    if (q === c.last || !c.art || !c.dist) return; c.last = q;
    const { s, ctx, art, dist } = c, n = s.w * s.h;
    if (!c.out) c.out = ctx.createImageData(s.w, s.h);
    const o = c.out.data, thr = q * 255, soft = 255 / s.dmax * 1.2;   // ~1px soft edge
    for (let i = 0, j = 0; i < n; i++, j += 4) {
      const a = art[j + 3]; if (!a) { o[j + 3] = 0; continue; }
      const k = q >= 1 ? 1 : clamp((thr - dist[j]) / soft + 0.5, 0, 1);
      o[j] = art[j]; o[j + 1] = art[j + 1]; o[j + 2] = art[j + 2]; o[j + 3] = a * k;
    }
    ctx.putImageData(c.out, 0, 0);
  }

  function render(t) {
    const on = t >= 0;
    cres.forEach((c, i) => {
      const [st, dur] = CRES_T[c.s.n], p = on ? swell(clamp((t - st) / dur, 0, 1)) : 0;
      drawPool(c, p);
      gooCres[i].setAttribute('opacity', on && t >= st + dur * 0.7 ? 1 : 0);   // fillets join in once the lip has settled
    });
    fings.forEach(({ s, r }) => r.setAttribute('height', on ? (s.h + 10) * fingP(s.n, t) : 0));
    loose.forEach(({ d, im }, i) => {
      if (!on) return blob(im, d, d.y, 1, 1, 0);
      const P = plan[i], ay = tipY(d, t), dh = d.h;
      if (t >= P.final) {                     // last time: swell, stretch, let go and settle where the art has it
        const e = t - P.final, a = clamp(e / 1.1, 0, 1), q = swell(a);
        const top = ay - dh * 0.75 + (d.y - (ay - dh * 0.75)) * q;
        const s = 0.35 + 0.65 * easeOutBack(clamp(e / 0.7, 0, 1));
        return blob(im, d, top, s, s, 1);
      }
      for (const c of P.cyc) {
        const e = t - c.t; if (e < 0 || e > c.bulge + c.neck + c.fall) continue;
        if (e < c.bulge) {                    // bulge out of the paint edge
          const q = swell(e / c.bulge), s = 0.3 + 0.7 * q;
          return blob(im, d, ay - dh * 0.8 + dh * 0.55 * q, s, s, 1);
        }
        if (e < c.bulge + c.neck) {           // stretch: the goo pulls a thin neck that snaps
          const q = (e - c.bulge) / c.neck;
          return blob(im, d, ay - dh * 0.25 + dh * 0.75 * q * q, 1 - 0.08 * q, 1 + 0.22 * q, 1);
        }
        const q = (e - c.bulge - c.neck) / c.fall;   // free fall with gravity, then vanish
        return blob(im, d, ay + dh * 0.5 + c.dist * q * q, 0.92, 1.22 - 0.1 * q, 1);
      }
      blob(im, d, d.y, 1, 1, 0);
    });
    const k = on ? clamp((t - (END - 1.2)) / 1.2, 0, 1) : 0;
    exact.forEach(im => im.setAttribute('opacity', k));
  }

  window.LackoDrips = { init, render, reseed, finalFrame: () => render(60) };
})();
