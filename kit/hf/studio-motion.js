/* studio-motion: the motion vocabulary of skills/studio-look/RULES.md as GSAP helpers
 * for HyperFrames compositions. Every helper adds tweens to a paused timeline you pass
 * in and draws through onUpdate writers, so any seek order lands the same frame.
 *
 *   <script src="lib/gsap.min.js"></script>   (or the CDN build HyperFrames uses)
 *   <script src="lib/studio-motion.js"></script>
 *   const S = StudioMotion;  const tl = gsap.timeline({ paused: true });
 *
 * Helpers
 *   S.spring(k=9.2)                    critically damped ease, no overshoot (rule 14)
 *   S.springOver(amount=0.04)          ease with a small overshoot for small objects only
 *   S.cameraSet(world, {x,y,scale})    initial framing, no move
 *   S.camera(tl, world, at, {x,y,scale}, {dur=0.6, frame:[w,h]})
 *                                      frame stage point (x,y) at the centre, at scale (rule 15)
 *   S.morph(tl, at, {stage, from:{src, rect, size, place?}, to:{…}, place, pages, bg, dur, radius})
 *                                      shared-element morph between two real screenshots (rule 13);
 *                                      pages 'both' | 'to' | 'none' for morphs across windows
 *   S.cut(tl, el, beats)               hard word cuts on beats: [{at, text, size, weight, invert}]
 *   S.cursor(stage, {size=72})         returns a cursor element; S.click(tl, cur, at, [x,y], {move})
 *   S.reveal(tl, el, at, {dur=0.45, y=24}) one spring settle in (entrances)
 *   S.leave(tl, el, at, {dur=0.27})     exit, ~60 % of an entrance (rule 16)
 */
(function (g) {
  'use strict';

  // ---- eases --------------------------------------------------------------
  // Critically damped spring x(t) = 1 - (1 + kt) e^(-kt), normalised so x(1) = 1.
  function spring(k) {
    k = k || 9.2;
    var end = 1 - (1 + k) * Math.exp(-k);
    return function (p) { return (1 - (1 + k * p) * Math.exp(-k * p)) / end; };
  }
  // Under-damped spring with a single small overshoot (peak ≈ 1 + amount).
  function springOver(amount) {
    amount = amount == null ? 0.04 : amount;
    var zeta = Math.sqrt(Math.pow(Math.log(amount), 2) / (Math.PI * Math.PI + Math.pow(Math.log(amount), 2)));
    var w = 10, wd = w * Math.sqrt(1 - zeta * zeta);
    var f = function (t) {
      return 1 - Math.exp(-zeta * w * t) * (Math.cos(wd * t) + (zeta / Math.sqrt(1 - zeta * zeta)) * Math.sin(wd * t));
    };
    var end = f(1);
    return function (p) { return f(p) / end; };
  }

  var lerp = function (a, b, p) { return a + (b - a) * p; };

  // ---- camera -------------------------------------------------------------
  // `world` is one wrapper (transform-origin 0 0) holding everything the camera sees.
  // Its state lives on world._cam so successive moves chain from where the last ended.
  function camera(tl, world, at, to, opts) {
    opts = opts || {};
    var frame = opts.frame || [1920, 1080];
    var dur = opts.dur == null ? 0.6 : opts.dur;
    var state = world._cam || (world._cam = { x: frame[0] / 2, y: frame[1] / 2, scale: 1 });
    var from = world._camEnd || { x: state.x, y: state.y, scale: state.scale };
    var end = { x: to.x, y: to.y, scale: to.scale == null ? from.scale : to.scale };
    var apply = function () {
      var s = state.scale;
      world.style.transformOrigin = '0 0';
      world.style.transform =
        'translate(' + (frame[0] / 2 - state.x * s) + 'px,' + (frame[1] / 2 - state.y * s) + 'px) scale(' + s + ')';
    };
    if (!world._camEnd) apply();
    // explicit from/to per move: seeking in any order lands the same transform
    tl.fromTo(state, from, Object.assign({}, end, {
      duration: dur, ease: opts.ease || spring(), onUpdate: apply, immediateRender: false
    }), at);
    world._camEnd = end;
    return tl;
  }
  // Set the camera without a move (use once at time 0).
  function cameraSet(world, to, opts) {
    var frame = (opts && opts.frame) || [1920, 1080];
    world._cam = { x: to.x, y: to.y, scale: to.scale || 1 };
    world._camEnd = { x: to.x, y: to.y, scale: to.scale || 1 };
    var s = world._cam.scale;
    world.style.transformOrigin = '0 0';
    world.style.transform = 'translate(' + (frame[0] / 2 - to.x * s) + 'px,' + (frame[1] / 2 - to.y * s) + 'px) scale(' + s + ')';
  }

  // ---- shared-element morph between two screenshots ------------------------
  // from/to: { src, size: [w,h] image px, rect: [x,y,w,h] image px, place?: [x,y,w] on stage }
  // o.place: [x, y, w] where both screenshots sit on the stage (stage px), unless a side has its own place.
  // o.pages: 'both' (default) — the morph draws both screenshots around the travelling element;
  //          'to'   — only the destination appears around it (the source stays as the caller drew it);
  //          'none' — only the travelling element; the caller shows the source and destination layers.
  // o.bg: background behind transparent screenshots (e.g. '#fff' for a SwiftUI panel).
  // Before `at` screenshot A shows; A's element travels to B's element rect and becomes it.
  function morph(tl, at, o) {
    var stage = o.stage, dur = o.dur == null ? 0.55 : o.dur, R = o.radius || [12, 12];
    var pages = o.pages || 'both', bg = o.bg || 'transparent';
    var pa = o.from.place || o.place, pb = o.to.place || o.place;
    var k = pa[2] / o.from.size[0], kB = pb[2] / o.to.size[0];
    var mk = function (cls, css) {
      var d = document.createElement('div');
      d.className = cls;
      Object.assign(d.style, { position: 'absolute', overflow: 'hidden' }, css || {});
      stage.appendChild(d);
      return d;
    };
    var img = function (parent, src) {
      var i = document.createElement('img');
      i.src = src;
      Object.assign(i.style, { position: 'absolute', left: 0, top: 0, maxWidth: 'none', display: 'block' });
      parent.appendChild(i);
      return i;
    };
    var page = function (pl, side, kk) {
      var d = mk('sm-page', { left: pl[0] + 'px', top: pl[1] + 'px', width: pl[2] + 'px',
        height: side.size[1] * kk + 'px', opacity: 0, background: bg });
      var i = img(d, side.src); i.style.width = '100%';
      return d;
    };
    // B below A: the new state is already there under the old one, so the context never dips.
    var pageB = pages !== 'none' ? page(pb, o.to, kB) : null;
    var pageA = pages === 'both' ? page(pa, o.from, k) : null;
    if (pageA) pageA.style.opacity = 1;
    var ghost = mk('sm-ghost', { opacity: 0, zIndex: 2, background: bg,
      boxShadow: o.shadow || '0 30px 80px rgba(0,0,0,.28)' });
    var gA = img(ghost, o.from.src), gB = img(ghost, o.to.src);

    var ra = o.from.rect.map(function (v) { return v * k; });   // local to its page
    var rb = o.to.rect.map(function (v) { return v * kB; });
    var A = [pa[0] + ra[0], pa[1] + ra[1], ra[2], ra[3]];       // on the stage
    var B = [pb[0] + rb[0], pb[1] + rb[1], rb[2], rb[3]];
    var hole = function (r) {
      return 'polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, ' + r[0] + 'px ' + r[1] + 'px, ' +
        (r[0] + r[2]) + 'px ' + r[1] + 'px, ' + (r[0] + r[2]) + 'px ' + (r[1] + r[3]) + 'px, ' +
        r[0] + 'px ' + (r[1] + r[3]) + 'px, ' + r[0] + 'px ' + r[1] + 'px)';
    };
    var st = { p: 0 };
    var draw = function () {
      var p = st.p, on = p > 0 && p < 1;
      var x = lerp(A[0], B[0], p), y = lerp(A[1], B[1], p);
      var w = lerp(A[2], B[2], p), h = lerp(A[3], B[3], p);
      ghost.style.opacity = on ? 1 : 0;
      ghost.style.left = x + 'px';
      ghost.style.top = y + 'px';
      ghost.style.width = w + 'px';
      ghost.style.height = h + 'px';
      ghost.style.borderRadius = lerp(R[0], R[1], p) + 'px';
      // container transform: content scales uniformly with the box width and stays top-aligned,
      // so text never stretches; the growing box reveals the rest
      var ua = w / ra[2], ub = w / rb[2];
      gA.style.width = pa[2] * ua + 'px'; gA.style.height = o.from.size[1] * k * ua + 'px';
      gA.style.left = -ra[0] * ua + 'px'; gA.style.top = -ra[1] * ua + 'px';
      gB.style.width = pb[2] * ub + 'px'; gB.style.height = o.to.size[1] * kB * ub + 'px';
      gB.style.left = -rb[0] * ub + 'px'; gB.style.top = -rb[1] * ub + 'px';
      var cf = o.crossfade || [0.15, 0.3];   // [start, length] of the A→B content swap, in progress units
      var cross = Math.min(1, Math.max(0, (p - cf[0]) / cf[1]));
      gA.style.opacity = 1 - cross; gB.style.opacity = cross;
      // The travelling element exists once: pages get a hole where it was / will be.
      if (pageA) {
        pageA.style.clipPath = on ? hole(ra) : 'none';
        pageA.style.opacity = p >= 1 ? 0 : 1 - Math.min(1, p / 0.5);
      }
      if (pageB) {
        pageB.style.clipPath = on ? hole(rb) : 'none';
        pageB.style.opacity = p <= 0 ? 0 : (pages === 'both' ? 1 : Math.min(1, p / 0.4));
      }
    };
    draw();
    tl.to(st, { p: 1, duration: dur, ease: o.ease || spring(), onUpdate: draw, immediateRender: false }, at);
    return { pageA: pageA, pageB: pageB, ghost: ghost, end: at + dur };
  }

  // ---- hard word cuts on the beat (Don't Blink) ---------------------------
  // beats: [{ at, text, size=140, weight=700, invert=false, accent=false, until }]
  // Each beat is its own element, visible from `at` to the next beat's `at` (or `until`).
  function cut(tl, host, beats, opts) {
    opts = opts || {};
    beats.forEach(function (b, i) {
      var el = document.createElement('div');
      el.className = 'sm-cut' + (b.invert ? ' sm-invert' : '') + (b.accent ? ' sm-accent' : '');
      el.textContent = b.text;
      el.style.fontSize = (b.size || 140) + 'px';
      el.style.fontWeight = b.weight || 700;
      el.style.visibility = 'hidden';
      host.appendChild(el);
      var end = b.until != null ? b.until : (beats[i + 1] ? beats[i + 1].at : null);
      tl.set(el, { visibility: 'visible' }, b.at);
      if (end != null) tl.set(el, { visibility: 'hidden' }, end);
    });
    return tl;
  }

  // ---- cursor -------------------------------------------------------------
  var ARROW =
    '<svg viewBox="0 0 28 28" width="100%" height="100%"><path d="M5 3 L5 22 L10 17.5 L13.4 25 L16.6 23.6 L13.3 16.3 L20 16.3 Z" ' +
    'fill="#000" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>';
  function cursor(stage, opts) {
    opts = opts || {};
    var size = opts.size || 72;
    var c = document.createElement('div');
    c.className = 'sm-cursor';
    c.innerHTML = ARROW;
    Object.assign(c.style, { position: 'absolute', left: 0, top: 0, width: size + 'px', height: size + 'px',
      zIndex: 50, filter: 'drop-shadow(0 6px 10px rgba(0,0,0,.3))', transformOrigin: '18% 11%', opacity: 0 });
    var ring = document.createElement('div');
    ring.className = 'sm-ring';
    Object.assign(ring.style, { position: 'absolute', width: size * 1.3 + 'px', height: size * 1.3 + 'px',
      borderRadius: '50%', border: '3px solid rgba(255,255,255,.9)', zIndex: 49, opacity: 0 });
    stage.appendChild(ring); stage.appendChild(c);
    c._ring = ring; c._size = size;
    // the arrow tip sits at 18 % / 11 % of the box
    c._tip = [size * 0.18, size * 0.11];
    return c;
  }
  function place(tl, cur, at, xy) {
    tl.set(cur, { x: xy[0] - cur._tip[0], y: xy[1] - cur._tip[1], opacity: 1 }, at);
  }
  function click(tl, cur, at, xy, opts) {
    opts = opts || {};
    var move = opts.move == null ? 0.6 : opts.move;
    tl.to(cur, { x: xy[0] - cur._tip[0], y: xy[1] - cur._tip[1], opacity: 1, duration: move, ease: spring() }, at - move);
    tl.to(cur, { scale: 0.86, duration: 0.08, ease: 'power2.out' }, at);
    tl.to(cur, { scale: 1, duration: 0.18, ease: spring() }, at + 0.08);
    var r = cur._ring, d = cur._size * 1.3;
    tl.fromTo(r, { x: xy[0] - d / 2, y: xy[1] - d / 2, scale: 0.4, opacity: 0.9 },
      { scale: 1.2, opacity: 0, duration: 0.45, ease: 'power2.out', immediateRender: false }, at);
    return tl;
  }

  // ---- entrances and exits -------------------------------------------------
  function reveal(tl, el, at, o) {
    o = o || {};
    gsap.set(el, { opacity: 0 });   // hidden until its entrance, whatever frame is seeked first
    tl.fromTo(el, { opacity: 0, y: o.y == null ? 24 : o.y, scale: o.scale || 1 },
      { opacity: 1, y: 0, scale: 1, duration: o.dur || 0.45, ease: spring(), immediateRender: false }, at);
    return tl;
  }
  function leave(tl, el, at, o) {
    o = o || {};
    tl.to(el, { opacity: 0, y: o.y == null ? -12 : o.y, duration: o.dur || 0.27, ease: 'power2.in' }, at);
    return tl;
  }

  g.StudioMotion = { spring: spring, springOver: springOver, camera: camera, cameraSet: cameraSet, morph: morph, cut: cut,
    cursor: cursor, place: place, click: click, reveal: reveal, leave: leave };
})(typeof window !== 'undefined' ? window : globalThis);
