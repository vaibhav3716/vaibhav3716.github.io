(function () {
  'use strict';

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  var root = document.documentElement;

  /* ---------------------------------------------------------------
     Theme toggle
  ---------------------------------------------------------------- */
  var themeBtn = document.querySelector('.theme-toggle');
  function currentTheme() {
    if (root.dataset.theme) return root.dataset.theme;
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  function syncThemeLabel() {
    if (!themeBtn) return;
    themeBtn.setAttribute('aria-label', currentTheme() === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
  }
  function applyTheme(next) {
    if (window.DayNight) window.DayNight.paint(next); else root.dataset.theme = next;
    syncThemeLabel();
    drawSED();
    drawPageStars();
  }
  // Switch theme and turn the hero sky to match (it jumps straight to the end if the hero is off-screen).
  // With a button to start from, the new theme spreads out from it in a circle; otherwise it fades in.
  function switchTheme(next, fromEl) {
    var homeToggle = fromEl && fromEl === themeBtn && window.HomeSky;
    if (homeToggle) window.HomeSky.cancelIntro();
    if (window.Sky) window.Sky.set(next, true, !!fromEl && fromEl === themeBtn);
    if (homeToggle || !document.startViewTransition || reduceMotion.matches || document.hidden) { applyTheme(next); return; }
    var vt = document.startViewTransition(function () { applyTheme(next); });
    var r = fromEl && fromEl.getBoundingClientRect();
    if (!r || !r.width) { vt.ready.catch(function () {}); return; }   // a skipped transition still applies the theme
    var x = r.left + r.width / 2, y = r.top + r.height / 2;
    var radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    vt.ready.then(function () {
      document.documentElement.animate(
        { clipPath: ['circle(0px at ' + x + 'px ' + y + 'px)', 'circle(' + radius + 'px at ' + x + 'px ' + y + 'px)'] },
        { duration: 360, easing: 'cubic-bezier(.65,0,.35,1)', pseudoElement: '::view-transition-new(root)' }
      );
    }).catch(function () {});
  }
  // The theme follows sunrise and sunset where the visitor is (daynight.js) until they pick one
  if (window.DayNight) window.DayNight.onChange(switchTheme);
  if (themeBtn) {
    themeBtn.addEventListener('click', function () {
      var next = currentTheme() === 'dark' ? 'light' : 'dark';
      if (window.DayNight) window.DayNight.choose(next);
      switchTheme(next, themeBtn);
    });
    syncThemeLabel();
  }

  /* Show the back-to-top button when scrolling up or reaching the end. */
  var toTop = document.querySelector('.to-top');
  if (toTop) {
    var lastY = window.scrollY, topTick = false;
    window.addEventListener('scroll', function () {
      if (topTick) return;
      topTick = true;
      requestAnimationFrame(function () {
        topTick = false;
        var y = window.scrollY, dy = y - lastY;
        if (Math.abs(dy) < 6) return;
        var nearEnd = window.innerHeight + y >= document.documentElement.scrollHeight - 80;
        var showTop = y > window.innerHeight * 1.5 && (dy < 0 || nearEnd);
        toTop.classList.toggle('show', showTop);
        toTop.tabIndex = showTop ? 0 : -1;
        lastY = y;
      });
    }, { passive: true });
  }

  /* ---------------------------------------------------------------
     Mobile menu
  ---------------------------------------------------------------- */
  var navToggle = document.querySelector('.nav-toggle');
  var navLinks = document.getElementById('nav-links');
  var compactNav = window.matchMedia('(max-width: 1319.98px)');
  var menuScrollY = null, openBar = null, settleBar = null;
  function setMenu(open) {
    if (open && menuScrollY === null) {
      menuScrollY = window.scrollY;
      root.style.setProperty('--mobile-menu-offset', '-' + menuScrollY + 'px');
      root.classList.add('mobile-menu-open');
    } else if (!open && menuScrollY !== null) {
      root.classList.remove('mobile-menu-open');
      root.style.removeProperty('--mobile-menu-offset');
      window.scrollTo({ top: menuScrollY, behavior: 'instant' });
      menuScrollY = null;
    }
    navLinks.classList.toggle('closing', !open && compactNav.matches && navLinks.classList.contains('open'));
    navLinks.classList.toggle('open', open);
    navLinks.inert = compactNav.matches && !open;
    navToggle.setAttribute('aria-expanded', String(open));
    navToggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    navToggle.querySelector('use').setAttribute('href', open ? '#i-close' : '#i-menu');
    if (settleBar) settleBar();
  }
  function closeMenu() { setMenu(false); }
  if (navToggle && navLinks) {
    setMenu(false);
    compactNav.addEventListener('change', closeMenu);
    navToggle.addEventListener('click', function (e) {
      if (compactNav.matches) { setMenu(!navLinks.classList.contains('open')); return; }
      // On wide screens the button only shows once the bar has broken up. It puts the bar back together.
      if (openBar) openBar();
      if (!e.detail) navLinks.querySelector('a').focus({ preventScroll: true });
    });
    navLinks.addEventListener('click', function (e) { if (e.target.closest('a')) closeMenu(); });
    function closeOutside(e) {
      if (!navLinks.classList.contains('open') || navToggle.closest('nav').contains(e.target)) return;
      closeMenu();
      if (e.type === 'focusin') e.target.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    }
    document.addEventListener('click', closeOutside);
    document.addEventListener('focusin', closeOutside);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && navLinks.classList.contains('open')) { closeMenu(); navToggle.focus(); }
    });
  }

  /* ---------------------------------------------------------------
     The bar breaks into drops
     Scrolling down draws the glass bar back round the name. The theme
     button and the menu button stay where they are as two drops, joined
     to the bar by a neck that thins until it snaps. The bar comes back
     at the top of the page, or when the menu button is pressed.
  ---------------------------------------------------------------- */
  (function () {
    var bar = document.querySelector('.nav');
    if (!bar || !navToggle || !navLinks || !themeBtn) return;
    var brand = bar.querySelector('.brand');
    var glass = document.createElement('span');
    glass.className = 'nav-glass';
    glass.setAttribute('aria-hidden', 'true');
    glass.innerHTML = '<span><b></b></span><i></i><i></i><i></i>';       // the moving sheet, and the three pieces at rest
    bar.insertBefore(glass, bar.firstChild);
    var sheet = glass.querySelector('b'), pieces = glass.querySelectorAll('i');
    var DROP = 23, PILL = 24;        // radius of a drop and half the height of the name's pill, px
    var p = 0, speed = 0, target = 0, raf = 0, last = 0, held = null, size = null;

    function measure() {
      function middle(el) { return el.offsetLeft + el.offsetWidth / 2 + 1; }
      size = { w: bar.offsetWidth, h: bar.offsetHeight, name: brand.offsetLeft + brand.offsetWidth + 21,
        drops: [middle(themeBtn), middle(navToggle)].sort(function (a, b) { return a - b; }) };
      size.snap = Math.max(12, Math.min(84, (size.drops[0] - DROP - size.name) * .7));      // how far a neck stretches before it gives
      [[size.name / 2, size.name, PILL * 2], [size.drops[0], DROP * 2, DROP * 2], [size.drops[1], DROP * 2, DROP * 2]].forEach(function (m, i) {
        pieces[i].style.cssText = 'left:' + (m[0] - m[1] / 2) + 'px;width:' + m[1] + 'px;height:' + m[2] + 'px;top:' + (size.h - m[2]) / 2 + 'px';
      });
    }
    function pill(right, half, cy) {
      return 'M' + half + ' ' + (cy - half) + 'H' + (right - half) + 'A' + half + ' ' + half + ' 0 0 1 ' + (right - half) + ' ' + (cy + half) +
        'H' + half + 'A' + half + ' ' + half + ' 0 0 1 ' + half + ' ' + (cy - half) + 'Z';
    }
    function drop(x, cy) {
      return 'M' + (x - DROP) + ' ' + cy + 'a' + DROP + ' ' + DROP + ' 0 1 1 ' + 2 * DROP + ' 0a' + DROP + ' ' + DROP + ' 0 1 1 ' + -2 * DROP + ' 0Z';
    }
    // The liquid between two round ends. `full` runs from 1, a thick join, to 0, where it snaps.
    function neck(xa, ra, xb, rb, cy, full) {
      if (full <= 0 || xb <= xa) return '';
      var a = .2 + .95 * full, xs = xa + ra * Math.cos(a), ya = ra * Math.sin(a), xe = xb - rb * Math.cos(a), yb = rb * Math.sin(a);
      if (xe <= xs) return '';
      var mid = (xs + xe) / 2, bend = 2 * Math.min(ra, rb) * full * .85 - (ya + yb) / 2;
      return 'M' + xs + ' ' + (cy - ya) + 'Q' + mid + ' ' + (cy - bend) + ' ' + xe + ' ' + (cy - yb) + 'V' + (cy + yb) +
        'Q' + mid + ' ' + (cy + bend) + ' ' + xs + ' ' + (cy + ya) + 'Z';
    }
    function shape() {
      var cy = size.h / 2, a = size.drops[0], b = size.drops[1];
      var half = cy + (PILL - cy) * Math.min(1, p), right = size.w + (size.name - size.w) * p;
      var end = right - half, near = right > a + DROP ? b : a;
      bar.style.setProperty('--rim', Math.max(0, Math.min(1, (p - .86) / .12)));
      bar.style.setProperty('--there', Math.max(0, 1 - 2.6 * p));
      sheet.style.clipPath = sheet.style.webkitClipPath = 'path("' + pill(right, half, cy) + drop(a, cy) + drop(b, cy) +
        neck(end, half, near, DROP, cy, 1 - Math.max(0, near - DROP - right) / size.snap) +
        neck(a, DROP, b, DROP, cy, 1 - Math.max(0, b + DROP - right) / (size.snap * 1.4)) + '")';
    }
    function rest() {
      raf = 0; speed = 0; p = target;
      bar.classList.toggle('split', p === 1);
      bar.classList.toggle('apart', p === 1);
      if (p) shape();
    }
    function step(now) {
      var dt = Math.min(.12, (now - last) / 1000 || .016); last = now;
      // A spring with a trace of give, like surface tension
      for (var i = 0; i < 10; i++) { speed += (190 * (target - p) - 24 * speed) * dt / 10; p += speed * dt / 10; }
      if ((Math.abs(target - p) < .002 && Math.abs(speed) < .02) || (!target && p <= 0)) { rest(); return; }
      shape();
      raf = requestAnimationFrame(step);
    }
    function go(to, atOnce) {
      if (to === target && !atOnce) return;
      target = to;
      if (!raf && to) measure();
      navLinks.inert = compactNav.matches ? !navLinks.classList.contains('open') : !!to;
      if (atOnce || reduceMotion.matches || document.hidden) { cancelAnimationFrame(raf); rest(); return; }
      bar.classList.add('split'); bar.classList.remove('apart');
      if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); }
    }
    // Together at the top, in the sky explorer, with the menu open, and just after the button was pressed
    function settle(atOnce) {
      var y = window.scrollY, exploring = root.classList.contains('sky-mode');
      if (y <= 4 || (held !== null && Math.abs(y - held) > 48)) held = null;
      if (exploring) go(0, target === 1);
      else if (menuScrollY !== null || held !== null || y <= 4) go(0);
      else if (target || y > 48) go(1, atOnce === true);
    }
    settleBar = function () { settle(); };
    openBar = function () { held = window.scrollY; settle(); };
    window.addEventListener('scroll', settleBar, { passive: true });
    new MutationObserver(settleBar).observe(root, { attributes: true, attributeFilter: ['class'] });
    function remeasure() { if (target && !raf) { measure(); shape(); } }
    window.addEventListener('resize', remeasure);
    compactNav.addEventListener('change', function () { go(target, true); remeasure(); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(remeasure);
    settle(true);
  })();

  /* ---------------------------------------------------------------
     SED explorer: two blackbodies, F_lambda ∝ R² B_lambda(T)
  ---------------------------------------------------------------- */
  var svg = document.getElementById('sed-svg');
  var tWd = document.getElementById('t-wd');
  var tMs = document.getElementById('t-ms');
  var C2 = 1.4388e8; // hc/k in Å·K
  var R_WD = 0.013;  // solar radii
  // Approximate main-sequence radius (R_sun) against effective temperature (K)
  var msTable = [[3000, 0.18], [3500, 0.42], [4000, 0.62], [4750, 0.74], [5500, 0.92], [6000, 1.1], [6500, 1.3]];
  function msRadius(T) {
    for (var i = 1; i < msTable.length; i++) {
      if (T <= msTable[i][0]) {
        var a = msTable[i - 1], b = msTable[i], f = (T - a[0]) / (b[0] - a[0]);
        return a[1] + f * (b[1] - a[1]);
      }
    }
    return msTable[msTable.length - 1][1];
  }
  function planck(lam, T) {
    var x = C2 / (lam * T);
    if (x > 700) return 0;
    return Math.pow(lam, -5) / (Math.expm1(x));
  }
  function flux(lam, T, R) { return R * R * planck(lam, T); }
  function bandShare(lo, hi, Tw, Tm, Rm) {
    var n = 40, wd = 0, ms = 0;
    for (var i = 0; i <= n; i++) {
      var lam = lo + (hi - lo) * i / n;
      wd += flux(lam, Tw, R_WD);
      ms += flux(lam, Tm, Rm);
    }
    return wd / (wd + ms);
  }
  function fmtPct(v) {
    var p = v * 100;
    if (p >= 99.5) return '> 99%';
    if (p < 0.1) return '< 0.1%';
    return (p < 10 ? p.toFixed(1) : Math.round(p)) + '%';
  }
  function fmtK(v) { return Number(v).toLocaleString('en-US') + ' K'; }
  function el(name, attrs, text) {
    var n = document.createElementNS('http://www.w3.org/2000/svg', name);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    if (text != null) n.textContent = text;
    return n;
  }

  var W = 640, H = 360, M = { l: 44, r: 14, t: 18, b: 44 };
  function sizeSED() {
    // Narrow screens get a smaller drawing area so the text stays legible
    var narrow = svg.clientWidth && svg.clientWidth < 520;
    W = narrow ? 420 : 640; H = narrow ? 300 : 360;
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
  }
  var LMIN = 1000, LMAX = 30000;
  var lx0 = Math.log10(LMIN), lx1 = Math.log10(LMAX);
  function X(lam) { return M.l + (Math.log10(lam) - lx0) / (lx1 - lx0) * (W - M.l - M.r); }

  function drawSED() {
    if (!svg || !tWd || !tMs) return;
    sizeSED();
    var Tw = +tWd.value, Tm = +tMs.value, Rm = msRadius(Tm);
    document.getElementById('t-wd-out').textContent = fmtK(Tw);
    document.getElementById('t-ms-out').textContent = fmtK(Tm);

    // Sample curves on a log grid
    var N = 220, pts = [], ymax = -Infinity;
    for (var i = 0; i <= N; i++) {
      var lam = Math.pow(10, lx0 + (lx1 - lx0) * i / N);
      var fw = flux(lam, Tw, R_WD), fm = flux(lam, Tm, Rm);
      var ls = Math.log10(fw + fm);
      if (ls > ymax) ymax = ls;
      pts.push([lam, fw, fm]);
    }
    var y1 = Math.ceil(ymax + 0.2), y0 = y1 - 6;
    function Y(logf) { return M.t + (y1 - Math.max(logf, y0)) / (y1 - y0) * (H - M.t - M.b); }
    function path(idx) {
      var d = '';
      for (var j = 0; j < pts.length; j++) {
        var f = idx === 3 ? pts[j][1] + pts[j][2] : pts[j][idx];
        var lf = f > 0 ? Math.log10(f) : y0 - 1;
        d += (j ? 'L' : 'M') + X(pts[j][0]).toFixed(1) + ' ' + Y(lf).toFixed(1);
      }
      return d;
    }

    // Keep the <title>, clear the rest
    while (svg.childNodes.length > 1) svg.removeChild(svg.lastChild);
    var top = M.t, bottom = H - M.b;

    // Photometric bands
    var bands = [
      { lo: 1344, hi: 1786, cls: 'band-fuv', label: 'FUV' },
      { lo: 1771, hi: 2831, cls: 'band-nuv', label: 'NUV' },
      { lo: 3300, hi: 10500, cls: 'band-opt', label: 'Gaia G' },
      { lo: 10800, hi: 23500, cls: 'band-ir', label: W < 500 ? 'JHK' : '2MASS J H K' }
    ];
    bands.forEach(function (b) {
      svg.appendChild(el('rect', { x: X(b.lo), y: top, width: X(b.hi) - X(b.lo), height: bottom - top, 'class': b.cls }));
      svg.appendChild(el('text', { x: (X(b.lo) + X(b.hi)) / 2, y: top + 14, 'text-anchor': 'middle', 'class': 'band-label' }, b.label));
    });

    // Grid and axes
    for (var d = y0; d <= y1; d++) {
      svg.appendChild(el('line', { x1: M.l, x2: W - M.r, y1: Y(d), y2: Y(d), 'class': 'grid' }));
    }
    svg.appendChild(el('line', { x1: M.l, x2: W - M.r, y1: bottom, y2: bottom, 'class': 'axis' }));
    svg.appendChild(el('line', { x1: M.l, x2: M.l, y1: top, y2: bottom, 'class': 'axis' }));
    (W < 500 ? [1000, 3000, 10000, 30000] : [1000, 2000, 3000, 5000, 10000, 20000, 30000]).forEach(function (lam) {
      var x = X(lam);
      svg.appendChild(el('line', { x1: x, x2: x, y1: bottom, y2: bottom + 5, 'class': 'axis' }));
      svg.appendChild(el('text', { x: x, y: bottom + 19, 'text-anchor': 'middle', 'class': 'tick' }, lam.toLocaleString('en-US')));
    });
    svg.appendChild(el('text', { x: (M.l + W - M.r) / 2, y: H - 4, 'text-anchor': 'middle', 'class': 'axis-label' }, 'Wavelength (Å)'));
    var yl = el('text', { x: 0, y: 0, 'text-anchor': 'middle', 'class': 'axis-label', transform: 'translate(14 ' + ((top + bottom) / 2) + ') rotate(-90)' }, 'Flux (log scale)');
    svg.appendChild(yl);

    // Crossover: first wavelength where the companion overtakes the WD
    var cross = null;
    for (var k = 1; k < pts.length; k++) {
      if (pts[k - 1][1] >= pts[k - 1][2] && pts[k][1] < pts[k][2]) { cross = pts[k][0]; break; }
    }
    if (cross) {
      var cx = X(cross);
      svg.appendChild(el('line', { x1: cx, x2: cx, y1: top + 22, y2: bottom, 'class': 'cross' }));
      var anchorEnd = cx > W * 0.6;
      svg.appendChild(el('text', { x: cx + (anchorEnd ? -6 : 6), y: top + 36, 'text-anchor': anchorEnd ? 'end' : 'start', 'class': 'cross-label' }, '≈ ' + Math.round(cross / 100) * 100 + ' Å'));
    }

    // Curves
    svg.appendChild(el('path', { d: path(2), 'class': 'curve-ms' }));
    svg.appendChild(el('path', { d: path(1), 'class': 'curve-wd' }));
    svg.appendChild(el('path', { d: path(3), 'class': 'curve-sum' }));

    // Legend (bottom right)
    var lgx = W - M.r - 150, lgy = bottom - 58;
    [['curve-wd', 'White dwarf'], ['curve-ms', 'Companion'], ['curve-sum', 'What we observe']].forEach(function (item, i) {
      var y = lgy + i * 18;
      svg.appendChild(el('line', { x1: lgx, x2: lgx + 22, y1: y, y2: y, 'class': item[0] }));
      svg.appendChild(el('text', { x: lgx + 30, y: y + 4, 'class': 'legend' }, item[1]));
    });

    // Readouts
    document.getElementById('share-fuv').textContent = fmtPct(bandShare(1344, 1786, Tw, Tm, Rm));
    document.getElementById('share-g').textContent = fmtPct(bandShare(3300, 10500, Tw, Tm, Rm));
    document.getElementById('crossover').textContent = cross ? '≈ ' + (Math.round(cross / 100) * 100).toLocaleString('en-US') + ' Å' : (pts[0][1] < pts[0][2] ? 'never, in this range' : 'the whole range');
  }
  if (tWd && tMs) {
    tWd.addEventListener('input', drawSED);
    tMs.addEventListener('input', drawSED);
    var sedTimer;
    window.addEventListener('resize', function () { clearTimeout(sedTimer); sedTimer = setTimeout(drawSED, 150); });
    drawSED();
  }

  /* ---------------------------------------------------------------
     Figure lightbox
  ---------------------------------------------------------------- */
  var dlg = document.getElementById('lightbox');
  if (dlg && typeof dlg.showModal === 'function') {
    var dlgImg = document.getElementById('lightbox-img');
    var dlgCap = document.getElementById('lightbox-cap');
    var lastTrigger = null;
    document.querySelectorAll('[data-lightbox]').forEach(function (a) {
      a.addEventListener('click', function (e) {
        e.preventDefault();
        var img = a.querySelector('img');
        var cap = a.parentElement.querySelector('figcaption');
        dlgImg.src = a.getAttribute('href');
        dlgImg.alt = img ? img.alt : '';
        dlgCap.textContent = cap ? cap.textContent : '';
        lastTrigger = a;
        dlg.showModal();
      });
    });
    dlg.querySelector('.lightbox-close').addEventListener('click', function () { dlg.close(); });
    dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
    dlg.addEventListener('close', function () { if (lastTrigger) lastTrigger.focus(); });
  }

  /* ---------------------------------------------------------------
     Blog cards: the newest posts from Blogger (JSONP). The cards
     written into the HTML stay if the feed can't be reached.
  ---------------------------------------------------------------- */
  var postGrid = document.getElementById('post-grid');
  if (postGrid) {
    var moreCard = postGrid.querySelector('.post-card-more');
    // Blogger resizes images from the URL: 640x360, cropped, as WebP
    function cardImage(url) { return url.replace(/\/[swh]\d+[^/]*\/([^/]+)$/, '/w640-h360-c-k-no-nu-rw/$1'); }
    function postText(htmlText) {
      var doc = new DOMParser().parseFromString(htmlText, 'text/html');   // inert: nothing in it runs
      // Leave out notes, image captions and credits so the excerpt starts with the article itself
      Array.prototype.forEach.call(doc.querySelectorAll('blockquote, table, figure, img, [style*="text-align: center"]'), function (el) { el.remove(); });
      return (doc.body.textContent || '').replace(/\s+/g, ' ').replace(/\(\s+/g, '(').replace(/\s+([),.?!])/g, '$1').trim();
    }
    function el(tag, cls, text) {
      var e = document.createElement(tag);
      if (cls) e.className = cls;
      if (text) e.textContent = text;
      return e;
    }
    function card(entry) {
      var link = (entry.link || []).filter(function (l) { return l.rel === 'alternate'; })[0];
      if (!link) return null;
      var title = (entry.title && entry.title.$t || '').trim().replace(/\s+\?$/, '?');
      var body = entry.content ? entry.content.$t : entry.summary ? entry.summary.$t : '';
      var text = postText(body);
      var words = text ? text.split(' ').length : 0;
      var thumb = entry.media$thumbnail && entry.media$thumbnail.url;
      if (!thumb) { var m = /<img[^>]+src="([^"]+)"/.exec(body); thumb = m && m[1]; }

      var art = el('article', 'post-card');
      var media = el('div', 'post-media');
      if (thumb) {
        var img = el('img');
        img.src = cardImage(thumb); img.width = 640; img.height = 360; img.loading = 'lazy'; img.alt = '';
        media.appendChild(img);
      }
      art.appendChild(media);
      var inner = el('div', 'post-body');
      var meta = el('p', 'post-meta');
      var iso = entry.published && entry.published.$t;
      if (iso) {
        var time = el('time', '', new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }));
        time.dateTime = iso.slice(0, 10);
        meta.appendChild(time);
      }
      if (words) meta.appendChild(el('span', '', Math.max(1, Math.round(words / 220)) + ' min read'));
      inner.appendChild(meta);
      var h = el('h3', 'post-title'), a = el('a', '', title);
      a.href = link.href; a.target = '_blank'; a.rel = 'noopener';
      h.appendChild(a); inner.appendChild(h);
      if (text) inner.appendChild(el('p', 'post-excerpt', text.length > 320 ? text.slice(0, 320).replace(/\s+\S*$/, '') + '…' : text));
      var more = el('span', 'post-more', 'Read the post ');
      more.setAttribute('aria-hidden', 'true');
      more.insertAdjacentHTML('beforeend', '<svg class="icon"><use href="#i-arrow"/></svg>');
      inner.appendChild(more);
      art.appendChild(inner);
      return art;
    }
    window.__renderBlog = function (data) {
      try {
        var entries = (data && data.feed && data.feed.entry) || [];
        var cards = entries.slice(0, 6).map(card).filter(Boolean);
        if (!cards.length) return;
        // If the section hasn't been scrolled to yet, the new cards reveal the same way the old ones would have
        var hidden = postGrid.querySelector('article.post-card.reveal:not(.in)') && revealObserver;
        Array.prototype.forEach.call(postGrid.querySelectorAll('article.post-card'), function (c) { c.remove(); });
        cards.forEach(function (c, i) {
          if (hidden) { c.classList.add('reveal', 'reveal-pop'); c.style.setProperty('--rd', Math.min(i, 6) * 80 + 'ms'); revealObserver.observe(c); }
          postGrid.insertBefore(c, moreCard);
        });
      } catch (e) { /* keep the cards in the HTML */ }
    };
    var s = document.createElement('script');
    s.src = 'https://astrologs3142.blogspot.com/feeds/posts/default?alt=json-in-script&max-results=6&callback=__renderBlog';
    s.async = true;
    document.body.appendChild(s);
  }


  /* ---------------------------------------------------------------
     Relevant coursework: the panel slides open to its full height
     while the courses arrive one after another (CSS), and folds
     away again when closed. With reduced motion it opens at once.
  ---------------------------------------------------------------- */
  Array.prototype.forEach.call(document.querySelectorAll('details.coursework'), function (det) {
    var summary = det.querySelector('summary'), body = det.querySelector('.coursework-body');
    if (!summary || !body) return;
    var anim = null;
    det.classList.toggle('is-open', det.open);
    det.addEventListener('toggle', function () { if (!anim) det.classList.toggle('is-open', det.open); });
    summary.addEventListener('click', function (e) {
      if (reduceMotion.matches || !body.animate) return;          // the browser opens it at once
      e.preventDefault();
      var opening = !det.classList.contains('is-open');
      var from = body.getBoundingClientRect().height;             // mid-way if it was still moving
      if (anim) anim.cancel();
      if (opening) det.open = true;
      det.classList.toggle('is-open', opening);
      var to = opening ? body.scrollHeight : 0;
      anim = body.animate({ height: [from + 'px', to + 'px'] },
        { duration: opening ? 560 : 380, easing: opening ? 'cubic-bezier(.2,.7,.2,1)' : 'cubic-bezier(.4,0,.6,1)' });
      anim.onfinish = function () { anim = null; if (!opening) det.open = false; };
    });
  });

  /* ---------------------------------------------------------------
     Scroll reveal. Only elements that start below the fold are
     hidden, so nothing flashes and nothing stays hidden without JS.
  ---------------------------------------------------------------- */
  var revealGroups = [
    ['.section h2, .section-index h2, .feature-title, .section-intro, .meta-line', ''],
    ['.about-prose p', 'text-stagger'],
    ['.prose:not(.about-prose), .interests h3, .paper-card, .side-project, .results h4, .pipeline h4, .sed-card, .blog-head, .facts-head, .coursework, .gallery-title', ''],
    ['.steps li, .result-list li, .project, .pub-list li, .plain-list li, .course-feature, .edu-list li, .skills div, .contact-links li', 'stagger'],
    ['.subject-row, .interest-list li', 'list-stagger'],
    ['.post-card, .fact', 'pop-stagger'],
    ['.fig, .g-item', 'scale-stagger'],
    ['.quote-panel blockquote, .quote-panel figcaption', 'fade'],
    ['.andromeda-quote blockquote, .andromeda-quote figcaption', 'fade']
  ];
  if ('IntersectionObserver' in window && !reduceMotion.matches) {
    var revealObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('in');
        revealObserver.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });

    var fold = window.innerHeight;
    revealGroups.forEach(function (group) {
      var els = document.querySelectorAll(group[0]);
      var lastParent = null, idx = 0;
      Array.prototype.forEach.call(els, function (el) {
        if (el.getBoundingClientRect().top < fold) return;
        el.classList.add('reveal');
        if (group[1].indexOf('scale') === 0) el.classList.add('reveal-scale');
        if (group[1].indexOf('pop') === 0) el.classList.add('reveal-pop');
        if (group[1] === 'left') el.classList.add('reveal-left');
        if (group[1] === 'fade') el.classList.add('reveal-fade');
        if (group[1].indexOf('stagger') !== -1) {
          idx = el.parentElement === lastParent ? idx + 1 : 0;
          lastParent = el.parentElement;
          var list = group[1] === 'list-stagger';
          var interval = list ? 38 : group[1] === 'text-stagger' ? 125 : 70;
          el.style.setProperty('--rd', Math.min(idx, list ? 3 : 2) * interval + 'ms');
        }
        revealObserver.observe(el);
      });
    });
  }

  /* Count the selection numbers up when they come into view */
  function countUp(el) {
    var target = +el.dataset.count, start = null, dur = 1400;
    function step(ts) {
      if (start === null) start = ts;
      var k = Math.min(1, (ts - start) / dur), e = 1 - Math.pow(1 - k, 3);
      el.textContent = Math.round(target * e).toLocaleString('en-US');
      if (k < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
  var counters = document.querySelectorAll('.steps .n');
  if ('IntersectionObserver' in window && !reduceMotion.matches) {
    var countObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        countObserver.unobserve(entry.target);
        countUp(entry.target);
      });
    }, { threshold: 0.6 });
    Array.prototype.forEach.call(counters, function (el) {
      var value = parseInt(el.textContent.replace(/,/g, ''), 10);
      if (!value || el.getBoundingClientRect().top < window.innerHeight) return;
      el.dataset.count = value;
      el.setAttribute('aria-label', value.toLocaleString('en-US'));
      countObserver.observe(el);
    });
  }


  /* ---------------------------------------------------------------
     "See the sky above you": uses the browser's location, which
     stays on the device.
  ---------------------------------------------------------------- */
  var hereBtn = document.getElementById('sky-here');
  if (hereBtn) {
    var usingHere = false;
    var hereLabel = hereBtn.querySelector('span');
    function applyPlace(coords) {
      window.Sky.useLocation(coords.latitude, coords.longitude);
      usingHere = true;
      hereLabel.textContent = 'Back to Mumbai';
      hereBtn.setAttribute('aria-pressed', 'true');
    }
    if (!('geolocation' in navigator)) hereBtn.hidden = true;
    hereBtn.addEventListener('click', function () {
      if (!window.Sky) return;
      if (usingHere) {
        window.Sky.useMumbai(); usingHere = false;
        hereLabel.textContent = 'See the sky above you'; hereBtn.setAttribute('aria-pressed', 'false');
        return;
      }
      if (hereBtn.hasAttribute('aria-busy')) return;
      hereBtn.setAttribute('aria-busy', 'true');
      hereLabel.textContent = 'Finding you…';
      navigator.geolocation.getCurrentPosition(function (pos) {
        hereBtn.removeAttribute('aria-busy');
        if (window.DayNight) window.DayNight.follow(pos.coords.latitude, pos.coords.longitude, hereBtn);
        applyPlace(pos.coords);
      }, function () {
        hereBtn.removeAttribute('aria-busy');
        hereBtn.classList.add('location-error');
        hereLabel.textContent = 'Location not available';
        setTimeout(function () {
          hereBtn.classList.remove('location-error');
          if (!usingHere && !hereBtn.hasAttribute('aria-busy')) hereLabel.textContent = 'See the sky above you';
        }, 2500);
      }, { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 });
    });
  }

  /* ---------------------------------------------------------------
     Scroll progress bar and the Andromeda parallax
  ---------------------------------------------------------------- */
  var bar = document.querySelector('.progress span');
  var parallax = Array.prototype.map.call(document.querySelectorAll('.andromeda, .quote-panel'), function (box) {
    return { box: box, img: box.querySelector('.andromeda-img, .quote-panel-img') };
  });
  var scrollTick = false;
  var scrolledAt = -1e4;
  function onScrollFrame() {
    scrollTick = false;
    var max = document.documentElement.scrollHeight - window.innerHeight;
    if (bar) bar.style.transform = 'scaleX(' + (max > 0 ? window.scrollY / max : 0) + ')';
    // Safety net for fast scrolling: reveal anything that has reached or passed the viewport
    var pending = document.querySelectorAll('.reveal:not(.in)');
    for (var i = 0; i < pending.length; i++) {
      if (pending[i].getBoundingClientRect().top < window.innerHeight * 0.92) {
        pending[i].classList.add('in');
        if (revealObserver) revealObserver.unobserve(pending[i]);
      }
    }
    if (!reduceMotion.matches) {
      parallax.forEach(function (item) {
        var r = item.box.getBoundingClientRect();
        if (r.bottom < 0 || r.top > window.innerHeight) return;
        var prog = (r.top + r.height / 2 - window.innerHeight / 2) / window.innerHeight;
        item.img.style.transform = 'translate3d(0,' + (prog * -50).toFixed(1) + 'px,0) scale(1.04)';
      });
    }
  }
  window.addEventListener('scroll', function () {
    scrolledAt = performance.now();
    if (!scrollTick) { scrollTick = true; requestAnimationFrame(onScrollFrame); }
  }, { passive: true });
  onScrollFrame();


  /* ---------------------------------------------------------------
     A star field behind the whole page, in the dark theme only. It
     stays fixed while the content scrolls over it. The faint stars are
     painted once; the brighter ones twinkle: each keeps a steady bright
     core while four thin spikes grow out of it, fade away, and come
     back, every star on its own slow rhythm.

     The sky also answers the cursor: only the stars round the pointer
     glow, and they go back to rest as soon as it moves away, so there
     is no trail. Reduced motion keeps everything still.
  ---------------------------------------------------------------- */
  var pageStars = document.querySelector('.page-stars');
  var psBase = null, psStars = [], psTwinklers = [], psGrid = null, psCols = 0, psRows = 0;
  var psW = 0, psH = 0, psDpr = 1, psDark = false, psRaf = 0, psLast = 0, psPrev = 0;
  var psHot = [], psPtr = null, homeSky = document.querySelector('.landing-page .hero');
  var PS_CELL = 80;          // spatial grid cell, px
  var PS_REACH = 130;        // how far from the pointer a star starts to glow, px
  var PS_GLOW = 0.7;         // strength of the glow round the pointer: faint, so it never competes with the text
  var PS_EASE = 90;          // ms to light up or go dark: just enough to avoid popping, too short to leave a trail
  function drawPageStars() {
    if (!pageStars || !pageStars.getContext) return;
    psDpr = Math.min(window.devicePixelRatio || 1, 2);
    psW = pageStars.clientWidth; psH = pageStars.clientHeight;
    if (!psW || !psH) { psBase = null; return; }     // not laid out yet (a background tab): the resize handler draws it later
    pageStars.width = Math.round(psW * psDpr); pageStars.height = Math.round(psH * psDpr);
    psDark = currentTheme() === 'dark';
    psHot = [];
    if (!psDark) {                                   // the paper theme has no stars at all
      psBase = null; psStars = []; psTwinklers = []; psGrid = null;
      pageStars.getContext('2d').clearRect(0, 0, pageStars.width, pageStars.height);
      return;
    }
    // The still layer, drawn once into an offscreen canvas
    psBase = document.createElement('canvas');
    psBase.width = pageStars.width; psBase.height = pageStars.height;
    var b = psBase.getContext('2d');
    b.setTransform(psDpr, 0, 0, psDpr, 0, 0);
    var seed = 11;
    function rnd() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
    // A fuller sky: plenty of small stars, with only a few bright ones so it reads as sky, not dust
    var n = Math.round(psW * psH / 2600);
    psStars = []; psTwinklers = [];
    psCols = Math.ceil(psW / PS_CELL); psRows = Math.ceil(psH / PS_CELL);
    psGrid = new Array(psCols * psRows);
    for (var i = 0; i < n; i++) {
      var x = rnd() * psW, y = rnd() * psH, m = rnd(), r = 0.5 + Math.pow(m, 5) * 1.5;
      var a = 0.22 + m * 0.62;
      var warm = rnd() < 0.3;
      var rgb = warm ? '255,224,196' : '222,232,255';
      var twinkles = m > 0.86;                        // the brightest few
      if (twinkles) { r = Math.max(r, 1); a = Math.min(0.95, a + 0.1); }
      b.fillStyle = 'rgba(' + rgb + ',' + a + ')';
      b.beginPath(); b.arc(x, y, r, 0, 6.2832); b.fill();
      var s = { x: x, y: y, r: r, rgb: rgb, a: a, heat: 0, hot: false, tilt: (rnd() - 0.5) * 0.35 };
      psStars.push(s);
      var cell = Math.min(psRows - 1, y / PS_CELL | 0) * psCols + Math.min(psCols - 1, x / PS_CELL | 0);
      (psGrid[cell] || (psGrid[cell] = [])).push(s);
      if (twinkles) {
        s.len = 5 + rnd() * 6;                        // longest spike, px
        s.period = 2600 + rnd() * 4200;               // ms per cycle
        s.phase = rnd();
        psTwinklers.push(s);
      }
    }
    paintStars(performance.now());
    if (!psRaf && !reduceMotion.matches) psRaf = requestAnimationFrame(twinkle);
  }
  function spikes(c, s, L, A, w) {
    for (var q = 0; q < 2; q++) {
      var ang = s.tilt + q * Math.PI / 2, dx = Math.cos(ang) * L, dy = Math.sin(ang) * L;
      var lg = c.createLinearGradient(s.x - dx, s.y - dy, s.x + dx, s.y + dy);
      lg.addColorStop(0, 'rgba(' + s.rgb + ',0)');
      lg.addColorStop(0.5, 'rgba(' + s.rgb + ',' + A + ')');
      lg.addColorStop(1, 'rgba(' + s.rgb + ',0)');
      c.strokeStyle = lg; c.lineWidth = w;
      c.beginPath(); c.moveTo(s.x - dx, s.y - dy); c.lineTo(s.x + dx, s.y + dy); c.stroke();
    }
  }
  function glow(c, s, R, A) {
    var g = c.createRadialGradient(s.x, s.y, 0, s.x, s.y, R);
    g.addColorStop(0, 'rgba(' + s.rgb + ',' + A + ')');
    g.addColorStop(1, 'rgba(' + s.rgb + ',0)');
    c.fillStyle = g;
    c.beginPath(); c.arc(s.x, s.y, R, 0, 6.2832); c.fill();
  }
  // Light the stars round the pointer; every other lit star goes straight back to rest
  function updateHeat(dt) {
    for (var k = 0; k < psHot.length; k++) psHot[k].target = 0;
    if (psPtr && psGrid) {
      var cx0 = Math.max(0, (psPtr.x - PS_REACH) / PS_CELL | 0), cx1 = Math.min(psCols - 1, (psPtr.x + PS_REACH) / PS_CELL | 0);
      var cy0 = Math.max(0, (psPtr.y - PS_REACH) / PS_CELL | 0), cy1 = Math.min(psRows - 1, (psPtr.y + PS_REACH) / PS_CELL | 0);
      for (var gy = cy0; gy <= cy1; gy++) for (var gx = cx0; gx <= cx1; gx++) {
        var list = psGrid[gy * psCols + gx];
        if (!list) continue;
        for (var j = 0; j < list.length; j++) {
          var s = list[j], dx = s.x - psPtr.x, dy = s.y - psPtr.y, d = Math.sqrt(dx * dx + dy * dy);
          if (d >= PS_REACH) continue;
          var t = 1 - d / PS_REACH, target = t * t * (3 - 2 * t);      // smooth falloff
          s.target = target;
          if (!s.hot) { s.hot = true; s.heat = 0; psHot.push(s); }
        }
      }
    }
    for (var i = psHot.length - 1; i >= 0; i--) {
      var h = psHot[i];
      var step = dt / PS_EASE;
      h.heat = h.heat < h.target ? Math.min(h.target, h.heat + step) : Math.max(h.target, h.heat - step);
      if (h.heat <= 0 && h.target <= 0) { h.heat = 0; h.hot = false; psHot[i] = psHot[psHot.length - 1]; psHot.pop(); }
    }
  }
  function paintStars(now) {
    if (!psBase || !psBase.width || !psBase.height) return;
    var c = pageStars.getContext('2d');
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, pageStars.width, pageStars.height);
    c.drawImage(psBase, 0, 0);
    if (reduceMotion.matches) return;
    c.setTransform(psDpr, 0, 0, psDpr, 0, 0);
    c.lineCap = 'round';
    for (var i = 0; i < psTwinklers.length; i++) {
      var s = psTwinklers[i];
      if (s.hot) continue;                            // the cursor glow draws this one
      // Visible for the first 60% of each cycle (swelling then shrinking), dark for the rest
      var p = ((now / s.period) + s.phase) % 1;
      var k = p < 0.6 ? Math.pow(Math.sin(Math.PI * p / 0.6), 2) : 0;
      if (k < 0.02) continue;
      var A = s.a * (0.55 + 0.45 * k);
      glow(c, s, s.r * 3.2, A * 0.5 * k);
      spikes(c, s, s.len * k, A, Math.max(0.6, s.r * 0.75));
    }
    if (!psHot.length) return;
    c.globalCompositeOperation = 'lighter';           // lit stars add up, like light does
    // The lit stars themselves: a wide soft halo round a brighter core
    for (var h = 0; h < psHot.length; h++) {
      var st = psHot[h], e = st.heat;
      if (e < 0.01) continue;
      glow(c, st, st.r * (3 + 9 * e) + 2, PS_GLOW * 0.55 * e);
      c.fillStyle = 'rgba(255,255,255,' + PS_GLOW * Math.min(1, 0.35 + 0.65 * e) + ')';
      c.beginPath(); c.arc(st.x, st.y, st.r * (1 + 0.8 * e), 0, 6.2832); c.fill();
    }
    c.globalCompositeOperation = 'source-over';
  }
  function twinkle(now) {
    psRaf = 0;
    if (reduceMotion.matches || !psBase) return;
    var dt = psPrev ? Math.min(100, now - psPrev) : 16;
    psPrev = now;
    // Rest while the page is moving, and while the home sky covers them
    if (now - scrolledAt < 140 || (window.scrollY < 2 && homeSky)) { psRaf = requestAnimationFrame(twinkle); return; }
    var lively = psPtr || psHot.length;
    updateHeat(dt);
    // Full frame rate while the cursor is stirring the sky, about 30 a second otherwise
    if (!document.hidden && (lively || now - psLast > 33)) { psLast = now; paintStars(now); }
    psRaf = requestAnimationFrame(twinkle);
  }
  function psMove(e) {
    if (!psBase || reduceMotion.matches) return;
    var pt = { x: e.clientX, y: e.clientY };
    psPtr = pt;
  }
  function psLeave() { psPtr = null; }
  window.addEventListener('pointermove', psMove, { passive: true });
  window.addEventListener('pointerdown', psMove, { passive: true });
  document.addEventListener('mouseout', function (e) { if (!e.relatedTarget) psLeave(); });
  window.addEventListener('blur', psLeave);
  window.addEventListener('pointerup', function (e) { if (e.pointerType !== 'mouse') psLeave(); });
  window.addEventListener('pointercancel', psLeave);
  drawPageStars();
  var psTimer;
  window.addEventListener('resize', function () { clearTimeout(psTimer); psTimer = setTimeout(function () {
    // A phone's toolbar sliding away is not a new size: redrawing would move every star
    if (!psBase || !pageStars || pageStars.clientWidth !== psW || pageStars.clientHeight !== psH) drawPageStars();
  }, 200); });
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', drawPageStars);
  document.addEventListener('visibilitychange', function () { if (!document.hidden && !psBase) drawPageStars(); });

  var yr = document.getElementById('year');
  if (yr) yr.textContent = new Date().getFullYear();
})();
