/* Oduo's desktop for every scene: a menu bar with Oduo's real icon, the Live Transcript window and the
 * Oduo menu. Every Oduo pixel is the app's own SwiftUI render at 4× (assets/ui); the menu bar and window
 * chrome are the only mocked parts (macOS context is the point: Oduo is a menu bar app).
 *
 *   const D = OduoDesktop(world);           // builds into the camera world
 *   D.show(tl, 'menu', 'menu-rec-03', at);  // swap a stack to another frame (seek-safe)
 *   D.open(tl, 'menu', at) / D.close(tl, 'menu', at)
 */
(function (g) {
  'use strict';
  var MENU = { x: 1200, y: 58, w: 680 }, ICON = { x: 1652, y: 5, w: 52 };
  var UI = function (n) { return 'assets/ui/' + n + '.png'; };
  var MENU_FRAMES = ['menu-idle', 'menu-saved', 'menu-read-loading', 'menu-read-playing'];
  for (var i = 0; i <= 12; i++) MENU_FRAMES.push('menu-rec-' + (i < 10 ? '0' : '') + i);
  var TRANSCRIPT_FRAMES = [];
  for (var j = 0; j <= 13; j++) TRANSCRIPT_FRAMES.push('transcript-' + (j < 10 ? '0' : '') + j);
  var ICONS = ['icon-idle', 'icon-rec', 'icon-play'];

  function el(parent, cls, css, html) {
    var d = document.createElement('div');
    d.className = cls;
    if (css) Object.assign(d.style, css);
    if (html) d.innerHTML = html;
    parent.appendChild(d);
    return d;
  }

  function OduoDesktop(world, opts) {
    opts = opts || {};
    var WIN = Object.assign({ x: 500, y: 260, w: 920, bar: 56 }, opts.win || {});
    var bar = el(world, 'od-bar');
    var extra = el(bar, 'od-extra');
    var extraOn = el(extra, 'od-extra-on');
    var clock = el(bar, 'od-clock', null, 'Tue 1 Dec&nbsp;&nbsp;9:41');
    var win = el(world, 'od-win', { left: WIN.x + 'px', top: WIN.y + 'px', width: WIN.w + 'px' });
    var title = el(win, 'od-titlebar', null, '<span class="od-lights"><i></i><i></i><i></i></span>Live Transcript');
    title.setAttribute('data-layout-ignore', '');
    var body = el(win, 'od-winbody');
    var menu = el(world, 'od-menu', { left: MENU.x + 'px', top: MENU.y + 'px', width: MENU.w + 'px' });

    var stacks = { menu: {}, transcript: {}, icon: {} };
    var add = function (parent, group, names, cls) {
      names.forEach(function (n) {
        var im = document.createElement('img');
        im.src = UI(n); im.className = cls; im.style.visibility = 'hidden';
        parent.appendChild(im);
        stacks[group][n] = im;
      });
    };
    add(menu, 'menu', MENU_FRAMES, 'od-frame');
    add(body, 'transcript', TRANSCRIPT_FRAMES, 'od-frame');
    add(extra, 'icon', ICONS, 'od-icon');
    var current = { menu: opts.menu || 'menu-idle', transcript: opts.transcript || 'transcript-00', icon: opts.icon || 'icon-idle' };
    Object.keys(current).forEach(function (gname) { stacks[gname][current[gname]].style.visibility = 'visible'; });

    var D = {
      bar: bar, extra: extra, extraOn: extraOn, clock: clock, win: win, title: title, menu: menu, stacks: stacks,
      MENU: MENU, WIN: WIN, ICON: ICON, UI: UI,
      show: function (tl, group, name, at) {
        var prev = current[group];
        if (prev === name) return;
        tl.set(stacks[group][prev], { visibility: 'hidden' }, at);
        tl.set(stacks[group][name], { visibility: 'visible' }, at);
        current[group] = name;
      },
      // stage coordinates of a rect in a 4× menu/transcript image
      menuRect: function (r) { return [MENU.x + r[0] / 2, MENU.y + r[1] / 2, r[2] / 2, r[3] / 2]; },
      winRect: function (r) { return [WIN.x + r[0] / 2, WIN.y + WIN.bar + r[1] / 2, r[2] / 2, r[3] / 2]; },
      centre: function (r) { return [r[0] + r[2] / 2, r[1] + r[3] / 2]; },
    };
    // hide with opacity: frames inside set visibility explicitly, which would override a hidden parent
    if (opts.menuOpen === false) gsap.set(menu, { opacity: 0 });
    if (opts.winOpen === false) gsap.set(win, { opacity: 0 });
    return D;
  }
  g.OduoDesktop = OduoDesktop;
})(window);
