// hud.js — everything drawn over the road: the HUD (lap, position, speed,
// timer, best lap), the minimap, the countdown lights, and the title,
// car-select, pause and results screens. The UI stays off the road.

(function () {
  'use strict';

  var Track = window.SenjaTrack;
  var Render = window.SenjaRender;
  var VW = Render.VW, VH = Render.VH;

  function panel(ctx, x, y, w, h, alpha) {
    ctx.fillStyle = 'rgba(12,14,22,' + (alpha === undefined ? 0.72 : alpha) + ')';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  function text(ctx, s, x, y, size, color, align, weight) {
    ctx.font = (weight || '700') + ' ' + size + 'px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = color || '#fff';
    ctx.fillText(s, x, y);
  }

  function fmtTime(sec) {
    if (sec === null || sec === undefined || !isFinite(sec)) return '--:--.---';
    var m = Math.floor(sec / 60);
    var s = sec - m * 60;
    var ms = Math.floor((s - Math.floor(s)) * 1000);
    var ss = Math.floor(s);
    return (m > 0 ? m + ':' + String(ss).padStart(2, '0') : String(ss)) + '.' + String(ms).padStart(3, '0');
  }

  /** In-race HUD: lap, position, speed, timer, best lap, minimap. */
  function drawHud(ctx, state) {
    var player = state.player;
    var pos = state.positions.indexOf(player) + 1;

    // Lap — top left.
    panel(ctx, 16, 14, 150, 58);
    text(ctx, 'LAP', 30, 36, 13, '#ffb454', 'left', '800');
    text(ctx, Math.min(player.lapCount, state.totalLaps) + ' / ' + state.totalLaps, 30, 62, 26, '#fff');

    // Position — top centre.
    panel(ctx, VW / 2 - 70, 14, 140, 58);
    text(ctx, 'POSITION', VW / 2, 36, 13, '#ffb454', 'center', '800');
    text(ctx, 'P' + pos + ' / ' + state.cars.length, VW / 2, 62, 26, pos === 1 ? '#ffd94a' : '#fff', 'center');

    // Speed + timer — top right.
    panel(ctx, VW - 236, 14, 220, 62);
    var kmh = Math.round(Math.abs(player.speed) * 0.42);
    text(ctx, fmtTime(state.raceTime), VW - 120, 32, 13, '#cfd4de', 'center', '600');
    text(ctx, kmh + '', VW - 120, 66, 30, '#fff', 'center');
    text(ctx, 'km/h', VW - 48, 66, 14, '#cfd4de', 'center', '600');

    // Best lap — under the lap panel.
    if (player.lapTimes.length > 0) {
      var best = Math.min.apply(null, player.lapTimes);
      panel(ctx, 16, 80, 150, 34, 0.6);
      text(ctx, 'BEST  ' + fmtTime(best), 30, 102, 14, '#8fe388');
    }
    // Off-track warning.
    if (player.offTrack && Math.abs(player.speed) > 40) {
      text(ctx, 'OFF TRACK — SLOW DOWN', VW / 2, 108, 16, '#ff7a5c', 'center', '800');
    }
    // Countdown lights.
    if (state.phase === 'countdown') {
      drawCountdown(ctx, state);
    }
    // Last-lap banner.
    if (state.phase === 'racing' && player.lapCount === state.totalLaps && !player.finished) {
      text(ctx, 'FINAL LAP', VW / 2, 140, 22, '#ffd94a', 'center', '800');
    }
    drawMinimap(ctx, state);
  }

  function drawCountdown(ctx, state) {
    var cx = VW / 2, cy = 190;
    panel(ctx, cx - 130, cy - 46, 260, 92, 0.8);
    var lit = state.countdownLit; // 0..3, then 4 = GO
    for (var i = 0; i < 3; i++) {
      var on = i < lit;
      ctx.fillStyle = on ? '#ff3b30' : 'rgba(255,255,255,0.18)';
      ctx.beginPath();
      ctx.arc(cx - 70 + i * 70, cy, 24, 0, Math.PI * 2);
      ctx.fill();
      if (on) {
        ctx.fillStyle = 'rgba(255,80,60,0.35)';
        ctx.beginPath(); ctx.arc(cx - 70 + i * 70, cy, 30, 0, Math.PI * 2); ctx.fill();
      }
    }
    if (lit >= 3) {
      text(ctx, 'GO!', cx, cy + 84, 44, '#7dff6a', 'center', '800');
    } else {
      text(ctx, 'GET READY…', cx, cy + 84, 20, '#ffb454', 'center', '800');
    }
  }

  /** Minimap: the whole circuit outline with a dot per car. */
  function drawMinimap(ctx, state) {
    var mw = 210, mh = 132, mx = VW - mw - 16, my = VH - mh - 16;
    panel(ctx, mx, my, mw, mh, 0.72);
    var sx = mw / Track.worldW, sy = mh / Track.worldH;
    var pts = Track.points;
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (var i = 0; i <= pts.length; i++) {
      var px = mx + pts[i % pts.length].x * sx;
      var py = my + pts[i % pts.length].y * sy;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
    // Start line tick.
    var sp = Track.points[0];
    ctx.fillStyle = '#ffd94a';
    ctx.fillRect(mx + sp.x * sx - 3, my + sp.y * sy - 3, 6, 6);
    for (var j = 0; j < state.cars.length; j++) {
      var car = state.cars[j];
      ctx.fillStyle = car.def.color;
      ctx.strokeStyle = car.isPlayer ? '#fff' : 'rgba(0,0,0,0.6)';
      ctx.lineWidth = car.isPlayer ? 2 : 1;
      ctx.beginPath();
      ctx.arc(mx + car.x * sx, my + car.y * sy, car.isPlayer ? 5 : 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    text(ctx, 'SUNSET CIRCUIT', mx + 8, my + 14, 10, 'rgba(255,255,255,0.65)', 'left', '700');
  }

  /** Title screen + car select. `sel` is the selected car index. */
  function drawTitle(ctx, sel, cars) {
    ctx.fillStyle = 'rgba(16,10,26,0.55)';
    ctx.fillRect(0, 0, VW, VH);
    text(ctx, 'SENJA BALAP', VW / 2, 128, 64, '#ffd94a', 'center', '800');
    text(ctx, 'SUNSET CIRCUIT  •  3 LAPS  •  5 CARS', VW / 2, 164, 18, '#ffb454', 'center', '700');
    text(ctx, 'Pick your car — arrow keys or click, ENTER to race', VW / 2, 210, 17, '#e8e4da', 'center', '600');

    var cw = 300, ch = 250, gap = 26;
    var total = cars.length * cw + (cars.length - 1) * gap;
    var x0 = (VW - total) / 2, y0 = 250;
    for (var i = 0; i < cars.length; i++) {
      var c = cars[i];
      var x = x0 + i * (cw + gap);
      var active = i === sel;
      panel(ctx, x, y0, cw, ch, active ? 0.92 : 0.6);
      if (active) {
        ctx.strokeStyle = '#ffd94a';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.roundRect(x, y0, cw, ch, 10); ctx.stroke();
      }
      // Car preview drawn top-down, nose up.
      ctx.save();
      ctx.translate(x + cw / 2, y0 + 78);
      ctx.rotate(-Math.PI / 2);
      ctx.fillStyle = c.color;
      ctx.strokeStyle = c.dark;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(21, 0);
      ctx.lineTo(9, -12);
      ctx.lineTo(-19, -12);
      ctx.lineTo(-23, 0);
      ctx.lineTo(-19, 12);
      ctx.lineTo(9, 12);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(20,28,40,0.9)';
      ctx.fillRect(-2, -8, 12, 16);
      ctx.fillStyle = c.dark;
      ctx.fillRect(-14, -9, 9, 18);
      ctx.restore();
      text(ctx, c.name, x + cw / 2, y0 + 152, 24, '#fff', 'center', '800');
      text(ctx, c.desc, x + cw / 2, y0 + 178, 13, '#cfd4de', 'center', '600');
      statBar(ctx, x + 24, y0 + 196, cw - 48, 'TOP SPEED', c.topSpeed / 640);
      statBar(ctx, x + 24, y0 + 218, cw - 48, 'ACCEL', c.accel / 500);
      statBar(ctx, x + 24, y0 + 240, cw - 48, 'GRIP', c.grip / 1.3);
    }
    text(ctx, 'W A S D / arrows — drive    SPACE — brake    P — pause    M — mute    R — restart', VW / 2, 560, 15, '#b9bec9', 'center', '600');
    text(ctx, 'Brake early into the hairpins — the long straight rewards whoever carries speed out of the last corner.', VW / 2, 592, 14, '#8f96a5', 'center', '600');
    text(ctx, 'Press ENTER to start the race', VW / 2, 640, 20, '#ffd94a', 'center', '800');
  }

  function statBar(ctx, x, y, w, label, frac) {
    text(ctx, label, x, y + 3, 10, '#9aa0ad', 'left', '700');
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(x + 78, y - 6, w - 78, 9);
    ctx.fillStyle = '#ffd94a';
    ctx.fillRect(x + 78, y - 6, (w - 78) * Math.max(0.15, Math.min(1, frac)), 9);
  }

  /** Pause overlay. */
  function drawPause(ctx) {
    ctx.fillStyle = 'rgba(10,10,18,0.6)';
    ctx.fillRect(0, 0, VW, VH);
    text(ctx, 'PAUSED', VW / 2, VH / 2 - 20, 52, '#fff', 'center', '800');
    text(ctx, 'P — resume    R — restart race    ENTER — back to title', VW / 2, VH / 2 + 24, 17, '#cfd4de', 'center', '600');
  }

  /** Results screen: final positions, lap times, best lap. */
  function drawResults(ctx, state) {
    ctx.fillStyle = 'rgba(16,10,26,0.72)';
    ctx.fillRect(0, 0, VW, VH);
    var playerPos = state.positions.indexOf(state.player) + 1;
    text(ctx, playerPos === 1 ? 'YOU WIN — SUNSET CHAMPION' : 'RACE COMPLETE', VW / 2, 96, 44, playerPos === 1 ? '#ffd94a' : '#fff', 'center', '800');
    text(ctx, 'Sunset Circuit  •  ' + state.totalLaps + ' laps  •  ' + fmtTime(state.raceTime), VW / 2, 130, 17, '#ffb454', 'center', '700');

    var x0 = 300, w = 680, rowH = 52, y0 = 170;
    panel(ctx, x0, y0, w, 40 + state.positions.length * rowH, 0.85);
    text(ctx, 'POS', x0 + 24, y0 + 28, 13, '#9aa0ad', 'left', '800');
    text(ctx, 'DRIVER', x0 + 110, y0 + 28, 13, '#9aa0ad', 'left', '800');
    text(ctx, 'BEST LAP', x0 + 400, y0 + 28, 13, '#9aa0ad', 'left', '800');
    text(ctx, 'TOTAL', x0 + 540, y0 + 28, 13, '#9aa0ad', 'left', '800');
    for (var i = 0; i < state.positions.length; i++) {
      var car = state.positions[i];
      var y = y0 + 40 + i * rowH;
      if (car.isPlayer) {
        ctx.fillStyle = 'rgba(255,217,74,0.14)';
        ctx.fillRect(x0 + 6, y + 4, w - 12, rowH - 8);
      }
      var best = car.lapTimes.length ? Math.min.apply(null, car.lapTimes) : null;
      var total = car.finished ? car.finishTime : null;
      text(ctx, String(i + 1), x0 + 24, y + 34, 20, i === 0 ? '#ffd94a' : '#fff', 'left', '800');
      ctx.fillStyle = car.def.color;
      ctx.beginPath(); ctx.arc(x0 + 88, y + 26, 9, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.stroke();
      text(ctx, car.def.name + (car.isPlayer ? '  (YOU)' : ''), x0 + 110, y + 34, 18, '#fff', 'left', '700');
      text(ctx, fmtTime(best), x0 + 400, y + 34, 16, '#8fe388', 'left', '600');
      text(ctx, total !== null ? fmtTime(total) : '—', x0 + 540, y + 34, 16, '#fff', 'left', '600');
    }
    text(ctx, 'ENTER — race again    R — change car', VW / 2, y0 + 60 + state.positions.length * rowH + 34, 17, '#cfd4de', 'center', '600');
  }

  window.SenjaHud = {
    drawHud: drawHud,
    drawTitle: drawTitle,
    drawPause: drawPause,
    drawResults: drawResults,
    fmtTime: fmtTime
  };
})();
