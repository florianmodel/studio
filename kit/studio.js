// studio kit: deterministic motion helpers and macOS mock builders. Classic script (works over file://).
// Everything visible must be a function of time t: no timers, no Date, no unseeded randomness.
(() => {
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const prog = (t, a, b) => clamp((t - a) / (b - a));
  const bezier = (p1x, p1y, p2x, p2y) => (x) => {
    let lo = 0, hi = 1, u = x;
    for (let i = 0; i < 24; i++) { u = (lo + hi) / 2; const bx = 3*p1x*u*(1-u)**2 + 3*p2x*u*u*(1-u) + u**3; if (bx < x) lo = u; else hi = u; }
    return 3*p1y*u*(1-u)**2 + 3*p2y*u*u*(1-u) + u**3;
  };
  // Motion tokens (designer-skills/motion-system): decelerate in, accelerate out, standard for moves.
  const ease = { decel: bezier(0, 0, .2, 1), accel: bezier(.3, 0, 1, .3), standard: bezier(.2, 0, 0, 1), bezier };
  const dur = { in: .3, out: .2, move: .4, beat: .4 };

  const set = (el, { x = 0, y = 0, s = 1, o = 1 } = {}) => { el.style.transform = `translate(${x}px,${y}px) scale(${s})`; el.style.opacity = o; };
  /** 0→1 over dur.in from a, 1→0 over dur.out ending at b. */
  const appear = (t, a, b = Infinity) => Math.min(ease.decel(prog(t, a, a + dur.in)), 1 - ease.accel(prog(t, b - dur.out, b)));
  /** Interpolate [[t, x, y], ...] keyframes with the standard curve. */
  const path = (t, keys) => {
    for (let i = 0; i < keys.length - 1; i++) {
      const [ta, xa, ya] = keys[i], [tb, xb, yb] = keys[i + 1];
      if (t >= ta && t < tb) { const e = ease.standard(prog(t, ta, tb)); return [xa + (xb - xa) * e, ya + (yb - ya) * e]; }
    }
    const k = t < keys[0][0] ? keys[0] : keys.at(-1);
    return [k[1], k[2]];
  };
  /** Show exactly one of a set of stacked frames (images captured at times `times`). */
  const frameAt = (t, times) => { let i = 0; times.forEach((tt, k) => { if (t >= tt) i = k; }); return i; };
  const pad = (n) => String(n).padStart(2, '0');
  const img = (parent, src) => { const im = new Image(); im.src = src; im.alt = ''; parent.appendChild(im); return im; };

  const icons = {
    wifi: '<svg width="29" height="22" viewBox="0 0 24 18"><path d="M12 16.5l3.2-3.6a4.6 4.6 0 0 0-6.4 0z M5.6 9.8a9.2 9.2 0 0 1 12.8 0l-1.9 2.1a6.5 6.5 0 0 0-9 0z M2.2 6.3a14 14 0 0 1 19.6 0L19.9 8.4a11.3 11.3 0 0 0-15.8 0z" fill="#1d1d1f"/></svg>',
    battery: '<svg width="40" height="19" viewBox="0 0 34 16"><rect x=".75" y=".75" width="28.5" height="14.5" rx="4" fill="none" stroke="#1d1d1f" stroke-opacity=".45" stroke-width="1.5"/><rect x="3" y="3" width="21" height="10" rx="2" fill="#1d1d1f"/><path d="M31 5.5v5a2.4 2.4 0 0 0 0-5z" fill="#1d1d1f" fill-opacity=".45"/></svg>',
    lock: '<svg width="16" height="22" viewBox="0 0 16 22"><rect x="1" y="9" width="14" height="12" rx="3" fill="#6e6e73"/><path d="M4 9.5V6a4 4 0 0 1 8 0v3.5" fill="none" stroke="#6e6e73" stroke-width="2.2"/></svg>',
    back: '<svg width="22" height="30" viewBox="0 0 22 30"><path d="M15 5 5 15l10 10" fill="none" stroke="#3a3a3c" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    forward: '<svg width="22" height="30" viewBox="0 0 22 30"><path d="m7 5 10 10L7 25" fill="none" stroke="#b0b0b5" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    share: '<svg width="26" height="32" viewBox="0 0 26 32"><path d="M13 3v17M7 9l6-6 6 6" fill="none" stroke="#3a3a3c" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M8 13H5v16h16V13h-3" fill="none" stroke="#3a3a3c" stroke-width="2.6" stroke-linejoin="round"/></svg>',
    close: '<svg width="14" height="14" viewBox="0 0 14 14"><path d="m2 2 10 10M12 2 2 12" stroke="#6e6e73" stroke-width="2" stroke-linecap="round"/></svg>',
    cursor: '<svg viewBox="0 0 30 44"><path d="M3 3 L3 34 L10.5 27 L15.5 39 L20.5 37 L15.6 25.4 L25.5 25.4 Z" fill="#000" stroke="#fff" stroke-width="2.4" stroke-linejoin="round"/></svg>',
  };
  const mac = {
    /** Menu bar with an app's status item (stacked state icons) and the usual right-side items. */
    menuBar({ id = 'bar', extraId = 'extra', extraIcons = {}, clock = 'Tue 1 Dec&nbsp;&nbsp;9:41' } = {}) {
      const imgs = Object.entries(extraIcons).map(([k, src]) => `<img data-state="${k}" src="${src}" alt="">`).join('');
      return `<div id="${id}" class="abs mac-bar"><div class="item extra" id="${extraId}">${imgs}</div>` +
             `<div class="item">${icons.wifi}</div><div class="item">${icons.battery}</div><div class="item">${clock}</div></div>`;
    },
    window({ id, title, bodyId, bodyClass = '' }) {
      return `<div id="${id}" class="abs mac-win"><div class="mac-titlebar"><div class="mac-lights"><i></i><i></i><i></i></div>${title}</div>` +
             `<div class="body ${bodyClass}" id="${bodyId}"></div></div>`;
    },
    /**
     * Browser window around captured web shots (kit/web-capture.mjs). style: 'safari' (one toolbar) or 'tabs'
     * (tab strip + toolbar, Chrome/Firefox-like). The body is width × height px; stack shots in it with img().
     * Change the address later with browserUrl(el, url).
     */
    browser({ id, bodyId, url, title = '', width = 1680, height = 1000, style = 'safari' }) {
      const field = `<div class="mac-url">${icons.lock}<span class="mac-url-text">${url}</span></div>`;
      const nav = `<div class="mac-nav">${icons.back}${icons.forward}</div>`;
      const bar = style === 'tabs'
        ? `<div class="mac-tabstrip"><div class="mac-lights"><i></i><i></i><i></i></div>` +
          `<div class="mac-tab"><span class="mac-tab-text">${title || url}</span>${icons.close}</div><div class="mac-newtab">+</div></div>` +
          `<div class="mac-toolbar tabs">${nav}${field}</div>`
        : `<div class="mac-toolbar safari"><div class="mac-lights"><i></i><i></i><i></i></div>${nav}${field}` +
          `<div class="mac-tools">${icons.share}<span class="mac-newtab">+</span></div></div>`;
      return `<div id="${id}" class="abs mac-win mac-browser ${style}" style="width:${width}px">${bar}` +
             `<div class="body mac-page" id="${bodyId}" style="width:${width}px;height:${height}px"></div></div>`;
    },
    browserUrl(el, url, title) {
      el.querySelector('.mac-url-text').textContent = url;
      const tab = el.querySelector('.mac-tab-text'); if (tab) tab.textContent = title ?? url;
    },
    cursor(id = 'cursor') { return `<div id="${id}" class="abs mac-cursor">${icons.cursor}</div>`; },
    keys(id, labels) { return `<div id="${id}" class="abs mac-keys">${labels.map((l) => `<div class="mac-key">${l}</div>`).join('')}</div>`; },
    /** Show one state icon of a menu bar extra. */
    extraState(extra, state) { extra.querySelectorAll('img').forEach((im) => { im.style.opacity = im.dataset.state === state ? 1 : 0; }); },
  };

  window.Studio = { clamp, prog, ease, dur, set, appear, path, frameAt, pad, img, mac, icons };
})();
