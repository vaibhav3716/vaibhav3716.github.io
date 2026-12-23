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
    g.addColorStop(0, lit(mix(shadow, canvas, clamp01(.5 - side * .6)))); g.addColorStop(.5, lit(mix(shadow, canvas, .8)));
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
  var PLAY = [-9, -12, -.02, 2.4, -1.6, 0, 5.8, -1.6, 0, 6.4, -20.6, -4.4, -17.4, .2];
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
    pose[2] = .06; pose[13] = -.02;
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
      hair: her ? [44, 32, 28] : [36, 31, 30], bare: smooth(20, 23, temp), cold: cold, bulk: smooth(14, -4, temp), hot: smooth(22, 25, temp) * light };
  }
  function figure(q, o, held) {
    var bulk = o.bulk, hipX = q[0], hipY = q[1], lean = q[2];
    var shoulderX = hipX + Math.sin(lean) * TORSO, shoulderY = hipY - Math.cos(lean) * TORSO;
    function leg(i, shade) {
      var x = q[i], y = q[i + 1], pitch = q[i + 2], cloth = lit(dim(o.legs, shade)), shoe = lit(dim(o.shoe, shade));
      var k = joint(hipX, hipY + .4, x, y, THIGH, SHIN, 1);
      ctx.save(); ctx.translate(x, y); ctx.rotate(pitch);
      shape('M-1.7 -1.2L1.3 -1.2Q2.2 -.2 4.3 .3Q5.2 .8 5 1.6L-1.9 1.6Q-2.3 0 -1.7 -1.2Z', shoe); ctx.restore();
      limb(hipX, hipY + .4, 2.55 + .35 * bulk, k[0], k[1], 1.85 + .3 * bulk, cloth); limb(k[0], k[1], 1.8 + .3 * bulk, x, y - .3, 1.2 + .4 * bulk, cloth);
      faded(o.cold, function () { limb(lerp(k[0], x, .56), lerp(k[1], y, .56), 1.95, x, y - .1, 1.75, shoe); });
    }
    function arm(i, shade) {
      var sx = shoulderX - .2, sy = shoulderY + 1.5, hx = q[i], hy = q[i + 1], reach = Math.hypot(hx - sx, hy - sy), most = UPPER + FORE - .1;
      if (reach > most) { hx = sx + (hx - sx) * most / reach; hy = sy + (hy - sy) * most / reach; }
      var e = joint(sx, sy, hx, hy, UPPER, FORE, -1), sleeve = lit(dim(o.top, shade)), skin = lit(dim(mix(o.skin, [52, 48, 48], o.cold), shade));
      var bareArm = lit(dim(mix(o.top, o.skin, o.bare), shade));
      limb(e[0], e[1], 1.2 + .5 * bulk, hx, hy, .85 + .55 * bulk, bareArm);
      oval(hx + (hx - e[0]) * .1, hy + (hy - e[1]) * .1, 1.15 + .2 * bulk, 1 + .2 * bulk, skin);
      limb(sx, sy, 1.75 + .55 * bulk, lerp(sx, e[0], 1 - .3 * o.bare), lerp(sy, e[1], 1 - .3 * o.bare), 1.4 + .5 * bulk, sleeve);
    }
    arm(9, .74); leg(3, .76); leg(6, 1);
    // Trunk
    ctx.save(); ctx.translate(hipX, hipY); ctx.rotate(lean); ctx.scale(1 + .3 * bulk, 1);
    var g = ctx.createLinearGradient(-3.4, 0, 3.4, 0), facing = q.facing * view.sunSide;
    g.addColorStop(0, lit(dim(o.top, .84 - .12 * facing))); g.addColorStop(1, lit(dim(o.top, .96 + .1 * facing)));
    shape('M-2.5 1.6C-3 -2 -2.6 -4.4 -3 -8Q-3.1 -12 -1.5 -13.2Q.2 -13.9 1.6 -12.8C3.2 -11 3.3 -8 2.7 -4.6Q2.5 -1.6 2.7 1.6Q0 2.6 -2.5 1.6Z', g);
    var hem = o.cold * smooth(-15, -19, hipY);
    if (hem > .02) shape('M-2.6 0L-2.9 6Q0 7 2.9 5.8L2.7 0Z', lit(dim(o.top, .9), hem));
    ctx.restore();
    // Head
    ctx.save(); ctx.translate(shoulderX + Math.sin(lean) * .6 + .2, shoulderY - .4); ctx.rotate(lean * .55 + q[13] * .5);
    limb(0, .4, 1.35, .3, -2.4, 1.2, lit(dim(o.skin, .86)));
    faded(o.cold, function () { oval(-1.6, .2, 2.4, 1.6, lit([150, 136, 116]), .3); limb(-.9, -.7, 1.35, 1.5, -.4, 1.35, lit(o.her ? [176, 160, 134] : [118, 66, 52])); });
    ctx.translate(.5, -5); ctx.rotate(q[13] * .7 + lean * -.25);
    if (o.her) shape('M-1 -3.4Q-3.4 -2.6 -3 .4Q-3 3.6 -3.8 7Q-2.4 9.4 -1.2 7.2Q-.4 4 -.2 1Z', lit(dim(o.hair, .9)));
    shape('M-1.7 2.4L-2.1 .2C-2.7 -2.3 -1.1 -3.4 .4 -3.3C1.8 -3.2 2.4 -2.2 2.25 -1.1L2.35 -.5L2.95 .4L2.4 .65L2.5 1.2L2.25 1.5L2.2 2.1C1.9 2.9 1.1 2.9 .4 2.6Q-.8 3 -1.7 2.4Z', lit(o.skin));
    if (o.her) shape('M2 -2Q1.8 -3.9 0 -3.8Q-2.7 -3.6 -2.7 -.6Q-2.6 1.6 -1.2 2.6Q-.2 .8 -.1 -.6Q1 -1 2 -2Z', lit(o.hair));
    else {
      shape('M2.2 -1.6Q2.2 -3.8 .2 -3.8Q-2.6 -3.7 -2.6 -.8Q-2.5 .6 -1.9 1.5L-1 1.2L-.7 -.5Q-.1 -1.5 .8 -1.7Z', lit(o.hair));
      shape('M-.7 .3Q-.4 1.4 1 1.35L2.4 1.5Q2.5 3.1 1.1 3Q-.9 2.9 -1.2 1.4Z', lit(mix(o.skin, o.hair, .8)));
    }
    faded(o.cold, function () {
      shape('M2.3 -1.6Q2.3 -4.3 -.1 -4.3Q-2.9 -4.2 -2.75 -.8Z', lit(o.her ? [186, 172, 148] : [66, 74, 72]));
      line([-2.35, -1.15, 1.95, -1.75], lit(o.her ? [168, 153, 128] : [54, 61, 60]), 1.15);
    });
    if (o.her) faded(o.hot, function () { shape('M-5 -1Q-.4 -3.4 5 -2.5Q2.6 -2.9 2 -3.4Q1.6 -5.2 -.2 -5.1Q-2.4 -4.9 -2.6 -2.7Q-4 -2 -5 -1Z', lit([190, 168, 126])); });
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
  function now(t, period, length, offset) {
    var k = ((t + offset) % period) / length;
    return k > 1 ? 0 : smooth(0, .22, k) * (1 - smooth(.76, 1, k));
  }

  // ---------------------------------------------------------------
  // One reversible timeline packs up the night camp and settles into the day camp. It runs at
  // walking pace, so switching the theme midway simply turns both people round.
  // ---------------------------------------------------------------
  var CAMP_TIME = 12500, progress = 0, target = 0, lastTime = 0;
  var turned = { him: 1, her: 1 }, waving = { him: 0, her: 0 };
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
    ['him', 'her'].forEach(function (who) { waving[who] += Math.max(-dt / 260, Math.min(dt / 260, greet[who] - waving[who])); if (reduceMotion.matches) waving[who] = greet[who]; });
    if (!view.camp || !view.onScreen(view.camp, 170 * view.scale) || (view.radius && view.camp[1] < view.center)) return null;
    var forward = target > progress || target === 1 ? 1 : -1;

    // Him: observe, carry the telescope in, come out, open the parasol or see to the fire, sit
    var into = stroll(.1, .245), out = stroll(.4, .72), himX = 12 - 45 * into + 99 * out;
    var himWalk = stepping(.1, .245) + stepping(.4, .72), himSit = part(.87, .98), pack = part(.02, .1);
    var himFace = face('him', progress > .1 && progress < .245 ? -forward : progress > .39 && progress < .72 ? forward : 1, dt);
    var inside = part(.225, .25) * (1 - part(.395, .42)), work = part(.73, .77) * (1 - part(.83, .87));
    // Her: play, get up, cross in front of the tent with the guitar, sit and play again
    var stroke = stroll(.12, .76), herX = -101 + 206 * stroke, herWalk = stepping(.12, .76);
    var herSit = 1 - part(0, .1) + part(.8, .94), herFace = face('her', progress > .1 && progress < .77 ? forward : 1, dt);
    var herDepth = 9 * Math.sin(Math.PI * stroke), pole = smooth(14.4, 14.5, c.temp), open = part(.75, .84) * smooth(14.6, 17, c.temp), fire = smooth(14, 11.5, c.temp);
    var feels = c.temp - 4.5 * (1 - light), his = outfit(false, feels), hers = outfit(true, feels);

    // Shadows point away from the Sun as seen from this camera and shorten as it climbs.
    // Towards the viewer is down the screen, foreshortened by the low viewpoint.
    var sun = clamp01(view.sunAlt / 3), length = Math.min(1.7, 1 / Math.tan(Math.max(3, view.sunAlt) * D2R));
    var sx = -Math.sin(view.sunBearing) * length, sy = Math.max(-.1, Math.min(.24, Math.cos(view.sunBearing) * length * .2));
    var ink = mix([14, 20, 26], [70, 92, 130], c.snow * .6);
    function cast(points) {
      ctx.fillStyle = css(ink, .3 * sun); ctx.beginPath();
      points.forEach(function (p) { ctx.lineTo(p[0] + p[1] * sx, p[1] * sy + 1); }); ctx.closePath(); ctx.fill();
    }
    function ground(w) { oval(0, 1, w, w * .13, css(ink, .2 + .14 * light)); }

    at(-42, 0, function () { ground(48); if (sun) cast([[-42, 0], [-41, 9], [0, 54], [41, 9], [42, 0]]); });
    [-110, 57, 96].forEach(function (x) { at(x, 0, function () { ground(9); if (sun) cast([[-8, 0], [-11, 23], [7, 11], [7, 0]]); }); });
    faded(pole, function () { at(77, 0, function () { ground(3); if (sun) { cast([[-.7, 0], [-.7, 60], [.7, 60], [.7, 0]]); oval(50 * sx, 50 * sy + 1, 45 * open, 6.5 * open, css(ink, .26 * sun)); } }); });
    drawTufts(c);
    at(-42, 0, function () { drawTent(c); });
    [-110, 57, 96].forEach(function (x) { at(x, 0, drawChair); });
    if (1 - light > .02 && c.snow > .1) at(-32, 0, function () { glow(0, 4, 40, .2 * (1 - light) * c.snow, .3); });
    if (fire > .02) at(77, 2, function () { ctx.scale(fire, fire); drawFire(t); });

    // --- him
    var calm = Math.sin(t * .0016), him;
    if (progress < .1) {
      him = blend(blend(LOOK, GAZE, now(t, 17000, 5200, 4000) * (1 - pack)), STAND, pack);
      him = him.slice(); him[2] += .006 * calm; him[12] += .25 * Math.sin(t * .0007) * (1 - pack);
    } else {
      him = blend(STAND, walking((into * 45 + out * 99)), himWalk);
      if (work) him = blend(him, blend(TEND, REACH, pole), work);
      if (himSit) {
        var sip = now(t, 15000, 3600, 9000) * himSit, seat = SIT.slice();
        seat[2] += .008 * calm; seat[11] = lerp(-.2, -6.6, sip); seat[12] = lerp(-16.2, -28.2, sip); seat[13] = -.12 * sip + .12 * now(t, 19000, 6000, 1000);
        him = rise(seat, him, 1 - himSit);
      }
    }
    if (inside) { him = him.slice(); him[2] += .35 * inside; }
    var carrying = pack * (1 - part(.25, .26)), himShoulder = null;
    if (carrying) { him = blend(him, him.slice(0, 9).concat([3.8, -29, 4, -23.6, him[13]]), pack); }
    him = wave(him, waving.him * (1 - himWalk) * (1 - work) * (1 - pack + himSit), t);
    if (inside < .99) faded(1 - inside, function () {
      at(himX, 0, function () {
        if (sun && !himSit) cast([[-2, 0], [-2.6, 32], [0, 40], [2.6, 32], [2, 0]]);
        ground(6);
        ctx.scale(himFace, 1); him.facing = Math.sign(himFace);
        figure(him, his, himSit > .5 && waving.him < .5 ? function () { drawMug(him, c, t); } : carrying && pack === 1 ? function () { drawScope(3.6, -28, 1, 1); } : null);
        if (c.temp < 5) breath(t, him[0] + 6 + 14 * Math.sin(him[2]), him[1] - 18, his.cold);
      });
      if (pack < 1) at(29.6 - 14 * pack, 0, function () { ground(9 * (1 - pack)); drawScope(0, lerp(-39.3, -28, pack), pack, 1); });
    });
    faded(pole, function () { at(77, 0, function () { drawParasol(open); }); });

    // --- her
    var beat = t * .0056, play = clamp01(herSit), strum = Math.sin(beat) + .35 * Math.sin(beat * 2 + 1), her = PLAY.slice();
    var chord = 1.7 * (smooth(.4, .6, .5 + .5 * Math.sin(t * .0009)) - .5), glance = now(t, 21000, 5000, 13000);
    her[2] += .012 * Math.sin(beat * .5); her[12] += 1.05 * strum; her[11] += .35 * strum; her[9] += chord; her[10] -= chord * .22;
    her[13] += .03 * Math.sin(beat * .5 + .6) - .24 * glance;
    var upright = blend(STAND, walking(stroke * 206), herWalk).slice();
    upright[11] = 1.8 + (upright[11] - 1.2) * .4; upright[12] = -20.8;              // the guitar steadies that arm
    her = play ? rise(her, upright, 1 - play) : upright;
    var gx = lerp(her[11] + .4, -4.2, play), gy = lerp(her[12] + 9.4, -17.2, play), turn = lerp(-1.5, -.24, play);
    her = wave(her, waving.her * play * (progress === target ? 1 : 0), t);
    at(herX, herDepth, function () {
      if (sun && play < .5) cast([[-2, 0], [-2.6, 32], [0, 40], [2.6, 32], [2, 0]]);
      ground(6);
      ctx.scale(herFace, 1); her.facing = Math.sign(herFace);
      figure(her, hers, function () {
        drawGuitar(gx, gy, turn);
        if (play > .5) oval(her[9], her[10] + .3, .95, 1.2, lit(mix(hers.skin, [52, 48, 48], hers.cold)));
      });
      if (c.temp < 5) breath(t + 2100, her[0] + 6, her[1] - 18, hers.cold);
    });

    return { him: inside > .5 ? null : screenPoint(himX - 6 * himSit, 26 - 8 * himSit, 0), her: screenPoint(herX - 7 * play, 26 - 7 * play, herDepth),
      box: [[-122, -6], [-122, 58], [125, 66], [125, -6]].map(function (p) { return screenPoint(p[0], p[1], 0); }) };
  }
  function drawMug(q, c, t) {
    var x = q[11] + 1.5, y = q[12];
    ctx.fillStyle = lit([196, 190, 176]); ctx.fillRect(x - .9, y - 1.6, 2, 2.6);
    if (c.temp < 16) for (var i = 0; i < 2; i++) { var k = (t * .0004 + i / 2) % 1; puff(x + .8 * Math.sin(k * 6 + i), y - 2.4 - 5 * k, 1 + 1.6 * k, [230, 234, 240], .4 * Math.sin(Math.PI * k)); }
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
    // frame: { W, H, t, sunAlt, sunBearing, haze, ground, climate, point, onScreen, lens, radius, cx, center, camp, scale, greet }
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
