/* ------------------------------------------------------------------
   The land under the live sky: hills, trees, the camp and its two people.

   Everything stands on the horizon. Each object is placed by its distance
   along the horizon's own curve and turned to stand upright on it, so
   nothing leaves the ground when the camera pans, tilts or zooms.

   The season comes from the latitude and the Sun's position along the
   ecliptic. It sets the grass, snow, leaves, kinds of tree and clothing.
   Distances are in units of about 4.4 cm: a person is 40 units tall.
------------------------------------------------------------------- */
window.createLandscape = function (ctx, reduceMotion) {
  'use strict';

  var D2R = Math.PI / 180, TAU = Math.PI * 2;
  function clamp01(x) { return Math.max(0, Math.min(1, x)); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smooth(a, b, x) { var k = clamp01((x - a) / (b - a)); return k * k * (3 - 2 * k); }
  function mix(a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; }
  function css(c, a) { return 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + (a === undefined ? 1 : a) + ')'; }

  // ---------------------------------------------------------------
  // Climate: a smooth estimate for land near sea level, good enough to
  // tell a Mumbai December from a European or an Antarctic one
  // ---------------------------------------------------------------
  function climate(lat, sunLongitude) {
    var a = Math.abs(lat), south = lat < 0, s = Math.sin(a * D2R);
    // The local year: 0 at the spring equinox, 90 at midsummer
    var year = (sunLongitude + (south ? 180 : 0) + 720) % 360;
    // The coldest and warmest weeks follow the solstices by about a month
    var temp = 27 - 44 * s * s * s - (south ? 25 * smooth(60, 80, a) : 0) + 19 * s * s * Math.sin((year - 28) * D2R);
    var snow = Math.max(smooth(2, -3, temp), smooth(80, 86, a), south ? smooth(62, 68, a) : 0);
    var deciduous = smooth(27, 38, a), leaves = smooth(15, 50, year) * (1 - smooth(215, 238, year));
    var autumn = deciduous * smooth(182, 215, year);
    // The tropics away from the equator are dry from winter until the rains
    var dry = smooth(6, 14, a) * (1 - smooth(26, 34, a)) * (year > 180 ? smooth(225, 350, year) : 1 - smooth(70, 100, year));
    var grass = mix([92, 114, 70], [150, 140, 94], dry * .75);
    grass = mix(grass, [140, 124, 78], autumn * .5);
    grass = mix(grass, [124, 118, 92], deciduous * smooth(9, 0, temp));
    grass = mix(grass, [118, 116, 90], smooth(62, 70, a));
    var limit = south ? 1 - smooth(50, 56, a) : 1;
    return {
      lat: lat, year: year, temp: temp, snow: snow, leaves: lerp(1, leaves, deciduous), autumn: autumn, grass: grass,
      palm: 1 - smooth(24, 33, a), broad: (1 - smooth(52, 61, a)) * limit, fir: smooth(34, 46, a) * (1 - smooth(66, 72, a)) * limit
    };
  }
  function seasonName(lat, sunLongitude) {
    if (Math.abs(lat) < 23.44) return '';
    return ['Spring', 'Summer', 'Autumn', 'Winter'][Math.floor(((sunLongitude + (lat < 0 ? 180 : 0)) % 360) / 90)];
  }

  // ---------------------------------------------------------------
  // Light: colours are written for daylight and darken towards blue
  // ---------------------------------------------------------------
  var light = 1, dusk = 0, nearby = 1;       // the lantern and the Moon keep the camp a little brighter
  function lit(c, a) {
    var night = [(c[0] * .31 + 9) * nearby, (c[1] * .33 + 12) * nearby, (c[2] * .39 + 20) * nearby];
    var day = dusk ? mix(c, [c[0] * .92 + 16, c[1] * .74 + 12, c[2] * .66 + 12], dusk) : c;
    return css(mix(night, day, light), a);
  }
  function dim(c, k) { return [c[0] * k, c[1] * k, c[2] * k]; }

  var paths = new Map();
  function shape(d, fill, edge, width) {
    var path = paths.get(d);
    if (!path) paths.set(d, path = new Path2D(d));
    if (fill) { ctx.fillStyle = fill; ctx.fill(path); }
    if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = width || 1; ctx.stroke(path); }
  }
  function line(points, colour, width) {
    ctx.strokeStyle = colour; ctx.lineWidth = width; ctx.beginPath();
    for (var i = 0; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
    ctx.stroke();
  }
  function oval(x, y, w, h, colour, turn) {
    ctx.fillStyle = colour; ctx.beginPath(); ctx.ellipse(x, y, w, h, turn || 0, 0, TAU); ctx.fill();
  }
  function glow(x, y, r, strength, flat) {
    ctx.save(); ctx.translate(x, y); ctx.scale(1, flat || 1);
    var g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, 'rgba(255,206,132,' + strength + ')');
    g.addColorStop(.35, 'rgba(255,160,76,' + strength * .4 + ')');
    g.addColorStop(1, 'rgba(255,130,50,0)');
    ctx.fillStyle = g; ctx.fillRect(-r, -r, 2 * r, 2 * r); ctx.restore();
  }
  // Soft-edged smoke, steam and breath
  function puff(x, y, r, colour, alpha) {
    var g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, css(colour, alpha)); g.addColorStop(.5, css(colour, alpha * .4)); g.addColorStop(1, css(colour, 0));
    ctx.fillStyle = g; ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  // Draw something at an opacity, or not at all
  function faded(alpha, draw) {
    if (alpha < .01) return;
    var before = ctx.globalAlpha;
    ctx.globalAlpha = before * Math.min(1, alpha); draw(); ctx.globalAlpha = before;
  }

  // ---------------------------------------------------------------
  // Trees, grown once from a fixed seed
  // ---------------------------------------------------------------
  var seed = 937;
  function random() { seed = seed * 16807 % 2147483647; return seed / 2147483647; }
  function between(a, b) { return lerp(a, b, random()); }

  function growBroad() {
    var trunk = new Path2D(), twigs = new Path2D(), crown = new Path2D(), sunny = new Path2D();
    (function branch(x, y, angle, length, depth) {
      var ex = x + Math.sin(angle) * length, ey = y - Math.cos(angle) * length;
      var path = depth < 2 ? trunk : twigs;
      path.moveTo(x, y); path.quadraticCurveTo(x + Math.sin(angle * .5) * length * .5, y - length * .5 * Math.cos(angle * .5), ex, ey);
      if (depth > 1) {
        var r = between(1.7, 2.9);
        crown.moveTo(ex + r * 1.2, ey); crown.ellipse(ex, ey, r * 1.2, r, 0, 0, TAU);
        r *= .55; sunny.moveTo(ex - .7 + r * 1.3, ey - 1); sunny.ellipse(ex - .7, ey - 1, r * 1.3, r, 0, 0, TAU);
      }
      if (depth === 4) return;
      var forks = depth ? 2 + (random() < .45) : 3;
      for (var i = 0; i < forks; i++) branch(ex, ey, angle * .75 + lerp(-.72, .72, (i + between(.15, .85)) / forks), length * between(.62, .82), depth + 1);
    })(0, 1, between(-.08, .08), between(7, 8.5), 0);
    return { trunk: trunk, twigs: twigs, crown: crown, sunny: sunny };
  }
  function growFir() {
    var body = new Path2D(), snow = new Path2D(), tiers = 9, height = between(23, 28), left = [], right = [];
    for (var i = 0; i < tiers; i++) {
      var y = -2.4 - (height - 2.4) * i / tiers, reach = (4.9 - 4.5 * i / tiers) * between(.84, 1.1), drop = between(.5, 1.3);
      var other = reach * between(.84, 1.1), up = y - height / tiers * .95;
      left.push([-reach, y + drop], [-reach * .4, up + .7]); right.push([other, y + drop], [other * .4, up + .7]);
      [[-reach, 1], [other, -1]].forEach(function (side) {
        snow.moveTo(side[0], y + drop - .1); snow.quadraticCurveTo(side[0] * .55, y - .7, side[0] * .3, up + .8);
        snow.lineTo(side[0] * .12, up + 1.5); snow.quadraticCurveTo(side[0] * .5, y + .3, side[0], y + drop - .1);
      });
    }
    body.moveTo(-.55, 1); body.lineTo(-.55, -2.4);
    left.forEach(function (p) { body.lineTo(p[0], p[1]); }); body.lineTo(0, -height - 1.5);
    right.reverse().forEach(function (p) { body.lineTo(p[0], p[1]); }); body.lineTo(.55, -2.4); body.lineTo(.55, 1); body.closePath();
    return { body: body, snow: snow };
  }
  function growPalm() {
    var trunk = new Path2D(), fronds = new Path2D(), height = between(17, 24), bend = between(-4, 4);
    trunk.moveTo(-.65, 1); trunk.quadraticCurveTo(bend * .2 - .5, -height * .6, bend - .35, -height);
    trunk.lineTo(bend + .35, -height); trunk.quadraticCurveTo(bend * .2 + .6, -height * .6, .75, 1); trunk.closePath();
    for (var i = 0; i < 12; i++) {
      var out = lerp(-1, 1, (i + between(.1, .9)) / 12), reach = 8.5 * Math.sin(out * 1.5) * between(.85, 1.1);
      var top = -height - 5.2 * Math.cos(out * 1.5) * between(.7, 1.1), tip = top + 1.2 + Math.abs(reach) * between(.45, .75);
      fronds.moveTo(bend, -height); fronds.quadraticCurveTo(bend + reach * .55, top - 1.2, bend + reach, tip);
      fronds.quadraticCurveTo(bend + reach * .45, top + 1.3, bend, -height); fronds.closePath();
    }
    return { trunk: trunk, fronds: fronds };
  }
  var species = { palm: [growPalm(), growPalm(), growPalm()], broad: [growBroad(), growBroad(), growBroad(), growBroad()], fir: [growFir(), growFir(), growFir()] };
  var LEAF = [[74, 98, 56], [88, 108, 62], [66, 92, 60]], FALL = [[172, 116, 54], [150, 80, 46], [186, 146, 72]];
  var trees = [];
  for (var az = 0; az < 360; az += between(3, 13)) {
    for (var n = 4 + Math.floor(9 * random()), i = 0; i < n; i++) {
      var roll = random(), kind = roll < .22 ? 'palm' : roll < .58 ? 'broad' : 'fir';
      trees.push({ az: az + i * .8 + random() * .7, size: between(.42, 1), kind: kind, form: species[kind][Math.floor(random() * species[kind].length)],
        green: LEAF[Math.floor(random() * 3)], gold: FALL[Math.floor(random() * 3)] });
    }
  }
  function skyline(a) {
    var r = a * D2R;
    return 5 + 1.6 * Math.sin(r * 3 + 1) + Math.sin(r * 7) + .5 * Math.sin(r * 17 + 2);
  }
  // A low range on the skyline, softened by distance
  function farRidge(a) {
    var r = a * D2R;
    return 14 + 5 * Math.sin(r * 2 + .6) + 3.5 * Math.sin(r * 5 + 2) + 2 * Math.sin(r * 9 + .7) + .8 * Math.sin(r * 23);
  }

  // ---------------------------------------------------------------
  // Standing on the horizon
  // ---------------------------------------------------------------
  var view = null;        // the frame being drawn: see draw()
  // Which way is up at a point on the horizon: the angle of the ground from level
  function tilt(p) { return view.radius ? Math.atan2(view.cx - p[0], p[1] - view.center) : 0; }
  // One outline for each unbroken run of bearings: along the crest and back along the ground.
  // Runs break at the projection's seam and off the screen.
  function ridge(height, size, colour, base) {
    var crest = [], foot = [];
    function close() {
      if (crest.length > 1) {
        ctx.moveTo(crest[0][0], crest[0][1]);
        for (var j = 1; j < crest.length; j++) ctx.lineTo(crest[j][0], crest[j][1]);
        for (j = foot.length - 1; j >= 0; j--) ctx.lineTo(foot[j][0], foot[j][1]);
        ctx.closePath();
      }
      crest = []; foot = [];
    }
    ctx.fillStyle = colour; ctx.beginPath();
    for (var i = 0; i <= 480; i++) {
      var a = i * .75, p = view.point(a * D2R);
      if (!view.onScreen(p, 120)) { close(); continue; }
      var ex = view.radius ? (p[0] - view.cx) / view.radius : 0, ey = view.radius ? (p[1] - view.center) / view.radius : 1;
      var h = height(a) * size * view.lens(p[2]) * clamp01(ey * 4), top = [p[0] - ex * h, p[1] - ey * h], last = crest[crest.length - 1];
      if (last && Math.hypot(top[0] - last[0], top[1] - last[1]) > 140) close();
      crest.push(top); foot.push([p[0] + ex * base, p[1] + ey * base]);
    }
    close(); ctx.fill();
  }
  function drawTrees(c, camp) {
    var base = Math.min(1.6, view.W / 900);
    ctx.lineCap = 'round';
    trees.forEach(function (tree) {
      var grown = c[tree.kind];
      if (grown < .02) return;
      var p = view.point(tree.az * D2R);
      if (!view.onScreen(p, 80) || (view.radius && p[1] < view.center)) return;
      if (camp && Math.hypot(camp[0] - p[0], camp[1] - p[1]) < 132 * view.scale) return;
      var lens = view.lens(p[2]), size = tree.size * base * lens * smooth(0, 1, grown), form = tree.form, turn = tilt(p);
      var rise = skyline(tree.az) * lens - 2;
      ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(turn); ctx.translate(0, -rise); ctx.scale(size, size);
      var bark = lit(mix([88, 74, 60], [140, 142, 144], c.snow * .3));
      if (tree.kind === 'fir') {
        ctx.fillStyle = lit([48, 70, 54]); ctx.fill(form.body);
        if (c.snow > .02) { ctx.fillStyle = lit([226, 232, 238], .9 * c.snow); ctx.fill(form.snow); }
      } else if (tree.kind === 'palm') {
        ctx.fillStyle = bark; ctx.fill(form.trunk);
        ctx.fillStyle = lit([72, 98, 58]); ctx.fill(form.fronds);
      } else {
        ctx.strokeStyle = bark; ctx.lineWidth = 1.15; ctx.stroke(form.trunk);
        ctx.lineWidth = .42; ctx.stroke(form.twigs);
        if (c.leaves > .02) {
          var leaf = mix(tree.green, tree.gold, c.autumn);
          ctx.fillStyle = lit(leaf, c.leaves); ctx.fill(form.crown);
          ctx.fillStyle = lit(mix(leaf, [226, 220, 160], .22), .55 * c.leaves); ctx.fill(form.sunny);
        }
        if (c.snow > .02) { ctx.strokeStyle = lit([228, 233, 239], .55 * c.snow); ctx.lineWidth = .3; ctx.stroke(form.twigs); }
      }
      ctx.restore();
    });
  }

  // Draw in local units at a distance x along the horizon from the camp's centre
  function place(x, depth) {
    var s = view.scale, down = (12 + (depth || 0)) * s, p = view.camp;
    if (!view.radius) return { x: p[0] + x * s, y: p[1] + down, turn: 0 };
    var a = Math.atan2(p[0] - view.cx, p[1] - view.center) + x * s / view.radius;
    return { x: view.cx + (view.radius + down) * Math.sin(a), y: view.center + (view.radius + down) * Math.cos(a), turn: -a };
  }
  function at(x, depth, draw) {
    var o = place(x, depth);
    ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(o.turn); ctx.scale(view.scale, view.scale);
    ctx.lineCap = ctx.lineJoin = 'round'; draw(); ctx.restore();
  }
  function screenPoint(x, height, depth) {
    var o = place(x, depth), h = height * view.scale;
    return [o.x + Math.sin(o.turn) * h, o.y - Math.cos(o.turn) * h];
  }

  // ---------------------------------------------------------------
  // The camp
  // ---------------------------------------------------------------
  function drawTent(c) {
    var side = view.sunSide * light, canvas = [204, 194, 170], shadow = [150, 141, 122];
    var outline = 'M-42 0L-41 -9Q-17 -26 0 -54Q17 -26 41 -9L42 0Q0 4.5 -42 0Z';
    line([-41, -9, -55, 1], lit([120, 112, 96]), .35); line([41, -9, 55, 1], lit([120, 112, 96]), .35);
    line([-26, -20, -50, 2.4], lit([120, 112, 96]), .3);
    var g = ctx.createLinearGradient(-42, 0, 42, 0);
    g.addColorStop(0, lit(mix(shadow, canvas, clamp01(.5 - side * .6)))); g.addColorStop(.5, lit(mix(shadow, canvas, .8 - .35 * Math.cos(view.sunBearing) * light * clamp01(view.sunAlt / 3))));
    g.addColorStop(1, lit(mix(shadow, canvas, clamp01(.5 + side * .6))));
    shape(outline, g);
    // Seams run down from the peak, then the wall hangs from the eaves
    [-31, -20, -8, 20, 31].forEach(function (x) {
      ctx.strokeStyle = lit([124, 115, 98], .55); ctx.lineWidth = .35; ctx.beginPath(); ctx.moveTo(x * .03, -53);
      ctx.quadraticCurveTo(x * .42, -26, x, -9 + 3.2 * (1 - Math.abs(x) / 41)); ctx.lineTo(x * 1.02, 2.6 * (1 - Math.abs(x) / 42)); ctx.stroke();
    });
    shape('M-41 -9Q0 -2.6 41 -9L41.1 -7.4Q0 -1 -41.1 -7.4Z', lit([134, 125, 107], .5));
    // A lantern hangs inside after dark
    var night = 1 - light;
    if (night > .01) {
      ctx.save(); ctx.clip(paths.get(outline)); glow(8, -12, 50, .62 * night); ctx.restore();
    }
    shape('M9 -37Q3 -16 .5 3.4L18.5 2.9Q15 -17 9 -37Z', css(mix([232, 168, 96], lightDoor(), light)));
    if (night > .01) glow(9.5, -10, 15, .75 * night);
    shape('M9 -37Q3 -16 .5 3.4L5.5 3.4Q4.8 -14 9 -37Z', lit([176, 165, 142])); shape('M9 -37Q15 -17 18.5 2.9L14.6 3Q13.6 -15 9 -37Z', lit([160, 149, 128]));
    line([0, -54, 0, -56.5], lit([96, 80, 62]), 1);
    faded(c.snow, function () {
      shape('M0 -54.6Q17 -26.4 41.4 -9.3Q35 -10.6 30 -13.4Q25 -13 20.5 -19.4Q15 -20.5 11.5 -27Q6 -30 3 -38Q-1 -33 -5 -31Q-9 -22 -16 -21.6Q-20 -15.5 -28 -14.6Q-34 -10.4 -41.4 -9.3Q-17 -26.4 0 -54.6Z', lit([230, 235, 240], .94));
      shape('M-47 1.6Q-40 -3 -30 1.8Q-14 4.2 .5 3.6L0 6Q-30 6.5 -47 1.6ZM18.5 3Q30 1.2 37 -1.2Q44 -1.6 48 1.8Q34 5.6 19 5.4Z', lit([222, 228, 235]));
    });
  }
  function lightDoor() { return [50, 46, 41]; }
  function drawChair() {
    var wood = lit([112, 90, 66]), canvas = lit([84, 90, 76]);
    line([-7, 0, 7.4, -10.6], wood, 1); line([7, 0, -7.6, -10.6], wood, 1);
    line([-7.4, -10.4, -10.8, -23.4], wood, 1); line([-9, -16.4, 5, -16.4, 5.6, -10.6], wood, .9);
    shape('M-7.8 -11.4Q0 -8.9 7.6 -11.4L7.6 -10.2Q0 -7.6 -7.8 -10.2Z', canvas);
    shape('M-9.2 -15.6L-11.2 -23.4L-10 -23.8L-7.9 -15.8Z', canvas);
  }
  function drawParasol(open) {
    line([0, 0, 0, -61], lit([124, 100, 72]), 1.25);
    ctx.save(); ctx.translate(0, -63); ctx.scale(.075 + .925 * open, 1.9 - .9 * open);
    shape('M-46 15.5Q-28 1.5 0 0Q28 1.5 46 15.5Q38 13.4 30.6 15.8Q22 13.2 10.6 16Q0 13.4 -10.6 16Q-22 13.2 -30.6 15.8Q-38 13.4 -46 15.5Z', lit([212, 203, 182]));
    shape('M0 0Q-25 3 -30.6 15.8Q-38 13.4 -46 15.5Q-28 1.5 0 0ZM0 0Q-8 6 -10.6 16Q0 13.4 10.6 16Q8 6 0 0Z', lit([188, 178, 156]));
    ctx.restore(); line([0, -63, 0, -65], lit([124, 100, 72]), .9);
  }
  function drawFire(t) {
    var sway = Math.sin(t * .004) + .6 * Math.sin(t * .0093 + 1), beat = 1 + .05 * Math.sin(t * .0071) + .04 * Math.sin(t * .0137);
    glow(0, -3, 20 + 46 * (1 - light), (.22 + .3 * (1 - light)) * beat, .62);
    line([-6, .4, 5.4, -2.6], lit([84, 64, 48]), 2); line([6, .6, -5, -2.8], lit([70, 54, 42]), 2);
    [[1, 10.5, 'rgba(226,112,44,.7)'], [.66, 7.4, 'rgba(246,166,72,.85)'], [.34, 4.4, 'rgba(255,226,160,.92)']].forEach(function (f) {
      var h = f[1] * beat, w = 4.3 * f[0];
      ctx.fillStyle = f[2]; ctx.beginPath(); ctx.moveTo(-w, -1.6);
      ctx.bezierCurveTo(-w * 1.1, -h * .5, sway * .6 - w * .3, -h * .55, sway * 1.1, -h - 1.6);
      ctx.bezierCurveTo(sway * .5 + w * .5, -h * .6, w * 1.2, -h * .5, w, -1.6); ctx.closePath(); ctx.fill();
    });
    for (var i = 0; i < 9; i++) oval(-7.6 + i * 1.9, 1 + .8 * Math.sin(i * 2.4), 1.5, 1, lit([108, 106, 102]));
    for (i = 0; i < 4; i++) {
      var k = (t * .00022 + i / 4) % 1;
      puff(sway * .8 + 6 * k * k + 2 * Math.sin(k * 5 + i), -13 - 36 * k, 3 + 8 * k, mix([92, 98, 114], [206, 208, 212], light), .3 * Math.sin(Math.PI * k));
    }
  }
  // pivot: the head of the tripod. fold: 0 set up, 1 bundled for carrying.
  function drawScope(px, py, fold, facing) {
    ctx.save(); ctx.translate(px, py); ctx.scale(facing, 1);
    var metal = lit([72, 78, 84]), foot = lerp(39.3, 0, fold);
    ctx.save(); ctx.rotate(-.12 * fold);
    [-10, 2.4, 10].forEach(function (x, i) {
      line([lerp(0, .7 * (i - 1), fold), 1, lerp(x, .9 * (i - 1), fold), lerp(foot + (i === 1 ? 1.4 : 0), 22, fold)], i === 1 ? lit([52, 57, 62]) : metal, .95);
    });
    ctx.restore(); oval(0, .4, 1.6, 1.5, metal);
    ctx.rotate(lerp(-38, -82, fold) * D2R); ctx.translate(0, -1.8);
    var tube = ctx.createLinearGradient(0, -2.4, 0, 2.4);
    tube.addColorStop(0, lit([232, 232, 228])); tube.addColorStop(.55, lit([198, 200, 200])); tube.addColorStop(1, lit([132, 136, 140]));
    ctx.fillStyle = tube; ctx.fillRect(-9, -1.9, 21, 3.8);
    ctx.fillStyle = lit([58, 62, 68]); ctx.fillRect(11.4, -2.5, 6, 5); ctx.fillRect(-11.6, -1.1, 3, 2.2); ctx.fillRect(-2, -2.2, 2, 4.4);
    ctx.fillRect(-6, -3.5, 6, 1.1); line([-11, -.6, -11.8, -3.6], lit([42, 45, 50]), 1.3);
    ctx.restore();
  }
  function drawGuitar(x, y, angle) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
    shape('M-5.6 0C-5.6 -4.8 -.6 -5 .8 -3.1C2.4 -2.7 4.6 -3.9 5.6 -2.2Q6.3 0 5.6 2.2C4.6 3.9 2.4 2.7 .8 3.1C-.6 5 -5.6 4.8 -5.6 0Z', lit([168, 118, 70]), lit([92, 60, 38]), .5);
    oval(2, 0, 1.25, 1.25, lit([48, 36, 28])); line([-2.6, -1.1, -2.6, 1.1], lit([70, 46, 32]), .7);
    line([5, 0, 16.6, 0], lit([84, 58, 40]), 1.05); line([16.8, 0, 19.6, .2], lit([62, 44, 32]), 1.7);
    line([-2.6, 0, 16.8, 0], lit([214, 200, 172], .5), .22);
    ctx.restore();
  }

  // ---------------------------------------------------------------
  // People: a jointed figure posed by its hips, feet, hands and head.
  // Forward is +x. Knees and elbows are solved from the limb lengths.
  // ---------------------------------------------------------------
  var THIGH = 10.8, SHIN = 10.4, UPPER = 7.4, FORE = 6.8, TORSO = 12.4;
  // hip x, y, lean | far foot x, y, pitch | near foot x, y, pitch | far hand x, y | near hand x, y | head pitch
  var STAND = [0, -22.6, .02, -1.7, -1.6, 0, 1.8, -1.6, 0, 2, -20.6, .9, -20.3, 0];
  var SIT = [-9, -12, -.15, 2.4, -1.6, 0, 5.2, -1.6, 0, .4, -14.4, -.6, -14, .02];
  var LOOK = [-3, -21.9, .46, -5.4, -1.6, 0, 1.4, -1.6, 0, 6.8, -29.4, 8.6, -33.2, .16];
  var GAZE = [-2.6, -22.4, -.06, -5.4, -1.6, 0, 1.4, -1.6, 0, -1, -20.6, -2.2, -20.3, -.55];
  var REACH = [.6, -22.5, .09, -1.7, -1.6, 0, 3, -1.6, 0, 10.8, -29, 11, -37, -.22];
  var TEND = [-3.4, -12.6, .62, -7.6, -2.6, .55, 3.4, -1.6, 0, 7.6, -8.6, 9.4, -7.4, .1];
  // Playing the guitar, seated and standing. It hangs from a strap, so both hands are free when she wants them.
  var PLAY = [-9, -12, -.02, 2.4, -1.6, 0, 5.8, -1.6, 0, 6.4, -20.6, -4.4, -17.4, .2];
  var BUSK = [-.3, -22.6, -.03, -2.4, -1.6, 0, 2.3, -1.6, 0, 11.6, -32.4, 2.9, -28.3, .16];
  function blend(a, b, k) { return k <= 0 ? a : k >= 1 ? b : a.map(function (v, i) { return lerp(v, b[i], k); }); }
  // Getting out of a chair starts by leaning over the feet.
  function rise(seat, stand, k) {
    var pose = blend(seat, stand, smooth(.12, 1, k)), over = Math.sin(Math.PI * clamp01(k * 1.15));
    pose = pose.slice(); pose[2] += .5 * over; pose[0] += 2 * over; pose[13] += .1 * over;
    return pose;
  }
  // One walking cycle is two steps, 27 units. The planted foot moves back exactly as fast as the
  // body moves forward, rolls from heel to toe, then swings through.
  function walking(distance) {
    var cycle = distance / 27, pose = STAND.slice();
    function foot(phase) {
      phase -= Math.floor(phase);
      if (phase < .6) {
        var off = smooth(.36, .6, phase);
        return [8.1 - 27 * phase + 1.6 * off, -1.6 - 2.5 * off, -.3 * (1 - smooth(0, .09, phase)) + .75 * off];
      }
      var k = (phase - .6) / .4, e = k * k * (3 - 2 * k);
      return [lerp(-6.5, 8.1, e), -1.6 - 2.5 * (1 - e) * (1 - k) - 2.4 * Math.sin(Math.PI * k), lerp(.75, -.3, smooth(0, .8, k))];
    }
    var far = foot(cycle + .5), near = foot(cycle), swing = Math.cos(cycle * TAU);
    pose[1] = -22.05 - .38 * Math.cos(cycle * 2 * TAU + Math.PI);
    pose[2] = .06 + .018 * Math.cos(cycle * 2 * TAU + .6); pose[13] = -.02 - .02 * Math.cos(cycle * 2 * TAU + .6);
    pose[3] = far[0]; pose[4] = far[1]; pose[5] = far[2]; pose[6] = near[0]; pose[7] = near[1]; pose[8] = near[2];
    pose[9] = 1.4 + 5 * swing; pose[10] = -20.5 - 1.3 * Math.max(0, swing);
    pose[11] = 1.4 - 5 * swing; pose[12] = -20.5 - 1.3 * Math.max(0, -swing);
    return pose;
  }
  // The joint between two segments, bent towards `side`
  function joint(ax, ay, bx, by, l1, l2, side) {
    var dx = bx - ax, dy = by - ay, d = Math.max(.01, Math.hypot(dx, dy)), reach = Math.min(d, l1 + l2 - .02);
    var along = (l1 * l1 - l2 * l2 + reach * reach) / (2 * reach), off = Math.sqrt(Math.max(0, l1 * l1 - along * along)) * side;
    return [ax + dx / d * along + dy / d * off, ay + dy / d * along - dx / d * off];
  }
  // A limb segment that tapers from one round end to the other
  function limb(ax, ay, ra, bx, by, rb, colour) {
    var a = Math.atan2(by - ay, bx - ax);
    ctx.fillStyle = colour; ctx.beginPath();
    ctx.arc(ax, ay, ra, a + Math.PI / 2, a - Math.PI / 2); ctx.arc(bx, by, rb, a - Math.PI / 2, a + Math.PI / 2); ctx.closePath(); ctx.fill();
  }
  function outfit(her, temp) {
    var warm = smooth(15, 22, temp), cold = smooth(9, 1, temp);
    var top = mix(mix(her ? [172, 156, 132] : [86, 100, 112], her ? [158, 104, 84] : [186, 182, 168], warm), her ? [104, 58, 54] : [58, 72, 80], cold);
    var legs = mix(mix(her ? [70, 84, 104] : [92, 88, 80], her ? [96, 112, 130] : [142, 130, 106], warm), her ? [44, 50, 62] : [46, 50, 56], cold);
    return { her: her, top: top, legs: legs, shoe: mix([92, 72, 54], [46, 38, 34], cold), skin: her ? [170, 124, 98] : [152, 108, 84],
      hair: her ? [44, 32, 28] : [36, 31, 30], bare: smooth(20, 23, temp), cold: cold, bulk: smooth(14, -4, temp), hot: smooth(22.8, 23.1, temp) * light };
  }
  // A limb segment as rounded cloth: brighter on the side the light comes from
  function sleeve(ax, ay, ra, bx, by, rb, c, sun) {
    var d = Math.max(.01, Math.hypot(bx - ax, by - ay)), nx = (by - ay) / d, ny = -(bx - ax) / d, r = Math.max(ra, rb);
    var toward = Math.max(-1, Math.min(1, nx * sun - ny * .75)), mx = (ax + bx) / 2, my = (ay + by) / 2;
    var g = ctx.createLinearGradient(mx - nx * r, my - ny * r, mx + nx * r, my + ny * r);
    g.addColorStop(0, lit(dim(c, .9 - .16 * toward))); g.addColorStop(.55, lit(c)); g.addColorStop(1, lit(dim(c, .9 + .16 * toward)));
    limb(ax, ay, ra, bx, by, rb, g);
  }
  function hand(x, y, angle, size, c) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(angle); ctx.scale(size, size);
    shape('M-.5 -.78Q.7 -1 1.5 -.7Q2.5 -.5 2.65 .05Q2.6 .6 1.7 .75Q.5 1 -.5 .74Z', lit(c));
    shape('M.1 -.6Q.9 -1.35 1.6 -1.2Q1.85 -.95 1.3 -.65Z', lit(dim(c, .9)));
    line([1.2, .1, 2.45, .12], lit(dim(c, .72)), .16);
    ctx.restore();
  }
  function figure(q, o, held) {
    var bulk = o.bulk, hipX = q[0], hipY = q[1], lean = q[2], sun = q.facing * view.sunSide;
    var shoulderX = hipX + Math.sin(lean) * TORSO, shoulderY = hipY - Math.cos(lean) * TORSO;
    function leg(i, shade) {
      var x = q[i], y = q[i + 1], pitch = q[i + 2], cloth = dim(o.legs, shade), shoe = dim(o.shoe, shade);
      var k = joint(hipX, hipY + .4, x, y, THIGH, SHIN, 1);
      ctx.save(); ctx.translate(x, y); ctx.rotate(pitch);
      shape('M-1.75 -1.9L1.25 -1.9Q1.5 -.7 2.7 -.3Q4.7 .1 5 1.1L-1.9 1.1Q-2.2 -.4 -1.75 -1.9Z', lit(shoe));
      shape('M-1.95 1L5.05 1L5 1.6L.6 1.6L.4 1.35L-.2 1.6L-1.9 1.6Z', lit(dim(shoe, .62))); ctx.restore();
      sleeve(k[0], k[1], 1.85 + .3 * bulk, x - .1, y - .9, 1.5 + .3 * bulk, cloth, sun);
      sleeve(hipX, hipY + .4, 2.6 + .35 * bulk, k[0], k[1], 1.9 + .3 * bulk, cloth, sun);
      // Creases behind the knee and where the trouser meets the shoe
      var bend = Math.abs((k[0] - hipX) * (y - k[1]) - (k[1] - hipY) * (x - k[0])) / (THIGH * SHIN), fold = lit(dim(cloth, .7), .3 + .5 * bend);
      line([k[0] - 1.5, k[1] + .5, k[0] + .3, k[1] - .2], fold, .26); line([k[0] - 1.35, k[1] + 1.4, k[0] + .1, k[1] + 1], fold, .22);
      line([x - 1.35, y - 2, x + .5, y - 1.5], fold, .24);
      faded(o.cold, function () { limb(lerp(k[0], x, .58), lerp(k[1], y, .58), 1.95, x - .1, y - .6, 1.75, lit(shoe)); line([lerp(k[0], x, .55) - 1.8, lerp(k[1], y, .55), lerp(k[0], x, .55) + 1.8, lerp(k[1], y, .55)], lit(dim(shoe, 1.5)), .5); });
    }
    function arm(i, shade) {
      var sx = shoulderX - .3, sy = shoulderY + 1.7, hx = q[i], hy = q[i + 1], reach = Math.hypot(hx - sx, hy - sy), most = UPPER + FORE - .1;
      if (reach > most) { hx = sx + (hx - sx) * most / reach; hy = sy + (hy - sy) * most / reach; }
      var e = joint(sx, sy, hx, hy, UPPER, FORE, -1), cloth = dim(o.top, shade), skin = dim(mix(o.skin, [52, 48, 48], o.cold), shade);
      var wrist = [lerp(e[0], hx, .86), lerp(e[1], hy, .86)], roll = 1 - .62 * o.bare, cuff = [lerp(e[0], wrist[0], roll), lerp(e[1], wrist[1], roll)];
      hand(wrist[0], wrist[1], Math.atan2(hy - e[1], hx - e[0]) + .12, .84 + .2 * bulk, skin);
      sleeve(e[0], e[1], 1.15, wrist[0], wrist[1], .72, skin, sun);
      sleeve(e[0], e[1], 1.35 + .5 * bulk, cuff[0], cuff[1], lerp(1.02, 1.28, o.bare) + .5 * bulk, cloth, sun);
      sleeve(sx, sy, 1.95 + .5 * bulk, e[0], e[1], 1.4 + .5 * bulk, cloth, sun);
      var dx = cuff[0] - e[0], dy = cuff[1] - e[1], d = Math.max(.1, Math.hypot(dx, dy)), r = lerp(.72, .95, o.bare) + .5 * bulk;
      line([cuff[0] + dy / d * r, cuff[1] - dx / d * r, cuff[0] - dy / d * r, cuff[1] + dx / d * r], lit(dim(cloth, 1.06)), .6);
      line([e[0] - .9, e[1] - .5, e[0] + .5, e[1] - .1], lit(dim(cloth, .7), .5), .24);
    }
    arm(9, .74); leg(3, .74); leg(6, 1);
    // Trunk: chest, waist, collar, and folds where the body bends
    ctx.save(); ctx.translate(hipX, hipY); ctx.rotate(lean); ctx.scale(1 + .3 * bulk + (q.breath || 0), 1);
    var g = ctx.createLinearGradient(-3.4, 0, 3.4, 0);
    g.addColorStop(0, lit(dim(o.top, .84 - .16 * sun))); g.addColorStop(.6, lit(dim(o.top, .97))); g.addColorStop(1, lit(dim(o.top, .96 + .14 * sun)));
    var hem = o.cold * smooth(-15, -19, hipY);
    if (hem > .02) shape('M-2.6 0L-3 6.4Q0 7.4 3 6.2L2.7 0Z', lit(dim(o.top, .88), hem));
    shape(o.her ? 'M-2.4 1.9C-2.7 -1 -2 -3.6 -2.7 -7.6Q-3 -11.4 -1.5 -12.7Q.1 -13.5 1.3 -12.6C2.3 -11.4 3.4 -9.6 3 -8.2C2.4 -6 1.9 -4.4 2.1 -2.4Q2.3 0 2.6 1.9Q0 2.8 -2.4 1.9Z'
      : 'M-2.6 1.9C-3 -1.6 -2.7 -4.4 -3.2 -8Q-3.4 -11.8 -1.8 -12.9Q.1 -13.7 1.6 -12.7C3.2 -11 3.4 -8.4 2.9 -5Q2.6 -1.8 2.8 1.9Q0 2.8 -2.6 1.9Z', g);
    var crease = lit(dim(o.top, .68), .55), slump = clamp01((-hipY - 14) / -4 + 1);
    line([-1.9, -2.6, .3, -1.7], crease, .24); line([-2.2, -4.4, -.7, -3.7], crease, .2); line([2, -3.6, .7, -2.5], crease, .22);
    if (slump) line([2.2, -1.1, .2, -.2], lit(dim(o.top, .66), .6 * slump), .28);
    line([-2.5, 1.3, 0, 2, 2.6, 1.3], lit(dim(o.top, .72), .7), .3);
    if (!o.her) line([2.05, -11.6, 2.75, -7.6, 2.35, -3], lit(dim(o.top, .74), .6), .24);
    ctx.restore();
    // Neck, collar and head
    ctx.save(); ctx.translate(shoulderX + Math.sin(lean) * .5 + .15, shoulderY - .1); ctx.rotate(lean * .55 + q[13] * .5);
    limb(-.35, .4, o.her ? 1.25 : 1.6, .25, -2.2, o.her ? 1.05 : 1.35, lit(dim(o.skin, .8)));
    shape('M-1.9 -.9Q-.4 .1 1.5 -.7L2.1 1.2Q.6 .7 -.4 1.2Q-1.6 .9 -2.1 .4Z', lit(dim(o.top, o.her ? 1.08 : 1.12)));
    faded(o.cold, function () {
      oval(-1.6, .4, 2.5, 1.6, lit([150, 136, 116]), .3);
      var wool = o.her ? [176, 160, 134] : [118, 66, 52];
      limb(-1, -.7, 1.45, 1.5, -.3, 1.35, lit(wool)); line([-1.8, -.6, 0, -.1, 2.2, -.2], lit(dim(wool, .74), .7), .28);
      shape('M1 .2L2.6 .1L2.9 4.4L1.5 4.5Z', lit(dim(wool, .92)));
    });
    ctx.translate(.35, -4.4); ctx.rotate(q[13] * .7 + lean * -.25); ctx.scale(.94, .94);
    var hair = lit(o.hair), shine = lit(mix(o.hair, [150, 122, 98], .3), .4), sway = q.sway || 0;
    if (o.her) {
      ctx.fillStyle = lit(dim(o.hair, .86)); ctx.beginPath(); ctx.moveTo(-1, -3.3); ctx.quadraticCurveTo(-3.5, -2.4, -3.1, .8);
      ctx.bezierCurveTo(-3.1, 3.2, -4 + sway * .4, 5.4, -3.6 + sway, 8.2); ctx.quadraticCurveTo(-2.4 + sway, 9.6, -1.5 + sway, 8);
      ctx.bezierCurveTo(-.9 + sway * .5, 5.6, -.5, 3.6, -.3, .6); ctx.closePath(); ctx.fill();
      line([-2.7, 1, -2.9 + sway * .3, 4.4, -2.7 + sway, 7.6], shine, .2); line([-1.8, 2, -1.9 + sway * .3, 5, -2 + sway, 8], shine, .18);
    }
    var face = ctx.createLinearGradient(-2, 0, 3, 0);
    face.addColorStop(0, lit(dim(o.skin, .88 - .1 * sun))); face.addColorStop(1, lit(dim(o.skin, 1.03 + .08 * sun)));
    shape(o.her ? 'M-1.5 2.2C-2.7 1.2 -2.9 -1.4 -1.9 -2.5C-.9 -3.5 1.1 -3.5 1.85 -2.4C2.2 -1.9 2.22 -1.4 2.1 -.95L2.12 -.7Q2.4 -.1 2.85 .3Q2.86 .56 2.42 .64L2.32 .84Q2.66 1 2.6 1.2L2.4 1.3Q2.62 1.42 2.5 1.62L2.3 1.8Q2.4 2.2 2.02 2.56C1.5 2.8 .9 2.5 .1 1.95Q-.6 2.4 -1.5 2.2Z'
      : 'M-1.5 2.4C-2.7 1.2 -2.9 -1.4 -1.9 -2.5C-.9 -3.5 1.1 -3.5 1.9 -2.4C2.25 -1.9 2.34 -1.4 2.3 -1L2.2 -.7Q2.55 -.1 3.02 .36Q3.02 .64 2.55 .7L2.44 .88Q2.7 1.04 2.62 1.22L2.44 1.33Q2.64 1.46 2.54 1.68L2.38 1.88Q2.6 2.4 2.24 2.84C1.7 3.14 1 2.8 .1 2.3Q-.6 2.7 -1.5 2.4Z', face);
    // Eye, brow and ear
    var closed = q.blink || 0;
    if (closed < .5) { oval(1.66, -.5, .36, .2, lit([226, 220, 210])); oval(1.8, -.5, .17, .2, lit([46, 34, 28])); }
    line([1.26, -.62 + .12 * closed, 1.7, -.76 + .3 * closed, 2.02, -.56 + .1 * closed], lit(dim(o.skin, .4)), .17);
    line([1.1, -1.12, 1.6, -1.36, 2.12, -1.2], lit(mix(o.skin, o.hair, .82)), o.her ? .2 : .32);
    var says = q.mouth || 0;
    if (says > .05) oval(2.3, 1.42, .34, .1 + .3 * says, lit([84, 40, 36]));
    line([2.02, 1.32 + .3 * says, 2.5, 1.3 + .3 * says], lit(dim(o.her ? [176, 98, 84] : o.skin, .78)), .24);
    oval(-.5, .06, .46, .74, lit(dim(o.skin, .92))); line([-.6, -.34, -.24, -.1, -.5, .42], lit(dim(o.skin, .66)), .15);
    if (o.her) {
      shape('M1.95 -2.1Q1.3 -3.95 -.4 -3.86Q-2.95 -3.6 -3.05 -.6Q-3.05 1.6 -1.6 3Q-.7 2.2 -.92 .9Q-1.2 -.3 -.3 -.86Q1.2 -1.1 1.95 -2.1Z', hair);
      line([1.2, -2.5, -.6, -2.3, -1.9, -.6, -1.9, 1.4], shine, .2); line([.6, -3.2, -1.2, -2.8, -2.4, -1], shine, .18);
    } else {
      shape('M2.02 -1.85Q2.3 -3 1.5 -3.5Q.4 -4.1 -.9 -3.8Q-2.9 -3.2 -2.9 -.8Q-2.8 .8 -1.9 1.8L-1.2 1.2Q-1.3 -.2 -.6 -.8L-.1 -.5L.1 .3L.4 -.9Q.9 -1.7 2.02 -1.85Z', hair);
      line([1.4, -2.7, .2, -3.1, -1.2, -2.7], shine, .2); line([-.2, -2.2, -1.5, -1.8, -2.2, -.4], shine, .18);
      // A trimmed beard follows the jaw
      shape('M-.1 .2Q.1 1 1 1.12L2.1 .86L2.54 .84Q2.72 1.05 2.5 1.16L1.9 1.24L1.9 1.44L2.5 1.44Q2.7 2.4 2.26 2.95C1.7 3.26 .9 2.95 .1 2.45Q-.5 1.6 -.5 .7Z', lit(mix(o.skin, o.hair, .78)));
    }
    faded(o.cold, function () {
      var wool = o.her ? [186, 172, 148] : [66, 74, 72];
      shape('M2.35 -1.6Q2.4 -4.4 -.2 -4.4Q-3.2 -4.3 -3.05 -.6Z', lit(wool));
      [-1.9, -1, 0, .9, 1.7].forEach(function (x) { line([x * .8 - .2, -4 + Math.abs(x) * .3, x, -1.7], lit(dim(wool, .8), .6), .17); });
      line([-2.65, -.85, 1.98, -1.7], lit(dim(wool, .86)), 1.2);
    });
    if (o.her) faded(o.hot, function () {
      shape('M-5.2 -1.1Q-.4 -3.3 5 -2.3Q2.8 -2.9 2.1 -3.3Q1.7 -5.3 -.2 -5.2Q-2.6 -5 -2.9 -2.6Q-4.2 -2 -5.2 -1.1Z', lit([190, 168, 126]));
      line([-2.85, -2.5, -.3, -3.4, 2.1, -3.2], lit([92, 72, 56]), .6);
    });
    ctx.restore();
    if (held) held();
    arm(11, 1);
  }
  // A breath hanging in cold air
  function breath(t, x, y, cold) {
    var k = (t % 4300) / 1700;
    if (k < 1) puff(x + 5.5 * k, y - 1.6 * k, 1.4 + 3.6 * k, [226, 232, 242], (.2 + .2 * light) * cold * Math.sin(Math.PI * Math.sqrt(k)));
  }
  // An occasional action: rises and falls over `length` once in every `period`
  function blink(t, offset) { return (t + offset) % 4700 < 130 ? 1 : 0; }
  function now(t, period, length, offset) {
    var k = ((t + offset) % period) / length;
    return k > 1 ? 0 : smooth(0, .22, k) * (1 - smooth(.76, 1, k));
  }

  // ---------------------------------------------------------------
  // One reversible timeline packs up the night camp and settles into the day camp. It runs at
  // walking pace, so switching the theme midway simply turns both people round.
  // ---------------------------------------------------------------
  var CAMP_TIME = 12500, progress = 0, target = 0, lastTime = 0;
  var turned = { him: 1, her: -1, dog: 1 }, waving = { him: 0, her: 0 }, talking = { him: 0, her: 0 }, greetedFor = { him: 0, her: 0 };
  var laughing = { him: 0, her: 0 }, pointing = { him: 0, her: 0 }, gazing = { him: 0, her: 0 }, together = 0;
  // Where each of them last looked: the side they turn to, and the angle above straight ahead
  var sights = { him: { side: 1, angle: .9 }, her: { side: -1, angle: .9 } };
  function part(a, b) { return smooth(a, b, progress); }
  // Even pace with a short start and stop
  function stroll(a, b) {
    var k = clamp01((progress - a) / (b - a)), r = .07;
    return (k < r ? k * k / (2 * r) : k > 1 - r ? 1 - r - (1 - k) * (1 - k) / (2 * r) : k - r / 2) / (1 - r);
  }
  function stepping(a, b) { return smooth(a, a + .025, progress) * (1 - smooth(b - .025, b, progress)); }
  function face(who, want, dt) {
    turned[who] = reduceMotion.matches ? want : turned[who] + Math.max(-dt / 210, Math.min(dt / 210, want - turned[who]));
    var f = turned[who];
    return Math.abs(f) < .3 ? (f < 0 ? -.3 : .3) : f;        // never edge-on, which would look like paper
  }

  function drawCamp(c, t, greet) {
    var dt = Math.max(0, Math.min(100, t - lastTime)); lastTime = t;
    if (reduceMotion.matches) { progress = target; t = 0; }
    else progress += Math.sign(target - progress) * Math.min(Math.abs(target - progress), dt / CAMP_TIME);
    // greet.him and greet.her: 1 for a hello (a wave, then talk), 2 for talk only; greet.busy lasts for the whole conversation.
    // greet.laugh is who laughs, greet.look lifts both heads, and greet.aim is who points at something and where it is on the screen.
    var quick = reduceMotion.matches ? 1 : dt / 260, aim = greet.aim;
    function toward(value, on, k) { return value + Math.max(-k, Math.min(k, (on ? 1 : 0) - value)); }
    together = toward(together, greet.busy, quick * .6);
    ['him', 'her'].forEach(function (who) {
      var g = greet[who];
      greetedFor[who] = g ? greetedFor[who] + dt : 0;
      waving[who] = toward(waving[who], g === 1 && greetedFor[who] < 1900, quick);
      talking[who] = toward(talking[who], g === 2 || g && (greetedFor[who] >= 1500 || reduceMotion.matches), quick);
      laughing[who] = toward(laughing[who], greet.laugh === who, quick);
      pointing[who] = toward(pointing[who], aim && aim.who === who, quick * .75);
      gazing[who] = toward(gazing[who], greet.look || aim, quick * .75);
    });
    if (!view.camp || !view.onScreen(view.camp, 170 * view.scale) || (view.radius && view.camp[1] < view.center)) return null;
    var forward = target > progress || target === 1 ? 1 : -1;

    // The thing pointed at, as seen by someone at x. Whoever stands turns towards it; in a chair they only lift their eyes.
    function look(who, x, depth, usual, free) {
      var seen = sights[who];
      if (aim) {
        var eye = screenPoint(x, 25 + 9 * (free ? 1 : 0), depth), turn = place(x, depth).turn, dx = aim.x - eye[0], dy = aim.y - eye[1];
        var along = dx * Math.cos(turn) + dy * Math.sin(turn), above = dx * Math.sin(turn) - dy * Math.cos(turn);
        if (!seen.on) { seen.on = true; seen.side = free && aim.who === who ? Math.sign(along) || usual : usual; }
        seen.angle = Math.max(.1, Math.min(2, Math.atan2(above, along * seen.side)));
      } else { seen.on = false; if (pointing[who] < .02 || !free) seen.side = usual; if (gazing[who] < .02) seen.angle = .9; }
    }
    // Heads up, an arm (if it is free) towards the thing they are talking about, and laughter
    function lively(q, who, free) {
      var up = gazing[who], arm = pointing[who] * free, fun = laughing[who], shake = Math.sin(t * .031);
      if (up + arm + fun < .01) return q;
      q = q.slice();
      q[13] = lerp(q[13], -Math.min(.64, .52 * sights[who].angle), up);
      if (arm > .01) {
        var e = arm * arm * (3 - 2 * arm), a = sights[who].angle, x = q[0] + Math.sin(q[2]) * TORSO - .3, y = q[1] - Math.cos(q[2]) * TORSO + 1.7;
        q[9] = lerp(q[9], x + 13.8 * Math.cos(a), e); q[10] = lerp(q[10], y - 13.8 * Math.sin(a), e);
      }
      q[2] -= .08 * fun; q[1] += .22 * fun * shake; q[13] -= (.2 + .02 * shake) * fun;
      return q;
    }
    function mouth(who, offset) { return Math.max(speech(talking[who], t + offset), laughing[who] * (.68 + .32 * Math.sin(t * .031))); }

    // Him: observe, carry the telescope in, come out, open the parasol or see to the fire, sit
    var into = stroll(.1, .245), out = stroll(.4, .72), himX = 12 - 45 * into + 99 * out;
    var himWalk = stepping(.1, .245) + stepping(.4, .72), himSit = part(.87, .98), pack = part(.02, .1);
    look('him', himX - 9 * himSit, 0, 1, progress < .1);
    var himFace = face('him', progress > .1 && progress < .245 ? -forward : progress > .39 && progress < .72 ? forward : sights.him.side, dt);
    var inside = part(.225, .25) * (1 - part(.395, .42)), work = part(.73, .77) * (1 - part(.83, .87));
    // Her: beside the telescope with her guitar, then across to the other chair, where she plays on
    var stroke = stroll(.27, .44), herX = 58 + 41 * stroke, herWalk = stepping(.27, .44), herSit = part(.5, .62);
    look('her', herX + 9 * herSit, 3.5, -1, progress < .26);
    var herFace = face('her', progress > .26 && progress < .45 ? forward : sights.her.side, dt), herDepth = 3.5 * (1 - stroke) + 4 * Math.sin(Math.PI * stroke);
    var pole = smooth(14.4, 14.5, c.temp), open = part(.75, .84) * smooth(14.6, 17, c.temp), fire = smooth(14, 11.5, c.temp);
    var feels = c.temp - 4.5 * (1 - light), his = outfit(false, feels), hers = outfit(true, feels);

    // Shadows on flat ground. The Sun's bearing is measured from the line of sight to the camp, so a
    // shadow runs directly away from it, and it is as long as the object's height divided by tan(altitude).
    var sun = clamp01(view.sunAlt / 3), length = 1 / Math.tan(Math.max(9, view.sunAlt) * D2R);
    var awayX = -Math.sin(view.sunBearing), awayZ = Math.cos(view.sunBearing);
    var ink = mix([14, 20, 26], [70, 92, 130], c.snow * .6);
    // The camp is drawn almost side-on, so depth is foreshortened to .15. Away from the viewer it closes on the horizon.
    function onGround(x, depth, dx, dz) {
      var room = 12 + depth, down = dz * .15;
      return screenPoint(x + dx * (1 + dz / 900), 0, depth + .8 + (down < 0 ? room / (1 - down / room) - room : down));
    }
    // Outline of a rounded object, given as [height, radius] rings: join the shadows of neighbouring rings
    function cast(x, depth, rings) {
      if (!sun) return;
      for (var i = 1; i < rings.length; i++) for (var j = 0; j <= 20; j++) {
        var ring = rings[j <= 10 ? i : i - 1], along = ring[0] * length, a = Math.atan2(awayZ, awayX) + (j <= 10 ? -Math.PI / 2 + Math.PI * j / 10 : Math.PI / 2 + Math.PI * (j - 11) / 9);
        var p = onGround(x, depth, awayX * along + Math.cos(a) * ring[1], awayZ * along + Math.sin(a) * ring[1]);
        if (j) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]);
      }
    }
    function ground(w) { oval(0, 1, w, w * .13, css(ink, .2 - .06 * sun)); }
    var STANDING = [[0, 2.4], [12, 2.6], [21, 3.2], [33, 3.4], [36, 1.8], [41, 1.9]], SITTING = [[0, 3], [11, 6.5], [15, 5], [26, 3.2], [33, 1.9]], CHAIR = [[0, 6], [11, 7], [23, 5.5]];
    ctx.fillStyle = css(ink, .34 * sun); ctx.beginPath();
    cast(-42, 0, [[0, 42], [9, 41], [24, 20], [54, .5]]);
    [57, 108].forEach(function (x) { cast(x, 0, CHAIR); });
    if (pole) { cast(77, 0, [[0, .6], [60, .6]]); cast(77, 0, [[48, 3 + 43 * open], [61, 2]]); }
    if (inside < .5) cast(himX, 0, himSit > .5 ? SITTING : STANDING);
    cast(herX, herDepth, herSit > .5 ? SITTING : STANDING);
    playDog(dt, t, { day: progress === 1, bed: target === 0, him: himX, her: herX, fire: fire > .5, shade: open > .2, waves: { him: waving.him > .02, her: waving.her > .02 }, points: pointing.him > .02 }, greet.dog);
    var tall = Math.max(.35, -dog.pose[1] / 10.4);
    [-5, 0, 5].forEach(function (x) { cast(dog.x + x * dog.side, dog.depth, [[dog.lift, 2], [6 * tall + dog.lift, 3.4], [12 * tall + dog.lift, 2.6]]); });
    ctx.fill();

    at(-42, 0, function () { ground(48); });
    [57, 108].forEach(function (x) { at(x, 0, function () { ground(9); }); });
    faded(pole, function () { at(77, 0, function () { ground(3); }); });
    drawTufts(c);
    at(-42, 0, function () { drawTent(c); });
    // Lantern light from the tent falls on his mat, and on him while he is there
    var lantern = 1 - light;
    if (lantern > .02) at(BED.x - 6, BED.depth, function () { glow(0, -2, 34, .3 * lantern, .36); });
    nearby = 1.4 + .7 * lantern;
    at(BED.x, BED.depth, drawMat);
    nearby = 1.4;
    at(57, 0, drawChair); at(108, 0, function () { ctx.scale(-1, 1); drawChair(); });
    if (1 - light > .02 && c.snow > .1) at(-32, 0, function () { glow(0, 4, 40, .2 * (1 - light) * c.snow, .3); });
    if (fire > .02) at(77, 2, function () { ctx.scale(fire, fire); drawFire(t); });

    // He sits behind the chair to be patted by the fire. Otherwise he is in front of everyone.
    function theDog() {
      nearby = 1.4 + .8 * lantern * smooth(36, 10, Math.abs(dog.x - BED.x));
      at(dog.x, dog.depth, function () { ground(7); ctx.scale(dog.side * .88, .88); drawDog(dog.pose, c, t, Math.sign(dog.side) * view.sunSide); });
      nearby = 1.4;
    }
    if (dog.depth < 0) theDog();

    // --- him
    var calm = Math.sin(t * .0016), him;
    if (progress < .1) {
      him = blend(blend(LOOK, GAZE, now(t, 17000, 5200, 4000) * (1 - pack)), STAND, pack);
      // He straightens up from the eyepiece to talk
      var up = Math.max(together, waving.him, talking.him) * (1 - pack);
      him = chatter(blend(him, STAND, up), talking.him, t, 0).slice(); him[2] += .006 * calm; him[12] += .25 * Math.sin(t * .0007) * (1 - pack);
      him[13] += .05 * Math.sin(t * .0072) * talking.her;
    } else {
      him = blend(STAND, walking((into * 45 + out * 99)), himWalk);
      if (work) him = blend(him, blend(TEND, REACH, pole), work);
      if (himSit) {
        var sip = now(t, 15000, 3600, 9000) * himSit * (1 - Math.max(talking.him, laughing.him, waving.him)), seat = SIT.slice();
        seat[2] += .008 * calm; seat[11] = lerp(-.2, -6.6, sip); seat[12] = lerp(-16.2, -28.2, sip); seat[13] = -.12 * sip + .12 * now(t, 19000, 6000, 1000);
        // He listens: a nod with the music, a foot that joins in, a word, a shift in the chair
        var chat = now(t, 27000, 5200, 2000) * (1 - sip) * (1 - together) * himSit, shift = now(t, 41000, 9000, 20000);
        seat[13] += (.035 * Math.sin(t * .0056) + .05 * Math.sin(t * .0072) * talking.her - .07 * chat) * (1 - sip); seat[2] += .07 * shift; seat[0] += .5 * shift;
        seat[9] = lerp(seat[9], 5.4 + .8 * Math.sin(t * .004), chat); seat[10] = lerp(seat[10], -20.5 - 1.1 * Math.sin(t * .0051 + 1), chat);
        seat[8] = -.16 * Math.max(0, Math.sin(t * .0056)) * now(t, 31000, 17000, 3000) * (1 - chat);
        seat = chatter(seat, talking.him * himSit * (1 - dog.pat), t, 0);
        // A hand for the dog, who likes it just behind the ears. With a fire in front of the chair he sits behind it.
        if (dog.pat > .01) {
          var aside = fire > .5, rub = Math.sin(t * .006), i = aside ? 11 : 9;
          seat[2] += (aside ? -.05 : .16) * dog.pat; seat[13] += (aside ? .05 : .16) * dog.pat;
          seat[i] = lerp(seat[i], (aside ? -22.8 : 7.4) + .9 * rub, dog.pat); seat[i + 1] = lerp(seat[i + 1], (aside ? -18.2 : -16.4) + .5 * Math.cos(t * .006), dog.pat);
        }
        seat[13] -= .42 * dog.over;                         // something flies past
        him = rise(seat, him, 1 - himSit);
      }
    }
    him = lively(him, 'him', (1 - himWalk) * (1 - work) * (1 - pack + himSit));
    if (inside) { him = him.slice(); him[2] += .35 * inside; }
    var carrying = pack * (1 - part(.25, .26)), himShoulder = null;
    if (carrying) { him = blend(him, him.slice(0, 9).concat([3.8, -29, 4, -23.6, him[13]]), pack); }
    var throws = dog.arm === 'him' ? dog.throwing : 0, full = himSit > .5 && waving.him < .5 && !throws && !(dog.pat > .05 && fire > .5);
    him = (open > .2 ? bowl : toss)(wave(him, waving.him * (1 - himWalk) * (1 - work) * (1 - pack + himSit), t), throws);
    him.mouth = mouth('him', 0);
    if (inside < .99) faded(1 - inside, function () {
      at(himX, 0, function () {
        ground(6);
        ctx.scale(himFace, 1); him.facing = Math.sign(himFace); him.breath = .012 * calm; him.blink = Math.max(blink(t, 0), smooth(.4, .8, laughing.him));
        // He puts his tea down when he needs the hand
        figure(him, his, carrying && pack === 1 ? function () { drawScope(3.6, -28, 1, 1); } : himSit > .5 ? function () { if (full) drawMug(him[11] + 1.5, him[12], c, t); else drawMug(-2.4, -.4, c, t); if (throws) held(him); } : null);
        if (c.temp < 5) breath(t, him[0] + 6 + 14 * Math.sin(him[2]), him[1] - 18, his.cold);
      });
      if (pack < 1) at(29.6 - 14 * pack, 0, function () { ground(9 * (1 - pack)); drawScope(0, lerp(-39.3, -28, pack), pack, 1); });
    });
    faded(pole, function () { at(77, 0, function () { drawParasol(open); }); });

    // --- her
    var mine = t + 2600, beat = t * .0056, stand = BUSK.slice(), gaze = now(t, 23000, 6500, 14000), points = now(t, 46000, 3600, 37000) * (1 - herSit) * (1 - herWalk);
    var weight = Math.sin(t * .00042) * .6 + .4 * Math.sin(t * .00097), quiet = 1 - together, tosses = dog.arm === 'her' ? dog.throwing : 0;
    // The strumming hand, a chord that changes with the phrase, and rests now and then
    var rest = Math.max(now(t, 53000, 5200, 30000), herWalk, talking.her, laughing.her, pointing.her, points, tosses ? 1 : 0), strum = (Math.sin(beat) + .35 * Math.sin(beat * 2 + 1)) * (1 - rest);
    var chord = 1.7 * (smooth(.4, .6, .5 + .5 * Math.sin(t * .0009)) - .5);
    function plays(q) { q[2] += .012 * Math.sin(beat * .5); q[12] += 1.05 * strum; q[11] += .35 * strum; q[9] += chord; q[10] -= chord * .3; q[13] += .03 * Math.sin(beat * .5 + .6) - .05 * Math.sin(t * .0074) * talking.him; }
    stand[0] += .55 * weight; stand[2] -= .02 * weight; plays(stand); stand[13] -= (.5 * gaze + .3 * points) * quiet + .16 * talking.him;
    stand[8] = -.12 * Math.max(0, Math.sin(beat)) * (1 - rest);
    stand[9] = lerp(stand[9], 9.4, points * quiet); stand[10] = lerp(stand[10], -43, points * quiet);
    var walk = blend(stand, walking(stroke * 41), herWalk).slice();
    walk[11] = lerp(walk[11], 3, herWalk); walk[12] = lerp(walk[12], -26.4, herWalk);           // one hand steadies the guitar
    var her = chatter(walk, talking.her * (1 - herSit), t, 1);
    if (herSit) {
      // A look across at him every so often, and a foot that keeps time
      var looks = Math.max(now(t, 19000, 6200, 9000), talking.her, talking.him, dog.play * .8), seatHer = PLAY.slice();
      plays(seatHer); seatHer[13] -= .24 * looks; seatHer[2] += .05 * now(t, 37000, 8000, 11000) + .006 * Math.sin(mine * .0016);
      seatHer[8] = -.2 * Math.max(0, Math.sin(beat)) * (1 - rest);
      her = rise(chatter(seatHer, talking.her, t, 1), her, 1 - herSit);
    }
    her = lively(her, 'her', 1 - herWalk);
    // The guitar keeps its place on her while her hands do other things
    var gx = her[0] + lerp(3.3, 4.8, herSit), gy = her[1] + lerp(-5.5, -5.2, herSit), neck = lerp(-.42, -.24, herSit) + .5 * herWalk;
    var onNeck = 1 - Math.max(talking.her, pointing.her, points, herWalk), chest = [her[0] + Math.sin(her[2]) * TORSO, her[1] - Math.cos(her[2]) * TORSO];
    her = (dog.what === 'treat' ? bowl : toss)(wave(her, waving.her * (1 - herWalk), t), tosses);
    her.mouth = mouth('her', 700);
    at(herX, herDepth, function () {
      ground(6);
      ctx.scale(herFace, 1); her.facing = Math.sign(herFace); her.breath = .012 * Math.sin(t * .0018 + 1); her.blink = Math.max(blink(t, 1700), smooth(.4, .8, laughing.her));
      her.sway = .25 * Math.sin(t * .0011) + .5 * herWalk * Math.sin(stroke * 41 / 27 * 2 * TAU) - .5 * herWalk;
      figure(her, hers, function () {
        if (tosses) held(her);
        line([chest[0] - .9, chest[1] - .2, gx + 4.6 * Math.cos(neck), gy + 4.6 * Math.sin(neck)], lit([70, 50, 38]), .62);
        drawGuitar(gx, gy, neck);
        if (onNeck > .8) oval(her[9], her[10] + .3, .95, 1.2, lit(mix(hers.skin, [52, 48, 48], hers.cold)));
      });
      if (c.temp < 5) breath(t + 2100, her[0] + 6, her[1] - 18, hers.cold);
    });

    if (dog.ball.where === 'air' || dog.ball.where === 'ground') at(dog.ball.x, dog.ball.depth, function () { drawBall(0, -dog.ball.h - .95, dog.ball.h); });
    if (dog.treat.on) at(dog.treat.x, dog.treat.depth, function () { drawTreat(0, -dog.treat.h); });
    if (dog.depth >= 0) theDog();

    return { him: inside > .5 ? null : screenPoint(himX - 6 * himSit, 26 - 8 * himSit, 0), her: screenPoint(herX + 6 * herSit, 26 - 8 * herSit, herDepth),
      dog: screenPoint(dog.x, 9 + dog.lift, dog.depth),
      box: [[-122, -6], [-122, 58], [125, 66], [125, -6]].map(function (p) { return screenPoint(p[0], p[1], 0); }) };
  }
  function drawMug(x, y, c, t) {
    ctx.fillStyle = lit([196, 190, 176]); ctx.fillRect(x - .9, y - 1.6, 2, 2.6);
    if (c.temp < 16) for (var i = 0; i < 2; i++) { var k = (t * .0004 + i / 2) % 1; puff(x + .8 * Math.sin(k * 6 + i), y - 2.4 - 5 * k, 1 + 1.6 * k, [230, 234, 240], .4 * Math.sin(Math.PI * k)); }
  }
  // Hands that move with the words, in phrases rather than a steady beat
  function chatter(q, k, t, seed) {
    if (k < .01) return q;
    var phrase = .5 + .5 * Math.sin(t * .0021 + seed * 2), stress = Math.sin(t * .0067 + seed) + .5 * Math.sin(t * .0113);
    var x = q[0] + Math.sin(q[2]) * TORSO, y = q[1] - Math.cos(q[2]) * TORSO, e = k * (.35 + .65 * phrase);
    q = q.slice();
    q[9] = lerp(q[9], x + 9 + 1.1 * stress, e); q[10] = lerp(q[10], y + 6.4 - 1.7 * stress - 2.4 * phrase, e);
    q[2] += .035 * k * Math.sin(t * .0021 + seed); q[13] = lerp(q[13], -.03 + .05 * stress * phrase, k);
    return q;
  }
  function speech(k, t) { return k * Math.max(0, .55 + .45 * Math.sin(t * .021)) * Math.max(0, Math.sin(t * .0083) + .55 * Math.sin(t * .0137 + 1) + .3); }
  // An overarm throw: k runs from 0 to 1 and whatever it is leaves the hand at RELEASE
  var RELEASE = .54;
  function toss(q, k) {
    if (!k) return q;
    var x = q[0] + Math.sin(q[2]) * TORSO, y = q[1] - Math.cos(q[2]) * TORSO, back = smooth(0, .38, k), over = smooth(.42, .6, k), rest = smooth(.68, 1, k);
    var hx = lerp(lerp(q[11], x - 6.6, back), x + 11.4, over), hy = lerp(lerp(q[12], y - 7.4, back), y - 5 + 9 * smooth(.56, .7, k), over) - 5 * Math.sin(Math.PI * over);
    q = q.slice(); q[2] += (-.12 * back + .3 * over) * (1 - rest); q[11] = lerp(hx, q[11], rest); q[12] = lerp(hy, q[12], rest); q[13] = lerp(q[13], -.12, back * (1 - rest));
    return q;
  }
  // An underarm one: a treat goes up in an arc, and his ball stays low enough for the parasol
  function bowl(q, k) {
    if (!k) return q;
    var x = q[0] + Math.sin(q[2]) * TORSO, y = q[1] - Math.cos(q[2]) * TORSO, back = smooth(0, .36, k), over = smooth(.4, .58, k), rest = smooth(.7, 1, k);
    var hx = lerp(lerp(q[11], x - 5.5, back), x + 11, over), hy = lerp(lerp(q[12], y + 11.4, back), y + (dog.what === 'treat' ? .5 : 9.5), over) + 3 * Math.sin(Math.PI * over);
    q = q.slice(); q[2] += (.05 * back + .14 * over) * (1 - rest); q[11] = lerp(hx, q[11], rest); q[12] = lerp(hy, q[12], rest); q[13] = lerp(q[13], .06, back * (1 - rest));
    return q;
  }
  function held(q) { if (dog.throwing < RELEASE) (dog.what === 'treat' ? drawTreat : drawBall)(q[11] + 1, q[12] - .5, 9); }

  // ---------------------------------------------------------------
  // The dog: a short-haired village dog, about 50 cm at the shoulder. Same units as the people.
  // ---------------------------------------------------------------
  // shoulder x, y | hip x, y | far fore paw, near fore paw, far hind paw, near hind paw (x, y each) | hocks flat | neck | head | tail | jaw
  var D_STAND = [5.6, -10.4, -5.8, -10.7, 5, -.7, 6.6, -.7, -7.6, -.7, -5.8, -.7, 0, .86, -.1, 2, .1];
  var D_SIT = [4.6, -11.4, -4.2, -4.9, 5.2, -.7, 6.6, -.7, .8, -.7, 1.8, -.7, 1, 1.12, -.08, .5, .3];
  var D_LIE = [5.4, -4.6, -5.6, -4.4, 12.4, -.8, 13.2, -.8, -.8, -.7, .2, -.7, 1, .72, -.05, .25, .05];
  var D_SLEEP = [5.4, -4.2, -5.6, -4.2, 11.6, -.8, 13, -.8, -.8, -.7, .2, -.7, 1, -.12, .16, .1, 0];
  var D_BOW = [6.6, -5, -5, -11.2, 12.6, -.7, 13.8, -.7, -7, -.7, -5, -.7, 0, .74, -.1, 2.3, .55];
  var D_REAR = [4.4, -15, -5.4, -9.4, 9.8, -11, 11.4, -9.4, -6.4, -.7, -4.6, -.7, .12, 1.05, -.18, 2.2, .7];
  var D_GRAB = [6, -8.6, -5.8, -10.8, 6.4, -.7, 9.4, -.7, -7.6, -.7, -5.4, -.7, 0, -.42, .2, 2.1, .5];
  function trotting(distance, gallop) {
    var cycle = distance / (gallop ? 47 : 21), duty = gallop ? .3 : .5, travel = (gallop ? 47 : 21) * duty, lift = gallop ? 3.6 : 2.3, p = D_STAND.slice();
    function paw(home, phase) {
      phase -= Math.floor(phase);
      if (phase < duty) return [home + travel * (.5 - phase / duty), -.7];
      var k = (phase - duty) / (1 - duty), e = k * k * (3 - 2 * k);
      return [home + travel * (e - .5), -.7 - lift * Math.sin(Math.PI * k)];
    }
    var paws = gallop ? [paw(6, cycle + .52), paw(6, cycle + .4), paw(-6, cycle + .1), paw(-6, cycle)] : [paw(5.6, cycle + .5), paw(5.6, cycle), paw(-6.4, cycle), paw(-6.4, cycle + .5)];
    paws.forEach(function (w, i) { p[4 + 2 * i] = w[0]; p[5 + 2 * i] = w[1]; });
    var a = cycle * TAU;
    if (gallop) {
      var gather = Math.cos(a - .5);                      // the back rounds and stretches with every bound
      p[0] += .9 * -gather; p[2] += 1.1 * gather; p[1] -= 1 + 1.3 * Math.sin(a + 2.2); p[3] -= .8 + 1.3 * Math.sin(a - .4);
      p[13] = .5 - .12 * gather; p[14] = .1 + .1 * gather; p[15] = 2.9 + .16 * gather; p[16] = .5;
    } else { p[1] += .35 * Math.cos(2 * a); p[3] += .3 * Math.cos(2 * a + .5); p[13] = .76 + .03 * Math.cos(2 * a); p[15] = 1.9 + .12 * Math.sin(a); p[16] = .32; }
    return p;
  }

  // His mat lies beside the tent, and that is where he spends the night. By day he works his way through ROUTINE.
  var BED = { x: -16, depth: 8 }, HOME = 27, ROUTINE = ['fetch', 'pat', 'treat', 'sniff', 'fetch', 'treat', 'pat', 'rest'];
  var STAY = { sit: 2400, ready: 800, give: 450, beg: 1000, chew: 1700, pat: 8500, sniff: 2600, lie: 9500, settle: 1500 };
  var dog = { x: 0, depth: 9, v: 0, dir: 1, gone: 0, mode: 'sit', age: 0, goal: null, pose: D_SIT, from: D_SIT, lift: 0, wag: .3, swing: 0, air: 0, shut: false,
    bed: null, act: 0, game: false, rounds: 0, holder: 'her', arm: '', what: 'ball', throwing: 0, pat: 0, play: 0, over: 0, joy: 0, side: 1,
    ball: { where: 'hand', x: 0, h: 0, vx: 0, vh: 0, depth: 0 }, treat: { on: false, x: 0, h: 0, vx: 0, vh: 0, depth: 0 } };
  function dogMode(mode) { dog.mode = mode; dog.age = 0; dog.from = dog.pose; }
  // Off to a place, to do something there, facing `dir`
  function dogGoes(x, depth, then, dir) { dog.goal = { x: x, depth: depth, then: then, dir: dir }; dogMode('go'); }
  // Pull a place in until it is on the screen, with some room to spare
  function reachable(x, room) { var side = x < 0 ? -1 : 1; while (Math.abs(x) > 40 && !view.onScreen(screenPoint(x + room * side, 0, 9))) x -= 8 * side; return x; }
  // Throw something so that it is at x = to and `end` high after `air` seconds
  function launch(thing, x, h, to, end, air) { thing.x = x; thing.h = h; thing.depth = 0; thing.vx = (to - x) / air; thing.vh = 121 * air + (end - h) / air; }
  function playDog(dt, t, pals, hello) {
    var ball = dog.ball, treat = dog.treat, sec = dt / 1000, front = pals.fire ? 16 : 9;     // he keeps clear of the fire
    function putDown() { ball.where = 'ground'; ball.x = BED.x + 15; ball.h = 0; ball.depth = BED.depth + 1.5; }
    function toBed() { if (ball.where === 'hand') ball.where = 'mouth'; dogGoes(BED.x, BED.depth, 'settle', 1); }
    function bring(who, then) { dog.holder = who; dogGoes(who === 'her' ? pals.her - 21 : pals.him + 20, 6, then, who === 'her' ? 1 : -1); }
    // What he does next. She throws one way, and he takes the ball to the man, who throws the other way.
    function next() {
      var act = ball.where === 'mouth' ? 'fetch' : ROUTINE[dog.act++ % ROUTINE.length];
      if (act === 'fetch') { dog.game = true; dog.rounds = 2 + Math.floor(3 * Math.random()); if (ball.where === 'mouth') bring('her', 'give'); else bring(dog.holder, 'ready'); }
      else if (act === 'treat') { dog.rounds = 1 + Math.floor(3 * Math.random()); dogGoes(18, 9, 'beg', 1); }
      else if (act === 'pat') dogGoes(pals.him + (pals.fire ? -25 : 15), pals.fire ? -2 : 2, 'pat', pals.fire ? 1 : -1);
      else if (act === 'sniff') dogGoes(reachable(lerp(-70, 128, Math.random()), 20), 5 + 5 * Math.random(), 'sniff', 0);
      else dogGoes(BED.x, BED.depth, 'lie', 1);
    }
    var opening = dog.bed === null;
    if (opening || reduceMotion.matches) {
      // He is already where he belongs at this hour
      dog.x = pals.bed ? BED.x : HOME; dog.depth = pals.bed ? BED.depth : 9; dog.dir = turned.dog = dog.side = 1;
      dog.pose = pals.bed ? hello ? D_LIE : D_SLEEP : hello ? D_BOW : D_SIT;
      dogMode(pals.bed ? 'sleep' : 'sit'); dog.age = pals.bed ? 9999 : 0; dog.bed = pals.bed;
      dog.throwing = dog.pat = dog.play = dog.over = dog.lift = dog.wag = dog.v = 0; treat.on = dog.game = false; dog.shut = pals.bed && !hello;
      if (pals.bed) putDown(); else ball.where = 'hand';
      if (reduceMotion.matches) return;
    }
    if (dog.bed !== pals.bed) {
      // In the evening he takes his ball to bed. In the morning he has a good stretch and brings it along.
      dog.bed = pals.bed; dog.game = false; dog.throwing = 0;
      if (dog.mode === 'sleep') dogMode('stretch');
      else if (!pals.bed) dogGoes(HOME, 9, 'sit', 1);
      else if (dog.mode !== 'chase' && dog.mode !== 'grab') toBed();
    }
    // Greeted: everything else can wait
    if (hello && !dog.joy) { dog.from = dog.pose; if (dog.mode === 'catch') dogMode('beg'); }
    if (hello) dog.joy += dt; else if (dog.joy) { dog.joy = 0; dog.from = dog.pose; dog.age = 0; }
    dog.lift = 0;
    var m = dog.mode, want, wag = .3, wake = m === 'sleep' ? 600 : 0;
    if (dog.joy) {
      var j = (dog.joy - 1 - wake) % 3900, hop = Math.abs(Math.sin(j / 1500 * Math.PI * 2));
      dog.v = 0; if (dog.throwing < RELEASE) dog.throwing = 0;
      if (j < 0) want = D_LIE;                              // one eye, then both, then all of him
      else if (j < 1500) { want = blend(D_STAND, D_REAR, hop); dog.lift = 2.6 * Math.pow(hop, 2); }
      else if (j < 2500) { want = D_BOW.slice(); want[3] += .5 * Math.sin(j * .024); want[13] += .08 * Math.sin(j * .02); want[16] = .25 + .6 * Math.max(0, Math.sin(j * .017)); }
      else if (j < 3200) { want = trotting((j - 2500) * .05); if (dog.spun !== Math.floor((j - 2500) / 350)) { dog.spun = Math.floor((j - 2500) / 350); dog.dir *= -1; } }
      else { want = blend(D_STAND, D_REAR, .55 * Math.abs(Math.sin((j - 3200) / 700 * Math.PI * 2))).slice(); want[16] = .8; }
      if (j < 2500 || j >= 3200) dog.spun = -1;
      dog.pose = blend(dog.from, want, wake ? smooth(0, 300, dog.joy) * (1 - smooth(wake, wake + 1, dog.joy)) + smooth(wake, wake + 300, dog.joy) : smooth(0, 170, dog.joy)); wag = 1;
    } else {
      dog.age += dt;
      var done = dog.age > STAY[m], ease = 300;
      if (m === 'go' || m === 'chase') {
        var to = m === 'chase' ? ball.x - dog.dir * 10.4 : dog.goal.x, gap = to - dog.x, run = m === 'chase' && ball.where === 'air';
        // His distance from the horizon: well in front of a fire until he is past it
        var lane = m === 'chase' ? run ? front : ball.depth : dog.goal.depth, round = pals.fire && Math.max(dog.x, to) > 58 && Math.min(dog.x, to) < 96;
        if (round) lane = front;
        var aside = lane - dog.depth, stepD = Math.max(-14 * sec, Math.min(14 * sec, aside));
        if (Math.abs(gap) > 3) dog.dir = Math.sign(gap);
        var slow = Math.min(run ? 118 : 50, 16 + Math.abs(gap) * (run ? 3.4 : 2.6), run || round ? 118 : Math.max(8, 14 * Math.abs(gap / (aside || .1))));
        dog.v += Math.max(-420 * sec, Math.min((run ? 230 : 130) * sec, slow - dog.v));
        var stepX = Math.min(Math.abs(gap), dog.v * sec) * Math.sign(gap);
        dog.x += stepX; dog.depth += stepD; dog.gone += Math.hypot(stepX, 2 * stepD) / .88;
        want = trotting(dog.gone, dog.v > 74); wag = run ? .5 : .4; ease = 200;
        if (dog.v > 74 !== dog.fast) { dog.fast = dog.v > 74; dog.from = dog.pose; dog.age = 0; }
        if (m === 'chase') { if (Math.abs(gap) < 1.5 && ball.h < 3) dogMode('grab'); }
        else if (Math.abs(gap) < .6 && Math.abs(aside) < 1) { dog.v = 0; if (dog.goal.dir) dog.dir = dog.goal.dir; dogMode(dog.goal.then); }
      } else if (m === 'grab') {
        want = D_GRAB; ball.vx *= .8; wag = .8;
        if (dog.age > 210) ball.where = 'mouth';
        if (dog.age > 420) { if (pals.bed) toBed(); else if (dog.game) bring(dog.holder === 'her' ? 'him' : 'her', 'give'); else dogGoes(HOME, 9, 'sit', 1); }
      } else if (m === 'give') {
        want = D_STAND; wag = .9;
        if (done) { ball.where = 'hand'; dog.game = dog.rounds > 0; dogMode(dog.game ? 'ready' : 'sit'); }
      } else if (m === 'ready' || m === 'beg') {
        // Waiting for the throw: a bow for the ball, his best manners for a treat
        var beg = m === 'beg', who = beg ? 'her' : dog.holder, side = who === 'her' ? -1 : 1, low = who === 'him' && pals.shade;
        want = (beg ? D_SIT : D_BOW).slice(); wag = 1;
        if (beg) { want[13] = 1.26; want[14] = -.2 + .06 * Math.sin(t * .003); want[4] += .5 * Math.max(0, Math.sin(t * .012)); want[5] -= .7 * Math.max(0, Math.sin(t * .012)); }
        else want[13] += .1 * Math.sin(t * .004);
        if (!pals.day) dogMode('sit');
        else if (done && (dog.throwing || !pals.waves[who])) {
          dog.arm = who; dog.what = beg ? 'treat' : 'ball'; dog.throwing = Math.min(1, dog.throwing + dt / 1050);
          if (dog.throwing >= RELEASE && beg) { launch(treat, pals.her - 1, 24, dog.x + 11.3, 21, .95); treat.on = true; dogMode('catch'); }
          else if (dog.throwing >= RELEASE && ball.where === 'hand') {
            // Under the parasol he bowls it past her feet. Overarm, his has to clear her head.
            var from = pals[who] + (low ? 0 : 3 * side), land = reachable(side < 0 ? lerp(-20, -50, Math.random()) : lerp(low ? 112 : 122, low ? 126 : 138, Math.random()), 76);
            launch(ball, from, low ? 14 : 30, land, 0, low ? .5 : (side < 0 ? .55 : .95) + Math.abs(land - from) / 330); ball.depth = low ? 5 : 0; ball.where = 'air'; dog.rounds--;
          }
          if (ball.where === 'air' && dog.throwing > RELEASE + .1) { dog.dir = side; dogMode('chase'); }
        }
      } else if (m === 'catch') {
        // Over the man's head, and the dog is up on his hind legs just as it comes down
        var up = smooth(520, 900, dog.age) * (1 - smooth(1000, 1350, dog.age));
        want = blend(D_SIT, D_REAR, up).slice(); want[13] = 1.26 - .11 * up; want[14] = -.18; want[16] = .3 + .5 * up; dog.lift = 3 * up * up; wag = 1; ease = 1;
        if (dog.age > 950) treat.on = false;
        if (dog.age > 1400) dogMode('chew');
      } else if (m === 'chew') {
        want = D_SIT.slice(); want[13] = .98; want[14] = .06; want[16] = .08 + .24 * Math.abs(Math.sin(t * .0145)); wag = .9;
        if (done) dogMode(--dog.rounds > 0 ? 'beg' : 'sit');
      } else if (m === 'settle') {
        // Round and round, as if there were grass to flatten
        want = trotting(dog.age * .032); dog.dir = dog.age % 1000 < 500 ? -1 : 1; wag = .3;
        if (done) { if (ball.where === 'mouth') putDown(); dogMode('sleep'); }
      } else if (m === 'stretch') {
        want = D_BOW.slice(); want[16] = .7 * smooth(300, 700, dog.age) * (1 - smooth(1000, 1400, dog.age)); wag = .5; ease = 700;
        if (dog.age > 1700) dogMode('chase');
      } else if (m === 'sleep' || m === 'lie') {
        // Head up for a while, then down on his paws. Now and then he runs in his sleep.
        var nap = m === 'sleep' ? 1300 : 3300, dream = m === 'sleep' ? now(t, 21000, 2800, 9000) * smooth(5000, 6000, dog.age) : 0;
        want = blend(D_LIE, D_SLEEP, smooth(nap, nap + 1100, dog.age)).slice(); wag = m === 'sleep' ? .25 * dream : .5 * now(t, 9000, 1600, 3000); ease = 800;
        [4, 6, 8, 10].forEach(function (i, n) { want[i] += .8 * dream * Math.sin(t * .019 + n * 1.7); });
        dog.dir = 1;
        if (done) next();
      } else {
        want = m === 'sniff' ? D_GRAB.slice() : D_SIT.slice();
        if (m === 'sniff') { want[13] += .12 * Math.sin(t * .003); want[14] += .1 * Math.sin(t * .011); want[16] = 0; }
        else { want[14] += .16 * now(t, 7000, 2200, 1000) - .12 * now(t, 11000, 3000, 6000); want[13] -= .05 * Math.sin(t * .0019); want[16] = .22 + .1 * Math.sin(t * .02); }
        if (m === 'pat') {
          // That is exactly the spot: his hind leg drums on the ground
          want[13] = 1.24; want[14] = -.3 + .05 * Math.sin(t * .006); want[16] = 0; want[11] -= 1.7 * dog.pat * now(t, 4300, 1700, 900) * Math.abs(Math.sin(t * .022));
        }
        wag = m === 'pat' ? .8 : m === 'sniff' ? .5 : .35;
        if (done) { if (pals.day) next(); else dogMode('sit'); }
      }
      dog.pose = blend(dog.from, want, smooth(0, ease, dog.age));
    }
    if (dog.throwing && dog.mode !== 'ready' && dog.mode !== 'beg') dog.throwing = dog.throwing >= 1 ? 0 : Math.min(1, dog.throwing + dt / 1050);
    // The ball falls, bounces and rolls to a stop
    if (ball.where === 'air') {
      ball.vh -= 242 * sec; ball.h += ball.vh * sec; ball.x += ball.vx * sec; ball.depth = Math.min(front, ball.depth + 14 * sec);
      if (ball.h <= 0) { ball.h = 0; ball.vh = ball.vh < -50 ? -.42 * ball.vh : 0; ball.vx *= ball.vh ? .6 : Math.exp(-3 * sec); }
    }
    if (treat.on) { treat.vh -= 242 * sec; treat.h += treat.vh * sec; treat.x += treat.vx * sec; treat.depth = Math.min(9, treat.depth + 10 * sec); treat.on = treat.h > 0; }
    dog.shut = !dog.joy && (dog.mode === 'sleep' && dog.age > 2200 || dog.mode === 'lie' && dog.age > 4200 || dog.mode === 'pat' && dog.pat > .8);
    dog.wag += (wag - dog.wag) * Math.min(1, dt / 220);
    dog.pat += ((dog.mode === 'pat' && !dog.joy && !pals.points && dog.age > 500 && dog.age < STAY.pat - 500 ? 1 : 0) - dog.pat) * Math.min(1, dt / 260);
    dog.play += ((dog.joy || dog.throwing || dog.mode === 'chase' ? 1 : 0) - dog.play) * Math.min(1, dt / 400);
    dog.over += ((treat.on || ball.where === 'air' && ball.vx < 0 && ball.x > pals.him - 12 && ball.h > 6 ? 1 : 0) - dog.over) * Math.min(1, dt / 160);
    dog.swing += dt * (.006 + .016 * dog.wag);
    dog.air += dt * (dog.shut ? .0014 : dog.v > 60 || dog.joy ? .014 : .0032);
    dog.side = face('dog', dog.dir, dt * 1.5);
  }
  function drawMat() {
    shape('M-13.4 .9Q-14.6 -.9 -12 -1.5L11 -1.7Q14.2 -1.2 13.6 .8Q0 2.6 -13.4 .9Z', lit([122, 82, 70]));
    line([-12.6, -.5, 0, .4, 13, -.6], lit([176, 146, 112]), .42); line([-12.2, .5, 0, 1.4, 12.8, .4], lit([84, 54, 50]), .36);
  }
  function drawTreat(x, y) { oval(x, y, 1, .62, lit([184, 132, 78]), -.4); line([x - .5, y + .1, x + .5, y - .15], lit([124, 82, 48]), .22); }
  function drawBall(x, y, h) {
    if (h < 6) oval(x, 0, 1.3, .4, 'rgba(12,18,24,.28)');
    oval(x, y, .95, .95, lit([196, 206, 84])); ctx.strokeStyle = lit([236, 238, 214], .9); ctx.lineWidth = .2; ctx.beginPath(); ctx.arc(x - 1, y, .95, -.9, .9); ctx.stroke();
  }
  function drawDog(q, c, t, sun) {
    var tan = [186, 136, 86], pale = [226, 204, 170], dark = [92, 64, 44], sx = q[0], sy = q[1], hx = q[2], hy = q[3];
    ctx.save(); ctx.translate(0, -dog.lift);
    function paw(x, y, shade) { shape('M' + (x - .9) + ' ' + (y + .7) + 'L' + (x - .8) + ' ' + (y - .5) + 'Q' + (x + 1) + ' ' + (y - .7) + ' ' + (x + 1.7) + ' ' + (y + .2) + 'L' + (x + 1.7) + ' ' + (y + .7) + 'Z', lit(dim(pale, shade))); }
    function fore(i, shade) {
      var x = q[i], y = q[i + 1], e = joint(sx + .3, sy + 1.4, x, y - .4, 4.7, 6, -1), col = dim(tan, shade); e[1] = Math.min(e[1], -1.3);
      limb(e[0], e[1], 1.15, x, y - .2, .72, lit(col)); limb(lerp(e[0], x, .6), lerp(e[1], y, .6), .88, x, y - .1, .75, lit(dim(pale, shade)));
      limb(sx + .3, sy + 1, 2.1, e[0], e[1], 1.2, lit(col)); paw(x, y, shade);
    }
    function hind(i, shade) {
      var x = q[i], y = q[i + 1], up = 1 - q[12], back = Math.max(0, (hx - x) * .12), ax = x - lerp(4, 1.3 + back, up), ay = y - lerp(.5, 4.1, up), col = dim(tan, shade);
      var k = joint(hx, hy + .4, ax, ay, 4.9, 4.7, 1);
      limb(ax, ay, .82, x, y - .1, .74, lit(dim(pale, shade))); limb(k[0], k[1], 1.5, ax, ay, .84, lit(col)); limb(hx, hy + .3, 2.9, k[0], k[1], 1.6, lit(col)); paw(x, y, shade);
    }
    fore(4, .72); hind(8, .72);
    // Tail: carried in a curl over the back, and never quite still
    var a = Math.atan2(sy - hy, sx - hx), wag = dog.wag * Math.sin(dog.swing), px = hx - 2.2 * Math.cos(a) + 2 * Math.sin(a), py = hy - 2.2 * Math.sin(a) - 2 * Math.cos(a), turn = Math.PI + a + (q[15] - .3) * .55 + .5 * wag;
    for (var i = 0; i < 6; i++) {
      var nx = px + 1.75 * Math.cos(turn), ny = Math.min(-.8, py + 1.75 * Math.sin(turn)), last = i > 3;
      limb(px, py, 1.12 - .11 * i, nx, ny, 1.02 - .11 * i, lit(last ? mix(tan, pale, .6) : dim(tan, .92))); px = nx; py = ny; turn += (.16 + .17 * q[15]) * (1 + .3 * wag);
    }
    // Trunk: deep chest, tucked waist
    var long = Math.hypot(sx - hx, sy - hy) / 11.4;
    ctx.save(); ctx.translate((sx + hx) / 2, (sy + hy) / 2); ctx.rotate(a); ctx.scale(long, 1 + (dog.shut ? .035 : .014) * Math.sin(dog.air));
    var g = ctx.createLinearGradient(0, -3.8, 0, 4.2);
    g.addColorStop(0, lit(dim(tan, 1.02 + .1 * Math.abs(sun)))); g.addColorStop(.6, lit(dim(tan, .9))); g.addColorStop(1, lit(dim(pale, .84)));
    shape('M8 -3.3Q5 -4 2 -3.1Q-2 -2.5 -5.4 -3.2Q-8.4 -3 -8.7 -.2Q-8.6 2.2 -6.6 2.6Q-3.6 1.5 -1 2.2Q2.4 4 5.2 3.8Q8.6 3 8.8 -.4Z', g);
    line([4.6, -2.4, 3.9, .6, 4.7, 3], lit(dim(tan, .76), .5), .3); line([-4.4, -1.6, -3.4, .8, -4.6, 2], lit(dim(tan, .76), .45), .3);
    faded(smooth(6, 0, c.temp), function () {
      shape('M6.6 -3.8Q1 -3.7 -5.6 -3.5L-6 1Q-1 2 6.4 3Q7.6 0 6.6 -3.8Z', lit([112, 58, 50])); line([-5.8, .5, 0, 1.4, 6.5, 2.4], lit([168, 120, 96]), .45); line([.6, -3.6, .5, 1.6], lit([84, 42, 38]), .5);
    });
    ctx.restore();
    fore(6, 1); hind(10, 1);
    // Neck, collar and head
    var up = q[13], bx = sx + 1.6, by = sy - 1.6, headX = bx + 5.6 * Math.cos(up), headY = by - 5.6 * Math.sin(up);
    limb(bx - .5, by + .6, 3.1, headX - .4, headY + .4, 1.9, lit(tan)); limb(bx + 1.3, by + 1.4, 1.5, headX + .3, headY + 1.2, 1.1, lit(dim(pale, .9), .8));
    var mx = lerp(bx, headX, .55), my = lerp(by, headY, .55); line([mx - 2.3 * Math.sin(up), my - 2.3 * Math.cos(up), mx + 2.3 * Math.sin(up), my + 2.6 * Math.cos(up)], lit([150, 48, 42]), .85);
    ctx.save(); ctx.translate(headX, headY); ctx.rotate(q[14]);
    var perk = dog.joy ? .12 * Math.sin(t * .02) : .16 * (dog.mode === 'sleep' ? now(t, 13000, 420, 4000) - .8 : now(t, 5300, 500, 900)), jaw = q[16];
    ctx.save(); ctx.rotate(-.1 - perk); shape('M-1.5 -1.5Q-2.2 -3.8 -1.5 -5.1Q.2 -4.1 .7 -1.9Z', lit(dim(tan, .72))); ctx.restore();
    ctx.save(); ctx.translate(1.1, .9); ctx.rotate(.5 * jaw); shape('M-.6 -.2L3.9 -.3Q4.3 .2 3.6 .55L.4 1Z', lit(dim(pale, .86)));
    if (jaw > .2 && dog.ball.where !== 'mouth') shape('M1.2 -.3Q3 -.5 3.8 .05Q4.3 .8 3.9 1.2Q3.4 1.1 3.2 .45L1.2 .1Z', lit([186, 104, 102]));
    ctx.restore();
    if (dog.ball.where === 'mouth') drawBall(4.6, 1.2, 9);
    var skull = ctx.createLinearGradient(-2, -2, 4, 2); skull.addColorStop(0, lit(tan)); skull.addColorStop(.62, lit(dim(tan, 1.04))); skull.addColorStop(1, lit(mix(tan, pale, .6)));
    shape('M-2.2 .9Q-2.5 -1.7 -.6 -2.4Q1 -2.7 2 -1.6L2.7 -.95Q4.4 -.8 5.4 -.5Q5.9 -.1 5.6 .5Q5 .95 3.2 1.05Q1.8 1.5 .6 1.9Q-1.4 2 -2.2 .9Z', skull);
    shape('M3 -.92Q4.6 -.8 5.5 -.45Q5.8 0 5.5 .5Q4.4 .95 3.4 .95Q4 .1 3 -.92Z', lit(dark, .3));
    oval(5.4, -.22, .52, .42, lit([38, 32, 32])); line([5.1, .72, 3.2, .92, 1.9, .8], lit(dark), .2);
    if (dog.shut || blink(t, 900)) line([1.3, -.72, 2.05, -.55], lit(dark), .24);
    else { oval(1.7, -.72, .38, .36, lit([44, 30, 24])); oval(1.8, -.82, .08, .08, lit([214, 206, 194])); }
    ctx.save(); ctx.rotate(-perk); shape('M-1.9 -1.2Q-2.3 -3.9 -1.2 -5.4Q.5 -4.2 .6 -1.7Q-.6 -1 -1.9 -1.2Z', lit(dim(tan, .92))); shape('M-1.3 -1.6Q-1.6 -3.6 -1 -4.5Q0 -3.6 .1 -1.8Z', lit(mix(dim(tan, .8), [170, 110, 96], .5))); ctx.restore();
    ctx.restore(); ctx.restore();
  }

  // Raise the near hand beside the head and wave from the elbow
  function wave(q, k, t) {
    if (k < .01) return q;
    var x = q[0] + Math.sin(q[2]) * TORSO, y = q[1] - Math.cos(q[2]) * TORSO, e = k * k * (3 - 2 * k);
    q = q.slice(); q[11] = lerp(q[11], x + 6 + 1.5 * Math.sin(t * .0085), e); q[12] = lerp(q[12], y - 6.6, e); q[13] = lerp(q[13], -.05, e);
    return q;
  }
  var tufts = [];
  for (i = 0; i < 46; i++) tufts.push([between(-135, 140), between(3, 15), between(.7, 1.5), random()]);
  function drawTufts(c) {
    faded(.75 * (1 - c.snow * .85), function () {
      tufts.forEach(function (f) {
        at(f[0], f[1], function () {
          ctx.scale(f[2], f[2]);
          shape('M-1.6 0L-2.2 -1.9L-.8 -.5L-.5 -2.9L.2 -.6L1.3 -2.3L1 -.3L2.4 -1.3L1.6 0Z', lit(mix(dim(c.grass, .72), dim(c.grass, 1.18), f[3])));
        });
      });
    });
  }

  return {
    climate: climate,
    seasonName: seasonName,
    // Which camp belongs under this sky: the day one or the night one
    settle: function (day, at) { target = day ? 1 : 0; if (at) progress = target; },
    moving: function () { return progress !== target; },
    // frame: { W, H, t, sunAlt, sunBearing (from the line of sight to the camp), haze, ground, climate, point, onScreen, lens, radius, cx, center, camp, scale, greet }
    draw: function (frame) {
      view = frame;
      light = clamp01((view.sunAlt + 8) / 14);
      dusk = smooth(-6, 0, view.sunAlt) * (1 - smooth(5, 14, view.sunAlt)) * .8;
      view.sunSide = Math.sin(view.sunBearing) * clamp01(view.sunAlt / 3);
      var c = view.climate, range = mix(mix(view.ground, view.haze, .5), mix(view.haze, [236, 240, 245], .3 * light), .5 * c.snow);
      ridge(farRidge, Math.min(1.5, .55 + view.W / 1500), css(range), 0);
      ridge(skyline, 1, css(view.ground), 5);
      drawTrees(c, view.camp);
      nearby = 1.4;
      var camp = drawCamp(c, view.t, view.greet);
      nearby = 1;
      return camp;
    }
  };
};
