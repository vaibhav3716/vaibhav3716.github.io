/* ------------------------------------------------------------------
   Live hero sky.

   The sky is computed in real time from the visitor's clock:
   - stars, constellation lines and the Milky Way from the HYG-based
     d3-celestial catalogue (assets/data/sky-data.json),
   - the Sun, Moon and planets from orbital elements (Paul Schlyter's
     method, accurate to a fraction of a degree), with the Moon's
     phase and parallax,
   - Earth's rotation from sidereal time, so the sky keeps turning.

   It is always the sky at this moment. If it is night at home and the day theme is on (or the
   other way round) the observer moves to the opposite side of the Earth, where it is day.
   Explore can change latitude independently.
   All positions are for the equinox of date.
------------------------------------------------------------------- */
(function () {
  'use strict';

  var canvas = document.querySelector('.sky');
  if (!canvas || !canvas.getContext) return;
  var ctx = canvas.getContext('2d');
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  var liveText = document.getElementById('sky-live');

  var sunBox = document.getElementById('sun-box');


  var D2R = Math.PI / 180, R2D = 180 / Math.PI;
  var MUMBAI = { lat: 19.076, lon: 72.878, mumbai: true };
  var origin = MUMBAI;             // Mumbai, or the visitor's own location if they share it
  var place = origin;              // where the observer stands: home, or exactly opposite it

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

  // Catalogue positions are J2000. Sidereal time belongs to the equinox of date, so
  // precess the catalogue once at load; everything else already uses the frame of date.
  var OBLIQUITY = 23.4393;
  var precession = 3.82394e-5 * (Date.now() / 86400000 + 2440587.5 - 2451543.5);
  function catalogueVec(raDeg, decDeg) {
    var v = vec(raDeg, decDeg), ce = cosd(OBLIQUITY), se = sind(OBLIQUITY), cp = cosd(precession), sp = sind(precession);
    var y = v[1] * ce + v[2] * se, z = v[2] * ce - v[1] * se;
    var x2 = v[0] * cp - y * sp, y2 = v[0] * sp + y * cp;
    return [x2, y2 * ce - z * se, y2 * se + z * ce];
  }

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
    var d = jd - 2451543.5;
    // Equatorial coordinates of date, matching the sidereal time used for the horizon
    function toEq(x, y, z) {
      return norm([x, y * cosd(OBLIQUITY) - z * sind(OBLIQUITY), y * sind(OBLIQUITY) + z * cosd(OBLIQUITY)]);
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
  // The latitude slider sets `latitude`; `shownLatitude` glides after it, so the sky turns
  // about the east-west line instead of jumping. Both are the home latitude by default.
  var latitude = null, shownLatitude = null;
  function targetLatitude() { return latitude === null ? place.lat : latitude; }
  // East comes from the meridian, so it stays defined even at the poles.
  function frameAt(lat, gmst) {
    var U = vec(gmst + place.lon, lat);
    var E = vec(gmst + place.lon + 90, 0);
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
  function currentLatitude() {
    var lat = shownLatitude === null ? place.lat : shownLatitude;
    return tween && tween.spin ? lerp(tween.lat, lat, tween.e) : lat;
  }
  function currentFrame(gmst) {
    // Travelling round the Earth turns the sky about the celestial pole, as its rotation does.
    if (tween && tween.spin) gmst -= tween.spin * (1 - tween.e);
    var F = frameAt(currentLatitude(), gmst);
    return tween && tween.hop ? frameBetween(tween.hop, F, tween.e) : F;
  }
  function travelling() { return !!tween && !!(tween.hop || tween.spin); }

  function altOf(v, F) { return Math.asin(Math.max(-1, Math.min(1, dot(v, F.U)))) * R2D; }
  function azOf(v, F) { return rev(atan2d(dot(v, F.E), dot(v, F.N))); }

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
    [37.95, 89.26, 'Polaris', 'the pole star', 'A yellow supergiant and Cepheid variable near the north celestial pole', 'about 430 light-years'],
    [317.195, -88.957, 'Sigma Octantis', 'the southern pole star, very faint', 'A yellow-white giant, the closest star to the south celestial pole that the naked eye can see', 'about 290 light-years']
  ].map(function (n) { return { v: catalogueVec(n[0], n[1]), text: n[2], sub: n[3], kind: n[4], dist: n[5] }; });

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
        stars.push({ v: catalogueVec(data.stars[i], data.stars[i + 1]), mag: data.stars[i + 2], bv: data.stars[i + 3],
          col: 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',', tw: Math.random() * 6.28,
          name: (data.names && data.names[idx]) || '', desig: (data.desig && data.desig[idx]) || '',
          con: (data.conNames && data.con && data.conNames[data.con[idx]]) || '', abbr: (data.con && data.con[idx]) || '',
          wiki: (data.wiki && data.wiki[idx]) || '' });
      }
      // The southern pole star is just too faint for the catalogue
      stars.push({ v: catalogueVec(317.195, -88.957), mag: 5.4, bv: .27, col: 'rgba(248,247,255,', tw: 1, name: 'Sigma Octantis', desig: 'σ Oct', con: 'Octans', abbr: 'Oct', wiki: 'Sigma Octantis' });
      var figures = {};
      Object.keys(data.lines).forEach(function (k) {
        var lines = figures[k] = [];
        data.lines[k].forEach(function (seg) {
          for (var j = 1; j < seg.length; j++) lines.push([catalogueVec(seg[j - 1][0], seg[j - 1][1]), catalogueVec(seg[j][0], seg[j][1])]);
        });
      });
      var mw = [];
      for (var m = 0; m < data.mw.length; m += 3) {
        // jitter the 2-degree sampling grid so it doesn't show
        for (var q = 0; q < 2; q++) mw.push({ v: catalogueVec(data.mw[m] + (Math.random() - 0.5) * 2.4, data.mw[m + 1] + (Math.random() - 0.5) * 2.4), l: data.mw[m + 2] });
      }
      // Every constellation, for identifying it when its name is clicked
      var allCons = data.cons.map(function (c) {
        return { v: catalogueVec(c[2], c[3]), abbr: c[0], name: c[1], rank: c[4],
          english: (data.conEnglish && data.conEnglish[c[0]]) || '', wiki: (data.conWiki && data.conWiki[c[0]]) || '' };
      });
      // The middle of each figure and how far it reaches from there, in radians
      var middles = {};
      Object.keys(figures).forEach(function (k) {
        var ends = [].concat.apply([], figures[k]), v = norm(ends.reduce(add, [0, 0, 0]));
        middles[k] = { v: v, reach: Math.max.apply(null, ends.map(function (e) { return Math.acos(Math.min(1, dot(e, v))); })) };
      });
      CAT = { middles: middles, stars: stars, figures: figures, allCons: allCons, mw: mw };
      if (!tween && !exploring) view = viewFor();
      draw(performance.now());
    }).catch(function () { /* the Sun, Moon and planets still render without the catalogue */ });
  }

  // ---------------------------------------------------------------
  // Constellation art: Stellarium's illustrations (Free Art License), each pinned to the sky by
  // three stars. The drawing is stretched so its three anchor points land on those stars.
  // On by default (a visitor can hide it, and that choice is remembered). Each drawing loads
  // the first time its constellation comes near the middle of the view.
  // ---------------------------------------------------------------
  var ART = null, artOn = true, artLoading = false;
  var artBtn = document.getElementById('sky-art');
  function loadArt() {
    if (ART || artLoading) return;
    artLoading = true;
    fetch('assets/data/constellation-art.json?v=20260930a').then(function (r) { return r.json(); }).then(function (list) {
      ART = {};
      list.forEach(function (a) {
        ART[a.c] = { file: a.f, w: a.w, h: a.h, uv: a.a.map(function (q) { return [q[0], q[1]]; }), v: a.a.map(function (q) { return catalogueVec(q[2], q[3]); }) };
      });
      ART.Pup = ART.Vel = ART.Car;                    // the stern and sails belong to the ship Argo
      if (!running) draw(performance.now());
    }).catch(function () { artLoading = false; });
  }
  function drawArt(abbr, alpha) {
    if (!ART) { loadArt(); return; }
    var a = ART[abbr];
    if (!a) return;
    if (!a.img) {
      a.img = new Image();
      a.img.decoding = 'async';
      a.img.onload = function () { a.ready = performance.now(); if (!running) draw(a.ready); };
      a.img.src = 'assets/img/constellations/' + a.file;
    }
    if (!a.ready) return;
    if (running && !reduceMotion.matches) alpha *= clamp01((performance.now() - a.ready) / 500);
    if (alpha < 0.01) return;
    var p0 = project(a.v[0]), p1 = project(a.v[1]), p2 = project(a.v[2]);
    if (!p0 || !p1 || !p2) return;
    // The affine map that takes the three anchor points in the image to the three stars on screen
    var u0 = a.uv[0][0], v0 = a.uv[0][1], u1 = a.uv[1][0], v1 = a.uv[1][1], u2 = a.uv[2][0], v2 = a.uv[2][1];
    var det = u0 * (v1 - v2) - v0 * (u1 - u2) + (u1 * v2 - u2 * v1);
    if (Math.abs(det) < 1e-6) return;
    function solve(t0, t1, t2) {
      return [(t0 * (v1 - v2) - v0 * (t1 - t2) + (t1 * v2 - t2 * v1)) / det,
              (u0 * (t1 - t2) - t0 * (u1 - u2) + (u1 * t2 - u2 * t1)) / det,
              (u0 * (v1 * t2 - v2 * t1) - v0 * (u1 * t2 - u2 * t1) + t0 * (u1 * v2 - u2 * v1)) / det];
    }
    var X = solve(p0[0], p1[0], p2[0]), Y = solve(p0[1], p1[1], p2[1]);
    // Skip figures squashed to nothing or blown up (anchors nearly in a line on screen)
    var scale = Math.abs(X[0] * Y[1] - X[1] * Y[0]);
    if (scale < 1e-4 || scale > 400) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';         // the drawings are light on black: black adds nothing
    ctx.globalAlpha = alpha;
    ctx.transform(X[0], Y[0], X[1], Y[1], X[2], Y[2]);
    ctx.drawImage(a.img, 0, 0, a.w, a.h);
    ctx.restore();
  }

  // ---------------------------------------------------------------
  // Every constellation in view has its lines. Only those in the middle half of the visible sky,
  // and one that was clicked, have their drawing too. It fades in and out at the edge of that half.
  // ---------------------------------------------------------------
  var chosenFigure = null, figureLight = {}, litAt = 0;
  var HALF = Math.SQRT1_2 / 2;                        // each way from the centre: half the area
  function inMiddle(abbr, F, floor) {
    var m = CAT.middles[abbr], p = project(m.v);
    if (!p || dot(m.v, F.U) < -.1) return 0;
    var size = m.reach * P.k;
    // Most of the figure must fit, unless it is zoomed in to more than the region itself.
    function off(d, room) { return (Math.abs(d) + .45 * Math.min(size, room) - Math.max(0, size - room)) / room * HALF; }
    var x = off(p[0] - W / 2, HALF * W), y = off(p[1] - floor / 2, HALF * floor);
    return clamp01((HALF + .03 - Math.max(x, y)) / .06);
  }
  function drawConstellations(F, night, horizon) {
    var now = performance.now(), floor = Math.min(horizon, viewportHeight() - 20);
    var step = !running || reduceMotion.matches ? 1 : Math.min(1, (now - litAt) / 450);
    litAt = now;
    if (chosenFigure && (travelling() || !onScreen(project(CAT.middles[chosenFigure].v), W * .2))) chosenFigure = null;
    Object.keys(CAT.figures).forEach(function (abbr) {
      var goal = travelling() ? 0 : abbr === chosenFigure ? 1 : inMiddle(abbr, F, floor), was = figureLight[abbr] || 0;
      var light = figureLight[abbr] = was + Math.max(-step, Math.min(step, goal - was));
      if (artOn && light) drawArt(abbr, .38 * night * light * light * (3 - 2 * light));
      ctx.strokeStyle = 'rgba(160,190,240,' + (abbr === chosenFigure ? .7 : .32 + .1 * light) * night + ')';
      ctx.lineWidth = 1;
      ctx.beginPath();
      CAT.figures[abbr].forEach(function (ln) {
        // Figures set behind the ground rather than vanishing line by line
        if (Math.min(dot(ln[0], F.U), dot(ln[1], F.U)) < -.3 || Math.max(dot(ln[0], F.U), dot(ln[1], F.U)) < 0) return;
        var p1 = project(ln[0]), p2 = project(ln[1]);
        if (!p1 || !p2 || (!onScreen(p1, 40) && !onScreen(p2, 40))) return;
        var dx = p2[0] - p1[0], dy = p2[1] - p1[1], len = Math.sqrt(dx * dx + dy * dy);
        if (len < 12 || len > W * 1.5) return;
        var ux = dx / len * 4, uy = dy / len * 4;
        ctx.moveTo(p1[0] + ux, p1[1] + uy); ctx.lineTo(p2[0] - ux, p2[1] - uy);
      });
      ctx.stroke();
    });
  }
  function nameConstellation(F, a) {
    ctx.save();
    ctx.textAlign = 'center'; ctx.font = FONT_CON;
    // The ones with drawings are named first. The small, faint ones are named only there.
    CAT.allCons.slice().sort(function (a, b) { return (figureLight[b.abbr] || 0) - (figureLight[a.abbr] || 0) || a.rank - b.rank; }).forEach(function (c) {
      var light = figureLight[c.abbr] || 0, p = (light || c.rank <= 2) && dot(c.v, F.U) > .05 && project(c.v);
      if (!p || !onScreen(p)) return;
      var w = ctx.measureText(c.name).width, x = Math.max(w / 2 + 12, Math.min(W - w / 2 - 12, p[0]));
      // Beside the usual place when a star's name is already there
      var y = [0, 20, -20, 40, -40, 62, -62].map(function (d) { return p[1] + d; }).find(function (y) {
        return y > 80 && y < H - 40 && claim(x - w / 2 - 3, y - 13, w + 6, 18);
      });
      if (y === undefined) return;
      ctx.fillStyle = 'rgba(190,208,244,' + ((c.rank <= 2 ? .5 : 0) + (c.rank <= 2 ? .28 : .65) * light) * a + ')';
      ctx.fillText(c.name, x, y);
    });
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
  var zoom = 1, zoomLevel = 0, zoomMove = null;
  // az and alt: where the camera points. pan: how far the landscape has been turned. cx: where the
  // optical axis meets the screen. k: focal length.
  var view = { az: 180, alt: 0, pan: 0, cx: .5, k: 300 };
  var tween = null;
  var eph = null, ephAt = 0;
  var chosenTheme = null;
  var land = window.createLandscape(ctx, reduceMotion);

  function observerClock(t) {
    if (place.mumbai) return { hours: 5.5, label: ' IST' };
    if (place.opposite || place.away) {
      var zone = Math.round(place.lon / 15);
      return { hours: zone, label: ' UTC' + (zone < 0 ? '\u2212' : '+') + Math.abs(zone) };
    }
    var hours = -new Date(t).getTimezoneOffset() / 60;
    // No reverse geocoding. Fall back to local mean time if the device
    // zone lies more than two hours from the observer's meridian.
    if (Math.abs(rev(hours * 15 - place.lon + 180) - 180) > 30)
      return { hours: place.lon / 15, label: ' local mean solar time' };
    return { hours: hours, label: '' };
  }
  function refreshEphemeris(force) {
    var t = Date.now();
    if (force || !eph || Math.abs(t - ephAt) > 20000) { eph = ephemeris(julian(t)); ephAt = t; }
  }
  function currentGmst() { return gmstDeg(julian(Date.now())); }
  function moonFor(F) { return norm(sub(mul(eph.moonGeo, eph.moonDist), F.U)); }

  // Whether the Sun's upper edge is above the horizon
  function sunUpAt(lat, lon) { return dot(eph.sun, vec(currentGmst() + lon, lat)) >= sind(-.833); }
  // Beyond the polar circles the Sun can stay down, or up, all the way round the Earth.
  function polarDay(lat, dec) {
    return 90 - Math.abs(lat - dec) < -.833 ? 'night' : Math.abs(lat + dec) - 90 > -.833 ? 'day' : '';
  }
  function sunDeclination() { return Math.asin(eph.sun[2]) * R2D; }
  // Stand at home while its sky suits the theme, otherwise at the antipode. The Sun is as far
  // above the horizon there as it is below it at home, so it is day exactly when home is dark.
  function placeFor(theme) {
    refreshEphemeris();
    var day = theme === 'light', away = { lat: -origin.lat, lon: rev(origin.lon) - 180, opposite: true };
    if (latitude === null) return sunUpAt(origin.lat, origin.lon) === day ? origin : away;
    // At a chosen latitude, look for the theme on the same two meridians, then at noon or midnight.
    // If the whole parallel is in polar day or night there is nowhere better to go.
    if (polarDay(latitude, sunDeclination())) return place;
    if (sunUpAt(latitude, origin.lon) === day) return origin;
    if (sunUpAt(latitude, away.lon) === day) return away;
    var noon = Math.atan2(eph.sun[1], eph.sun[0]) * R2D - currentGmst();
    return { lat: latitude, lon: rev(noon + (day ? 180 : 0)) - 180, away: true };
  }

  function narrow() { return W < 720; }
  function viewportHeight() { return Math.min(H, window.innerHeight); }
  // Which way to face to see the Sun cross the meridian
  function noonSide(lat) { return sunDeclination() > lat ? 0 : 180; }
  function viewFor() {
    refreshEphemeris();
    var F = frameAt(targetLatitude(), currentGmst());
    if (chosenTheme === 'light') {
      // Face the meridian and shift the lens sideways, so the Sun sits beside the introduction.
      var facing = noonSide(targetLatitude());
      var off = azOf(eph.sun, F) - facing, alt = Math.max(0, altOf(eph.sun, F));
      var factor = 2 / Math.max(.15, 1 + cosd(alt) * cosd(off));
      var size = Math.max(W * .23, Math.min(W * .55, window.innerHeight * .33));
      if (stacked.matches) size = Math.min(W * .9, window.innerHeight * .55);      // beside the daylight box, clear of the name
      size = Math.min(size, Math.max(60, groundLevel() - Math.min(stacked.matches ? 140 : 200, window.innerHeight * .29)) / Math.max(.01, factor * sind(alt)));
      return { az: facing, alt: 0, pan: 0, cx: .81 - size * factor * cosd(alt) * sind(off) / Math.max(1, W), k: size };
    }
    // Night: face the richest part of the sky on the equator's side right now
    var home = targetLatitude() >= 0 ? 180 : 0, best = home, bestScore = -1;
    for (var turn = -80; turn <= 80; turn += 10) {
      var az = rev(home + turn), score = 0;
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
    return nightView(best);
  }
  function nightView(az) {
    var compact = narrow() || H > W, vh = viewportHeight();
    return { az: az, alt: 0, pan: 0, cx: compact || exploring ? .5 : .64,
      k: compact ? Math.max(W * .85, vh * .4) : Math.max(W * (exploring ? .34 : .27), vh * .45) };
  }
  // The whole daytime sky in front of the observer: horizon to zenith and east to west, so every
  // Sun path is complete.
  function wideView() {
    var room = groundLevel() - (H < 510 ? 84 : W < 820 ? 200 : 128);
    return { az: noonSide(targetLatitude()), alt: 0, pan: 0, cx: .5, k: Math.max(50, Math.min(room, W * .455)) / 2 };
  }

  // ---------------------------------------------------------------
  // Projection (stereographic, as planetarium software uses)
  // ---------------------------------------------------------------
  var P = { c: null, r: null, u: null, cx: 0, cy: 0, k: 1, F: null };
  // On upright phones and tablets the introduction, the camp and the controls stack in that order,
  // so there the ground is laid between the last link and the controls (see layGround).
  var stacked = window.matchMedia('(orientation: portrait) and (max-width: 1319.98px)');
  var laidGround = null, shownGround = null;
  function layGround() {
    var top = hero.getBoundingClientRect().top, s = campScale();
    var from = hero.querySelector('.hero-links').getBoundingClientRect().bottom - top + 14 + 78 * s;
    var to = hero.querySelector('.sky-bar').getBoundingClientRect().top - top - 8 - 46 * s;
    laidGround = Math.round(Math.max(from, Math.min(to, Math.max(viewportHeight() * .68, from + (to - from) * .6))));
  }
  function groundLevel() {
    if (!exploring && laidGround !== null) return laidGround;
    var vh = Math.min(H, window.innerHeight);
    return Math.round(vh * (vh < 510 ? .62 : W < 1000 ? .68 : .76));
  }
  function setupProjection(F, camera) {
    camera = camera || view;
    var h = horizonDir(F, camera.az), pitch = camera.alt * D2R;
    P.F = F; P.r = norm(cross(h, F.U));
    P.c = add(mul(h, Math.cos(pitch)), mul(F.U, Math.sin(pitch)));
    P.u = cross(P.r, P.c);
    P.floor = shownGround === null ? groundLevel() : shownGround;
    // Lengthen the lens while tilting up, so the sky always fills the screen.
    var up = Math.sin(pitch), vh = viewportHeight();
    P.k = lerp(zoom * camera.k, Math.max(zoom, 1) * Math.max(camera.k, Math.hypot(W, vh) * .27), up);
    P.cx = W * lerp(camera.cx, .5, up);
    P.cy = lerp(P.floor, vh * .48, up);
    P.pitch = pitch;
    P.pan = camera.pan * D2R;
    P.radius = pitch > .001 ? 2 * P.k / Math.sin(pitch) : 0;
    P.center = P.radius ? P.cy - P.radius * Math.cos(pitch) : 0;
  }
  function project(v) {
    return dot(v, P.c) < -.8 ? null : projectRaw(v);
  }
  function projectRaw(v) {
    var dc = dot(v, P.c);
    if (dc < -.999) return null;
    var k = 2 * P.k / (1 + dc);
    return [P.cx + k * dot(v, P.r), P.cy - k * dot(v, P.u)];
  }
  function horizonDir(F, aDeg) { var a = aDeg * D2R; return add(mul(F.E, Math.sin(a)), mul(F.N, Math.cos(a))); }
  function horizonShape() {
    return {y: P.cy + 2 * P.k * Math.tan(P.pitch / 2)};
  }
  // Project fixed local bearings without applying sidereal time or theme
  // changes. A level starting camera always puts the tent at campX().
  function landscapePoint(bearing) {
    // Remap the opening panorama to this lens before applying the drag.
    // That keeps the same foreground when the automatic sky framing changes.
    var offset = W*(.5-view.cx)+W*.68*Math.tan(bearing/2);
    var a=2*Math.atan(offset/view.k/2)-P.pan, forward=Math.cos(a);
    var denom=1+forward*Math.cos(P.pitch);
    if (denom < .0001) return null;
    var k=2*P.k/denom;
    return [P.cx+k*Math.sin(a),P.cy+k*forward*Math.sin(P.pitch),denom];
  }
  // How much larger the lens draws a point on the horizon than the camp in the opening view.
  // `denom` comes from landscapePoint. Its square root softens the stretch towards the edges.
  function landscapeLens(denom) {
    var start = 1+Math.cos(2*Math.atan((W*(.5-view.cx)+campX()-W/2)/view.k/2));
    return P.k/view.k*Math.max(.6,Math.min(1.7,Math.sqrt(start/denom)));
  }
  function campScale() { return Math.min(1.45, Math.max(.8, W / 1280), window.innerHeight / 370); }
  // On wide screens the camp starts at the same left edge as the header.
  function campX() {
    if (W < 1180) return W * .5;
    return Math.max(136 * campScale(), W * .118, (W - 1376) / 2 + 122 * campScale());
  }
  // The Sun's bearing from the line of sight to the camp, for its shadows. The lens takes in far more than
  // the eye does, so a Sun drawn in front of the camp can truly be beside it. Measure the angle on the
  // picture instead, so shadows run away from the Sun as drawn. Turning the view leaves them alone.
  function sunFromCamp(F) {
    var sun = rev(azOf(eph.sun, F) - view.az + view.pan + 180) - 180;
    var campTan = (W*(.5-view.cx)+campX()-W/2)/view.k/2, sunTan = Math.tan(Math.max(-75, Math.min(75, sun/2))*D2R);
    var drawn = Math.atan((sunTan-campTan)*2*view.k/(W*.55))*R2D, actual = sun-2*Math.atan(campTan)*R2D;
    return angLerp(drawn, actual, clamp01((Math.abs(sun)-115)/35))*D2R;      // a Sun behind the viewer
  }
  function campBearing() {
    return 2*Math.atan((campX()-W/2)/(W*.68));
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
  // Occasional shooting stars. Each follows a great circle on the sky. In the days around a
  // major shower most of them stream away from its radiant: solar longitude, RA, declination.
  var SHOWERS = [
    ['Quadrantids', 283.2, 230, 49.5], ['Lyrids', 32.3, 272, 33.3], ['Eta Aquariids', 45.5, 338, -1], ['Perseids', 140, 48, 58],
    ['Orionids', 208, 95.9, 15.7], ['Leonids', 235.3, 152.3, 21.6], ['Geminids', 262.2, 112.5, 32.6], ['Ursids', 270.7, 217, 75.6]
  ].map(function (s) { return { name: s[0], longitude: s[1], v: catalogueVec(s[2], s[3]) }; });
  function activeShower() { return SHOWERS.find(function (s) { return Math.abs(rev(eph.sunLongitude - s.longitude + 180) - 180) < 4; }); }
  var nextMeteor = 0, meteor = null, meteorSeen = -1e6;
  function clearMeteors() {
    nextMeteor = 0;
    meteor = null;
  }
  function meteorGap() { return lerp(6000, 17000, Math.random()); }
  function newMeteor(t, F) {
    var az = view.az + lerp(-48, 48, Math.random()), alt = lerp(28, 62, Math.random()) + view.alt * .3;
    var start = norm(add(mul(horizonDir(F, az), cosd(alt)), mul(F.U, sind(alt))));
    var shower = activeShower();
    if (shower && (dot(shower.v, F.U) < .1 || dot(shower.v, start) > .97)) shower = null;
    // Along the great circle away from the radiant; sporadic meteors choose any falling direction.
    var fall = lerp(-65, 65, Math.random());
    var away = shower && Math.random() < .75 ? sub(mul(start, dot(shower.v, start)), shower.v)
      : add(mul(F.U, -cosd(fall)), mul(cross(horizonDir(F, az), F.U), sind(fall)));
    away = norm(sub(away, mul(start, dot(away, start))));
    return { start: t, duration: lerp(420, 900, Math.random()), from: start, away: away,
      span: lerp(11, 24, Math.random()) * D2R, bright: lerp(.55, 1, Math.random()) };
  }
  function drawMeteors(t, night, F) {
    if (night < 0.55 || tween || !running || document.hidden || reduceMotion.matches ||
        document.documentElement.classList.contains('sky-entrance')) {
      if (nextMeteor) clearMeteors();
      return;
    }
    if (!nextMeteor) nextMeteor = t + meteorGap();
    if (t >= nextMeteor) { meteor = newMeteor(t, F); meteorSeen = t; nextMeteor = t + meteorGap(); }
    if (!meteor) return;
    var progress = (t - meteor.start) / meteor.duration;
    if (progress >= 1) { meteor = null; return; }
    var head = progress * (1.2 - .2 * progress), tail = Math.max(0, head - .34);
    var alpha = Math.min(1, progress / .12, (1 - progress) / .4) * night * meteor.bright;
    ctx.save();
    ctx.lineCap = 'round';
    var last = null, steps = 12;
    for (var i = 0; i <= steps; i++) {
      var a = meteor.span * lerp(tail, head, i / steps);
      var v = add(mul(meteor.from, Math.cos(a)), mul(meteor.away, Math.sin(a)));
      var p = dot(v, F.U) > 0 ? project(v) : null;
      if (p && last) {
        var k = i / steps;                          // brighter and wider towards the head
        ctx.strokeStyle = 'rgba(' + Math.round(lerp(150, 250, k)) + ',' + Math.round(lerp(195, 252, k)) + ',255,' + .92 * alpha * k * k + ')';
        ctx.lineWidth = .5 + 1.3 * k;
        ctx.beginPath(); ctx.moveTo(last[0], last[1]); ctx.lineTo(p[0], p[1]); ctx.stroke();
      }
      last = p;
    }
    ctx.restore();
  }

  function draw(t) {
    if (!W) return;
    refreshEphemeris();
    var F = currentFrame(currentGmst());
    setupProjection(F);
    labelBoxes = exploring ? barBoxes.slice() : textBoxes.concat(barBoxes);

    var sunAlt = altOf(eph.sun, F);       // everything below follows the real Sun
    var night = clamp01((-sunAlt - 4) / 12);
    var cols = skyColours(sunAlt);
    var tw = reduceMotion.matches ? 0 : t * 0.001;

    var hz = horizonShape(F);
    var gy = Math.min(H, hz.y);

    var g = ctx.createLinearGradient(0, 0, 0, Math.max(gy, H * 0.6));
    g.addColorStop(0, rgb(cols[0])); g.addColorStop(0.62, rgb(cols[1])); g.addColorStop(1, rgb(cols[2]));
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

    ctx.save();
    if (P.radius) { ctx.beginPath(); ctx.arc(P.cx,P.center,P.radius,0,Math.PI*2); ctx.clip(); }
    var sunP = project(eph.sun);
    var sunShown = clamp01((sunAlt + 12) / 6);
    if (sunP && sunShown) {
      var ga = clamp01((sunAlt + 12) / 14) * sunShown;
      var rg = ctx.createRadialGradient(sunP[0], sunP[1], 0, sunP[0], sunP[1], Math.max(W, H) * 0.55);
      rg.addColorStop(0, 'rgba(255,214,150,' + 0.5 * ga + ')');
      rg.addColorStop(0.25, 'rgba(255,170,110,' + 0.2 * ga + ')');
      rg.addColorStop(1, 'rgba(255,150,100,0)');
      ctx.fillStyle = rg; ctx.fillRect(0, 0, W, H);
    }

    if (CAT && night > 0.02) {
      // Milky Way
      var mwr = P.k * 0.045, band = spotlight('Milky Way');
      for (var i = 0; i < CAT.mw.length; i++) {
        var m = CAT.mw[i];
        if (dot(m.v, F.U) < -0.02) continue;
        var mp = project(m.v); if (!onScreen(mp, mwr)) continue;
        ctx.fillStyle = 'rgba(200,208,240,' + (0.0065 * m.l * night * (1 + 1.6 * band)) + ')';
        ctx.beginPath(); ctx.arc(mp[0], mp[1], mwr * (0.8 + 0.1 * m.l), 0, 6.2832); ctx.fill();
      }
      drawConstellations(F, night, gy);
    }

    // Stars
    if (CAT) {
      for (var s = 0; s < CAT.stars.length; s++) {
        var st = CAT.stars[s];
        var u = dot(st.v, F.U); if (u < 0) continue;
        var vis = st.mag < 1 ? Math.max(night, clamp01((-sunAlt + 2) / 10)) : night;
        if (vis < 0.01) continue;
        var sp = project(st.v); if (!onScreen(sp, 4)) continue;
        // Near the horizon starlight crosses more air: it dims (0.2 mag per airmass) and twinkles more
        var air = 1 / (u + 0.025 * Math.exp(-11 * u));
        var ext = Math.pow(10, -0.08 * (air - 1));
        var flicker = Math.min(.3, .035 + .03 * air) * (.6 * Math.sin(tw * 5.1 + st.tw * 9) + .4 * Math.sin(tw * 8.3 + st.tw * 5));
        var al2 = clamp01(1.08 - st.mag * 0.17) * vis * ext * (1 - Math.abs(flicker));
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
      glowAt(catalogueVec(10.685, 41.269), 'rgba(255,236,205,', 0.7 * night, 0.028, 0.35);   // Andromeda Galaxy
      glowAt(catalogueVec(83.82, -5.39), 'rgba(255,150,190,', 0.4 * night, 0.018, 1);        // Orion Nebula
      glowAt(catalogueVec(80.89, -69.76), 'rgba(210,215,240,', 0.35 * night, 0.05, 0.8);     // LMC
      glowAt(catalogueVec(13.19, -72.83), 'rgba(210,215,240,', 0.25 * night, 0.03, 0.8);     // SMC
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
    drawSunPath(F);
    var sr = Math.max(9, P.k * 0.017);
    if (sunP && sunAlt > -1.5) {
      var sgr = ctx.createRadialGradient(sunP[0], sunP[1], 0, sunP[0], sunP[1], sr * 4);
      // White when high, golden through the thicker air near the horizon
      var gold = 1 - clamp01((sunAlt - 4) / 22);
      sgr.addColorStop(0, 'rgba(255,250,240,1)'); sgr.addColorStop(.24, rgb(mixC([255,247,226],[255,220,160],gold)));
      sgr.addColorStop(.4, 'rgba(255,' + Math.round(lerp(238,204,gold)) + ',' + Math.round(lerp(206,136,gold)) + ',.42)'); sgr.addColorStop(1, 'rgba(255,214,150,0)');
      ctx.fillStyle = sgr; ctx.beginPath(); ctx.arc(sunP[0], sunP[1], sr * 4, 0, 6.2832); ctx.fill();
      ctx.fillStyle = '#FFFBF2'; ctx.beginPath(); ctx.arc(sunP[0], sunP[1], sr, 0, 6.2832); ctx.fill();
    }
    openScrim(sunAlt > -1.5 && sunP);

    drawMeteors(t, night, F);
    ctx.restore();
    drawGround(hz, sunAlt, t, F);
    drawHovered(F);
    drawPathPoint();
    drawCompass(F, hz);
    drawMarks(F, sunAlt);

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
        if (CAT) nameConstellation(F, la);
      }
    }
  }

  // The shade behind the introduction opens around the Sun, which would otherwise look grey.
  var scrim = document.querySelector('.hero-scrim'), sunAt = '';
  function openScrim(p) {
    var at = p && !exploring ? Math.round(p[0]) + 'px ' + Math.round(p[1]) + 'px' : '-900px -900px';
    if (scrim && at !== sunAt) { sunAt = at; scrim.style.setProperty('--sun-at', at); }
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
    glow.addColorStop(0, 'rgba(235,240,255,' + 0.25 * k * (1 - dayFade * 0.7) + ')');
    glow.addColorStop(.4, 'rgba(235,240,255,' + 0.075 * k * (1 - dayFade * 0.7) + ')'); glow.addColorStop(1, 'rgba(235,240,255,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 0, r * 4, 0, 6.2832); ctx.fill();
    ctx.fillStyle = 'rgba(40,46,64,' + (0.96 - 0.76 * dayFade) + ')';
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
    { id: 'today', colour: '#ffe1a1' },
    { id: 'summer', colour: '#ff8a33' },
    { id: 'winter', colour: '#83e2ff' }
  ];
  var followed = tracks[0];                      // the path the Sun is on today
  var pinned = null, preview = null, focused = null, keepTip = false;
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
  function selectPath(track, point, keep) {
    keepTip = !!keep;
    pinned = pinned === track && !point ? null : track;
    pinPoint = point;
    if (pinned) hideCard();
    describePaths();
  }
  if (solarGuide) {
    tracks.forEach(function (track) {
      var button = track.button = solarGuide.querySelector('[data-track="' + track.id + '"]');
      button.style.setProperty('--track', track.colour);
      button.addEventListener('pointerenter', function (e) {
        if (e.pointerType === 'mouse') previewPath(track);
      });
      button.addEventListener('pointerleave', function () { previewPath(null); });
      button.addEventListener('focus', function () {
        if (button.matches(':focus-visible')) { focused = track; describePaths(); }
      });
      button.addEventListener('blur', function () { focused = null; describePaths(); });
      button.addEventListener('click', function (e) {
        focused = null;
        selectPath(track, null, e.pointerType !== 'mouse' || e.detail === 0);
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
  function degrees(x) { return x.toFixed(1).replace('-', '\u2212') + '°'; }
  function updatePaths(day, ll, t, F) {
    if (!solarGuide) return;
    if (solarGuide.hidden) revealStart = null;
    solarGuide.hidden = !day || !exploring;         // the paths belong to the explorer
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
    followed = tracks[merged];
    pathKey = '';
    var sunNow = altOf(eph.sun, F);
    var noonNow = 90 - Math.abs(ll.lat - dec);
    document.getElementById('solar-now').textContent = 'Sun now ' + degrees(sunNow) + ' · ' + degrees(noonNow) + ' at solar noon';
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
      track.noon = degrees(noon) + ' at solar noon';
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
    // Trace each path from sunrise to sunset once per arrival, after the intro.
    var now = performance.now();
    var opening = document.documentElement.classList.contains('sky-entrance');
    if (!opening && revealStart === null) revealStart = now;
    var progress = reduceMotion.matches ? 1 : opening ? 0 : ease(clamp01((now - revealStart) / 1200));
    var liveDec = Math.asin(eph.sun[2]) * R2D;
    var key = [progress, W, H, view.az, view.alt, P.cx, P.cy, P.k, F.U[2].toFixed(6), liveDec, tracks[1].dec].join('/');
    if (pathKey === key) return;
    pathKey = key;
    var meridian = atan2d(F.U[1], F.U[0]);
    tracks.forEach(function (track, i) {
      var arc = track.arc = new Path2D(), started = false;
      var lastX;
      track.points = [];
      if (track.button.hidden) return;
      var declination = i === 0 ? liveDec : track.dec;
      var limit = dayArc(Math.asin(F.U[2]) * R2D, declination);
      if (!limit || !progress) return;
      var steps = Math.ceil(2 * limit);
      for (var j = -steps; j <= steps; j++) {
        var angle = limit * j / steps;
        if (j > steps * (2 * progress - 1)) break;
        var v = vec(meridian - angle, declination);
        var p = project(v);
        if (!p) { started = false; continue; }
        if (onScreen(p)) track.points.push({ x: p[0], y: p[1], alt: altOf(v, F), az: azOf(v, F) });
        if (started && Math.abs(p[0] - lastX) < Math.PI * P.k) arc.lineTo(p[0], p[1]);
        else arc.moveTo(p[0], p[1]);
        lastX = p[0]; started = true;
      }
    });
  }
  function drawSunPath(F) {
    if (!solarGuide || solarGuide.hidden || travelling()) return;
    tracePaths(F);
    var active = highlight();
    ctx.save();
    ctx.lineCap = 'round';
    function stroke(track) {
      var lit = active === track;
      ctx.lineWidth = lit ? 3.5 : 2;
      // The path the Sun is on today is solid. The others are at half strength until chosen.
      ctx.globalAlpha = lit || track === followed ? 1 : .5;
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

  // Measure from the horizon along the selected bearing.
  function drawPathPoint() {
    // A mouse sees the reading while it hovers. A tap or key press keeps it open.
    var track = preview || focused || (keepTip ? pinned : null);
    if (!track || !solarGuide || solarGuide.hidden || travelling() || !pathKey) return;
    var q = (preview ? hoverPoint : focused ? null : pinPoint) || [W / 2, H * (narrow() ? .55 : .43)];
    var nearest = Infinity, point;
    track.points.forEach(function (p) {
      var dx = p.x - q[0], dy = p.y - q[1];
      var distance = dx * dx + (preview || pinPoint ? dy * dy : 0);
      if (distance < nearest) { nearest = distance; point = p; }
    });
    if (point) {
      ctx.save();
      ctx.fillStyle = track.colour; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(point.x, point.y, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    positionTip(track, point);
  }
  function positionTip(track, point) {
    var height = point ? point.alt.toFixed(1) + '° above the horizon · ' + Math.round(rev(point.az)) % 360 + '° azimuth' :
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
    if (sunBox && !sunBox.hidden && left < sunBox.offsetLeft + sunBox.offsetWidth + 8) {
      minTop = Math.max(minTop, sunBox.offsetTop + sunBox.offsetHeight + 8);
    }
    top = Math.max(minTop, Math.min(top, H - h - 12));
    solarTip.style.transform = 'translate(' + Math.round(left) + 'px,' + Math.round(top) + 'px)';
  }

  function drawCompass(F, hz) {
    if (travelling()) return;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '500 14px system-ui';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = 'rgba(8,18,41,.7)';
    ['N', 'E', 'S', 'W'].forEach(function (name, i) {
      var p = projectRaw(horizonDir(F, i * 90));
      if (!onScreen(p)) return;
      var x = p[0], y = p[1] + 23;
      if (P.radius) {
        x += (x - P.cx) * 14 / P.radius;
        y = p[1] + (p[1] - P.center) * 14 / P.radius;
      }
      if (x < 12 || x > W - 12 || y < 78 || y > H - 12) return;
      if (!claim(x - 14, y - 12, 28, 24)) {
        y = p[1] + 46;                               // the camp is in the way: sit in front of it instead
        if (!claim(x - 14, y - 12, 28, 24)) return;
      }
      ctx.fillStyle = i ? '#e2edff' : '#ffb27c';
      ctx.strokeText(name, x, y); ctx.fillText(name, x, y);
    });
    var heading = Math.round(rev(view.az)) % 360;
    // The letters on the horizon are enough while facing one of them squarely
    if (view.alt < 45 && exploring && (heading % 90 || view.alt > 20)) {
      var name = ['N','NE','E','SE','S','SW','W','NW'][Math.round(heading / 45) % 8];
      var y = W < 820 ? 182 : 118;
      var text = name + '  ' + heading + '°';
      if (claim(W / 2 - 45, y - 12, 90, 24)) {
        ctx.fillStyle = '#f2f6ff';
        ctx.strokeText(text, W / 2, y); ctx.fillText(text, W / 2, y);
      }
    }
    ctx.restore();
  }

  var camper=document.getElementById('camper'),player=document.getElementById('companion'),dog=document.getElementById('camp-dog');
  // `above` is how far the button reaches over its point, in pixels
  function placeFriend(button,p,scale,above) {
    button.hidden=!p || !onScreen(p);
    if(button.hidden)return;
    var x=p[0],y=p[1];
    var pos='translate('+Math.round(x-22)+'px,'+Math.round(y-above)+'px)';
    if(button.style.transform!==pos)button.style.transform=pos;
    var shift=Math.max(138-x,Math.min(0,W-138-x));
    var bubbleX = Math.round(shift)+'px', rise = Math.round(36+scale*18)+'px';
    if(button.style.getPropertyValue('--bubble-x')!==bubbleX)button.style.setProperty('--bubble-x',bubbleX);
    if(button.style.getPropertyValue('--rise')!==rise)button.style.setProperty('--rise',rise);
  }
  // Everything the camp's conversations need to know about the sky on screen
  var LANDMARKS = { 'Sirius': [101.29,-16.72], 'Procyon': [114.83,5.22], '40 Eridani': [63.82,-7.65], 'Algol': [47.04,40.96],
    'Betelgeuse': [88.79,7.41], 'Orion': [84.05,-1.2], 'Orion Nebula': [83.82,-5.39], 'Andromeda': [10.68,41.27], 'Vega': [279.23,38.78],
    'Antares': [247.35,-26.43], 'Galactic centre': [266.42,-29.01], 'Pleiades': [56.75,24.12], 'Aldebaran': [68.98,16.51], 'Capella': [79.17,46],
    'Canopus': [95.99,-52.7], 'Southern Cross': [187.5,-60], 'Alpha Centauri': [219.9,-60.83], 'Omega Centauri': [201.7,-47.48],
    'Large Magellanic Cloud': [80.89,-69.76], 'Arcturus': [213.92,19.18], 'Cygnus X-1': [299.59,35.2], 'Polaris': [37.95,89.26],
    'Mizar': [200.98,54.93], 'Big Dipper': [183.86,57.03], 'Regulus': [152.09,11.97], 'Spica': [201.3,-11.16], 'Libra': [222.72,-16.04],
    'Hercules cluster': [250.42,36.46], 'Crab Nebula': [83.63,22.01], 'Fomalhaut': [344.41,-29.62], 'Sigma Octantis': [317.195,-88.957],
    'Small Magellanic Cloud': [13.19,-72.83], 'Little Dog': [113.31,6.76], 'Boötes': [217.5,31], 'Cassiopeia': [15,60.2], 'Hydra': [160,-16], 'Sagittarius': [285,-28], 'Perseus': [52,45] };
  function landmark(name, F) {
    var planet = eph.planets.find(function (p) { return p.name === name; });
    return name === 'Sun' ? eph.sun : name === 'Moon' ? moonFor(F) : planet ? planet.v : catalogueVec(LANDMARKS[name][0], LANDMARKS[name][1]);
  }
  // Whatever they are talking about lights up in the sky for a while, and so does a pole star when the latitude changes.
  // Each thing has a ring as wide as itself (in degrees), or the lines of its figure, or both.
  var FIGURES = { 'Orion': 'Ori', 'Southern Cross': 'Cru', 'Little Dog': 'CMi', 'Libra': 'Lib', 'Boötes': 'Boo', 'Cassiopeia': 'Cas', 'Big Dipper': 'UMa',
    'Hydra': 'Hya', 'Sagittarius': 'Sgr', 'Perseus': 'Per' };
  var WIDTHS = { 'Pleiades': 2, 'Andromeda': 3, 'Orion Nebula': 1.2, 'Omega Centauri': 1, 'Galactic centre': 4, 'Large Magellanic Cloud': 6, 'Small Magellanic Cloud': 4 };
  var TITLES = { 'Andromeda': 'Andromeda Galaxy', 'Galactic centre': 'Centre of the Milky Way', 'Mizar': 'Mizar and Alcor', 'Little Dog': 'Canis Minor', 'Libra': 'Zubenelgenubi' };
  var MARK_IN = 750, MARK_OUT = 700, marks = {};
  // `main` is what the talk is really about, or a pole star: if it is off the screen, a tag at the edge shows the way
  function mark(name, time, source, main) {
    var now = performance.now(), m = marks[name];
    if (!m || now > m.until) m = marks[name] = { since: now, until: 0, side: 0 };
    m.until = Math.max(m.until, now + time); m.source = source; m.main = main || m.main;
  }
  function unmark(source) {
    Object.keys(marks).forEach(function (name) { if (marks[name].source === source) marks[name].until = Math.min(marks[name].until, performance.now()); });
  }
  // How brightly something is marked right now, from 0 to 1
  function spotlight(name) {
    var m = marks[name], now = performance.now();
    if (!m) return 0;
    if (now > m.until + MARK_OUT) { delete marks[name]; return 0; }
    return reduceMotion.matches ? +(now < m.until) : clamp01((now - m.since) / 350) * clamp01(1 - (now - m.until) / MARK_OUT);
  }
  // On the opening page the introduction shades the sky behind it, so there the marks get a layer of their own:
  // above that shade and behind the words. `words` are the lines of text, to keep the names clear of them.
  var layer = document.createElement('canvas'), words = null, inked = false, page = ctx;
  layer.className = 'sky-marks'; layer.setAttribute('aria-hidden', 'true');
  skySurface.querySelector('.hero-text').appendChild(layer);
  function openLayer() {
    var c = canvas.getBoundingClientRect(), t = layer.parentNode.getBoundingClientRect();
    if (layer.width !== canvas.width || layer.height !== canvas.height) { layer.width = canvas.width; layer.height = canvas.height; }
    var at = 'width:' + W + 'px;height:' + H + 'px;left:' + (c.left - t.left).toFixed(1) + 'px;top:' + (c.top - t.top).toFixed(1) + 'px';
    if (layer.at !== at) { layer.at = at; layer.style.cssText = at; }
    if (!words) {
      words = [];
      skySurface.querySelectorAll('h1,.hero-line,.hero-cta a,.hero-links a').forEach(function (el) {
        var range = document.createRange(); range.selectNodeContents(el);
        Array.prototype.forEach.call(range.getClientRects(), function (r) { if (r.width) words.push([r.left - c.left - 6, r.top - c.top - 1, r.width + 12, r.height + 2]); });
      });
    }
    ctx = layer.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
  }
  function drawMarks(F, sunAlt) {
    var any = Object.keys(marks).length > 0, others = labelBoxes;
    if (!exploring && any || inked) openLayer();
    inked = !exploring && any;
    if (exploring) ctx = page; else labelBoxes = barBoxes.concat(words || []);
    if (any) paintMarks(F, sunAlt);
    ctx = page;
    if (!exploring) labelBoxes = others.concat(labelBoxes.slice(barBoxes.length + (words || []).length));
  }
  // The name goes to the right of the ring, or wherever there is room
  function nameMark(p, r, text, sub, a, day) {
    ctx.save(); ctx.font = FONT;
    var w = ctx.measureText(text).width;
    if (sub) { ctx.font = FONT_SUB; w = Math.max(w, ctx.measureText(sub).width); }
    var h = sub ? 32 : 17, gap = r + (day ? 15 : 9);
    var spot = [[p[0] + gap, p[1] - h / 2], [p[0] - gap - w, p[1] - h / 2], [p[0] - w / 2, p[1] - gap - h], [p[0] - w / 2, p[1] + gap]].find(function (q) {
      return q[0] > 8 && q[0] + w < W - 8 && q[1] > (exploring ? 8 : 84) && q[1] + h < H - 30 && claim(q[0] - 3, q[1], w + 6, h);
    });
    if (spot) {
      // Against a bright sky it needs a dark plate, like their speech bubbles
      if (day) { ctx.fillStyle = 'rgba(12,20,36,' + .8 * a + ')'; ctx.beginPath(); ctx.roundRect(spot[0] - 9, spot[1] - 5, w + 18, h + 9, 8); ctx.fill(); }
      ctx.font = FONT; ctx.fillStyle = 'rgba(255,221,166,' + a + ')'; ctx.fillText(text, spot[0], spot[1] + 12);
      if (sub) { ctx.font = FONT_SUB; ctx.fillStyle = 'rgba(214,222,240,' + .95 * a + ')'; ctx.fillText(sub, spot[0], spot[1] + 27); }
    }
    ctx.restore();
  }
  function paintMarks(F, sunAlt) {
    var now = performance.now();
    Object.keys(marks).forEach(function (name) {
      var a = spotlight(name), m = marks[name];
      if (m) m.tag = null;
      if (!a || name === 'Milky Way') return;
      var v = landmark(name, F), alt = altOf(v, F), p = project(v), planet = eph.planets.find(function (q) { return q.name === name; });
      if (alt < -1) { m.since = now; return; }                  // it has set, and lights up again if it rises
      var margin = name === 'Moon' || name === 'Sun' ? -4 : -10;
      if (!onScreen(p, margin)) { if (exploring && m.main && !travelling()) drawTag(name, m, v, p, a, F); return; }
      var lines = FIGURES[name] && CAT && CAT.figures[FIGURES[name]], ringed = !lines || name === 'Libra';
      if (name === 'Big Dipper' && lines) lines = lines.slice(0, 7);
      var grow = reduceMotion.matches ? 1 : settleEase(clamp01((now - m.since) / MARK_IN));
      var hidden = sunAlt > (planet ? planet.mag < -3 ? 4 : -4 : -6) && name !== 'Sun' && name !== 'Moon';
      var r = name === 'Sun' ? Math.max(9, P.k * .017) + 9 : name === 'Moon' ? Math.max(7, P.k * .02) + 8 : Math.max(14, P.k * (WIDTHS[name] || 0) * D2R / 2 + 6);
      var bright = clamp01((sunAlt + 6) / 10), gold = 'rgba(255,' + Math.round(lerp(205, 200, bright)) + ',' + Math.round(lerp(128, 84, bright)) + ',', at = p;
      ctx.save(); ctx.lineCap = 'round';
      if (lines) {
        // The figure draws itself, line after line
        var right = null;
        ctx.beginPath();
        lines.forEach(function (l, i) {
          var from = project(l[0]), to = project(l[1]), k = clamp01(grow * lines.length - i);
          if (!from || !to || !k || dot(l[0], F.U) < 0 && dot(l[1], F.U) < 0) return;
          ctx.moveTo(from[0], from[1]); ctx.lineTo(lerp(from[0], to[0], k), lerp(from[1], to[1], k));
          [from, to].forEach(function (q) { if (!right || q[0] > right[0]) right = q; });
        });
        ctx.strokeStyle = bright > .3 ? 'rgba(6,14,32,' + .4 * a + ')' : gold + .16 * a + ')'; ctx.lineWidth = bright > .3 ? 3.6 : 6; ctx.stroke();
        ctx.strokeStyle = gold + .85 * a + ')'; ctx.lineWidth = 1.4; ctx.stroke();
        lines.forEach(function (l) { l.forEach(function (star) { var q = project(star); if (q && dot(star, F.U) > 0) disc(q, 2, 'rgba(255,240,214,' + .95 * a * grow + ')'); }); });
        if (right && !ringed) at = right;
      }
      if (ringed) {
        var glow = ctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], r * 1.9);
        glow.addColorStop(0, gold + .3 * a + ')'); glow.addColorStop(1, gold + '0)');
        disc(p, r * 1.9, glow);
        // By day, or when it is too faint to notice, show where it is
        if (hidden || name === 'Sigma Octantis' || name === 'Crab Nebula' || name === 'Hercules cluster') disc(p, 2, 'rgba(255,246,228,' + .95 * a + ')');
        // The ring closes in on it, like finding something in an eyepiece
        var wide = r * (1 + 1.3 * (1 - grow)) + (reduceMotion.matches ? 0 : .9 * Math.sin((now - m.since) * .0032));
        [['rgba(6,14,32,', 3.6, .3 + .25 * bright], [gold, 1.5 + .4 * bright, .95]].forEach(function (s) {
          ctx.strokeStyle = s[0] + s[2] * a + ')'; ctx.lineWidth = s[1]; ctx.beginPath();
          for (var i = 0; i < 4; i++) {
            var q = i * Math.PI / 2, x = Math.cos(q), y = Math.sin(q);
            ctx.moveTo(p[0] + wide * Math.cos(q + .16), p[1] + wide * Math.sin(q + .16)); ctx.arc(p[0], p[1], wide, q + .16, q + Math.PI / 2 - .16);
            ctx.moveTo(p[0] + x * (wide - 3), p[1] + y * (wide - 3)); ctx.lineTo(p[0] + x * (wide + 4), p[1] + y * (wide + 4));
          }
          ctx.stroke();
        });
      }
      ctx.restore();
      var title = TITLES[name] || name, note = NOTES.find(function (n) { return n.text === title; });
      var sub = name === 'Polaris' ? 'the pole star' : note ? note.sub : '';
      if (hidden) sub = ({ 'Polaris': 'the pole star, ', 'Sigma Octantis': 'the southern pole star, ' }[name] || '') + 'hidden by daylight';
      if (name === 'Moon') sub = Math.round(eph.moonLit * 100) + '% lit';
      nameMark(at, ringed ? r : 4, title, sub, a, bright > .3);
      if (ringed) labelBoxes.push([p[0] - r, p[1] - r, 2 * r, 2 * r]);
    });
  }
  function disc(p, r, colour) { ctx.fillStyle = colour; ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, 6.2832); ctx.fill(); }
  // A tag at the edge of the screen, on the side to turn to. Clicking it turns the view there.
  function drawTag(name, m, v, p, a, F) {
    var turn = rev(azOf(v, F) - view.az + 180) - 180, above = Math.abs(turn) < 75 && p && p[1] < 10;
    if (!m.side || Math.abs(turn) < 150) m.side = turn < 0 ? -1 : 1;
    var text = TITLES[name] || name, h = 34, step = above ? 0 : 1;
    ctx.save(); ctx.font = '500 14px "Sneaky Times", Georgia, serif'; ctx.textBaseline = 'middle';
    var w = ctx.measureText(text).width + 40, x = above ? Math.max(12, Math.min(W - w - 12, p[0] - w / 2)) : m.side < 0 ? 12 : W - w - 12, y = above ? 92 : Math.round(groundLevel() * .56);
    for (var tries = 0; tries < 30 && barBoxes.some(function (b) { return x < b[0] + b[2] && x + w > b[0] && y < b[1] + b[3] && y + h > b[1]; }); tries++) y += 10;
    while (labelBoxes.some(function (b) { return b.tag && Math.abs(b[0] - x) < 90 && Math.abs(b[1] - y) < h + 4; })) y += h + 8;
    var box = [x, y, w, h]; box.tag = true; labelBoxes.push(box); m.tag = box;
    ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(12,20,36,.86)'; ctx.strokeStyle = 'rgba(255,205,128,.75)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(x + .5, y + .5, w - 1, h - 1, 17); ctx.fill(); ctx.stroke();
    var left = step && m.side < 0, ax = left ? x + 16 : x + w - 16, ay = y + h / 2;
    ctx.strokeStyle = '#ffcd80'; ctx.lineWidth = 1.7; ctx.lineCap = ctx.lineJoin = 'round'; ctx.beginPath();
    if (above) { ctx.moveTo(ax - 4.5, ay + 2.5); ctx.lineTo(ax, ay - 2.5); ctx.lineTo(ax + 4.5, ay + 2.5); }
    else { ctx.moveTo(ax - 2.5 * m.side, ay - 4.5); ctx.lineTo(ax + 2.5 * m.side, ay); ctx.lineTo(ax - 2.5 * m.side, ay + 4.5); }
    ctx.stroke();
    ctx.fillStyle = '#ffe3b4'; ctx.textAlign = 'left'; ctx.fillText(text, left ? x + 27 : x + 13, ay + .5);
    ctx.restore();
  }
  function tagAt(q) {
    return Object.keys(marks).find(function (name) { var b = marks[name].tag; return b && q[0] > b[0] - 6 && q[0] < b[0] + b[2] + 6 && q[1] > b[1] - 6 && q[1] < b[1] + b[3] + 6; });
  }
  // Turn the view until it is comfortably on the screen
  function turnTo(name) {
    var F = currentFrame(currentGmst()), v = landmark(name, F), turn = rev(azOf(v, F) - view.az + 180) - 180;
    var next = Object.assign({}, view, { az: rev(view.az + turn), pan: rev(view.pan + turn) });
    for (next.alt = Math.min(view.alt, Math.max(0, altOf(v, F))); next.alt < 90; next.alt += 3) {
      setupProjection(F, next);
      var p = project(v);
      if (p && p[1] > Math.min(190, H * .3)) break;
    }
    next.alt = Math.min(90, next.alt);
    mark(name, 7000, marks[name].source, true);
    resetBtn.hidden = false;
    tweenView(next, 1300);
  }
  function campState() {
    var t = Date.now(), lat = targetLatitude(), lon = rev(place.lon + 180) - 180, F = frameAt(lat, currentGmst());
    var dec = sunDeclination(), polar = polarDay(lat, dec), sunAlt = altOf(eph.sun, F), isDay = sunUpAt(lat, lon);
    var times = isDay && !polar ? sunTimes(lat, lon, t) : null, left = times && times.set ? times.set - t : 0;
    var moonAlt = altOf(moonFor(F), F), shower = activeShower();
    // The direction of something at least this high up
    function direction(name, lowest) {
      var v = landmark(name, F);
      return altOf(v, F) < lowest ? '' : 'in the ' + ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'][Math.round(azOf(v, F) / 45) % 8];
    }
    return {
      time: t, year: 1970 + t / 31556952000, day: isDay, dark: sunAlt < -12, sunAlt: sunAlt, noon: 90 - Math.abs(lat - dec), midnight: Math.abs(lat + dec) - 90, lat: lat,
      chosen: latitude !== null, spot: latitude !== null ? latitudeText(latitude) : place.mumbai ? 'Mumbai' : Math.abs(lat).toFixed(0) + '° ' + (lat < 0 ? 'S' : 'N'),
      opposite: !!place.opposite && latitude === null, ocean: !!place.opposite && !!origin.mumbai && latitude === null,
      hour: new Date(t + observerClock(t).hours * 3600000).getUTCHours(),
      polar: polar, polarEnd: polar && new Date(polarEnd(lat, polar, t)).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' }),
      minutesLeft: left / 60000, sunLongitude: eph.sunLongitude, season: land.seasonName(lat, eph.sunLongitude),
      temp: land.climate(lat, eph.sunLongitude).temp, snow: land.climate(lat, eph.sunLongitude).snow,
      moonAlt: moonAlt, moonUp: moonAlt > 3, moonLit: eph.moonLit, meteor: performance.now() - meteorSeen < 5000, shower: shower ? shower.name : '',
      up: function (name) {
        if (name === 'Sun') return isDay ? direction(name, -1) : '';
        if (name === 'Moon') return direction(name, 3);
        return sunAlt > (LANDMARKS[name] ? -10 : -4) ? '' : direction(name, 10);
      },
      above: function (name) { return direction(name, 15); },
      // Whether the visitor can see it, too
      inView: function (name) {
        if (name === 'meteor') return this.meteor;
        var v = landmark(name, F);
        var p = project(v);
        return altOf(v, F) > 2 && onScreen(p, -12) && (exploring || p[1] > 88);      // the menu bar covers the top
      }
    };
  }

  // A conversation plays by itself, one line at a time. `talk.turns[turn]` is the line on the screen, or the last one that was.
  var said = document.getElementById('camp-said'), talk = null, turn = -1, saidAt = 0, playing, over = false;
  function voice(line) { return line.who === 'him' ? camper : player; }
  function readingTime(text) { return 1500 + text.length * 55; }
  function silence() { camper.classList.remove('speaking'); player.classList.remove('speaking'); }
  function hush() { clearTimeout(playing); silence(); talk = null; }
  function converse(next) { hush(); unmark('talk'); talk = next; talk.began = performance.now(); turn = -1; carryOn(); }
  function begin(button) { converse(window.CampTalk.start(button === camper ? 'him' : 'her', campState())); }
  // On to the next line. Someone inside the tent gets a few seconds to come out.
  function carryOn(waited) {
    clearTimeout(playing); silence();
    var line = talk.turns[turn + 1], button = voice(line);
    if (button.hidden || !running) {
      if ((waited || 0) < 12) playing = setTimeout(function () { carryOn((waited || 0) + 1); }, 500); else hush();
      return;
    }
    turn++; over = false; saidAt = performance.now();
    button.querySelector('span').textContent = line.text;
    button.classList.add('speaking');
    said.textContent = (line.who === 'him' ? 'He' : 'She') + ': ' + line.text;
    playing = setTimeout(breathe, readingTime(line.text));
    line.names.forEach(function (name) { mark(name, readingTime(line.text) + 3000, 'talk', name === talk.about); });
    if (line.point && talk.about) mark(talk.about, readingTime(line.text) + 4500, 'talk', true);
  }
  // A short breath between two lines: longer before a hesitant answer, shorter when one cuts in on the other
  function breathe() {
    var line = talk.turns[turn], next = talk.turns[turn + 1];
    if (next) {
      silence();
      playing = setTimeout(carryOn, /^…/.test(next.text) ? 800 : /…$/.test(line.text) ? 150 : 350);
      return;
    }
    // The last line stays for as long as the mouse rests on whoever said it
    over = true;
    if (voice(line).matches('.pointing')) return;
    // The visitor has pointed at someone since it began: they would like to say something
    var waiting = [camper, player].find(function (button) { return button.matches('.pointing') && pointedAt > talk.began; });
    if (waiting) begin(waiting); else hush();
  }
  // They notice when the visitor changes the time of day or the latitude.
  var changes = { sky: [], latitude: [] }, noticing, spokenLatitude = null;
  function noticed(kind) {
    clearTimeout(noticing);
    noticing = setTimeout(function () {
      if (document.hidden || !running || kind === 'latitude' && latitude === null) return;
      var state = campState(), sky = kind !== 'latitude', now = Date.now(), list = changes[sky ? 'sky' : 'latitude'];
      // Only a Sun on the horizon is a real sunrise or sunset. Travelling can change the theme too.
      if ((kind === 'dawn' || kind === 'dusk') && (talk || Math.abs(state.sunAlt + .8) > 2)) return;
      if (kind === 'theme') { list.push(now); kind = state.polar ? 'stuck' : state.day ? 'day' : 'night'; }
      else if (!sky) {
        // A nudge is not a journey
        if (spokenLatitude !== null && Math.abs(latitude - spokenLatitude) < 4) return;
        var from = spokenLatitude === null ? place.lat : spokenLatitude;
        state.moved = Math.abs(latitude - from); state.north = latitude > from; state.crossed = latitude * from < 0;
        spokenLatitude = latitude; list.push(now);
      }
      while (list.length && now - list[0] > 60000) list.shift();
      state.flips = list.length; state.theme = chosenTheme;
      if ((kind === 'day' || kind === 'night') && state.flips > 2) kind = 'often';
      if (kind === 'latitude' && state.flips > 5) kind = 'wander';
      state.away = camper.hidden ? 'him' : player.hidden ? 'her' : '';
      var next = window.CampTalk.react(kind, state);
      if (next && !voice(next.turns[0]).hidden) converse(next);
    }, kind === 'latitude' ? 1100 : 700);
  }
  var pointedAt = 0;
  [camper,player].forEach(function(button){
    button.addEventListener('pointerenter',function(e){
      if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
      button.classList.add('pointing'); pointedAt = performance.now();
      if (!talk) begin(button);
    });
    ['pointerleave','pointercancel'].forEach(function(type){
      button.addEventListener(type,function(){ button.classList.remove('pointing'); if (talk && over) hush(); });
    });
    // A tap starts them off. Another one is for the impatient: it moves on to the next line, or to a new conversation.
    button.addEventListener('click',function(){
      if (talk && performance.now() - talk.began < 450) return;
      if (talk && talk.turns[turn + 1]) carryOn(); else begin(button);
    });
    button.addEventListener('focus',function(){ if (!talk && button.matches(':focus-visible')) begin(button); });
  });
  document.addEventListener('keydown',function(e){ if (e.key === 'Escape' && talk) { hush(); unmark('talk'); } });
  function greeted(button) { return button.matches('.pointing,:focus-visible,.speaking') ? 1 : 0; }
  // What the two of them are doing while they talk, for the drawing: 1 greets with a wave, 2 talks
  function manner() {
    var line = talk && turn >= 0 && voice(talk.turns[turn]).matches('.speaking') ? talk.turns[turn] : null, age = performance.now() - saidAt;
    var acts = { him: 0, her: 0, dog: greeted(dog), busy: !!talk, laugh: '', look: false, aim: null };
    if (!line) return acts;
    var length = readingTime(line.text);
    acts[line.who] = talk.hello && !turn ? 1 : 2;
    if (line.laugh && age > .4 * length && age < length + 400) acts.laugh = line.who === 'him' ? 'her' : 'him';
    acts.look = line.look && age < length;
    // An arm towards the real thing, if it is on the screen
    if (line.point && talk.about && age < 3400) {
      var p = project(landmark(talk.about, P.F));
      if (onScreen(p)) acts.aim = { who: line.who, x: p[0], y: p[1] };
    }
    return acts;
  }
  // The dog says nothing. He is simply delighted.
  var delight;
  dog.addEventListener('pointerenter',function(e){ if (e.pointerType === 'mouse' || e.pointerType === 'pen') dog.classList.add('pointing'); });
  ['pointerleave','pointercancel'].forEach(function(type){ dog.addEventListener(type,function(){ dog.classList.remove('pointing'); }); });
  dog.addEventListener('click',function(){
    dog.classList.add('speaking'); said.textContent = 'The dog jumps up, wagging his tail.';
    clearTimeout(delight); delight = setTimeout(function(){ dog.classList.remove('speaking'); },4200);
    if (!running) draw(performance.now());
  });
  // The snow and the ground stay dark enough behind the introduction for its text to be read.
  var open = 0;
  function drawGround(hz,sunAlt,t,F) {
    var day=clamp01((sunAlt+8)/14), climate=land.climate(Math.asin(F.U[2])*R2D,eph.sunLongitude);
    open+=((exploring ? 1 : 0)-open)*(reduceMotion.matches ? 1 : .08);
    var snow=climate.snow, white=mixC([150,164,184],[222,229,237],open);
    var top=mixC(mixC([10,16,26],[34,44,64],snow),mixC(climate.grass,white,snow*.96),day);
    var gg=ctx.createLinearGradient(0,Math.min(hz.y,H-1),0,H);
    gg.addColorStop(0,rgb(top));
    gg.addColorStop(.46,rgb(mixC(mixC([5,9,17],[14,21,36],snow),mixC(mixC([45,62,54],climate.grass,.18),[88,104,130],snow*.9),day)));
    gg.addColorStop(1,rgb(mixC([2,4,10],mixC([16,27,34],[30,42,60],snow),day)));
    ctx.fillStyle=gg;
    if(P.radius) {
      ctx.beginPath();ctx.rect(0,0,W,H);
      ctx.moveTo(P.cx+P.radius,P.center);
      ctx.arc(P.cx,P.center,P.radius,0,Math.PI*2);
      ctx.fill('evenodd');
    } else ctx.fillRect(0,hz.y,W,H-hz.y);
    var camp=landscapePoint(campBearing()), size=camp ? campScale()*landscapeLens(camp[2]) : 1;
    var people=land.draw({ W:W, H:H, t:t, sunAlt:sunAlt, sunBearing:sunFromCamp(F), haze:skyColours(sunAlt)[2], ground:top, climate:climate,
      point:landscapePoint, onScreen:onScreen, lens:landscapeLens, radius:P.radius, cx:P.cx, center:P.center,
      camp:camp, scale:size, greet:manner() });
    placeFriend(camper,people && people.him,size,22);
    placeFriend(player,people && people.her,size,22);
    if(people && people.dog) {
      // The dog stands in front of the people, so his button is on top. On a small screen it starts below their middles.
      var near=people.him || people.her, reach=Math.round(Math.max(6,Math.min(22,near ? (people.dog[1]-near[1])*.6 : 22)));
      placeFriend(dog,people.dog,size,reach);
      if(dog.style.height!==reach+22+'px')dog.style.height=reach+22+'px';
    } else dog.hidden=true;
    if(people) {
      var xs=people.box.map(function(p){return p[0];}), ys=people.box.map(function(p){return p[1];});
      labelBoxes.push([Math.min.apply(0,xs),Math.min.apply(0,ys),Math.max.apply(0,xs)-Math.min.apply(0,xs),Math.max.apply(0,ys)-Math.min.apply(0,ys)]);
    }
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
  // Sunrise before now and sunset after it at a place, or the next pair if the Sun is down.
  // Both are for the Sun's upper edge, found in ten-minute steps and then narrowed down.
  function sunTimes(lat, lon, t) {
    var alt = window.DayNight && window.DayNight.sunAltitude;
    if (!alt) return null;
    function up(ms) { return alt(lat, lon, ms) > -0.833; }
    function edge(a, b) {
      for (var k = 0; k < 12; k++) { var mid = (a + b) / 2; if (up(mid) === up(a)) a = mid; else b = mid; }
      return (a + b) / 2;
    }
    var step = 600000, day = 86400000, rise = null, set = null, s;
    if (!up(t)) {                                    // the Sun is down: give the next day instead
      for (s = t; s < t + day; s += step) if (up(s + step)) { rise = edge(s, s + step); break; }
      for (s = rise === null ? t + day : rise + step; s < t + 2 * day; s += step) if (!up(s)) { set = edge(s - step, s); break; }
      return { rise: rise, set: set };
    }
    for (s = t; s > t - day; s -= step) if (!up(s - step)) { rise = edge(s - step, s); break; }
    for (s = t; s < t + day; s += step) if (!up(s + step)) { set = edge(s, s + step); break; }
    return { rise: rise, set: set };
  }
  function fmtLeft(ms) {
    var min = Math.max(0, Math.round(ms / 60000)), h = Math.floor(min / 60), m = min % 60;
    return (h ? h + ' h ' : '') + m + ' min';
  }
  function fmtDate(ms) {
    return new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
  }
  // The day the Sun next rises on a polar night, or next sets on a midnight Sun
  function polarEnd(lat, state, t) {
    var alt = window.DayNight.sunAltitude;
    // Seen from the North Pole, the Sun's altitude is its declination.
    for (var ms = t; ms < t + 370 * 86400000; ms += 10800000) if (polarDay(lat, alt(90, 0, ms)) !== state) return ms;
    return t;
  }
  // The same Sun, place and moment as the one drawn in the sky.
  function updateSunInfo(up, ll, t) {
    if (!sunBox) return;
    var polar = polarDay(ll.lat, sunDeclination());
    sunBox.hidden = !up || chosenTheme !== 'light';      // it belongs to the day view alone
    if (sunBox.hidden) return;
    var st = polar ? null : sunTimes(ll.lat, ll.lon, t), end = polar && fmtDate(polarEnd(ll.lat, polar, t));
    function fmt(ms) { return ms ? fmtTime(ms, observerClock(ms).hours) : '—'; }
    var left = polar ? 'All day' : !st ? 'Unavailable' : st.set ? fmtLeft(st.set - t) : '24 h+';
    sunBox.querySelector('.sun-box-left').textContent = left;
    sunBox.querySelector('.sun-rise').textContent = fmt(st && st.rise);
    sunBox.querySelector('.sun-set').textContent = polar ? end : fmt(st && st.set);
    sunBox.querySelector('.sun-box-zone').textContent = (latitude !== null ? latitudeText(latitude) : place.mumbai ? 'Mumbai' : place.opposite ? 'Opposite side of Earth' : 'Your sky') +
      ', ' + (polar ? 'midnight Sun' : observerClock(t).label.trim() || 'local time');
    var fraction = st && st.rise && st.set ? clamp01((t - st.rise) / (st.set - st.rise)) : +!!polar;
    sunBox.querySelector('.sun-box-bar span').style.setProperty('--day', 100 * fraction + '%');
  }
  function listJoin(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }
  function updateCaption() {
    if (!liveText) return;
    var t = Date.now(), ll = { lat: targetLatitude(), lon: rev(place.lon + 180) - 180 };
    var isDay = sunUpAt(ll.lat, ll.lon);
    land.settle(isDay);
    updateSunInfo(isDay, ll, t);
    if (artBtn) artBtn.hidden = isDay;
    if (travelling()) {
      updatePaths(false);
      liveText.textContent = tween.label || 'Turning the sky…';
      return;
    }
    var F = frameAt(ll.lat, currentGmst());
    var up = [];
    if (altOf(moonFor(F), F) > 0) up.push('the Moon');
    eph.planets.forEach(function (p) { if (dot(p.v, F.U) > 0.05 && (isDay ? p.mag < -3.5 : p.mag < 1.8)) up.push(p.name); });
    var also = up.length && !narrow() && !place.opposite ? ' · Also up: ' + listJoin(up) + '.' : '';
    var clock = observerClock(t);
    var where = Math.abs(ll.lat).toFixed(0) + '° ' + (ll.lat >= 0 ? 'N' : 'S') + ', ' + Math.abs(ll.lon).toFixed(0) + '° ' + (ll.lon >= 0 ? 'E' : 'W');
    updatePaths(isDay, ll, t, F);
    var spot = latitude !== null ? latitudeText(latitude) : place.mumbai ? 'Mumbai' : where;
    var mode = place.opposite ? 'Live · Opposite side of Earth' : 'Live';
    if (latitude !== null) {
      var polar = polarDay(latitude, sunDeclination());
      also = polar ? ' · ' + (polar === 'night' ? 'Polar night' : 'Midnight Sun') + ' until ' + fmtDate(polarEnd(latitude, polar, t)) : land.seasonName(latitude, eph.sunLongitude).replace(/^./, ' · $&');
    }
    liveText.textContent = mode + '\u00a0· ' + spot + '\u00a0· ' + fmtTime(t, clock.hours) + clock.label + (exploring ? also : '');
    if (also && !exploring) {
      var extra = document.createElement('span');
      extra.textContent = also.replace(' · ', '');
      liveText.append(' ', extra);
    }
  }

  // ---------------------------------------------------------------
  // Animation
  // ---------------------------------------------------------------
  var running = false, visible = true, raf = 0, lastDraw = 0, lastCheck = 0;
  function ease(k) { return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; }
  function angLerp(a, b, t) { var d = ((b - a + 540) % 360) - 180; return a + d * t; }

  // Short camera moves start at once and settle gently; long journeys ease at both ends.
  function settleEase(k) { return 1 - Math.pow(1 - k, 4); }
  // Finish whatever the sky is doing, leaving the camera where it is now
  function endTween() {
    tween = null;
  }
  // Follow the slider smoothly, at the same pace on any display
  function followLatitude(dt) {
    if (shownLatitude === null) return false;
    var gap = targetLatitude() - shownLatitude;
    if (Math.abs(gap) < .02 || reduceMotion.matches) {
      shownLatitude = latitude;
      return true;
    }
    shownLatitude += gap * (1 - Math.exp(-dt / 130));
    return true;
  }

  // The ground sits a little lower on the home page than in the explorer. Slide between the two.
  function followGround(dt) {
    var goal = groundLevel();
    if (shownGround === null || Math.abs(goal - shownGround) < .5 || reduceMotion.matches) { shownGround = goal; return false; }
    shownGround += (goal - shownGround) * (1 - Math.exp(-dt / 150));
    return true;
  }

  var lastFrame = 0, scrolledAt = -1e4;
  window.addEventListener('scroll', function () { scrolledAt = performance.now(); }, { passive: true });
  function frame(t) {
    // Hold the picture still while the page itself is moving, so scrolling stays smooth
    if (!exploring && t - scrolledAt < 120) { raf = requestAnimationFrame(frame); return; }
    var dt = Math.max(0, Math.min(60, t - lastFrame)); lastFrame = t;
    var sliding = followGround(dt);
    steer(dt);
    glide(dt);
    var turning = latitude !== shownLatitude && followLatitude(dt);
    if (zoomMove) {
      var progress = clamp01((t - zoomMove.start) / 320);
      zoom = lerp(zoomMove.from, zoomMove.to, 1 - Math.pow(1 - progress, 3));
      if (progress === 1) zoomMove = null;
    }
    var moving = tween || sliding || zoomMove || turning || steering || coast || meteor || (drag && drag.moved) || land.moving();
    if (tween) {
      var k = clamp01((t - tween.t0) / tween.dur), e = (tween.ease || ease)(k);
      tween.e = e;
      var a = tween.v0, b = tween.v1;
      view = { az: rev(angLerp(a.az, b.az, e)), pan: rev(angLerp(a.pan, b.pan, e)), alt: lerp(a.alt, b.alt, e),
        cx: lerp(a.cx, b.cx, e), k: lerp(a.k, b.k, e) };
      if (k >= 1) { endTween(); updateCaption(); }
    }
    // ~30 fps when idle is plenty for twinkling and a slowly turning sky
    if (moving || t - lastDraw > 32) { draw(t); lastDraw = t; }
    // Once a minute: follow sunrise and sunset, re-aim, refresh the caption
    if (!tween && t - lastCheck > 60000) { lastCheck = t; recheck(); }
    if (running) raf = requestAnimationFrame(frame);
  }
  function update() {
    var should = visible && !document.hidden;
    if (should && !running) { running = true; lastCheck = performance.now(); recheck(); raf = requestAnimationFrame(frame); }
    else if (!should && running) { stopStick(); coast = null; running = false; cancelAnimationFrame(raf); clearMeteors(); }
  }

  function goTo(animate) {
    var v1 = viewFor();
    if (!animate || reduceMotion.matches || !running) {
      endTween(); shownLatitude = latitude; view = v1; draw(performance.now()); updateCaption(); return;
    }
    if (tween && tween.hop) { flyFrom(currentFrame(currentGmst()), v1, tween.label); return; }
    endTween();
    tween = { v0: view, v1: v1, t0: performance.now(), dur: 1400, e: 0 };
    updateCaption();
  }
  function recheck() {
    if (tween) return;
    refreshEphemeris(true);
    if (latitude !== null) { updateCaption(); return; }
    if (!exploring) {
      // Home has passed sunrise or sunset under a chosen theme: cross to the other side
      if (!!placeFor(chosenTheme).opposite !== !!place.opposite) { window.Sky.set(chosenTheme, true); return; }
      // Follow the Sun beside the introduction. While exploring the view stays where it is.
      if (chosenTheme === 'light') { goTo(true); return; }
    }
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
  var AREA = 0.2;       // a constellation covers an area, so it has no single altitude
  function candidates(F) {
    var list = [];
    function push(v, info, pr, con) { if (dot(v, F.U) < 0) return; var p = project(v); if (onScreen(p)) list.push({ v: v, p: p, info: info, pr: pr, con: con }); }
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
    if (CAT && sunAlt < -6) CAT.stars.forEach(function (st) { if (st.mag < 4.2) push(st.v, function () { return describeStar(st); }, 1 - st.mag * 0.1); });
    // Constellations, by their names in the sky (stars and planets near a name still win)
    if (CAT && sunAlt < -6) CAT.allCons.forEach(function (c) { push(c.v, function () { return describeConstellation(c); }, AREA, c.abbr); });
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
  // The constellation something lies in: that of the nearest star
  function constellationOf(v) {
    var best = null, d = -1;
    if (CAT) CAT.stars.forEach(function (st) { var q = dot(st.v, v); if (st.abbr && q > d) { d = q; best = st.abbr; } });
    return best;
  }
  function showCard(hit) {
    if (!card) return;
    chosenFigure = hit.con || constellationOf(hit.v);
    var info = hit.info();
    card.querySelector('.sky-card-title').textContent = info.title;
    card.querySelector('.sky-card-kind').textContent = info.kind || '';
    var dl = card.querySelector('dl');
    dl.innerHTML = '';
    var rows = hit.pr === AREA ? info.rows : info.rows.concat([['Altitude now', Math.max(0, altOf(hit.v, P.F)).toFixed(1) + '°']]);
    rows.forEach(function (r) {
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
    var released = steering;
    steering = null;
    startCoast(released.vx, -released.vy);
    stick.classList.remove('moving');
    stick.querySelector('.stick-thumb').style.transform = '';
  }
  function panBy(x, y) {
    if (!exploring) setExploring(true);
    if (tween) { endTween(); updateCaption(); }
    hideCard();
    view.pan = rev(view.pan + x);
    view.az = rev(view.az + x);
    view.alt = Math.max(0, Math.min(90, view.alt - y));
    if (resetBtn && resetBtn.hidden) { resetBtn.hidden = false; resize(); }
  }
  // Ease the stick up to speed, so the sky neither jerks nor stops dead
  function steer(dt) {
    if (!steering || !dt) return;
    var catchUp = reduceMotion.matches ? 1 : 1 - Math.exp(-dt / 90);
    steering.vx += (steering.x * 62 - steering.vx) * catchUp;
    steering.vy += (steering.y * 40 - steering.vy) * catchUp;
    if (Math.abs(steering.vx) + Math.abs(steering.vy) > .01) panBy(steering.vx * dt / 1000, steering.vy * dt / 1000);
  }
  // After a flick the sky keeps turning for a moment and slows down
  var coast = null;
  function startCoast(vx, vy) {
    var speed = Math.hypot(vx, vy), limit = Math.min(1, 90 / Math.max(1, speed));
    if (!reduceMotion.matches && speed > 4) coast = { x: vx * limit, y: vy * limit };
  }
  function glide(dt) {
    if (!coast || !dt) return;
    if (tween || drag || steering) { coast = null; return; }
    view.pan = rev(view.pan + coast.x * dt / 1000);
    view.az = rev(view.az + coast.x * dt / 1000);
    view.alt = Math.max(0, Math.min(90, view.alt + coast.y * dt / 1000));
    var slow = Math.exp(-dt / 260);
    coast.x *= slow; coast.y *= slow;
    if (Math.hypot(coast.x, coast.y) < .6) coast = null;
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
      steering = { id: e.pointerId, x: 0, y: 0, vx: 0, vy: 0 };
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

  var drag = null, hovered = null;
  function canvasXY(e) { var r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
  canvas.addEventListener('pointerdown', function (e) {
    if (!exploring || steering || drag) return;
    coast = null;
    drag = { pan: view.pan, focal: P.k, vx: 0, vy: 0, at: performance.now(), x: e.clientX, y: e.clientY, az: view.az, alt: view.alt, moved: false, touch: e.pointerType !== 'mouse', id: e.pointerId };
  });
  window.addEventListener('pointermove', function (e) {
    if (!drag) {
      if (exploring && e.target === canvas && e.pointerType === 'mouse') {
        var q = canvasXY(e), hit = tagAt(q) ? null : pick(q[0], q[1]);
        canvas.style.cursor = preview || hit || tagAt(q) ? 'pointer' : 'grab';
        hovered = hit && hit.pr !== AREA ? { v: hit.v, name: hit.info().title.replace(/^The /, ''), at: q } : null;
      } else hovered = null;
      return;
    }
    if (e.pointerId !== drag.id) return;
    var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved && Math.abs(dx) + Math.abs(dy) < 6) return;

    if (travelling()) return;
    if (!drag.moved) { drag.moved = true; hideCard(); canvas.style.cursor = 'grabbing'; try { canvas.setPointerCapture(drag.id); } catch (err) {} }
    if (tween) endTween();
    // Bearings crowd together towards the zenith, so the same drag turns further there
    var turn = dx / drag.focal * R2D / Math.max(.35, cosd(drag.alt));
    var az = rev(drag.az - turn), alt = Math.max(0, Math.min(90, drag.alt + dy / drag.focal * R2D));
    var now = performance.now(), gap = Math.max(1, now - drag.at), weight = 1 - Math.exp(-gap / 45);
    drag.vx = lerp(drag.vx, (rev(az - view.az + 180) - 180) / gap * 1000, weight);
    drag.vy = lerp(drag.vy, (alt - view.alt) / gap * 1000, weight);
    drag.at = now;
    view.pan = rev(drag.pan - turn);
    view.az = az;
    view.alt = alt;
    if (resetBtn) resetBtn.hidden = false;
  });
  window.addEventListener('pointercancel', function (e) {
    if (drag && drag.id === e.pointerId) { drag = null; canvas.style.cursor = exploring ? 'grab' : ''; }
  });
  window.addEventListener('pointerup', function (e) {
    if (!drag || drag.id !== e.pointerId) return;
    var wasDrag = drag.moved, last = drag; drag = null;
    if (wasDrag && performance.now() - last.at < 60) startCoast(last.vx, last.vy);
    canvas.style.cursor = '';
    if (wasDrag) return;
    if (e.target !== canvas) return;
    var q = canvasXY(e), tag = tagAt(q), hit = !tag && pick(q[0], q[1]);
    if (tag) { hideCard(); turnTo(tag); return; }
    if (hit) {
      selectPath(null);
      showCard(hit);
      canvas.dispatchEvent(new Event('sky-object-activate', { bubbles: true }));
    } else {
      hideCard();
      var path = pathAt(e);
      selectPath(path, q, e.pointerType !== 'mouse');
    }
  });
  var zoomIn = document.getElementById('sky-in'), zoomOut = document.getElementById('sky-out');
  function setZoom(level) {
    zoomLevel = Math.max(-2, Math.min(6, level));
    zoomIn.disabled = zoomLevel === 6;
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
    var camp = tween ? null : landscapePoint(campBearing()), before = zoom;
    setZoom(zoomLevel + step);
    resetBtn.hidden = false;
    // Near the horizon, turn just enough to keep the camp in the picture as it grows.
    if (camp && onScreen(camp) && view.alt < 30) {
      var k = Math.pow(1.25, zoomLevel) * view.k, half = Math.min(W / 2, 132 * campScale() * landscapeLens(camp[2]) * k / view.k / before);
      var x = Math.max(half, Math.min(W - half, view.cx * W + (camp[0] - view.cx * W) * k / view.k / before));
      var turn = 2 * (Math.atan((camp[0] - view.cx * W) / 2 / before / view.k) - Math.atan((x - view.cx * W) / 2 / k)) * R2D;
      if (Math.abs(turn) > .1) tweenView(Object.assign({}, view, { pan: view.pan + turn, az: view.az + turn }), 420);
    }
  }
  zoomIn.addEventListener('click', function () { changeZoom(1); });
  zoomOut.addEventListener('click', function () { changeZoom(-1); });

  if (resetBtn) resetBtn.addEventListener('click', function () {
    stopStick();
    setZoom(0);
    selectPath(null);
    resetBtn.hidden = true; hideCard();
    goHome();
  });

  // The sky only responds to dragging and clicking after "Explore the sky"
  if (exploreBtn) exploreBtn.addEventListener('click', function () { setExploring(!exploring); });
  var previousScroll = 0;
  // Entering at night keeps the direction already in view
  function exploreFrame(reset) {
    if (chosenTheme === 'light') return wideView();
    return nightView(reset ? viewFor().az : view.az);
  }
  function tweenView(v1, dur) {
    endTween();
    coast = null;
    if (reduceMotion.matches || !running) { view = v1; draw(performance.now()); return; }
    tween = { v0: view, v1: v1, t0: performance.now(), dur: dur, ease: settleEase, e: 0 };
  }
  function showSky() {
    if (hero.getBoundingClientRect().top < -10) {
      hero.scrollIntoView({ block: 'start', behavior: reduceMotion.matches ? 'instant' : 'smooth' });
    }
  }
  function setExploring(on) {
    hideNotice();
    stopStick();
    drag = null;
    coast = null;
    openControls(false);
    if (travelling()) { view = tween.v1; endTween(); }
    if (on) previousScroll = window.scrollY;
    exploring = on;

    document.documentElement.classList.toggle('sky-mode', on);
    var nav = document.querySelector('.nav');
    nav.querySelector('.nav-links').inert = on;
    if (nav.animate && !reduceMotion.matches) {
      var frames = [{clipPath:'inset(0 round 999px)'}, {clipPath:'inset(calc(50% - 24px) 7px calc(50% - 24px) calc(100% - 55px) round 999px)'}];
      nav.animate(on ? frames : frames.reverse(), {duration:on ? 220 : 350, easing:'cubic-bezier(.16,1,.3,1)'});
    }
    if (hero) {
      hero.classList.toggle('exploring', on);
      hero.querySelector('.hero-inner').inert = on;
      if (!on) window.scrollTo({top: previousScroll, behavior: 'instant'});
      resize();

    }
    if (on) {
      syncLatitude();
      tweenView(exploreFrame(), 900);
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
      goHome();
    }
  }
  document.addEventListener('keydown', function (e) {
    if (exploring && e.key === 'Escape' && !e.defaultPrevented && !highlight()) {
      setExploring(false);
      (oneMenu.matches ? menuBtn : exploreBtn).focus({preventScroll:true});
    }
  });


  // Change the home location and fly there from wherever the view is now
  function flyTo(o, label) {
    stopStick();
    refreshEphemeris();
    var from = currentFrame(currentGmst());
    origin = place = o;
    restoreLatitude();
    shownLatitude = null;                          // the flight itself covers the change
    pinned = focused = preview = null;
    solarTip.hidden = true;
    pathKey = '';
    setZoom(0);
    if (resetBtn) resetBtn.hidden = true;
    hideCard();
    place = placeFor(chosenTheme);
    flyFrom(from, exploring ? exploreFrame(true) : viewFor(), label);
  }
  function flyFrom(A, v1, label) {
    endTween();
    if (reduceMotion.matches || !running) {
      view = v1; draw(performance.now()); updateCaption(); return;
    }
    // Longer trips take longer
    var ang = Math.acos(Math.max(-1, Math.min(1, dot(A.U, currentFrame(currentGmst()).U))));
    tween = { v0: view, v1: v1, t0: performance.now(), dur: 1600 + 2600 * ang / Math.PI, hop: A, e: 0, label: label };
    updateCaption();
  }
  function travelLabel() {
    return latitude !== null ? 'Turning to the ' + (chosenTheme === 'light' ? 'day' : 'night') + ' side of Earth…' :
      place.opposite ? 'Crossing to the opposite side of Earth…' : 'Returning to ' + (place.mumbai ? 'Mumbai…' : 'your sky…');
  }
  function currentLongitude() { return place.lon - (tween && tween.spin ? tween.spin * (1 - tween.e) : 0); }
  // Leave the chosen latitude. The theme may belong on a different meridian at home.
  function goHome() {
    var lon = currentLongitude(), lat = currentLatitude();
    restoreLatitude();
    place = placeFor(chosenTheme);
    var v1 = exploring ? exploreFrame(true) : viewFor();
    if (Math.abs(rev(place.lon - lon + 180) - 180) > .01) { shownLatitude = null; turnFrom(lon, lat, true, v1); }
    else if (exploring) { tweenView(v1, 700); updateCaption(); }
    else goTo(true);
  }
  var TURN_TIME = 4600;
  // Travel round the Earth to a place on another meridian: heading east, the Sun sets in the
  // west and the stars wheel about the pole, which moves only as the latitude does.
  function turnFrom(lon, lat, interrupted, v1) {
    var spin = rev(place.lon - lon);
    if (interrupted && spin > 200) spin -= 360;    // changed their mind: go back the short way
    if (spin > 359.5) spin -= 360;
    endTween();
    if (reduceMotion.matches || !running) {
      view = v1; draw(performance.now()); updateCaption(); return;
    }
    tween = { v0: view, v1: v1, t0: performance.now(), dur: 1400 + (TURN_TIME - 1400) * Math.min(1, Math.abs(spin) / 150),
      spin: spin || 1e-9, lat: lat, e: 0, label: travelLabel() };
    updateCaption();
  }

  // Where the Sun never sets or never rises, the day and night button has no other side to go to. Say why.
  var notice = document.getElementById('sky-notice'), noticeTimer;
  function hideNotice() { clearTimeout(noticeTimer); notice.classList.remove('show'); }
  function polarNotice(theme) {
    var state = exploring && latitude !== null && polarDay(latitude, sunDeclination());
    if (!state) { hideNotice(); return; }
    var dark = state === 'night', asked = (theme === 'dark') === dark, end = fmtDate(polarEnd(latitude, state, Date.now()));
    notice.querySelector('strong').textContent = dark ? 'It is always night here at this time of year' : 'It is always day here at this time of year';
    notice.querySelector('span').textContent = 'At ' + latitudeText(latitude) + (dark ? ' the Sun stays below the horizon until ' : ' the Sun does not set until ') + end +
      ', because this end of Earth is tilted ' + (dark ? 'away from it.' : 'towards it.') +
      (asked ? '' : ' To see ' + (dark ? 'daylight' : 'the night') + ' now, move the slider towards the ' + (latitude > 0 ? 'South' : 'North') + ' Pole.');
    notice.classList.add('show');
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(hideNotice, 9000);
  }
  if (notice) {
    document.getElementById('latitude').addEventListener('input', hideNotice);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') hideNotice(); });
  }

  window.Sky = {
    lookIn: function () {
      if (!running || reduceMotion.matches || exploring || tween) return;
      var target = view;
      view = Object.assign({}, target, { az: target.az - 18, pan: target.pan - 18 });
      tweenView(target, 1700);
      draw(performance.now());
    },
    set: function (theme, animate, byVisitor) {
      if (byVisitor) noticed('theme');
      else if (chosenTheme && theme !== chosenTheme && !exploring) noticed(theme === 'light' ? 'dawn' : 'dusk');
      stopStick();
      coast = null;
      var interrupted = travelling(), hop = tween && tween.hop;
      var lon = currentLongitude(), lat = currentLatitude();
      var from = hop && currentFrame(currentGmst());
      chosenTheme = theme;
      if (!exploring) { setZoom(0); restoreLatitude(); }
      place = placeFor(theme);
      if (exploring && latitude === null) syncLatitude();
      if (animate) polarNotice(theme);
      // While exploring, keep the exact camera and zoom unless the Sun would be out of view.
      var destination = exploring ? Object.assign({}, tween ? tween.v1 : view) : viewFor();
      if (exploring && sunUpAt(targetLatitude(), place.lon)) {
        setupProjection(frameAt(targetLatitude(), currentGmst()), destination);
        if (!onScreen(project(eph.sun), -40)) { setZoom(0); destination = wideView(); }
      }
      if (!animate) { endTween(); refreshEphemeris(true); view = destination; draw(performance.now()); updateCaption(); return; }
      if (hop) flyFrom(from, destination, travelLabel());
      else if (latitude !== null && !interrupted && place.lon === lon) updateCaption();   // polar day or night
      else turnFrom(lon, lat, interrupted, destination);
    },
    useLocation: function (lat, lon) { flyTo({ lat: lat, lon: lon, mumbai: false }, 'Travelling to the sky above you…'); },
    useMumbai: function () { window.DayNight.follow(MUMBAI.lat, MUMBAI.lon); flyTo(MUMBAI, 'Travelling back to Mumbai…'); }
  };

  var slider=document.getElementById('latitude');
  var latLabel=document.getElementById('latitude-value');
  function latitudeText(lat) {
    return lat===0?'Equator':Math.abs(lat).toFixed(1).replace(/\.0$/,'')+'° '+(lat>0?'N':'S');
  }
  function syncLatitude() {
    var lat=targetLatitude();
    slider.value=-lat;
    slider.setAttribute('aria-valuetext',latitudeText(lat));
    latLabel.textContent=latitudeText(lat);
  }
  // On phones and tablets every control but the joystick waits in one panel, opened by one button.
  // The latitude slider moves into it there, and back to the top of the sky on a desktop.
  var menuBtn = document.getElementById('sky-menu'), menuPanel = document.getElementById('sky-panel');
  var oneMenu = window.matchMedia('(max-width: 819.98px), (orientation: portrait) and (max-width: 1319.98px), (max-height: 500px), (pointer: coarse) and (max-width: 1399.98px)');
  function openControls(on) {
    if (on) {
      var b = menuBtn.getBoundingClientRect(), h = hero.getBoundingClientRect();
      menuPanel.classList.toggle('below', b.top - h.top < h.height / 2);
    }
    menuPanel.classList.toggle('open', on);
    menuBtn.setAttribute('aria-expanded', String(on));
  }
  function seatControls() {
    openControls(false);
    var latitudePanel = hero.querySelector('.latitude-panel');
    if (oneMenu.matches) menuPanel.appendChild(latitudePanel);
    else hero.insertBefore(latitudePanel, hero.querySelector('.hero-scrim'));
  }
  seatControls();
  oneMenu.addEventListener('change', seatControls);
  menuBtn.addEventListener('click', function () { openControls(!menuPanel.classList.contains('open')); });
  document.addEventListener('pointerdown', function (e) {
    if (menuPanel.classList.contains('open') && !e.target.closest('.sky-actions, .sky-stick')) openControls(false);
  });
  document.addEventListener('focusin', function (e) {
    if (menuPanel.classList.contains('open') && !e.target.closest('.sky-actions, .sky-stick')) openControls(false);
  });
  // Escape closes the panel first, and only then the explorer
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape' || !menuPanel.classList.contains('open')) return;
    e.preventDefault(); e.stopPropagation();
    openControls(false); menuBtn.focus({ preventScroll: true });
  }, true);
  function restoreLatitude() { latitude = spokenLatitude = null; syncLatitude(); }
  slider.addEventListener('input', function () {
    if (travelling()) { view = tween.v1; endTween(); }
    if (shownLatitude === null) shownLatitude = place.lat;
    latitude = -Number(slider.value);
    syncLatitude();
    // The camera stays where it points. Only the sky turns, about the east-west line.
    if (reduceMotion.matches || !running) shownLatitude = latitude;
    resetBtn.hidden = false;
    noticed('latitude');
    mark('Polaris', 7000, 'pole', true); mark('Sigma Octantis', 7000, 'pole', true);
    pathKey = ''; hideCard(); updateCaption();
    if (!running) draw(performance.now());
  });
  // The altitude of the star, planet or Moon under the mouse
  function drawHovered(F) {
    if (!hovered) return;
    var p = project(hovered.v);
    if (!exploring || preview || travelling() || (drag && drag.moved) || !onScreen(p) || Math.hypot(p[0] - hovered.at[0], p[1] - hovered.at[1]) > 34) return;
    var reading = hovered.name + ' · altitude ' + Math.max(0, altOf(hovered.v, F)).toFixed(1) + '°';
    ctx.save(); ctx.font = '500 13px system-ui'; ctx.textAlign = 'center';
    var w = ctx.measureText(reading).width, x = Math.max(w / 2 + 8, Math.min(W - w / 2 - 8, p[0])), y = p[1] < 130 ? p[1] + 32 : p[1] - 20;
    ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.strokeStyle = '#09172c'; ctx.strokeText(reading, x, y);
    ctx.fillStyle = '#eef2fa'; ctx.fillText(reading, x, y); ctx.restore();
    // Take the place of the ordinary label
    labelBoxes.push([x - w / 2 - 4, y - 15, w + 8, 21], [p[0] - 14, p[1] - 14, 60, 34]);
  }

  var textBoxes = [], barBoxes = [];
  // Split at a paragraph boundary, never through a line or a tap target.
  function reserveCampSpace() {
    var inner=hero.querySelector('.hero-inner');
    var parts=Array.from(inner.querySelectorAll('h1,.hero-line,.hero-cta,.hero-links'));
    var root=hero.getBoundingClientRect().top;
    var old=inner.querySelector('.camp-gap');
    if(old)old.classList.remove('camp-gap');
    laidGround=null;
    if(stacked.matches){ layGround(); return; }
    if(W>=1180)return;
    var floor=groundLevel(), scale=campScale();
    var top=floor-78*scale, bottom=floor+46*scale;
    var first=parts.find(function(el){
      return el.getBoundingClientRect().bottom-root>top;
    });
    if(first) {
      var before=first.getBoundingClientRect().top-root;
      if(before<bottom) {
        first.style.setProperty('--camp-gap',(bottom-before)+'px');
        first.classList.add('camp-gap');
      }
    }
  }
  function resize() {
    tipLayout = words = null;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = canvas.clientWidth; H = canvas.clientHeight;
    if (canvas.width !== Math.round(W * dpr)) canvas.width = Math.round(W * dpr);
    if (canvas.height !== Math.round(H * dpr)) canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!exploring && hero) { reserveCampSpace(); shownGround = groundLevel(); }
    // Labels must not sit under the intro text or the caption
    var cr = canvas.getBoundingClientRect();
    function boxes(sel) {
      return Array.prototype.map.call(document.querySelectorAll(sel), function (el) {
        var r = el.getBoundingClientRect();
        return [r.left - cr.left - 10, r.top - cr.top - 10, r.width + 20, r.height + 20];
      });
    }
    textBoxes = boxes('.hero-text');
    barBoxes = boxes('.sky-actions, .sky-zoom, .sky-caption, .sky-stick, .latitude-panel, .sun-box').filter(function (r) { return r[2] > 20; });
  }

  resize();
  refreshEphemeris(true);
  chosenTheme = currentTheme();
  place = placeFor(chosenTheme);
  land.settle(sunUpAt(place.lat, place.lon), true);
  view = viewFor();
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
    if (sunBox) measure.observe(sunBox);
  }
  var rt;
  window.addEventListener('resize', function () {
    stopStick();
    clearTimeout(rt);
    rt = setTimeout(function () {
      // A phone's toolbar sliding away while scrolling changes nothing here
      if (!exploring && stacked.matches && canvas.clientWidth === W && canvas.clientHeight === H) return;
      resize();
      if (!tween && !exploring) view = viewFor();
      if (exploring && !tween) {
        var framing=exploreFrame();
        Object.assign(framing,{pan:view.pan,az:view.az,alt:view.alt});
        view=framing;
      }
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
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { resize(); draw(performance.now()); });
})();
