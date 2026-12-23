/* ------------------------------------------------------------------
   Live hero sky.

   The sky is computed in real time from the visitor's clock:
   - stars, constellation lines and the Milky Way from the HYG-based
     d3-celestial catalogue (assets/data/sky-data.json),
   - the Sun, Moon and planets from orbital elements (Paul Schlyter's
     method, accurate to a fraction of a degree), with the Moon's
     phase and parallax,
   - Earth's rotation from sidereal time, so the sky keeps turning.

   Dark theme shows wherever it is night right now, light theme
   wherever it is day: Mumbai, or the point exactly opposite it on
   Earth (19° S, 107° W, in the South Pacific), where the Sun's
   altitude is always the negative of Mumbai's. Switching theme
   carries the observer around the globe, so the sky turns as you go.
------------------------------------------------------------------- */
(function () {
  'use strict';

  var canvas = document.querySelector('.sky');
  if (!canvas || !canvas.getContext) return;
  var ctx = canvas.getContext('2d');
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  var liveText = document.getElementById('sky-live');
  var sunLine = document.getElementById('sky-sun');
  var sunBox = document.getElementById('sun-box');
  var sunInfo = null;              // today's sunrise and sunset for the place in view, while the Sun is up

  var D2R = Math.PI / 180, R2D = 180 / Math.PI;
  var MUMBAI = { lat: 19.076, lon: 72.878, mumbai: true };
  var origin = MUMBAI;             // Mumbai, or the visitor's own location if they share it

  // ---------------------------------------------------------------
  // Vector helpers (celestial frame: x to RA 0h, z to the north pole)
  // ---------------------------------------------------------------
  function vec(raDeg, decDeg) {
    var r = raDeg * D2R, d = decDeg * D2R, cd = Math.cos(d);
    return [cd * Math.cos(r), cd * Math.sin(r), Math.sin(d)];
  }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function mul(a, k) { return [a[0] * k, a[1] * k, a[2] * k]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function norm(a) { var l = Math.sqrt(dot(a, a)) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  function clamp01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function rev(x) { return x - Math.floor(x / 360) * 360; }
  function sind(x) { return Math.sin(x * D2R); }
  function cosd(x) { return Math.cos(x * D2R); }
  function atan2d(y, x) { return Math.atan2(y, x) * R2D; }

  // ---------------------------------------------------------------
  // Time and ephemerides
  // ---------------------------------------------------------------
  function julian(ms) { return ms / 86400000 + 2440587.5; }
  function gmstDeg(jd) { return rev(280.46061837 + 360.98564736629 * (jd - 2451545.0)); }

  function kepler(M, e) {
    var E = M + e * R2D * sind(M) * (1 + e * cosd(M));
    for (var i = 0; i < 6; i++) E = E - (E - e * R2D * sind(E) - M) / (1 - e * cosd(E));
    return E;
  }
  function orbit(el) {
    var E = kepler(rev(el.M), el.e);
    var xv = el.a * (cosd(E) - el.e), yv = el.a * Math.sqrt(1 - el.e * el.e) * sind(E);
    var v = atan2d(yv, xv), r = Math.sqrt(xv * xv + yv * yv), u = v + el.w;
    return {
      x: r * (cosd(el.N) * cosd(u) - sind(el.N) * sind(u) * cosd(el.i)),
      y: r * (sind(el.N) * cosd(u) + cosd(el.N) * sind(u) * cosd(el.i)),
      z: r * sind(u) * sind(el.i), r: r
    };
  }
  var PLANETS = [
    { key: 'Mercury', col: '#D9D2C5', el: function (d) { return { N: 48.3313 + 3.24587e-5 * d, i: 7.0047 + 5.00e-8 * d, w: 29.1241 + 1.01444e-5 * d, a: 0.387098, e: 0.205635 + 5.59e-10 * d, M: 168.6562 + 4.0923344368 * d }; }, mag: function (r, R, fv) { return -0.36 + 5 * Math.log10(r * R) + 0.027 * fv + 2.2e-13 * Math.pow(fv, 6); } },
    { key: 'Venus', col: '#FFF6E2', el: function (d) { return { N: 76.6799 + 2.46590e-5 * d, i: 3.3946 + 2.75e-8 * d, w: 54.8910 + 1.38374e-5 * d, a: 0.723330, e: 0.006773 - 1.302e-9 * d, M: 48.0052 + 1.6021302244 * d }; }, mag: function (r, R, fv) { return -4.34 + 5 * Math.log10(r * R) + 0.013 * fv + 4.2e-7 * fv * fv * fv; } },
    { key: 'Mars', col: '#FF9C6B', el: function (d) { return { N: 49.5574 + 2.11081e-5 * d, i: 1.8497 - 1.78e-8 * d, w: 286.5016 + 2.92961e-5 * d, a: 1.523688, e: 0.093405 + 2.516e-9 * d, M: 18.6021 + 0.5240207766 * d }; }, mag: function (r, R, fv) { return -1.51 + 5 * Math.log10(r * R) + 0.016 * fv; } },
    { key: 'Jupiter', col: '#F4E6C8', el: function (d) { return { N: 100.4542 + 2.76854e-5 * d, i: 1.3030 - 1.557e-7 * d, w: 273.8777 + 1.64505e-5 * d, a: 5.20256, e: 0.048498 + 4.469e-9 * d, M: 19.8950 + 0.0830853001 * d }; }, mag: function (r, R, fv) { return -9.25 + 5 * Math.log10(r * R) + 0.014 * fv; } },
    { key: 'Saturn', col: '#EAD7A4', el: function (d) { return { N: 113.6634 + 2.38980e-5 * d, i: 2.4886 - 1.081e-7 * d, w: 339.3939 + 2.97661e-5 * d, a: 9.55475, e: 0.055546 - 9.499e-9 * d, M: 316.9670 + 0.0334442282 * d }; }, mag: function (r, R, fv) { return -9.0 + 5 * Math.log10(r * R) + 0.044 * fv; } }
  ];

  function ephemeris(jd) {
    var d = jd - 2451543.5, ecl = 23.4393;
    // Precess from the equinox of date back to J2000, the frame of the star catalogue
    var pr = -3.82394e-5 * d, cp = cosd(pr), sp = sind(pr);
    function toEq(x, y, z) {
      var x2 = x * cp - y * sp, y2 = x * sp + y * cp;
      return norm([x2, y2 * cosd(ecl) - z * sind(ecl), y2 * sind(ecl) + z * cosd(ecl)]);
    }

    // Sun
    var ws = 282.9404 + 4.70935e-5 * d, es = 0.016709 - 1.151e-9 * d, Ms = rev(356.0470 + 0.9856002585 * d);
    var Es = kepler(Ms, es);
    var xv = cosd(Es) - es, yv = Math.sqrt(1 - es * es) * sind(Es);
    var vS = atan2d(yv, xv), rS = Math.sqrt(xv * xv + yv * yv), lonS = rev(vS + ws);
    var xs = rS * cosd(lonS), ys = rS * sind(lonS);
    var out = { sun: toEq(xs, ys, 0), sunDist: rS, sunLongitude: lonS, planets: [] };

    // Planets: geocentric = heliocentric + the Sun's geocentric position
    PLANETS.forEach(function (p) {
      var h = orbit(p.el(d));
      var xg = h.x + xs, yg = h.y + ys, zg = h.z, R = Math.sqrt(xg * xg + yg * yg + zg * zg);
      var cfv = (h.r * h.r + R * R - rS * rS) / (2 * h.r * R);
      var fv = Math.acos(Math.max(-1, Math.min(1, cfv))) * R2D;
      out.planets.push({ name: p.key, col: p.col, v: toEq(xg, yg, zg), mag: p.mag(h.r, R, fv), dist: R });
    });

    // Moon, with its main perturbations in longitude, latitude and distance
    var Nm = 125.1228 - 0.0529538083 * d, wm = 318.0634 + 0.1643573223 * d, Mm = rev(115.3654 + 13.0649929509 * d);
    var m = orbit({ N: Nm, i: 5.1454, w: wm, a: 60.2666, e: 0.054900, M: Mm });
    var lon = atan2d(m.y, m.x), lat = atan2d(m.z, Math.sqrt(m.x * m.x + m.y * m.y)), rm = m.r;
    var Ls = Ms + ws, Lm = Mm + wm + Nm, D = Lm - Ls, F = Lm - Nm;
    lon += -1.274 * sind(Mm - 2 * D) + 0.658 * sind(2 * D) - 0.186 * sind(Ms) - 0.059 * sind(2 * Mm - 2 * D)
      - 0.057 * sind(Mm - 2 * D + Ms) + 0.053 * sind(Mm + 2 * D) + 0.046 * sind(2 * D - Ms) + 0.041 * sind(Mm - Ms)
      - 0.035 * sind(D) - 0.031 * sind(Mm + Ms) - 0.015 * sind(2 * F - 2 * D) + 0.011 * sind(Mm - 4 * D);
    lat += -0.173 * sind(F - 2 * D) - 0.055 * sind(Mm - F - 2 * D) - 0.046 * sind(Mm + F - 2 * D) + 0.033 * sind(F + 2 * D) + 0.017 * sind(2 * Mm + F);
    rm += -0.58 * cosd(Mm - 2 * D) - 0.46 * cosd(2 * D);
    out.moonGeo = toEq(cosd(lon) * cosd(lat), sind(lon) * cosd(lat), sind(lat));
    out.moonDist = rm;                                     // in Earth radii
    out.moonLit = (1 - dot(out.moonGeo, out.sun)) / 2;     // illuminated fraction
    return out;
  }

  // ---------------------------------------------------------------
  // Observer: a point that travels from Mumbai (theta = 0) over the
  // South Pole to the antipode (theta = 180). The horizon frame is
  // carried along the path, so the sky turns smoothly on the way.
  // ---------------------------------------------------------------
  function frameAt(theta, gmst) {
    var p0 = vec(gmst + origin.lon, origin.lat);
    // Unwind the half-turn acquired while crossing the pole.
    var east = vec(gmst + origin.lon + 90, 0);
    var north = cross(p0, east);
    var U = sub(mul(p0, cosd(theta)), mul(north, sind(theta)));
    var E = rotateAbout(east, U, theta * D2R);
    return { U: U, N: cross(U, E), E: E };
  }
  // A flight between any two places (the visitor's own sky, or back to Mumbai): the observer moves
  // along the great circle between them with the horizon frame carried along, so the sky turns as
  // it goes, and the frame twists gradually to the destination's orientation on the way.
  function rotateAbout(v, k, a) {
    var c = Math.cos(a), s = Math.sin(a);
    return add(add(mul(v, c), mul(cross(k, v), s)), mul(k, dot(k, v) * (1 - c)));
  }
  function frameBetween(A, B, e) {
    var ang = Math.acos(Math.max(-1, Math.min(1, dot(A.U, B.U))));
    var k = cross(A.U, B.U);
    k = dot(k, k) > 1e-12 ? norm(k) : A.E;          // same place or exactly opposite: head south
    var NT = rotateAbout(A.N, k, ang);
    var twist = Math.atan2(dot(cross(NT, B.N), B.U), dot(NT, B.N));
    var a = ang * e, U = rotateAbout(A.U, k, a);
    return { U: U, N: rotateAbout(rotateAbout(A.N, k, a), U, twist * e), E: rotateAbout(rotateAbout(A.E, k, a), U, twist * e) };
  }
  function currentFrame(gmst) {
    var F = frameAt(theta, gmst);
    return tween && tween.hop ? frameBetween(tween.hop, F, tween.e) : F;
  }
  function travelling() { return !!tween && (tween.from !== tween.to || !!tween.hop); }

  function altOf(v, F) { return Math.asin(Math.max(-1, Math.min(1, dot(v, F.U)))) * R2D; }
  function azOf(v, F) { return rev(atan2d(dot(v, F.E), dot(v, F.N))); }
  function observerLatLon(F, gmst) {
    return { lat: Math.asin(F.U[2]) * R2D, lon: rev(atan2d(F.U[1], F.U[0]) - gmst + 180) - 180 };
  }

  // ---------------------------------------------------------------
  // Catalogue and notes
  // ---------------------------------------------------------------
  var CAT = null;
  // ra, dec, name, label note, info-card kind, distance
  var NOTES = [
    [101.287, -16.716, 'Sirius', 'its companion, Sirius B, is a white dwarf', 'The brightest star in the night sky, with a white dwarf companion', '8.6 light-years'],
    [114.826, 5.225, 'Procyon', 'also has a white dwarf companion', 'An F-type star with a white dwarf companion', '11.5 light-years'],
    [63.818, -7.653, '40 Eridani', 'home of the first white dwarf found', 'A triple star; 40 Eridani B was the first white dwarf identified (1910)', '16 light-years'],
    [47.042, 40.956, 'Algol', 'an eclipsing binary', 'An eclipsing binary that dims every 2.87 days', '90 light-years'],
    [10.685, 41.269, 'Andromeda Galaxy', '2.5 million light-years away', 'The nearest large galaxy to the Milky Way', '2.5 million light-years'],
    [56.75, 24.12, 'Pleiades', '', 'A young open star cluster', '444 light-years'],
    [83.82, -5.39, 'Orion Nebula', '', 'The nearest large star-forming region', '1,340 light-years'],
    [219.90, -60.83, 'Alpha Centauri', 'the nearest star system, 4.4 light-years', 'The nearest star system: two Sun-like stars and Proxima Centauri', '4.4 light-years'],
    [201.298, -11.161, 'Spica', 'two stars orbiting every 4 days', 'Two hot B-type stars orbiting every 4 days', '250 light-years'],
    [200.981, 54.925, 'Mizar and Alcor', 'a famous multiple star', 'A six-star system visible as a naked-eye pair', '83 light-years'],
    [247.352, -26.432, 'Antares', 'a red supergiant', 'A red supergiant with a hot companion', 'about 550 light-years'],
    [88.793, 7.407, 'Betelgeuse', 'a red supergiant', 'A red supergiant near the end of its life', 'about 550 light-years'],
    [266.417, -29.008, 'Centre of the Milky Way', 'home of a 4-million-solar-mass black hole', 'Sagittarius A*, a black hole of 4 million solar masses', '26,000 light-years'],
    [80.89, -69.76, 'Large Magellanic Cloud', 'a neighbouring galaxy', 'A satellite galaxy of the Milky Way', '160,000 light-years'],
    [13.19, -72.83, 'Small Magellanic Cloud', '', 'A satellite galaxy of the Milky Way', '200,000 light-years'],
    [201.697, -47.48, 'Omega Centauri', 'the largest globular cluster', 'The largest globular cluster of the Milky Way, about 10 million stars', '17,000 light-years'],
    [37.95, 89.26, 'Polaris', 'the pole star', 'A yellow supergiant and Cepheid variable near the north celestial pole', 'about 430 light-years']
  ].map(function (n) { return { v: vec(n[0], n[1]), text: n[2], sub: n[3], kind: n[4], dist: n[5] }; });

  // Facts for the brightest named stars (approximate distances)
  var STAR_FACTS = {
    'Canopus': ['An F-type bright giant, the second brightest star', '310 light-years'],
    'Arcturus': ['An orange giant', '37 light-years'],
    'Vega': ['A young A-type star', '25 light-years'],
    'Capella': ['A pair of yellow giant stars', '43 light-years'],
    'Rigel': ['A blue supergiant', 'about 860 light-years'],
    'Achernar': ['A fast-spinning hot B-type star', '139 light-years'],
    'Altair': ['A fast-spinning A-type star', '17 light-years'],
    'Aldebaran': ['An orange giant', '65 light-years'],
    'Pollux': ['An orange giant with a known planet', '34 light-years'],
    'Fomalhaut': ['An A-type star with a dusty debris disc', '25 light-years'],
    'Deneb': ['A white supergiant', 'about 2,600 light-years'],
    'Regulus': ['A fast-spinning B-type star', '79 light-years'],
    'Castor': ['A six-star system', '51 light-years'],
    'Bellatrix': ['A hot B-type giant', '250 light-years'],
    'Alnilam': ['A blue supergiant in Orion\'s Belt', 'about 2,000 light-years'],
    'Mirfak': ['A yellow-white supergiant', '510 light-years'],
    'Hadar': ['A pair of hot B-type giants', 'about 390 light-years'],
    'Acrux': ['A multiple system of hot B-type stars', 'about 320 light-years'],
    'Gacrux': ['A red giant', '88 light-years'],
    'Denebola': ['An A-type star', '36 light-years'],
    'Rigil Kentaurus': ['The nearest star system to the Sun', '4.4 light-years']
  };

  function bvColour(bv) {
    var stops = [[-0.4, [155, 176, 255]], [0, [202, 216, 255]], [0.3, [248, 247, 255]], [0.6, [255, 244, 234]], [0.9, [255, 222, 180]], [1.3, [255, 196, 136]], [2, [255, 170, 110]]];
    if (bv <= stops[0][0]) return stops[0][1];
    for (var i = 1; i < stops.length; i++) {
      if (bv <= stops[i][0]) {
        var a = stops[i - 1], b = stops[i], t = (bv - a[0]) / (b[0] - a[0]);
        return [a[1][0] + (b[1][0] - a[1][0]) * t, a[1][1] + (b[1][1] - a[1][1]) * t, a[1][2] + (b[1][2] - a[1][2]) * t];
      }
    }
    return stops[stops.length - 1][1];
  }

  function loadCatalogue() {
    fetch('assets/data/sky-data.json?v=20260930a').then(function (r) { return r.json(); }).then(function (data) {
      var stars = [];
      for (var i = 0; i < data.stars.length; i += 4) {
        var c = bvColour(data.stars[i + 3]);
        var idx = i / 4;
        stars.push({ v: vec(data.stars[i], data.stars[i + 1]), mag: data.stars[i + 2], bv: data.stars[i + 3],
          col: 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',', tw: Math.random() * 6.28,
          name: (data.names && data.names[idx]) || '', desig: (data.desig && data.desig[idx]) || '',
          con: (data.conNames && data.con && data.conNames[data.con[idx]]) || '',
          wiki: (data.wiki && data.wiki[idx]) || '' });
      }
      var lines = [];
      Object.keys(data.lines).forEach(function (k) {
        data.lines[k].forEach(function (seg) {
          for (var j = 1; j < seg.length; j++) lines.push([vec(seg[j - 1][0], seg[j - 1][1]), vec(seg[j][0], seg[j][1])]);
        });
      });
      var cons = data.cons.filter(function (c) { return c[4] <= 2; }).map(function (c) { return { v: vec(c[2], c[3]), name: c[1], rank: c[4] }; });
      var mw = [];
      for (var m = 0; m < data.mw.length; m += 3) {
        // jitter the 2-degree sampling grid so it doesn't show
        for (var q = 0; q < 2; q++) mw.push({ v: vec(data.mw[m] + (Math.random() - 0.5) * 2.4, data.mw[m + 1] + (Math.random() - 0.5) * 2.4), l: data.mw[m + 2] });
      }
      // Every constellation, for identifying it when its name is clicked
      var allCons = data.cons.map(function (c) {
        return { v: vec(c[2], c[3]), abbr: c[0], name: c[1], rank: c[4],
          english: (data.conEnglish && data.conEnglish[c[0]]) || '', wiki: (data.conWiki && data.conWiki[c[0]]) || '' };
      });
      CAT = { stars: stars, lines: lines, cons: cons, allCons: allCons, mw: mw };
      if (!tween && !exploring) view = viewFor(theta);
      draw(performance.now());
    }).catch(function () { /* the Sun, Moon and planets still render without the catalogue */ });
  }

  // ---------------------------------------------------------------
  // Constellation art: Stellarium's illustrations (Free Art License), each pinned to the sky by
  // three stars. The drawing is stretched so its three anchor points land on those stars.
  // On by default (a visitor can hide it, and that choice is remembered); the drawings load
  // only once the constellations are actually showing, so daytime visitors never fetch them.
  // ---------------------------------------------------------------
  var ART = null, artOn = true, artLoading = false;
  var artBtn = document.getElementById('sky-art');
  function loadArt() {
    if (ART || artLoading) return;
    artLoading = true;
    fetch('assets/data/constellation-art.json?v=20260930a').then(function (r) { return r.json(); }).then(function (list) {
      ART = list.map(function (a) {
        var img = new Image();
        img.decoding = 'async';
        img.onload = function () { if (!running) draw(performance.now()); };
        img.src = 'assets/img/constellations/' + a.f;
        return { img: img, w: a.w, h: a.h, uv: a.a.map(function (q) { return [q[0], q[1]]; }), v: a.a.map(function (q) { return vec(q[2], q[3]); }) };
      });
      if (!running) draw(performance.now());
    }).catch(function () { artLoading = false; });
  }
  function drawArt(F, alpha) {
    if (alpha < 0.02) return;
    if (!ART) { loadArt(); return; }
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';         // the drawings are light on black: black adds nothing
    ctx.globalAlpha = alpha;
    for (var i = 0; i < ART.length; i++) {
      var a = ART[i];
      if (!a.img.complete || !a.img.naturalWidth) continue;
      if (dot(a.v[0], F.U) < -0.25 && dot(a.v[1], F.U) < -0.25 && dot(a.v[2], F.U) < -0.25) continue;   // well below the horizon
      var p0 = project(a.v[0]), p1 = project(a.v[1]), p2 = project(a.v[2]);
      if (!p0 || !p1 || !p2) continue;
      if (!onScreen(p0, W * 0.6) && !onScreen(p1, W * 0.6) && !onScreen(p2, W * 0.6)) continue;
      // The affine map that takes the three anchor points in the image to the three stars on screen
      var u0 = a.uv[0][0], v0 = a.uv[0][1], u1 = a.uv[1][0], v1 = a.uv[1][1], u2 = a.uv[2][0], v2 = a.uv[2][1];
      var det = u0 * (v1 - v2) - v0 * (u1 - u2) + (u1 * v2 - u2 * v1);
      if (Math.abs(det) < 1e-6) continue;
      function solve(t0, t1, t2) {
        return [(t0 * (v1 - v2) - v0 * (t1 - t2) + (t1 * v2 - t2 * v1)) / det,
                (u0 * (t1 - t2) - t0 * (u1 - u2) + (u1 * t2 - u2 * t1)) / det,
                (u0 * (v1 * t2 - v2 * t1) - v0 * (u1 * t2 - u2 * t1) + t0 * (u1 * v2 - u2 * v1)) / det];
      }
      var X = solve(p0[0], p1[0], p2[0]), Y = solve(p0[1], p1[1], p2[1]);
      // Skip figures squashed to nothing or blown up (anchors nearly in a line on screen)
      var scale = Math.abs(X[0] * Y[1] - X[1] * Y[0]);
      if (scale < 1e-4 || scale > 400) continue;
      ctx.save();
      ctx.transform(X[0], Y[0], X[1], Y[1], X[2], Y[2]);
      ctx.drawImage(a.img, 0, 0, a.w, a.h);
      ctx.restore();
    }
    ctx.restore();
  }
  function setArt(on, remember) {
    artOn = on;
    if (artBtn) {
      artBtn.setAttribute('aria-pressed', String(on));
      artBtn.querySelector('span').textContent = on ? 'Hide constellation art' : 'Constellation art';
    }
    if (remember) { try { localStorage.setItem('skyArt', on ? 'on' : 'off'); } catch (e) {} }
    draw(performance.now());
  }
  if (artBtn) {
    artBtn.addEventListener('click', function () { setArt(!artOn, true); });
    try { if (localStorage.getItem('skyArt') === 'off') artOn = false; } catch (e) {}
  }

  // ---------------------------------------------------------------
  // Scene state
  // ---------------------------------------------------------------
  var W = 0, H = 0, dpr = 1;
  var theta = 0;                  // 0 = Mumbai, 180 = its antipode
  var zoom = 1, zoomLevel = 0, zoomMove = null;
  var view = { az: 90, alt: 38, cx: 0.64, cy: 0.52, kW: 0.27, kH: 0.45 };
  var tween = null;
  var eph = null, ephAt = 0;
  var chosenTheme = null;

  var previewTime = null;
  function skyTime() { return previewTime === null ? Date.now() : previewTime; }
  function observerClock(t) {
    if (origin.mumbai) return { hours: 5.5, label: ' IST' };
    var hours = -new Date(t).getTimezoneOffset() / 60;
    // No reverse geocoding. Fall back to local mean time if the device
    // zone lies more than two hours from the observer's meridian.
    if (Math.abs(rev(hours * 15 - origin.lon + 180) - 180) > 30)
      return { hours: origin.lon / 15, label: ' local mean solar time' };
    return { hours: hours, label: '' };
  }
  function refreshEphemeris(force) {
    var t = skyTime();
    if (force || !eph || Math.abs(t - ephAt) > 20000) { eph = ephemeris(julian(t)); ephAt = t; }
  }
  function currentGmst() { return gmstDeg(julian(skyTime())); }
  function moonFor(F) { return norm(sub(mul(eph.moonGeo, eph.moonDist), F.U)); }

  function thetaFor(theme) {
    var now = Date.now();
    var night = altOf(ephemeris(julian(now)).sun, frameAt(0, gmstDeg(julian(now)))) < -.833;
    previewTime = null;
    if (night && theme === 'light') {
      var zone = observerClock(now).hours;
      var midday = (Math.floor(now / 86400000 + zone / 24) + .5 - zone / 24) * 86400000;
      previewTime = (transitJD(midday, origin.lon) - 2440587.5) * 86400000;
    }
    refreshEphemeris(true);
    return theme === 'dark' && !night ? 180 : 0;
  }

  function narrow() { return W < 720; }
  function viewFor(th) {
    refreshEphemeris();
    var F = frameAt(th, currentGmst());
    if (chosenTheme === 'light') {
      // Look between the sunrise (or sunset) direction and the meridian.
      // Centring on the celestial equator keeps both solstices in the frame.
      var meridian = atan2d(F.U[1], F.U[0]);
      var morning = rev(atan2d(eph.sun[1], eph.sun[0]) - meridian) < 180;
      var centre = vec(meridian + (morning ? 42 : -42), 0);
      var daylight = { az: azOf(centre, F), alt: Math.max(5, Math.min(45, altOf(centre, F))),
        cx: .5, cy: exploring ? .46 : .59, kW: Math.min(.52, .42 * H / W), kH: 0 };
      // Keep the Sun clear of the centred biography where space permits.
      if (!exploring && W && H) {
        setupProjection(F, daylight);
        var sun = project(eph.sun);
        if (sun) {
          var x = sun[0] / W;
          daylight.cx += Math.max(-.18, Math.min(.18, (x < .5 ? .15 : .85) - x));
          daylight.cy += Math.max(-.12, Math.min(.12, .45 - sun[1] / H));
        }
      }
      return daylight;
    }
    // Night: face the richest part of the sky right now
    var best = 0, bestScore = -1;
    for (var az = 0; az < 360; az += 10) {
      var score = 0;
      var consider = function (v, w) {
        var a = altOf(v, F); if (a < 10 || a > 78) return;
        var dz = Math.abs(((azOf(v, F) - az + 540) % 360) - 180);
        if (dz < 60) score += w * (1 - dz / 75);
      };
      if (CAT) CAT.stars.forEach(function (s) { if (s.mag < 2.6) consider(s.v, Math.pow(10, -0.4 * s.mag)); });
      eph.planets.forEach(function (p) { consider(p.v, 2.2); });
      consider(moonFor(F), 2.5);
      NOTES.forEach(function (n) { consider(n.v, 0.5); });
      if (score > bestScore) { bestScore = score; best = az; }
    }
    return nightView(best, best, narrow() ? 16 : 38);
  }

  function nightView(az, homeAz, alt) {
    var compact = narrow() || H > W;
    var kW = compact ? .85 : exploring ? .34 : .27;
    var kH = compact ? .40 : .45;
    var horizon = narrow() && !exploring ? H - 135 : H * (compact ? .72 : .77);
    var k = Math.max(W * kW, H * kH);
    return { az: az, homeAz: homeAz, alt: alt, cx: compact || exploring ? .5 : .64,
      cy: (horizon - 2 * k * Math.tan(alt * D2R / 2)) / H, kW: kW, kH: kH };
  }

  // ---------------------------------------------------------------
  // Projection (stereographic, as planetarium software uses)
  // ---------------------------------------------------------------
  var P = { c: null, r: null, u: null, cx: 0, cy: 0, k: 1, F: null };
  function setupProjection(F, camera) {
    camera = camera || view;
    var az = camera.az * D2R, al = camera.alt * D2R;
    var h = add(mul(F.E, Math.sin(az)), mul(F.N, Math.cos(az)));
    var c = add(mul(h, Math.cos(al)), mul(F.U, Math.sin(al)));
    var r = norm(cross(c, F.U));
    P.F = F; P.c = c; P.r = r; P.u = cross(r, c);
    P.cx = W * camera.cx; P.cy = H * camera.cy;
    P.k = zoom * Math.max(W * camera.kW, H * camera.kH);
  }
  function project(v) {
    var dc = dot(v, P.c);
    if (dc < -0.35) return null;
    var f = 2 / (1 + dc);
    return [P.cx + P.k * f * dot(v, P.r), P.cy - P.k * f * dot(v, P.u)];
  }
  // Like project(), but without the far-side cut-off (used for the horizon)
  function projectRaw(v) {
    var dc = dot(v, P.c);
    if (dc < -0.999) return null;
    var f = 2 / (1 + dc);
    return [P.cx + P.k * f * dot(v, P.r), P.cy - P.k * f * dot(v, P.u)];
  }
  function horizonDir(F, aDeg) { var a = aDeg * D2R; return add(mul(F.E, Math.sin(a)), mul(F.N, Math.cos(a))); }
  // In a stereographic view the horizon is exactly a circle (a straight line when looking dead level).
  // Looking above the horizon, the sky is inside the circle and the ground outside it.
  function horizonShape(F) {
    var A = projectRaw(horizonDir(F, view.az)), B = projectRaw(horizonDir(F, view.az + 90)), C = projectRaw(horizonDir(F, view.az - 90));
    var d = 2 * (A[0] * (B[1] - C[1]) + B[0] * (C[1] - A[1]) + C[0] * (A[1] - B[1]));
    if (Math.abs(d) > 1e-6) {
      var a2 = A[0] * A[0] + A[1] * A[1], b2 = B[0] * B[0] + B[1] * B[1], c2 = C[0] * C[0] + C[1] * C[1];
      var ux = (a2 * (B[1] - C[1]) + b2 * (C[1] - A[1]) + c2 * (A[1] - B[1])) / d;
      var uy = (a2 * (C[0] - B[0]) + b2 * (A[0] - C[0]) + c2 * (B[0] - A[0])) / d;
      var r = Math.sqrt((A[0] - ux) * (A[0] - ux) + (A[1] - uy) * (A[1] - uy));
      if (r < 60000) return { circle: true, x: ux, y: uy, r: r };
    }
    // Level view: a straight line through B and C, with the sky on the zenith side
    var z = projectRaw(F.U) || [P.cx, 0];
    var tx = C[0] - B[0], ty = C[1] - B[1], tl = Math.sqrt(tx * tx + ty * ty) || 1;
    var nx = -ty / tl, ny = tx / tl;
    if ((z[0] - B[0]) * nx + (z[1] - B[1]) * ny < 0) { nx = -nx; ny = -ny; }
    return { circle: false, x: B[0], y: B[1], nx: nx, ny: ny, tx: tx / tl, ty: ty / tl };
  }
  // Screen y of the horizon directly below screen x
  function horizonYAt(hz, x) {
    if (hz.circle) {
      var dx = x - hz.x;
      return Math.abs(dx) < hz.r ? hz.y + Math.sqrt(hz.r * hz.r - dx * dx) : H;
    }
    return Math.abs(hz.ty) > 1e-6 && Math.abs(hz.tx) > 1e-6 ? hz.y + (x - hz.x) * hz.ty / hz.tx : hz.y;
  }
  // Unit vector pointing from the horizon toward the sky, at screen point p
  function skyward(hz, p) {
    if (!hz.circle) return [hz.nx, hz.ny];
    var dx = hz.x - p[0], dy = hz.y - p[1], l = Math.sqrt(dx * dx + dy * dy) || 1;
    return [dx / l, dy / l];
  }
  function onScreen(p, m) { m = m || 0; return !!p && p[0] > -m && p[0] < W + m && p[1] > -m && p[1] < H + m; }

  // ---------------------------------------------------------------
  // Sky colour from the Sun's altitude (degrees)
  // ---------------------------------------------------------------
  var SKY_STOPS = [
    [-90, [2, 3, 8], [5, 8, 18], [12, 17, 34]],
    [-18, [2, 3, 8], [5, 8, 18], [12, 17, 34]],
    [-10, [10, 18, 40], [22, 34, 70], [58, 58, 92]],
    [-4, [18, 36, 74], [52, 66, 118], [180, 110, 96]],
    [2, [28, 58, 108], [86, 112, 164], [246, 170, 110]],
    [10, [34, 76, 140], [96, 140, 196], [230, 196, 160]],
    [25, [36, 90, 160], [100, 156, 214], [186, 214, 238]],
    [90, [34, 88, 158], [96, 152, 212], [180, 210, 236]]
  ];
  function mixC(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function skyColours(h) {
    for (var i = 1; i < SKY_STOPS.length; i++) {
      if (h <= SKY_STOPS[i][0]) {
        var a = SKY_STOPS[i - 1], b = SKY_STOPS[i], t = (h - a[0]) / (b[0] - a[0]);
        return [mixC(a[1], b[1], t), mixC(a[2], b[2], t), mixC(a[3], b[3], t)];
      }
    }
    var l = SKY_STOPS[SKY_STOPS.length - 1]; return [l[1], l[2], l[3]];
  }
  function rgb(c, a) { return 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + (a == null ? 1 : a) + ')'; }
  function hexA(hex, a) {
    var n = parseInt(hex.slice(1), 16);
    return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  }

  // ---------------------------------------------------------------
  // Labels, placed so they never overlap
  // ---------------------------------------------------------------
  var labelBoxes = [];
  function claim(x, y, w, h) {
    for (var i = 0; i < labelBoxes.length; i++) {
      var b = labelBoxes[i];
      if (x < b[0] + b[2] && x + w > b[0] && y < b[1] + b[3] && y + h > b[1]) return false;
    }
    labelBoxes.push([x, y, w, h]);
    return true;
  }
  var FONT = '500 12.5px "Sneaky Times", Georgia, serif';
  var FONT_SUB = '400 12px "Sneaky Times", Georgia, serif';
  var FONT_CON = 'italic 400 15px "Sneaky Times", Georgia, serif';
  function label(p, text, sub, a, colour) {
    ctx.font = FONT;
    var w = ctx.measureText(text).width;
    if (sub) { ctx.font = FONT_SUB; w = Math.max(w, ctx.measureText(sub).width); }
    var h = sub ? 30 : 15, x = p[0] + 12, y = p[1] - 4;
    if (x + w > W - 12) x = p[0] - 12 - w;
    if (x < 8 || y < 88 || y + h > H - 36) return;
    if (!claim(x - 3, y - 12, w + 6, h + 4)) return;
    ctx.font = FONT;
    ctx.fillStyle = (colour || 'rgba(236,240,248,') + a + ')';
    ctx.fillText(text, x, y);
    if (sub) { ctx.font = FONT_SUB; ctx.fillStyle = 'rgba(170,185,215,' + 0.9 * a + ')'; ctx.fillText(sub, x, y + 15); }
  }

  // ---------------------------------------------------------------
  // Drawing
  // ---------------------------------------------------------------
  // Schedule occasional shooting stars on the existing sky render loop.
  var meteorInterval = 15000;
  var nextMeteor = 0, meteor = null;
  function clearMeteors() {
    nextMeteor = 0;
    meteor = null;
  }
  function drawMeteors(t, night) {
    if (night < 0.55 || tween || !running || document.hidden || reduceMotion.matches ||
        document.documentElement.classList.contains('sky-entrance')) {
      if (nextMeteor) clearMeteors();
      return;
    }
    if (!nextMeteor) nextMeteor = t + meteorInterval;
    if (t >= nextMeteor) {
      var fromLeft = Math.random() < 0.5;
      var span = Math.min(W, H);
      meteor = {
        start: t,
        duration: lerp(620, 960, Math.random()),
        x: W * (fromLeft ? lerp(0.1, 0.34, Math.random()) : lerp(0.66, 0.9, Math.random())),
        y: H * lerp(0.13, 0.27, Math.random()),
        dx: (fromLeft ? 1 : -1) * span * lerp(0.16, 0.28, Math.random()),
        dy: span * lerp(0.08, 0.16, Math.random())
      };
      nextMeteor = t + meteorInterval;
    }
    if (!meteor) return;

    var progress = (t - meteor.start) / meteor.duration;
    if (progress >= 1) { meteor = null; return; }
    var age = progress * (0.75 + 0.25 * progress);
    var tail = Math.max(0, age - 0.28);
    var alpha = Math.min(1, progress / 0.12, (1 - progress) / 0.36) * night;
    var x = meteor.x + meteor.dx * age, y = meteor.y + meteor.dy * age;
    var x0 = meteor.x + meteor.dx * tail, y0 = meteor.y + meteor.dy * tail;
    if (tail === age) return;
    var glow = ctx.createLinearGradient(x0, y0, x, y);
    glow.addColorStop(0, 'rgba(159,197,255,0)');
    glow.addColorStop(0.72, 'rgba(170,205,255,' + 0.46 * alpha + ')');
    glow.addColorStop(1, 'rgba(247,250,255,' + 0.88 * alpha + ')');
    ctx.save();
    ctx.strokeStyle = glow;
    ctx.lineWidth = 1.45;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x, y); ctx.stroke();
    ctx.restore();
  }

  function draw(t) {
    if (!W) return;
    refreshEphemeris();
    var F = currentFrame(currentGmst());
    setupProjection(F);
    labelBoxes = exploring ? barBoxes.slice() : textBoxes.concat(barBoxes);

    var sunAlt = altOf(eph.sun, F);
    var night = clamp01((-sunAlt - 4) / 12);
    var twilight = clamp01(1 - Math.abs(sunAlt - 1) / 14);
    var cols = skyColours(sunAlt);
    var tw = reduceMotion.matches ? 0 : t * 0.001;

    var hz = horizonShape(F);
    var gy = Math.min(H, horizonYAt(hz, W * view.cx));

    var g = ctx.createLinearGradient(0, 0, 0, Math.max(gy, H * 0.6));
    g.addColorStop(0, rgb(cols[0])); g.addColorStop(0.62, rgb(cols[1])); g.addColorStop(1, rgb(cols[2]));
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

    var sunP = project(eph.sun);
    if (sunP && sunAlt > -12) {
      var ga = clamp01((sunAlt + 12) / 14);
      var rg = ctx.createRadialGradient(sunP[0], sunP[1], 0, sunP[0], sunP[1], Math.max(W, H) * 0.55);
      rg.addColorStop(0, 'rgba(255,214,150,' + 0.5 * ga + ')');
      rg.addColorStop(0.25, 'rgba(255,170,110,' + 0.2 * ga + ')');
      rg.addColorStop(1, 'rgba(255,150,100,0)');
      ctx.fillStyle = rg; ctx.fillRect(0, 0, W, H);
    }

    if (CAT && night > 0.02) {
      // Milky Way
      var mwr = P.k * 0.045;
      for (var i = 0; i < CAT.mw.length; i++) {
        var m = CAT.mw[i];
        if (dot(m.v, F.U) < -0.02) continue;
        var mp = project(m.v); if (!onScreen(mp, mwr)) continue;
        ctx.fillStyle = 'rgba(200,208,240,' + (0.0065 * m.l * night) + ')';
        ctx.beginPath(); ctx.arc(mp[0], mp[1], mwr * (0.8 + 0.1 * m.l), 0, 6.2832); ctx.fill();
      }
      // Constellation art, when switched on, under the lines
      if (artOn) drawArt(F, 0.36 * night);
      // Constellation lines
      ctx.strokeStyle = 'rgba(160,190,240,' + 0.24 * night + ')';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (var l = 0; l < CAT.lines.length; l++) {
        var ln = CAT.lines[l];
        if (dot(ln[0], F.U) < 0 || dot(ln[1], F.U) < 0) continue;
        var p1 = project(ln[0]), p2 = project(ln[1]);
        if (!p1 || !p2 || (!onScreen(p1, 40) && !onScreen(p2, 40))) continue;
        var dx = p2[0] - p1[0], dy = p2[1] - p1[1], len = Math.sqrt(dx * dx + dy * dy);
        if (len < 12 || len > W * 0.5) continue;
        var ux = dx / len * 4, uy = dy / len * 4;
        ctx.moveTo(p1[0] + ux, p1[1] + uy); ctx.lineTo(p2[0] - ux, p2[1] - uy);
      }
      ctx.stroke();
    }

    // Stars
    if (CAT) {
      for (var s = 0; s < CAT.stars.length; s++) {
        var st = CAT.stars[s];
        var u = dot(st.v, F.U); if (u < 0) continue;
        var vis = st.mag < 1 ? Math.max(night, clamp01((-sunAlt + 2) / 10)) : night;
        if (vis < 0.01) continue;
        var sp = project(st.v); if (!onScreen(sp, 4)) continue;
        var ext = clamp01(u * 7 + 0.1);                 // dimmer near the horizon
        var al2 = clamp01(1.08 - st.mag * 0.17) * vis * ext * (0.84 + 0.16 * Math.sin(tw * 1.2 + st.tw));
        if (al2 < 0.02) continue;
        var r = Math.max(0.55, 2.8 - 0.5 * st.mag);
        if (st.mag < 1.3) {
          var sg = ctx.createRadialGradient(sp[0], sp[1], 0, sp[0], sp[1], r * 5);
          sg.addColorStop(0, st.col + 0.4 * al2 + ')'); sg.addColorStop(1, st.col + '0)');
          ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(sp[0], sp[1], r * 5, 0, 6.2832); ctx.fill();
        }
        ctx.fillStyle = st.col + al2 + ')';
        ctx.beginPath(); ctx.arc(sp[0], sp[1], r, 0, 6.2832); ctx.fill();
      }
    }

    // Deep-sky glows
    if (night > 0.05) {
      glowAt(vec(10.685, 41.269), 'rgba(255,236,205,', 0.7 * night, 0.028, 0.35);   // Andromeda Galaxy
      glowAt(vec(83.82, -5.39), 'rgba(255,150,190,', 0.4 * night, 0.018, 1);        // Orion Nebula
      glowAt(vec(80.89, -69.76), 'rgba(210,215,240,', 0.35 * night, 0.05, 0.8);     // LMC
      glowAt(vec(13.19, -72.83), 'rgba(210,215,240,', 0.25 * night, 0.03, 0.8);     // SMC
    }

    // Planets
    var planetPts = [];
    eph.planets.forEach(function (p) {
      var u2 = dot(p.v, F.U); if (u2 < 0) return;
      var vis2 = Math.max(night, p.mag < -3 ? clamp01((-sunAlt + 8) / 10) : clamp01((-sunAlt - 2) / 8));
      if (vis2 < 0.02) return;
      var pp = project(p.v); if (!onScreen(pp, 4)) return;
      var r3 = Math.max(1.6, 3.2 - 0.45 * p.mag);
      var pg = ctx.createRadialGradient(pp[0], pp[1], 0, pp[0], pp[1], r3 * 4);
      pg.addColorStop(0, hexA(p.col, 0.5 * vis2)); pg.addColorStop(1, hexA(p.col, 0));
      ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(pp[0], pp[1], r3 * 4, 0, 6.2832); ctx.fill();
      ctx.fillStyle = hexA(p.col, vis2); ctx.beginPath(); ctx.arc(pp[0], pp[1], r3, 0, 6.2832); ctx.fill();
      planetPts.push({ p: pp, a: vis2, name: p.name, u: u2 });
    });

    // The Moon, as seen from this point on Earth (includes parallax)
    var moonV = moonFor(F), moonAlt = altOf(moonV, F), moonP = project(moonV);
    if (moonAlt > -1 && onScreen(moonP, 30)) drawMoon(moonP, moonV, sunAlt);

    // The Sun and its path across the sky today
    var dayA = chosenTheme === 'light' ? 1 : 0;
    if (dayA > 0.02) drawSunPath(F, dayA);
    var sr = Math.max(9, P.k * 0.017);
    if (sunP && sunAlt > -1.5) {
      var sgr = ctx.createRadialGradient(sunP[0], sunP[1], 0, sunP[0], sunP[1], sr * 4);
      sgr.addColorStop(0, 'rgba(255,245,225,1)'); sgr.addColorStop(0.25, 'rgba(255,220,160,.95)'); sgr.addColorStop(1, 'rgba(255,190,120,0)');
      ctx.fillStyle = sgr; ctx.beginPath(); ctx.arc(sunP[0], sunP[1], sr * 4, 0, 6.2832); ctx.fill();
      ctx.fillStyle = '#FFF6E4'; ctx.beginPath(); ctx.arc(sunP[0], sunP[1], sr, 0, 6.2832); ctx.fill();
    }

    drawMeteors(t, night);
    drawGround(F, hz, gy, sunAlt, twilight, sunP, moonP, moonAlt, t);
    drawAltitude(F);
    drawCompass(F, hz);
    placeSunBox(sunP && sunAlt > 0 && onScreen(sunP) ? sunP : null, sr);


    // Labels: desktop only; the phone layout keeps the sky as a backdrop
    if (!narrow() || exploring) {
      var la = clamp01((night - 0.35) / 0.5);
      if (moonAlt > 2 && onScreen(moonP)) label(moonP, 'Moon', Math.round(eph.moonLit * 100) + '% lit', Math.max(0.8, la));
      planetPts.forEach(function (pp) { if (pp.a > 0.4 && pp.u > 0.05) label(pp.p, pp.name, '', pp.a); });
      if (la > 0.02) {
        NOTES.forEach(function (n) {
          if (dot(n.v, F.U) < 0.08) return;
          var np = project(n.v); if (!onScreen(np)) return;
          label(np, n.text, n.sub, 0.92 * la);
        });
        if (CAT) {
          ctx.textAlign = 'center';
          CAT.cons.forEach(function (c) {
            if (dot(c.v, F.U) < 0.12) return;
            var cp = project(c.v); if (!onScreen(cp) || cp[1] < 80 || cp[1] > H - 40) return;
            ctx.font = FONT_CON;
            var w = ctx.measureText(c.name).width;
            if (!claim(cp[0] - w / 2, cp[1] - 12, w, 16)) return;
            ctx.fillStyle = 'rgba(170,190,230,' + (c.rank === 1 ? 0.55 : 0.4) * la + ')';
            ctx.fillText(c.name, cp[0], cp[1]);
          });
          ctx.textAlign = 'left';
        }
      }
    }
  }

  function glowAt(v, colour, a, size, squash) {
    if (dot(v, P.F.U) < 0.03) return;
    var p = project(v); if (!onScreen(p, 60)) return;
    var r = P.k * size;
    ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(-0.6); ctx.scale(1, squash);
    var g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, colour + a + ')'); g.addColorStop(1, colour + '0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.2832); ctx.fill();
    ctx.restore();
  }

  function drawMoon(p, v, sunAlt) {
    // Drawn about five times its true size so the phase is readable.
    // The lit limb faces the Sun.
    var r = Math.max(7, P.k * 0.02);
    var toSun = project(norm(add(v, mul(sub(eph.sun, v), 0.02))));
    var ang = toSun ? Math.atan2(toSun[1] - p[1], toSun[0] - p[0]) : 0;
    var k = eph.moonLit, dayFade = clamp01((sunAlt + 2) / 10);
    ctx.save();
    ctx.translate(p[0], p[1]); ctx.rotate(ang);
    var glow = ctx.createRadialGradient(0, 0, r * 0.6, 0, 0, r * 4);
    glow.addColorStop(0, 'rgba(235,240,255,' + 0.25 * k * (1 - dayFade * 0.7) + ')'); glow.addColorStop(1, 'rgba(235,240,255,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 0, r * 4, 0, 6.2832); ctx.fill();
    ctx.fillStyle = 'rgba(40,46,64,' + (0.55 - 0.35 * dayFade) + ')';
    ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.2832); ctx.fill();
    ctx.fillStyle = 'rgba(244,242,232,' + (0.95 - 0.35 * dayFade) + ')';
    ctx.beginPath();
    ctx.arc(0, 0, r, -Math.PI / 2, Math.PI / 2, false);
    var rx = r * Math.abs(2 * k - 1);
    if (k >= 0.5) ctx.ellipse(0, 0, rx, r, 0, Math.PI / 2, Math.PI * 1.5, false);
    else ctx.ellipse(0, 0, rx, r, 0, Math.PI / 2, -Math.PI / 2, true);
    ctx.fill();
    ctx.restore();
  }

  // Lesson 1.2, pp. 3–4. Hour angle is measured westward from
  // the observer's meridian. Use the latitude of the sky in view.
  var solarTip = document.getElementById('solar-tip');
  var solarGuide = document.querySelector('.solar-guide');
  var solarSummary = solarGuide && solarGuide.querySelector('.solar-description');
  var tracks = [
    { id: 'today', colour: '#ffe1a1', line: 'dashed', dash: [7, 6] },
    { id: 'summer', colour: '#ff8a33', line: 'solid', dash: [] },
    { id: 'winter', colour: '#83e2ff', line: 'solid', dash: [] }
  ];
  var pinned = null, preview = null, focused = null;
  var revealStart = null;
  var pathKey = '', hoverPoint = null, pinPoint = null, tipLayout = null;
  function highlight() { return preview || focused || pinned; }
  function describePaths() {
    if (!solarGuide || solarGuide.hidden) return;
    var active = highlight();
    tracks.forEach(function (track) {
      track.button.classList.toggle('lit', active === track);
      track.button.setAttribute('aria-pressed', String(pinned === track));
    });
    solarTip.hidden = true;
    tipLayout = null;
    var text = active ? active.name + '. ' + active.noon + '. ' + active.duration + '. ' + active.summary : '';
    if (solarSummary.textContent !== text) solarSummary.textContent = text;
  }
  function previewPath(track, point) {
    hoverPoint = point;
    if (track === preview) return;
    preview = track;
    describePaths();
  }
  function selectPath(track, point) {
    pinned = pinned === track && !point ? null : track;
    pinPoint = point;
    if (pinned) hideCard();
    describePaths();
  }
  if (solarGuide) {
    tracks.forEach(function (track) {
      var button = track.button = solarGuide.querySelector('[data-track="' + track.id + '"]');
      button.style.setProperty('--track', track.colour);
      button.style.setProperty('--line', track.line);
      button.addEventListener('pointerenter', function (e) {
        if (e.pointerType === 'mouse') previewPath(track);
      });
      button.addEventListener('pointerleave', function () { previewPath(null); });
      button.addEventListener('focus', function () {
        if (button.matches(':focus-visible')) { focused = track; describePaths(); }
      });
      button.addEventListener('blur', function () { focused = null; describePaths(); });
      button.addEventListener('click', function () {
        focused = null;
        selectPath(track);
        if (pinned && !exploring) setExploring(true);
        else if (pinned) showSky();
      });
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { pinned = focused = preview = null; clearTip(); describePaths(); }
    });
  }

  function transitJD(ms, lon) {
    // Iterate to the nearest upper transit, which can differ from 12:00.
    var jd = julian(ms);
    for (var i = 0; i < 2; i++) {
      var s = ephemeris(jd).sun;
      var hourAngle = rev(gmstDeg(jd) + lon - atan2d(s[1], s[0]) + 180) - 180;
      jd -= hourAngle / 360;
    }
    return jd;
  }
  function noonDeclination(ms, lon) {
    return Math.asin(ephemeris(transitJD(ms, lon)).sun[2]) * R2D;
  }
  function updatePaths(day, ll, t, F) {
    if (!solarGuide) return;
    if (solarGuide.hidden) revealStart = null;
    solarGuide.hidden = !day || chosenTheme !== 'light';
    if (solarGuide.hidden) {
      solarTip.hidden = true;
      pinned = preview = focused = null;
      pathKey = '';
      if (!exploring) canvas.style.cursor = '';
      return;
    }
    var north = ll.lat >= 0;
    var dec = noonDeclination(t, ll.lon);
    var tilt = north ? 23.44 : -23.44;
    // Near a solstice the two curves can be less than a pixel apart.
    // Label the event itself by local date, using the Sun's longitude of date.
    var merged = Math.abs(Math.abs(dec) - 23.44) < .22 ? (dec * tilt > 0 ? 1 : 2) : 0;
    var eventToday = false;
    if (merged) {
      var zone = observerClock(t).hours;
      var start = Math.floor(t / 86400000 + zone / 24) - zone / 24 + 2440587.5;
      var target = dec > 0 ? 90 : 270;
      eventToday = ephemeris(start).sunLongitude <= target && ephemeris(start + 1).sunLongitude > target;
      if (pinned === tracks[0]) pinned = tracks[merged];
      if (preview === tracks[0]) preview = null;
      if (focused === tracks[0]) focused = null;
    }
    tracks[0].button.hidden = !!merged;
    pathKey = '';
    document.getElementById('solar-now').textContent = 'Sun now ' + (previewTime === null ? altOf(eph.sun, F) : window.DayNight.sunAltitude(ll.lat, ll.lon, Date.now())).toFixed(1) +
      '° · ' + (90 - Math.abs(ll.lat - dec)).toFixed(1) + '° at solar noon';
    tracks.forEach(function (track, i) {
      var d = track.dec = [dec, tilt, -tilt][i];
      var noon = 90 - Math.abs(ll.lat - d);
      var month = d > 0 ? 'June' : 'December';
      var season = i === 1 ? 'Summer' : 'Winter';
      var label = i === 0 ? 'Today' : season;
      if (merged && i === merged) label = 'Today · ' + (eventToday ? season : 'near ' + season.toLowerCase()) + ' solstice';
      track.name = i && i !== merged ? season + ' solstice' : label;
      track.below = noon < 0;
      var minutes = Math.round(dayArc(ll.lat, d) * 8);
      track.duration = Math.floor(minutes / 60) + ' h ' + minutes % 60 + ' min above the horizon';
      track.noon = noon.toFixed(1) + '° at solar noon';
      track.button.textContent = label;
      track.button.setAttribute('aria-label', track.name + ', ' + track.noon);
      var side = d > ll.lat ? 'north' : 'south';
      var position = Math.abs(d - ll.lat) < .05 ? 'directly overhead' : 'due ' + side;
      track.summary = i === 0
        ? 'At solar noon the Sun crosses the meridian ' + position + '. Its height depends on latitude and solar declination.'
        : 'In ' + month + ' the Sun reaches 23.44° ' + (d > 0 ? 'north' : 'south') + ' of the celestial equator. ' +
          (noon < 0 ? 'It stays below the horizon here.' : Math.abs(ll.lat) < .05 ? 'Day and night are nearly equal here.' :
            i === 1 ? 'This is the longest day here.' : 'This is the shortest day here.');
    });
    describePaths();
  }

  // Hour angle at the geometric horizon, including polar day and night.
  function dayArc(lat, dec) {
    var cosH = -sind(lat) * sind(dec) / (cosd(lat) * cosd(dec));
    return Math.acos(Math.min(1, Math.max(-1, cosH))) * R2D;
  }

  // Sample each arc once per camera change. The same geometry drives
  // drawing and hit testing, including when the sky is panned.
  function tracePaths(F) {
    // Reveal both ends from the horizon once per arrival, after the intro.
    var now = performance.now();
    var opening = document.documentElement.classList.contains('sky-entrance');
    if (!opening && revealStart === null) revealStart = now;
    var progress = reduceMotion.matches ? 1 : opening ? 0 : ease(clamp01((now - revealStart) / 760));
    var liveDec = Math.asin(eph.sun[2]) * R2D;
    var key = [progress, W, H, view.az, view.alt, P.cx, P.cy, P.k, F.U[2].toFixed(6), liveDec, tracks[1].dec].join('/');
    if (pathKey === key) return;
    pathKey = key;
    var meridian = atan2d(F.U[1], F.U[0]);
    tracks.forEach(function (track, i) {
      var arc = track.arc = new Path2D(), started = false;
      track.points = [];
      if (track.button.hidden) return;
      var declination = i === 0 ? liveDec : track.dec;
      var limit = dayArc(Math.asin(F.U[2]) * R2D, declination);
      if (!limit || !progress) return;
      var steps = Math.ceil(2 * limit);
      for (var j = -steps; j <= steps; j++) {
        var angle = limit * j / steps;
        if (Math.abs(j) < (1 - progress) * steps) { started = false; continue; }
        var v = vec(meridian - angle, declination);
        var p = project(v);
        if (!p) { started = false; continue; }
        if (onScreen(p)) track.points.push({ x: p[0], y: p[1], alt: altOf(v, F), az: azOf(v, F) });
        if (started) arc.lineTo(p[0], p[1]);
        else arc.moveTo(p[0], p[1]);
        started = true;
      }
    });
  }
  function drawSunPath(F, alpha) {
    if (!solarGuide || solarGuide.hidden || travelling()) return;
    tracePaths(F);
    var active = highlight();
    ctx.save();
    ctx.lineCap = 'round';
    function stroke(track) {
      var lit = active === track;
      ctx.setLineDash(track.dash);
      ctx.lineWidth = lit ? 3.5 : 2;
      ctx.globalAlpha = alpha * (lit ? 1 : active ? .16 : .95);
      ctx.strokeStyle = 'rgba(16, 36, 75, .58)';
      ctx.lineWidth += 2;
      ctx.stroke(track.arc);
      ctx.lineWidth -= 2;
      ctx.strokeStyle = track.colour;
      if (lit) {
        ctx.shadowColor = track.colour;
        ctx.shadowBlur = 16 * dpr;
        ctx.stroke(track.arc);
        ctx.shadowBlur = 5 * dpr;
        ctx.stroke(track.arc);
      }
      ctx.stroke(track.arc);
    }
    // Paint the active curve last so its glow stays clear.
    for (var i = tracks.length - 1; i >= 0; i--) if (tracks[i] !== active) stroke(tracks[i]);
    if (active) stroke(active);
    ctx.restore();
  }
  function pathAt(e) {
    if (!solarGuide || solarGuide.hidden || !pathKey || travelling()) return null;
    var q = canvasXY(e), hit = null;
    ctx.save();
    ctx.resetTransform();
    ctx.setLineDash([]);
    for (var w = 5; !hit && w <= (e.pointerType === 'touch' ? 33 : 17); w += 4) {
      ctx.lineWidth = w;
      hit = tracks.find(function (track) { return ctx.isPointInStroke(track.arc, q[0], q[1]); });
    }
    ctx.restore();
    return hit || null;
  }
  // The biography overlays part of the canvas. Allow hover there too,
  // but keep links, controls and text selection usable.
  var skySurface = canvas.closest('.hero');
  skySurface.addEventListener('pointermove', function (e) {
    if (e.pointerType !== 'mouse' || !solarGuide || solarGuide.hidden) return;
    var onSky = e.target === canvas || (e.target.closest('.hero-text') && !e.target.closest('a,button'));
    if (!onSky || drag) {
      if (!e.target.closest('[data-track]')) previewPath(null);
      return;
    }
    previewPath(pathAt(e), canvasXY(e));
    if (!exploring) canvas.style.cursor = preview ? 'pointer' : '';
  });
  function clearTip() {
    if (!solarTip) return;
    solarTip.hidden = true;
    previewPath(null);
  }
  skySurface.addEventListener('pointerleave', clearTip);
  window.addEventListener('scroll', clearTip, { passive: true });
  canvas.addEventListener('click', function (e) {
    if (exploring) return;
    var track = pathAt(e);
    selectPath(track, canvasXY(e));
  });

  // Follow the vertical circle through the sample. A screen-vertical line
  // would not generally meet the horizon at the same azimuth.
  function drawAltitude(F) {
    var track = highlight();
    if (!track || !solarGuide || solarGuide.hidden || travelling() || !pathKey) return;
    var q = (preview ? hoverPoint : focused ? null : pinPoint) || [W / 2, H * (narrow() ? .55 : .43)];
    var nearest = Infinity, point;
    track.points.forEach(function (p) {
      var dx = p.x - q[0], dy = p.y - q[1];
      var distance = dx * dx + dy * dy;
      if (distance < nearest) { nearest = distance; point = p; }
    });
    if (point) {
      var base = horizonDir(F, point.az), foot = projectRaw(base);
      ctx.save();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = '#fff';
      ctx.shadowColor = '#061632';
      ctx.shadowBlur = 4 * dpr;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      for (var a = point.alt; a > 0; a -= 1) {
        var p = projectRaw(add(mul(base, cosd(a)), mul(F.U, sind(a))));
        if (p) ctx.lineTo(p[0], p[1]);
      }
      if (foot) ctx.lineTo(foot[0], foot[1]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = track.colour;
      ctx.beginPath(); ctx.arc(point.x, point.y, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      if (onScreen(foot)) {
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(foot[0], foot[1], 3, 0, Math.PI * 2); ctx.fill();
        ctx.font = '14px system-ui';
        ctx.textAlign = 'center';
        var tx = Math.max(32, Math.min(W - 32, foot[0]));
        var ty = Math.min(H - 12, foot[1] + 23);
        ctx.fillStyle = track.colour;
        ctx.font = '600 15px system-ui';
        ctx.strokeStyle = '#0a1427';
        ctx.lineWidth = 3;
        var reading = point.alt.toFixed(1) + '°';
        ctx.strokeText(reading, tx, ty);
        ctx.fillText(reading, tx, ty);
        labelBoxes.push([tx - 32, ty - 17, 64, 23]);
      }
      ctx.restore();
    }
    positionTip(track, point);
  }
  function positionTip(track, point) {
    var height = point ? point.alt.toFixed(1) + '° above the horizon' :
      (track.below ? 'Below the horizon' : 'Outside this view');
    if (!tipLayout || solarTip.hidden) {
      solarTip.style.setProperty('--track', track.colour);
      solarTip.querySelector('strong').textContent = track.name;
      solarTip.querySelector('.solar-noon').textContent = track.noon;
      solarTip.querySelector('p').textContent = track.summary;
      solarTip.querySelector('.solar-duration').textContent = track.duration;
      solarTip.hidden = false;
      tipLayout = { reading: solarTip.querySelector('.solar-height'),
        minTop: Math.max(90, 90 - canvas.getBoundingClientRect().top) };
    }
    if (tipLayout.reading.textContent !== height) {
      tipLayout.reading.textContent = height;
      tipLayout.h = 0;
    }
    if (!tipLayout.h) {
      tipLayout.w = solarTip.offsetWidth;
      tipLayout.h = solarTip.offsetHeight;
    }
    var w = tipLayout.w, h = tipLayout.h;
    var x = point ? point.x : W / 2, y = point ? point.y : H / 2;
    var left = x < W / 2 ? x + 24 : x - w - 24;
    var top = y - h / 2;
    var minTop = tipLayout.minTop;
    // On phones place the reading above the point, clear of the top controls.
    if (left < 10 || left + w > W - 10 || !point) {
      left = (W - w) / 2;
      var before = y - h - 24;
      var blocked = barBoxes.some(function (b) {
        return b[1] < H / 2 && b[0] < left + w && b[0] + b[2] > left && b[1] + b[3] > before;
      });
      if (!blocked && before >= minTop) {
        top = before;
      } else {
        left = x < W / 2 ? W - w - 10 : 10;
        top = y + 20;
      }
    }
    top = Math.max(minTop, Math.min(top, H - h - 12));
    solarTip.style.transform = 'translate(' + Math.round(left) + 'px,' + Math.round(top) + 'px)';
  }

  function skyline(a) {
    var r = a * D2R;
    var h = 7 + Math.sin(r * 3 + 1) * 5 + Math.sin(r * 11 + 2) * 3 + Math.sin(r * 29) * 1.5;
    return h * Math.min(1.4, P.k / 420);
  }
  // Seed once in azimuth space so a grove stays rooted when the camera moves.
  var trees = [];
  var fir = new Path2D('M-1 1V-4L-7 -3L-3 -9L-6 -8L-2 -14L-4 -13L0 -23L4 -13L2 -14L6 -8L3 -9L7 -3L1 -4V1Z');
  var broadleaf = new Path2D('M-1 1L-1 -6C-9 -5 -10 -12 -6 -14Q-6 -18 -3 -18C-2 -22 5 -21 5 -16C12 -14 8 -5 1 -6L1 1Z');
  (function () {
    var seed = 937;
    function random() { seed = seed * 16807 % 2147483647; return seed / 2147483647; }
    for (var a = 0; a < 360; a += 5 + 13 * random()) {
      var count = 3 + Math.floor(6 * random());
      for (var i = 0; i < count; i++) {
        trees.push({ az: a + i * 1.12 + random() * .8, size: .35 + random() * 1.05,
          shape: random() < .72 ? fir : broadleaf });
      }
    }
  })();
  function drawTrees(F, hz, hill, colour) {
    var scale = Math.min(2, P.k / 375) * hill;
    if (scale < .06) return;
    ctx.fillStyle = colour;
    trees.forEach(function (tree) {
      var p = projectRaw(horizonDir(F, tree.az));
      if (!onScreen(p, 90)) return;
      var n = skyward(hz, p), base = skyline(tree.az) * hill - 2;
      var size = tree.size * scale;
      ctx.save();
      ctx.translate(p[0] + n[0] * base, p[1] + n[1] * base);
      ctx.rotate(Math.atan2(n[0], -n[1]));
      ctx.scale(size, size);
      ctx.fill(tree.shape);
      ctx.restore();
    });
  }
  function drawCompass(F, hz) {
    if (travelling()) return;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '600 15px system-ui';
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#081229';
    var shown = 0;
    ['N', 'E', 'S', 'W'].forEach(function (name, i) {
      var p = projectRaw(horizonDir(F, i * 90));
      if (!onScreen(p)) return;
      var n = skyward(hz, p), x = p[0] - n[0] * 23, y = p[1] - n[1] * 23;
      if (x < 12 || x > W - 12 || y < 88 || y > H - 12 || !claim(x - 14, y - 12, 28, 24)) return;
      ctx.fillStyle = i ? '#e2edff' : '#ffb27c';
      ctx.strokeText(name, x, y); ctx.fillText(name, x, y);
      shown++;
    });
    if (exploring || !shown) {
      var heading = Math.round(rev(view.az)) % 360;
      var name = ['N','NE','E','SE','S','SW','W','NW'][Math.round(heading / 45) % 8];
      var y = narrow() ? 178 : 110;
      var text = name + '  ' + heading + '°';
      if (claim(W / 2 - 45, y - 12, 90, 24)) {
        ctx.fillStyle = '#f2f6ff';
        ctx.strokeText(text, W / 2, y); ctx.fillText(text, W / 2, y);
      }
    }
    ctx.restore();
  }

  // Original vector silhouettes in local horizon coordinates.
  var silhouettes = new Map();
  function paintShape(d, fill, edge, width) {
    if (!silhouettes.has(d)) silhouettes.set(d, new Path2D(d));
    var path = silhouettes.get(d);
    if (fill) { ctx.fillStyle = fill; ctx.fill(path); }
    if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = width || 1; ctx.stroke(path); }
  }
  function lamp(x, y, r, light) {
    var g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(255,219,140,' + light + ')');
    g.addColorStop(.3, 'rgba(255,157,62,' + light * .46 + ')');
    g.addColorStop(1, 'rgba(255,126,48,0)');
    ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  function observerSilhouette() {
    var ink = '#090e20', rim = '#a7bfd5';
    paintShape('M9 -19L8 -11L3 -1H9L14 -12L18 -1H23L18 -18Z', ink, '#536580');
    paintShape('M7 -17Q6 -26 12 -31L17 -32L21 -27L18 -16Z', '#25314b', rim);
    paintShape('M13 -28L19 -23L25 -31L27 -30L22 -20L18 -19L12 -23', '#344461', rim);
    paintShape('M16 -36L21 -38L24 -34L23 -31L18 -30Z', '#da9964');
    paintShape('M14 -32Q11 -41 18 -41Q21 -41 23 -38L24 -36L15 -31Z', '#b95435', '#ffd399', .8);
    paintShape('M25 -32L33 -36M36 -37L26 0M36 -37L48 0M36 -37V-3', null, rim, 1.7);
    paintShape('M28 -36L52 -53L57 -46L31 -31Z', '#a6c2da', ink);
    paintShape('M47 -50L52 -54L58 -46L53 -42Z', ink, rim);
  }
  function drawNightScene(F, hz, sea, t) {
    if (travelling() || chosenTheme !== 'dark' || view.homeAz == null) return;
    var scale = Math.min(1.35, Math.max(.78, W / 1050)) * Math.sqrt(zoom);
    var offset = Math.min(54, (view.cx - .21) * W / Math.max(1, P.k / zoom) * 47);
    var a = view.homeAz - offset;
    var p = projectRaw(horizonDir(F, a));
    if (!onScreen(p, 100)) return;
    var n = skyward(hz, p);
    var phase = reduceMotion.matches ? 0 : t * .001;
    ctx.save();
    ctx.translate(p[0], p[1]);
    ctx.rotate(Math.atan2(n[0], -n[1]));
    ctx.scale(scale, scale);
    ctx.lineJoin = ctx.lineCap = 'round';
    if (sea > .5) {
      ctx.translate(0, 9 + Math.sin(phase * 1.5) * 1.4);
      for (var i = 0; i < 11; i++) {
        ctx.fillStyle = 'rgba(255,181,102,' + (.5 - i * .042) + ')';
        ctx.fillRect(-32 + Math.sin(phase + i * 4) * 6, 15 + i * 3, 1.4 + 14 - i, 1.4);
      }
      ctx.rotate(.021 * Math.sin(phase));
      paintShape('M-66 -2Q1 2 68 -7L54 9Q24 16 -51 11Z', '#081121', '#95bbdb');
      paintShape('M-59 4Q9 10 62 0', null, '#c16b4b', 2);
      paintShape('M-47 -1V-21H-17L-9 -1ZM-35 -22V-51M-44 -41H-26M-35 -48L-62 -4', '#182a41', '#91adc7', 1.2);
      paintShape('M-43 -17H-34V-9H-43ZM-31 -17H-20L-18 -9H-31ZM-36 -51L-20 -48L-36 -44Z', '#ffc884');
      paintShape('M-52 -22H-13M-64 12Q-26 16 5 13M13 14L64 11', null, '#9bbdd6', 1.6);
      lamp(-31,-13,27,.5);
      ctx.translate(0,-4);
    } else {
      ctx.translate(0, -skyline(a) / scale);
      paintShape('M-90 13Q-9 -14 86 9L84 23H-91Z', '#060914');
      lamp(-18,-11,76,.65);
      paintShape('M-68 1L-45 -35L-20 -37L4 0Z', '#9e4d2c', '#ffbc6c');
      paintShape('M-44 0L-20 -37L4 0Z', '#ffad4c', '#ffe2a1');
      paintShape('M-33 0L-20 -32L-12 0Z', '#63321f');
      paintShape('M-79 1L-45 -35L-20 -37L8 0M-45 -35L-55 1', null, '#ffc47e', .9);
      paintShape('M-4 -1V-19H2V-15M-2 -5H6L5 -13H-1Z', '#ffe594', '#171a2a', 1.4);
      lamp(2,-9,26,.84 + .06 * Math.sin(phase * 5));
    }
    observerSilhouette();
    ctx.restore();
    labelBoxes.push([p[0] - 82 * scale, p[1] - 80 * scale, 164 * scale, 105 * scale]);
  }

  function drawGround(F, hz, gy, sunAlt, twilight, sunP, moonP, moonAlt, t) {
    // The opposite view from India faces the Pacific.
    var pacific = origin.lat >= 6 && origin.lat <= 37 && origin.lon >= 68 && origin.lon <= 98;
    var sea = pacific ? clamp01((theta - 60) / 60) : 0;
    var day = clamp01((sunAlt + 8) / 14);
    var top = mixC(mixC([5, 6, 11], [34, 38, 58], day), mixC([6, 14, 30], [30, 74, 116], day), sea);
    var bot = mixC(mixC([1, 1, 3], [18, 20, 32], day), mixC([3, 8, 18], [14, 40, 70], day), sea);
    var gTop = Math.max(0, Math.min(gy, H) - 30);
    var gg = ctx.createLinearGradient(0, gTop, 0, H);
    gg.addColorStop(0, rgb(top)); gg.addColorStop(1, rgb(bot));
    ctx.fillStyle = gg;

    // Everything on the ground side of the horizon
    ctx.beginPath();
    if (hz.circle) {
      ctx.rect(-20, -20, W + 40, H + 40);
      ctx.moveTo(hz.x + hz.r, hz.y);
      ctx.arc(hz.x, hz.y, hz.r, 0, 6.2832, true);
      ctx.fill('evenodd');
    } else {
      var L = 1e5, gx = -hz.nx, gyy = -hz.ny;
      ctx.moveTo(hz.x - hz.tx * L, hz.y - hz.ty * L);
      ctx.lineTo(hz.x + hz.tx * L, hz.y + hz.ty * L);
      ctx.lineTo(hz.x + hz.tx * L + gx * L, hz.y + hz.ty * L + gyy * L);
      ctx.lineTo(hz.x - hz.tx * L + gx * L, hz.y - hz.ty * L + gyy * L);
      ctx.closePath(); ctx.fill();
    }

    // A low skyline of hills sitting on the horizon, carried along as the view turns
    var hill = 1 - sea;
    var runs = [], run = [];
    for (var a = view.az - 180; a <= view.az + 180; a += 0.75) {
      var p = projectRaw(horizonDir(F, a));
      if (p && p[0] > -80 && p[0] < W + 80 && p[1] > -80 && p[1] < H + 80) run.push([p[0], p[1], a]);
      else if (run.length) { runs.push(run); run = []; }
    }
    if (run.length) runs.push(run);
    runs.forEach(function (pts) {
      if (pts.length < 2) return;
      var tops = pts.map(function (pt) {
        var n = skyward(hz, pt), h = skyline(pt[2]) * hill;
        return [pt[0] + n[0] * h, pt[1] + n[1] * h];
      });
      if (hill > 0.02) {
        ctx.beginPath();
        tops.forEach(function (q, i) { if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); });
        for (var i = pts.length - 1; i >= 0; i--) {
          var n2 = skyward(hz, pts[i]);
          ctx.lineTo(pts[i][0] - n2[0] * 2, pts[i][1] - n2[1] * 2);   // overlap the ground edge slightly
        }
        ctx.closePath(); ctx.fill();
      }
      if (twilight > 0.05) {
        ctx.strokeStyle = 'rgba(255,190,140,' + 0.35 * twilight + ')';
        ctx.lineWidth = 1; ctx.beginPath();
        tops.forEach(function (q, i) { if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); });
        ctx.stroke();
      }
    });

    drawTrees(F, hz, hill, rgb(top));

    // Glitter on the ocean below the Sun or the Moon
    if (sea > 0.2) {
      var src = sunP && sunAlt > 0 ? { p: sunP, c: '255,226,180', a: 0.55 }
        : (moonP && moonAlt > 0 ? { p: moonP, c: '220,228,255', a: 0.35 * eph.moonLit } : null);
      if (src && src.p[0] > 0 && src.p[0] < W) {
        var base = Math.min(H, horizonYAt(hz, src.p[0])) + 4, depth = H - base;
        for (var i = 0; i < 26; i++) {
          var y = base + Math.pow(i / 26, 1.6) * depth;
          var w = 6 + (i / 26) * 70 * (0.6 + 0.4 * Math.sin(i * 7.3));
          ctx.fillStyle = 'rgba(' + src.c + ',' + (src.a * sea * (1 - i / 30)) + ')';
          ctx.fillRect(src.p[0] - w / 2 + Math.sin(i * 3.1) * 8, y, w, 1.3);
        }
      }
    }
    drawNightScene(F, hz, sea, t);
  }

  // ---------------------------------------------------------------
  // Live caption
  // ---------------------------------------------------------------
  function fmtTime(ms, offsetHours) {
    var d = new Date(ms + offsetHours * 3600000);
    var h = d.getUTCHours(), m = d.getUTCMinutes();
    var ap = h >= 12 ? 'pm' : 'am'; h = h % 12 || 12;
    return h + ':' + (m < 10 ? '0' : '') + m + ' ' + ap;
  }
  // Sunrise before now and sunset after it at a place (the Sun's upper edge on the horizon),
  // found by stepping the Sun's altitude ten minutes at a time and then narrowing down
  function sunTimes(lat, lon, t) {
    var alt = window.DayNight && window.DayNight.sunAltitude;
    if (!alt) return null;
    function up(ms) { return alt(lat, lon, ms) > -0.833; }
    function edge(a, b) {
      for (var k = 0; k < 12; k++) { var mid = (a + b) / 2; if (up(mid) === up(a)) a = mid; else b = mid; }
      return (a + b) / 2;
    }
    var step = 600000, rise = null, set = null, s;
    for (s = t; s > t - 86400000; s -= step) if (!up(s - step)) { rise = edge(s - step, s); break; }
    for (s = t; s < t + 86400000; s += step) if (!up(s + step)) { set = edge(s, s + step); break; }
    return { rise: rise, set: set };
  }
  function fmtLeft(ms) {
    var min = Math.max(0, Math.round(ms / 60000)), h = Math.floor(min / 60), m = min % 60;
    return (h ? h + ' h ' : '') + m + ' min';
  }
  // Sunrise, sunset and daylight left for the place in view. Shown in a box beside the Sun,
  // or as a caption line on phones, where the Sun sits behind the caption.
  function updateSunInfo(isDay, ll, t) {
    var st = isDay && !travelling() ? sunTimes(ll.lat, ll.lon, t) : null;
    sunInfo = st && st.set ? st : null;
    if (!sunInfo) { if (sunLine) sunLine.hidden = true; placeSunBox(null); return; }
    var clock = observerClock(t);
    function fmt(ms) { return fmtTime(ms, observerClock(ms).hours); }
    var zone = origin.mumbai ? 'Mumbai, IST' : clock.label.trim() || 'Your local time';
    if (previewTime !== null) {
      sunInfo = null;
      placeSunBox(null);
      if (sunLine) {
        sunLine.hidden = false;
        sunLine.lastChild.textContent = (st.rise ? 'Sunrise ' + fmt(st.rise) + ' · ' : '') + 'Sunset ' + fmt(st.set);
      }
      return;
    }
    var left = fmtLeft(sunInfo.set - t);
    if (sunBox) {
      sunBoxSize = null;
      sunBox.querySelector('.sun-box-left').textContent = left;
      sunBox.querySelector('.sun-rise').textContent = sunInfo.rise ? fmt(sunInfo.rise) : '—';
      sunBox.querySelector('.sun-set').textContent = fmt(sunInfo.set);
      sunBox.querySelector('.sun-box-zone').textContent = zone;
      var day = sunInfo.rise ? clamp01((t - sunInfo.rise) / (sunInfo.set - sunInfo.rise)) : 0.5;
      sunBox.querySelector('.sun-box-bar span').style.setProperty('--day', (day * 100).toFixed(1) + '%');
      sunBox.setAttribute('aria-label', 'Daylight: ' + left + ' left. Sunrise ' + (sunInfo.rise ? fmt(sunInfo.rise) : 'unknown') + ', sunset ' + fmt(sunInfo.set) + ' (' + zone + ').');
    }
    if (!running) draw(performance.now());   // place the box now rather than on the next frame
    if (sunLine) {
      sunLine.hidden = useSunBox();
      sunLine.lastChild.textContent = (sunInfo.rise ? 'Sunrise ' + fmt(sunInfo.rise) + ', sunset ' : 'Sunset ') + fmt(sunInfo.set) +
        clock.label + '. ' + left + ' of daylight left.';
    }
  }
  function useSunBox() { return !!sunBox && !narrow() && !exploring; }

  // Put the box beside the Sun: to the right, left, below or above it, wherever it stays on screen
  // and clear of the intro text and the buttons. Hidden if there is no such place.
  var sunBoxAt = null, sunBoxSize = null;
  function placeSunBox(sunP, sr) {
    if (!sunBox) return;
    var spot = null;
    if (sunP && sunInfo && useSunBox() && !highlight()) {
      if (sunBox.hidden) { sunBox.hidden = false; sunBoxSize = null; }
      if (!sunBoxSize) sunBoxSize = [sunBox.offsetWidth, sunBox.offsetHeight];   // measured once, not every frame
      var w = sunBoxSize[0], h = sunBoxSize[1], d = sr * 1.6 + 16, m = 12;
      var tries = [[sunP[0] + d, sunP[1] - h / 2], [sunP[0] - d - w, sunP[1] - h / 2], [sunP[0] - w / 2, sunP[1] + d], [sunP[0] - w / 2, sunP[1] - d - h]];
      for (var i = 0; i < tries.length && !spot; i++) {
        var x = tries[i][0], y = tries[i][1];
        if (x < m || y < m || x + w > W - m || y + h > H - m) continue;
        var clear = true;
        for (var j = 0; j < labelBoxes.length && clear; j++) {
          var b = labelBoxes[j];
          if (x < b[0] + b[2] && x + w > b[0] && y < b[1] + b[3] && y + h > b[1]) clear = false;
        }
        if (clear) spot = [x, y, w, h];
      }
    }
    if (!spot) {
      sunBox.classList.remove('show');
      if (!sunInfo || !useSunBox()) sunBox.hidden = true;
      sunBoxAt = null;
      return;
    }
    labelBoxes.push(spot);           // canvas labels keep clear of it
    if (!sunBoxAt || Math.abs(sunBoxAt[0] - spot[0]) > 0.5 || Math.abs(sunBoxAt[1] - spot[1]) > 0.5) {
      sunBox.style.transform = 'translate(' + Math.round(spot[0]) + 'px, ' + Math.round(spot[1]) + 'px)';
      sunBoxAt = spot;
    }
    sunBox.classList.add('show');
  }
  function listJoin(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }
  function updateCaption() {
    if (!liveText) return;
    if (travelling()) { updatePaths(false); liveText.textContent = tween.label || 'Travelling to the other side of Earth…'; sunInfo = null; if (sunLine) sunLine.hidden = true; placeSunBox(null); return; }
    var t = skyTime(), gmst = currentGmst(), F = frameAt(theta, gmst);
    var isDay = chosenTheme === 'light';
    var up = [];
    if (altOf(moonFor(F), F) > 0) up.push('the Moon');
    eph.planets.forEach(function (p) { if (dot(p.v, F.U) > 0.05 && (isDay ? p.mag < -3.5 : p.mag < 1.8)) up.push(p.name); });
    var also = up.length ? ' Also up: ' + listJoin(up) + '.' : '';
    var ll = observerLatLon(F, gmst);
    var clock = observerClock(t);
    var where = Math.abs(ll.lat).toFixed(0) + '° ' + (ll.lat >= 0 ? 'N' : 'S') + ', ' + Math.abs(ll.lon).toFixed(0) + '° ' + (ll.lon >= 0 ? 'E' : 'W');
    updatePaths(isDay, ll, t, F);
    updateSunInfo(isDay && altOf(eph.sun, F) > -.833, ll, t);
    if (artBtn) artBtn.hidden = isDay;
    if (previewTime !== null) {
      liveText.textContent = 'Solar noon preview · ' + (origin.mumbai ? 'Mumbai' : where) + ' · ' +
        fmtTime(t, clock.hours) + clock.label + (altOf(eph.sun, F) < 0 ? ' · Sun below the horizon all day' : '');
    } else if (theta < 90) {
      liveText.textContent = origin.mumbai
        ? 'Live: the sky over Mumbai right now, ' + fmtTime(t, 5.5) + ' IST.' + also
        : 'Live: the sky above you right now (' + where + '), ' + fmtTime(t, clock.hours) + clock.label + '.' + also;
    } else {
      liveText.textContent = 'Live: ' + (isDay ? 'daytime' : 'night') + ' right now on the opposite side of Earth, ' + where +
        (origin.mumbai ? ' in the South Pacific' : '') + ' (local solar time ' + fmtTime(t, ll.lon / 15) + ').' + also;
    }
  }

  // ---------------------------------------------------------------
  // Animation
  // ---------------------------------------------------------------
  var running = false, visible = true, raf = 0, lastDraw = 0, lastCheck = 0;
  function ease(k) { return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; }
  function angLerp(a, b, t) { var d = ((b - a + 540) % 360) - 180; return a + d * t; }

  function frame(t) {
    steer(t);
    if (zoomMove) {
      var progress = clamp01((t - zoomMove.start) / 320);
      zoom = lerp(zoomMove.from, zoomMove.to, 1 - Math.pow(1 - progress, 3));
      if (progress === 1) zoomMove = null;
    }
    if (tween) {
      var k = clamp01((t - tween.t0) / tween.dur), e = ease(k);
      theta = lerp(tween.from, tween.to, e);
      tween.e = e;
      view = {
        homeAz: tween.v1.homeAz,
        az: angLerp(tween.v0.az, tween.v1.az, e), alt: lerp(tween.v0.alt, tween.v1.alt, e),
        cx: lerp(tween.v0.cx, tween.v1.cx, e), cy: lerp(tween.v0.cy, tween.v1.cy, e),
        kW: lerp(tween.v0.kW, tween.v1.kW, e), kH: lerp(tween.v0.kH, tween.v1.kH, e)
      };
      if (k >= 1) { theta = tween.to; tween = null; updateCaption(); }
    }
    // ~30 fps when idle is plenty for twinkling and a slowly turning sky
    if (tween || zoomMove || t - lastDraw > 32) { draw(t); lastDraw = t; }
    // Once a minute: follow sunrise and sunset, re-aim, refresh the caption
    if (!tween && t - lastCheck > 60000) { lastCheck = t; recheck(); }
    if (running) raf = requestAnimationFrame(frame);
  }
  function update() {
    var should = visible && !document.hidden;
    if (should && !running) { running = true; lastCheck = performance.now(); recheck(); raf = requestAnimationFrame(frame); }
    else if (!should && running) { stopStick(); running = false; cancelAnimationFrame(raf); clearMeteors(); }
  }

  function goTo(targetTheta, animate) {
    var v1 = viewFor(targetTheta);
    if (!animate || reduceMotion.matches || !running) {
      tween = null; theta = targetTheta; view = v1; draw(performance.now()); updateCaption(); return;
    }
    if (tween && tween.hop) { flyFrom(currentFrame(currentGmst()), targetTheta, v1, tween.label); return; }
    tween = { from: theta, to: targetTheta, v0: view, v1: v1, t0: performance.now(), dur: targetTheta === theta ? 2000 : 4200 };
    updateCaption();
  }
  function recheck() {
    refreshEphemeris(true);
    var previous = previewTime;
    var target = thetaFor(chosenTheme);
    if (previous !== previewTime) { goTo(target, true); return; }
    // Only sunrise or sunset changes the scene; otherwise the view stays where it is
    if (target !== theta && Date.now() >= manualUntil) { goTo(target, true); return; }
    updateCaption();
  }

  function currentTheme() {
    var d = document.documentElement.dataset.theme;
    if (d) return d;
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  // ---------------------------------------------------------------
  // Exploring: drag to look around, click or tap an object to identify it
  // ---------------------------------------------------------------
  var manualUntil = 0;
  var exploring = false;
  var exploreBtn = document.getElementById('sky-explore');
  var hero = canvas.closest('.hero');
  var card = document.getElementById('sky-card');
  var resetBtn = document.getElementById('sky-reset');

  // Wikipedia articles, checked against the Wikipedia API when the site was built
  var WIKI = {
    'The Sun': 'Sun', 'The Moon': 'Moon', 'Mercury': 'Mercury (planet)', 'Venus': 'Venus', 'Mars': 'Mars',
    'Jupiter': 'Jupiter', 'Saturn': 'Saturn', 'Centre of the Milky Way': 'Galactic Center'
  };
  function wikiUrl(title) { return title ? 'https://en.wikipedia.org/wiki/' + encodeURIComponent(title.replace(/ /g, '_')) : ''; }

  function describeConstellation(c) {
    var brightest = null;
    CAT.stars.forEach(function (st) { if (st.con === c.name && (!brightest || st.mag < brightest.mag)) brightest = st; });
    var rows = [];
    if (brightest) rows.push(['Brightest star', (brightest.name || brightest.desig) + ' (magnitude ' + brightest.mag.toFixed(1) + ')']);
    return { title: c.name, kind: c.english && c.english !== c.name ? 'Constellation: the ' + c.english : 'Constellation',
      rows: rows, wiki: c.wiki };
  }

  function describeStar(st) {
    var facts = STAR_FACTS[st.name];
    var colour = st.bv < 0 ? 'A hot blue-white star' : st.bv < 0.3 ? 'A white star' : st.bv < 0.6 ? 'A yellow-white star'
      : st.bv < 0.9 ? 'A yellow, Sun-like star' : st.bv < 1.4 ? 'A cool orange star' : 'A cool red star';
    var rows = [];
    if (st.desig) rows.push(['Designation', st.desig]);
    if (st.con) rows.push(['Constellation', st.con]);
    rows.push(['Brightness', 'magnitude ' + st.mag.toFixed(1)]);
    if (facts) rows.push(['Distance', facts[1]]);
    return { title: st.name || st.desig || 'Star', kind: facts ? facts[0] : colour, rows: rows, wiki: st.wiki };
  }
  function candidates(F) {
    var list = [];
    function push(v, info, pr) { if (dot(v, F.U) < 0) return; var p = project(v); if (onScreen(p)) list.push({ p: p, info: info, pr: pr }); }
    var sunAlt = altOf(eph.sun, F);
    push(eph.sun, function () { return { title: 'The Sun', kind: 'Our star', rows: [['Distance', (eph.sunDist * 8.317).toFixed(1) + ' light-minutes']], wiki: WIKI['The Sun'] }; }, 3);
    var mv = moonFor(F);
    push(mv, function () {
      return { title: 'The Moon', kind: Math.round(eph.moonLit * 100) + '% lit right now',
        rows: [['Distance', Math.round(eph.moonDist * 6371).toLocaleString('en-US') + ' km'], ['Light takes', (eph.moonDist * 6371 / 299792).toFixed(2) + ' seconds']], wiki: WIKI['The Moon'] };
    }, 3);
    eph.planets.forEach(function (pl) {
      push(pl.v, function () {
        return { title: pl.name, kind: 'A planet', rows: [['Distance now', (pl.dist * 149.6).toFixed(0) + ' million km'], ['Light takes', (pl.dist * 8.317).toFixed(1) + ' minutes'], ['Brightness', 'magnitude ' + pl.mag.toFixed(1)]], wiki: WIKI[pl.name] };
      }, 2);
    });
    NOTES.forEach(function (n) { push(n.v, function () { return { title: n.text, kind: n.kind, rows: [['Distance', n.dist]], wiki: WIKI[n.text] || n.text }; }, 1.5); });
    if (CAT && sunAlt < 0) CAT.stars.forEach(function (st) { if (st.mag < 4.2) push(st.v, function () { return describeStar(st); }, 1 - st.mag * 0.1); });
    // Constellations, by their names in the sky (stars and planets near a name still win)
    if (CAT && sunAlt < 0) CAT.allCons.forEach(function (c) { push(c.v, function () { return describeConstellation(c); }, 0.2); });
    return list;
  }
  function pick(x, y) {
    var F = currentFrame(currentGmst());
    setupProjection(F);
    var best = null, bestD = 22 * 22;
    candidates(F).forEach(function (c) {
      var dx = c.p[0] - x, dy = c.p[1] - y, d = dx * dx + dy * dy - c.pr * 60;
      if (d < bestD) { bestD = d; best = c; }
    });
    return best;
  }
  function showCard(hit) {
    if (!card) return;
    var info = hit.info();
    card.querySelector('.sky-card-title').textContent = info.title;
    card.querySelector('.sky-card-kind').textContent = info.kind || '';
    var dl = card.querySelector('dl');
    dl.innerHTML = '';
    info.rows.forEach(function (r) {
      var row = document.createElement('div');
      var dt = document.createElement('dt'); dt.textContent = r[0];
      var dd = document.createElement('dd'); dd.textContent = r[1];
      row.appendChild(dt); row.appendChild(dd); dl.appendChild(row);
    });
    // "Read more on Wikipedia"
    var wiki = card.querySelector('.sky-card-wiki');
    if (!wiki) {
      wiki = document.createElement('a');
      wiki.className = 'sky-card-wiki'; wiki.target = '_blank'; wiki.rel = 'noopener';
      wiki.innerHTML = 'Read more on Wikipedia <svg class="icon" aria-hidden="true"><use href="#i-arrow"/></svg>';
      card.appendChild(wiki);
    }
    wiki.hidden = !info.wiki;
    if (info.wiki) { wiki.href = wikiUrl(info.wiki); wiki.setAttribute('aria-label', 'Read about ' + info.title + ' on Wikipedia (opens in a new tab)'); }
    card.hidden = false;
    var cw = card.offsetWidth;
    var x = hit.p[0] + 18;
    if (x + cw > W - 12) x = hit.p[0] - 18 - cw;
    card.style.left = Math.max(12, x) + 'px';
    var top = 88;
    if (stick && stick.offsetWidth) {
      var control = stick.getBoundingClientRect();
      var offset = control.top - canvas.getBoundingClientRect().top;
      if (offset < H / 2) top = offset + control.height + 8;
      card.style.maxHeight = Math.max(110, H - top - 20) + 'px';
    } else card.style.maxHeight = '';
    var ch = card.offsetHeight, y = hit.p[1] - ch / 2;
    card.style.top = Math.max(top, Math.min(H - ch - 16, y)) + 'px';
    card.classList.add('show');
  }
  function hideCard() { if (card && !card.hidden) { card.classList.remove('show'); card.hidden = true; } }
  if (card) {
    card.querySelector('.sky-card-close').addEventListener('click', hideCard);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') hideCard(); });
  }

  // Direction and speed come from distance from the centre. Reuse the sky's
  // frame clock so a held stick never creates a second rendering loop.
  var stick = document.querySelector('.sky-stick');
  var steering = null;
  function stopStick() {
    if (!steering) return;
    steering = null;
    stick.classList.remove('moving');
    stick.querySelector('.stick-thumb').style.transform = '';
  }
  function panBy(x, y) {
    if (!exploring) setExploring(true);
    if (tween) {
      theta = tween.to;
      tween = null;
      if (chosenTheme !== 'light') view = exploreFrame();
      updateCaption();
    }
    hideCard();
    view.az = rev(view.az + x);
    view.alt = Math.max(0, Math.min(55, view.alt - y));
    manualUntil = Date.now() + 120000;
    if (resetBtn && resetBtn.hidden) { resetBtn.hidden = false; resize(); }
  }
  function steer(t) {
    if (!steering) return;
    var dt = Math.max(0, Math.min(50, t - steering.time)) / 1000;
    steering.time = t;
    if (steering.x || steering.y) panBy(steering.x * dt * 62, steering.y * dt * 40);
  }
  if (stick) {
    function aim(e) {
      if (!steering || e.pointerId !== steering.id) return;
      var box = stick.getBoundingClientRect();
      var dx = e.clientX - box.left - box.width / 2;
      var dy = e.clientY - box.top - box.height / 2;
      var length = Math.hypot(dx, dy);
      var scale = clamp01((length - 4) / 22) / Math.max(1, length);
      steering.x = dx * scale;
      steering.y = dy * scale;
      stick.querySelector('.stick-thumb').style.transform =
        'translate(' + steering.x * 19 + 'px,' + steering.y * 19 + 'px)';
    }
    stick.addEventListener('pointerdown', function (e) {
      if (e.button !== 0 || steering || drag || travelling()) return;
      stick.setPointerCapture(e.pointerId);
      if (!exploring) setExploring(true);
      steering = { id: e.pointerId, time: performance.now(), x: 0, y: 0 };
      stick.classList.add('moving');
      aim(e);
      if (steering.x || steering.y) panBy(steering.x * 2, steering.y * 1.5);
    });
    stick.addEventListener('pointermove', aim);
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (event) {
      stick.addEventListener(event, function (e) {
        if (steering && e.pointerId === steering.id) stopStick();
      });
    });
    window.addEventListener('blur', stopStick);
    stick.addEventListener('keydown', function (e) {
      var step = {ArrowLeft: [-5,0], ArrowRight: [5,0], ArrowUp: [0,-4], ArrowDown: [0,4]}[e.key];
      if (!step || travelling()) return;
      e.preventDefault();
      panBy(step[0], step[1]);
    });
    stick.addEventListener('click', function (e) {
      if (e.detail === 0) setExploring(!exploring);
    });
  }

  var drag = null;
  function canvasXY(e) { var r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
  canvas.addEventListener('pointerdown', function (e) {
    if (!exploring || steering || drag) return;
    drag = { x: e.clientX, y: e.clientY, az: view.az, alt: view.alt, moved: false, touch: e.pointerType !== 'mouse', id: e.pointerId };
  });
  window.addEventListener('pointermove', function (e) {
    if (!drag) {
      if (exploring && e.target === canvas && e.pointerType === 'mouse') { var q = canvasXY(e); canvas.style.cursor = preview || pick(q[0], q[1]) ? 'pointer' : 'grab'; }
      return;
    }
    if (e.pointerId !== drag.id) return;
    var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved && Math.abs(dx) + Math.abs(dy) < 6) return;
    if (!drag.moved && drag.touch && Math.abs(dy) > Math.abs(dx)) { drag = null; return; }   // let vertical swipes scroll the page
    if (!drag.moved) { drag.moved = true; hideCard(); canvas.style.cursor = 'grabbing'; try { canvas.setPointerCapture(drag.id); } catch (err) {} }
    var k = P.k;
    view.az = rev(drag.az - dx / k * R2D);
    if (!drag.touch) view.alt = Math.max(0, Math.min(55, drag.alt + dy / k * R2D));
    tween = null;
    manualUntil = Date.now() + 120000;
    if (resetBtn) resetBtn.hidden = false;
  });
  window.addEventListener('pointercancel', function (e) {
    if (drag && drag.id === e.pointerId) { drag = null; canvas.style.cursor = exploring ? 'grab' : ''; }
  });
  window.addEventListener('pointerup', function (e) {
    if (!drag || drag.id !== e.pointerId) return;
    var wasDrag = drag.moved; drag = null;
    canvas.style.cursor = '';
    if (wasDrag) return;
    if (e.target !== canvas) return;
    var q = canvasXY(e), hit = pick(q[0], q[1]);
    if (hit) {
      selectPath(null);
      showCard(hit);
      canvas.dispatchEvent(new Event('sky-object-activate', { bubbles: true }));
    } else {
      hideCard();
      var path = pathAt(e);
      selectPath(path, q);
    }
  });
  var zoomIn = document.getElementById('sky-in'), zoomOut = document.getElementById('sky-out');
  function setZoom(level) {
    zoomLevel = Math.max(-2, Math.min(4, level));
    zoomIn.disabled = zoomLevel === 4;
    zoomOut.disabled = zoomLevel === -2;
    var target = Math.pow(1.25, zoomLevel);
    if (reduceMotion.matches || !running) {
      zoomMove = null;
      zoom = target;
    } else {
      zoomMove = { from: zoom, to: target, start: performance.now() };
    }
  }
  function changeZoom(step) {
    if (travelling()) return;
    if (!exploring) setExploring(true);
    hideCard();
    setZoom(zoomLevel + step);
    resetBtn.hidden = false;
  }
  zoomIn.addEventListener('click', function () { changeZoom(1); });
  zoomOut.addEventListener('click', function () { changeZoom(-1); });

  if (resetBtn) resetBtn.addEventListener('click', function () {
    stopStick();
    setZoom(0);
    selectPath(null);
    manualUntil = 0; resetBtn.hidden = true; hideCard();
    var v = viewFor(theta);
    if (exploring) { var f = exploreFrame(); f.az = v.az; f.homeAz = v.homeAz; f.alt = Math.min(v.alt, 45); tweenView(f, 650); } else goTo(theta, true);
  });

  // The sky only responds to dragging and clicking after "Explore the sky"
  // While exploring, centre the view and narrow it a little so the horizon curves evenly
  function exploreFrame() {
    if (chosenTheme === 'light') return viewFor(theta);
    return nightView(view.az, view.homeAz, Math.min(view.alt, 40));
  }
  function tweenView(v1, dur) {
    if (reduceMotion.matches || !running) { view = v1; draw(performance.now()); return; }
    tween = { from: theta, to: theta, v0: view, v1: v1, t0: performance.now(), dur: dur };
  }
  function showSky() {
    if (hero.getBoundingClientRect().top < -10) {
      hero.scrollIntoView({ block: 'start', behavior: reduceMotion.matches ? 'instant' : 'smooth' });
    }
  }
  function setExploring(on) {
    stopStick();
    drag = null;
    exploring = on;
    if (hero) {
      hero.classList.toggle('exploring', on);
      hero.querySelector('.hero-inner').inert = on;
      resize();
      if (chosenTheme === 'light') showSky();
    }
    if (on) {
      tweenView(exploreFrame(), 650);
      updateCaption();
    }
    canvas.style.cursor = on ? 'grab' : '';
    if (exploreBtn) {
      exploreBtn.setAttribute('aria-pressed', String(on));
      exploreBtn.querySelector('use').setAttribute('href', on ? '#i-close' : '#i-compass');
      exploreBtn.title = on ? 'Done exploring' : 'Explore the sky';
      exploreBtn.querySelector('span').textContent = on ? 'Done exploring' : 'Explore the sky';
    }
    if (!on) {
      setZoom(0);
      selectPath(null);
      hideCard();
      if (resetBtn) resetBtn.hidden = true;
      manualUntil = 0; goTo(theta, true);
    }
  }
  if (exploreBtn) exploreBtn.addEventListener('click', function () { setExploring(!exploring); });


  // Change the home location and fly there from wherever the view is now
  function flyTo(o, label) {
    stopStick();
    refreshEphemeris();
    var from = currentFrame(currentGmst());
    origin = o;
    pinned = focused = preview = null;
    solarTip.hidden = true;
    pathKey = '';
    setZoom(0);
    manualUntil = 0; if (resetBtn) resetBtn.hidden = true; hideCard();
    var target = thetaFor(chosenTheme), v1 = viewFor(target);
    flyFrom(from, target, v1, label);
  }
  function flyFrom(A, target, v1, label) {
    if (reduceMotion.matches || !running) {
      tween = null; theta = target; view = v1; draw(performance.now()); updateCaption(); return;
    }
    // Longer trips take longer: the full way round the globe takes as long as a theme switch
    var ang = Math.acos(Math.max(-1, Math.min(1, dot(A.U, frameAt(target, currentGmst()).U))));
    theta = target;
    tween = { from: target, to: target, v0: view, v1: v1, t0: performance.now(), dur: 1600 + 2600 * ang / Math.PI, hop: A, e: 0, label: label };
    updateCaption();
  }

  window.Sky = {
    lookIn: function () {
      if (!running || reduceMotion.matches || exploring || tween) return;
      var target = view;
      view = Object.assign({}, target, { az: target.az - 25 });
      tweenView(target, 1600);
      draw(performance.now());
    },
    set: function (theme, animate) {
      stopStick();
      var previous = previewTime, from = currentFrame(currentGmst());
      chosenTheme = theme;
      var target = thetaFor(theme);
      if (animate && previous !== previewTime && target === theta) {
        flyFrom(from, target, viewFor(target), theme === 'light' ? 'Moving to local solar noon…' : 'Returning to the live sky…');
      } else goTo(target, animate);
    },
    useLocation: function (lat, lon) { flyTo({ lat: lat, lon: lon, mumbai: false }, 'Travelling to the sky above you…'); },
    useMumbai: function () { window.DayNight.follow(MUMBAI.lat, MUMBAI.lon); flyTo(MUMBAI, 'Travelling back to Mumbai…'); }
  };

  var textBoxes = [], barBoxes = [];
  function resize() {
    tipLayout = null;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = canvas.clientWidth; H = canvas.clientHeight;
    if (canvas.width !== Math.round(W * dpr)) canvas.width = Math.round(W * dpr);
    if (canvas.height !== Math.round(H * dpr)) canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // Labels must not sit under the intro text or the caption
    var cr = canvas.getBoundingClientRect();
    function boxes(sel) {
      return Array.prototype.map.call(document.querySelectorAll(sel), function (el) {
        var r = el.getBoundingClientRect();
        return [r.left - cr.left - 10, r.top - cr.top - 10, r.width + 20, r.height + 20];
      });
    }
    textBoxes = boxes('.hero-text');
    barBoxes = boxes('.sky-actions, .sky-zoom, .sky-caption, .sky-stick').filter(function (r) { return r[2] > 20; });
  }

  resize();
  refreshEphemeris(true);
  chosenTheme = currentTheme();
  theta = thetaFor(chosenTheme);
  view = viewFor(theta);
  draw(0);
  updateCaption();
  update();
  loadCatalogue();
  setArt(artOn, false);                    // on unless this visitor hid it before

  if ('ResizeObserver' in window) {
    var measure = new ResizeObserver(resize);
    measure.observe(canvas);
    measure.observe(document.querySelector(".sky-actions"));
    measure.observe(document.querySelector(".sky-caption"));
  }
  var rt;
  window.addEventListener('resize', function () {
    stopStick();
    clearTimeout(rt);
    rt = setTimeout(function () {
      resize();
      if (!tween && !exploring) view = viewFor(theta);
      if (exploring && !tween && chosenTheme === 'dark') {
        var framing = nightView(view.az, view.homeAz, narrow() ? 16 : 38);
        if (manualUntil) framing.alt = view.alt;
        view = framing;
      }
      if (exploring && chosenTheme === 'light') view.kW = Math.min(.52, .42 * H / W);
      draw(performance.now());
    }, 150);
  });
  document.addEventListener('visibilitychange', function () { update(); if (!document.hidden) recheck(); });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (en) { visible = en[0].isIntersecting; update(); }).observe(canvas);
  }
  var mq = window.matchMedia('(prefers-color-scheme: dark)');
  if (mq.addEventListener) mq.addEventListener('change', function () {
    if (!document.documentElement.dataset.theme) window.Sky.set(currentTheme(), true);
  });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { draw(performance.now()); });
})();
