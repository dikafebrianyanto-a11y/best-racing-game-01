// render.js — draws the world: sunset grass, the asphalt circuit with
// kerbs and a checkered start line, tyre marks, cars by silhouette,
// particles, and the follow camera with rumble shake.

(function () {
  'use strict';

  var Track = window.SenjaTrack;
  var Particles = window.SenjaParticles;

  var VW = 1280, VH = 720;

  // Pre-placed trackside decoration, seeded once so the world is stable.
  var decorations = [];
  var grassPatches = [];
  (function seedDecor() {
    var seed = 20261202;
    function rnd() {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    for (var i = 0; i < 90; i++) {
      var x = 120 + rnd() * (Track.worldW - 240);
      var y = 120 + rnd() * (Track.worldH - 240);
      var near = Track.nearestSample(x, y, 0);
      if (near.dist < Track.roadHalfWidth + 60) continue;
      decorations.push({ x: x, y: y, kind: rnd() < 0.6 ? 'tree' : 'bush', s: 0.7 + rnd() * 0.9 });
    }
    // Tyre stacks at the hairpins (samples with the sharpest curvature).
    for (var j = 0; j < Track.sampleCount; j += 4) {
      if (Math.abs(Track.points[j].curve) > 0.045) {
        var p = Track.points[j];
        var nx = Math.cos(p.angle + Math.PI / 2), ny = Math.sin(p.angle + Math.PI / 2);
        decorations.push({ x: p.x + nx * (Track.roadHalfWidth + 26), y: p.y + ny * (Track.roadHalfWidth + 26), kind: 'tyres', s: 1 });
        decorations.push({ x: p.x - nx * (Track.roadHalfWidth + 26), y: p.y - ny * (Track.roadHalfWidth + 26), kind: 'tyres', s: 1 });
      }
    }
    for (var k = 0; k < 160; k++) {
      grassPatches.push({
        x: rnd() * Track.worldW, y: rnd() * Track.worldH,
        r: 20 + rnd() * 60, tone: rnd()
      });
    }
  })();

  /** Camera: follow the player with a little velocity look-ahead. */
  function cameraFor(player, shake) {
    var lookX = Math.cos(player.angle) * player.speed * 0.22;
    var lookY = Math.sin(player.angle) * player.speed * 0.22;
    var cx = player.x + lookX - VW / 2;
    var cy = player.y + lookY - VH / 2;
    cx = Math.max(0, Math.min(Track.worldW - VW, cx));
    cy = Math.max(0, Math.min(Track.worldH - VH, cy));
    if (shake > 0) {
      cx += (Math.random() - 0.5) * shake * 7;
      cy += (Math.random() - 0.5) * shake * 7;
    }
    return { x: cx, y: cy };
  }

  function drawWorld(ctx, cam, state) {
    drawGrass(ctx, cam);
    drawTrack(ctx, cam);
    drawTyreMarks(ctx, cam);
    drawDecorations(ctx, cam);
    drawCars(ctx, state);
    drawParticles(ctx, cam);
  }

  function drawGrass(ctx, cam) {
    var g = ctx.createLinearGradient(0, 0, 0, VH);
    g.addColorStop(0, '#e8963c');   // sunset sky tint on the far grass
    g.addColorStop(0.45, '#7a9a4d');
    g.addColorStop(1, '#5d7f3a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VW, VH);
    // Mown patches.
    for (var i = 0; i < grassPatches.length; i++) {
      var p = grassPatches[i];
      var sx = p.x - cam.x, sy = p.y - cam.y;
      if (sx < -p.r || sx > VW + p.r || sy < -p.r || sy > VH + p.r) continue;
      ctx.fillStyle = p.tone > 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.06)';
      ctx.beginPath();
      ctx.ellipse(sx, sy, p.r, p.r * 0.6, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawTrack(ctx, cam) {
    var pts = Track.points;
    var n = pts.length;
    // Asphalt ribbon: stroke the centreline wide, then the edge lines.
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(pts[0].x - cam.x, pts[0].y - cam.y);
    for (var i = 1; i <= n; i++) ctx.lineTo(pts[i % n].x - cam.x, pts[i % n].y - cam.y);
    ctx.strokeStyle = '#3a3a40';
    ctx.lineWidth = Track.roadHalfWidth * 2;
    ctx.stroke();
    // Inner asphalt tone.
    ctx.strokeStyle = '#43434a';
    ctx.lineWidth = Track.roadHalfWidth * 2 - 14;
    ctx.stroke();
    // White edge lines.
    ctx.strokeStyle = 'rgba(240,240,235,0.85)';
    ctx.lineWidth = 4;
    for (var side = -1; side <= 1; side += 2) {
      ctx.beginPath();
      for (var j = 0; j <= n; j++) {
        var p = pts[j % n];
        var nx = Math.cos(p.angle + Math.PI / 2) * side * (Track.roadHalfWidth - 6);
        var ny = Math.sin(p.angle + Math.PI / 2) * side * (Track.roadHalfWidth - 6);
        if (j === 0) ctx.moveTo(p.x + nx - cam.x, p.y + ny - cam.y);
        else ctx.lineTo(p.x + nx - cam.x, p.y + ny - cam.y);
      }
      ctx.stroke();
    }
    // Centre dashes.
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 3;
    ctx.setLineDash([26, 34]);
    ctx.beginPath();
    ctx.moveTo(pts[0].x - cam.x, pts[0].y - cam.y);
    for (var k = 1; k <= n; k++) ctx.lineTo(pts[k % n].x - cam.x, pts[k % n].y - cam.y);
    ctx.stroke();
    ctx.setLineDash([]);
    // Red/white kerbs on the sharp corners.
    for (var m = 0; m < n; m += 2) {
      if (Math.abs(pts[m].curve) < 0.028) continue;
      var q = pts[m];
      var turn = pts[m].curve > 0 ? 1 : -1;
      var kx = Math.cos(q.angle + Math.PI / 2) * turn * Track.roadHalfWidth;
      var ky = Math.sin(q.angle + Math.PI / 2) * turn * Track.roadHalfWidth;
      ctx.fillStyle = (Math.floor(m / 2) % 2 === 0) ? '#d23b2e' : '#f2ede2';
      ctx.save();
      ctx.translate(q.x + kx - cam.x, q.y + ky - cam.y);
      ctx.rotate(q.angle);
      ctx.fillRect(-7, -11, 14, 22);
      ctx.restore();
    }
    drawStartLine(ctx, cam);
  }

  function drawStartLine(ctx, cam) {
    var p = Track.points[0];
    var nx = Math.cos(p.angle + Math.PI / 2), ny = Math.sin(p.angle + Math.PI / 2);
    var cell = 13;
    for (var row = -6; row < 6; row++) {
      for (var col = -1; col <= 1; col++) {
        var even = (row + col) % 2 === 0;
        ctx.fillStyle = even ? '#111' : '#f5f2e8';
        var bx = p.x + nx * row * cell - Math.cos(p.angle) * col * 5;
        var by = p.y + ny * row * cell - Math.sin(p.angle) * col * 5;
        ctx.save();
        ctx.translate(bx - cam.x, by - cam.y);
        ctx.rotate(p.angle);
        ctx.fillRect(-5, -cell / 2, 10, cell);
        ctx.restore();
      }
    }
  }

  function drawTyreMarks(ctx, cam) {
    var marks = Particles.tyreMarks;
    ctx.strokeStyle = 'rgba(15,15,15,0.5)';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (var i = 0; i < marks.length; i++) {
      var mk = marks[i];
      ctx.moveTo(mk.x1 - cam.x, mk.y1 - cam.y);
      ctx.lineTo(mk.x2 - cam.x, mk.y2 - cam.y);
    }
    ctx.stroke();
  }

  function drawDecorations(ctx, cam) {
    for (var i = 0; i < decorations.length; i++) {
      var d = decorations[i];
      var sx = d.x - cam.x, sy = d.y - cam.y;
      if (sx < -60 || sx > VW + 60 || sy < -60 || sy > VH + 60) continue;
      if (d.kind === 'tree') {
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.beginPath(); ctx.ellipse(sx + 6, sy + 8, 16 * d.s, 10 * d.s, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#2f6b2a';
        ctx.beginPath(); ctx.arc(sx, sy, 15 * d.s, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#3f8a35';
        ctx.beginPath(); ctx.arc(sx - 4 * d.s, sy - 5 * d.s, 9 * d.s, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#6b4423';
        ctx.fillRect(sx - 2 * d.s, sy + 8 * d.s, 4 * d.s, 8 * d.s);
      } else if (d.kind === 'bush') {
        ctx.fillStyle = '#4c7a33';
        ctx.beginPath(); ctx.arc(sx, sy, 11 * d.s, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#5d9140';
        ctx.beginPath(); ctx.arc(sx - 4, sy - 3, 6 * d.s, 0, Math.PI * 2); ctx.fill();
      } else {
        // Tyre stack: three dark rings with a light rim.
        for (var r = 0; r < 3; r++) {
          ctx.fillStyle = r === 0 ? '#222' : '#2e2e2e';
          ctx.beginPath(); ctx.arc(sx + r * 3, sy + r * 2, 11, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = '#555'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(sx + r * 3, sy + r * 2, 11, 0, Math.PI * 2); ctx.stroke();
        }
      }
    }
  }

  /** Draw one car as a top-down silhouette: body, nose, windshield, spoiler. */
  function drawCarShape(ctx, car, cam) {
    var def = car.def;
    var L = 46, W = 24;
    var sx = car.x - cam.x, sy = car.y - cam.y;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(car.angle);
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(2, 4, L / 2 + 2, W / 2 + 2, 0, 0, Math.PI * 2);
    ctx.fill();
    // Body by silhouette.
    ctx.fillStyle = def.color;
    ctx.strokeStyle = def.dark;
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (def.shape === 'dart') {
      ctx.moveTo(L / 2, 0);
      ctx.lineTo(L / 2 - 12, -W / 2);
      ctx.lineTo(-L / 2 + 6, -W / 2 + 2);
      ctx.lineTo(-L / 2, 0);
      ctx.lineTo(-L / 2 + 6, W / 2 - 2);
      ctx.lineTo(L / 2 - 12, W / 2);
    } else if (def.shape === 'brick') {
      ctx.moveTo(L / 2 - 4, -W / 2);
      ctx.lineTo(L / 2, -W / 2 + 5);
      ctx.lineTo(L / 2, W / 2 - 5);
      ctx.lineTo(L / 2 - 4, W / 2);
      ctx.lineTo(-L / 2, W / 2);
      ctx.lineTo(-L / 2, -W / 2);
    } else {
      ctx.moveTo(L / 2 - 2, -W / 2 + 3);
      ctx.quadraticCurveTo(L / 2, 0, L / 2 - 2, W / 2 - 3);
      ctx.lineTo(-L / 2 + 8, W / 2);
      ctx.quadraticCurveTo(-L / 2, W / 2, -L / 2, W / 2 - 6);
      ctx.lineTo(-L / 2, -W / 2 + 6);
      ctx.quadraticCurveTo(-L / 2, -W / 2, -L / 2 + 8, -W / 2);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Windshield + roof.
    ctx.fillStyle = 'rgba(20,28,40,0.9)';
    ctx.fillRect(2, -W / 2 + 5, 12, W - 10);
    ctx.fillStyle = def.dark;
    ctx.fillRect(-12, -W / 2 + 4, 10, W - 8);
    // Spoiler.
    ctx.fillStyle = def.dark;
    ctx.fillRect(-L / 2 - 1, -W / 2 - 1, 5, W + 2);
    // Headlights + front wheels hint.
    ctx.fillStyle = '#ffe9a8';
    ctx.fillRect(L / 2 - 3, -W / 2 + 3, 3, 4);
    ctx.fillRect(L / 2 - 3, W / 2 - 7, 3, 4);
    // Steering hint: front wheels turn with the wheel.
    ctx.fillStyle = '#161616';
    ctx.save();
    ctx.translate(13, -W / 2 - 1); ctx.rotate(car.steerVis * 0.35); ctx.fillRect(-4, -2, 9, 4);
    ctx.restore();
    ctx.save();
    ctx.translate(13, W / 2 + 1); ctx.rotate(car.steerVis * 0.35); ctx.fillRect(-4, -2, 9, 4);
    ctx.restore();
    if (car.flash > 0) {
      ctx.globalAlpha = Math.min(1, car.flash * 6);
      ctx.fillStyle = '#fff';
      ctx.fillRect(-L / 2, -W / 2, L, W);
      ctx.globalAlpha = 1;
    }
    ctx.restore();
    // Player marker: small chevron above the player's car.
    if (car.isPlayer) {
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.moveTo(sx, sy - 26);
      ctx.lineTo(sx - 7, sy - 36);
      ctx.lineTo(sx + 7, sy - 36);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.5)';
      ctx.stroke();
    }
  }

  function drawCars(ctx, state) {
    var cam = state.cam;
    // Draw far cars first so the player sits on top in a pile-up.
    var cars = state.cars.slice().sort(function (a, b) { return a.y - b.y; });
    for (var i = 0; i < cars.length; i++) drawCarShape(ctx, cars[i], cam);
  }

  function drawParticles(ctx, cam) {
    var ps = Particles.particles;
    for (var i = 0; i < ps.length; i++) {
      var p = ps[i];
      var sx = p.x - cam.x, sy = p.y - cam.y;
      var a = Math.max(0, p.life / p.maxLife);
      if (p.kind === 'smoke') {
        ctx.fillStyle = 'rgba(220,220,220,' + (a * 0.45).toFixed(3) + ')';
        ctx.beginPath(); ctx.arc(sx, sy, p.size * (1.6 - a * 0.6), 0, Math.PI * 2); ctx.fill();
      } else if (p.kind === 'dirt') {
        ctx.fillStyle = 'rgba(122,90,52,' + (a * 0.8).toFixed(3) + ')';
        ctx.beginPath(); ctx.arc(sx, sy, p.size, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = 'rgba(255,214,90,' + a.toFixed(3) + ')';
        ctx.beginPath(); ctx.arc(sx, sy, p.size, 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  /** Speed lines streaking in from the screen edges (screen space). */
  function drawSpeedLines(ctx, state) {
    var lines = Particles.speedLines;
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    for (var i = 0; i < lines.length; i++) {
      var l = lines[i];
      var a = Math.max(0, l.life);
      ctx.globalAlpha = a * 0.5;
      var dx = Math.cos(l.angle) * l.len, dy = Math.sin(l.angle) * l.len;
      ctx.beginPath();
      ctx.moveTo(l.x, l.y);
      ctx.lineTo(l.x - dx, l.y - dy);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  window.SenjaRender = {
    VW: VW, VH: VH,
    cameraFor: cameraFor,
    drawWorld: drawWorld,
    drawSpeedLines: drawSpeedLines,
    drawCarShape: drawCarShape
  };
})();
