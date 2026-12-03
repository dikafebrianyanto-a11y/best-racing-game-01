// track.js — the Sunset Circuit: a closed-loop track built from a Catmull-Rom
// spline through hand-placed control points, plus the progress math that makes
// laps, checkpoints and cut-detection work.

(function () {
  'use strict';

  // Control points of the circuit (world units, y grows downwards).
  // Bottom edge is the long start straight; the right side is a tight hairpin,
  // the top is a fast S, the left side a late-braking hairpin back onto the straight.
  var CONTROL_POINTS = [
    [420, 1880], [1150, 1960], [2050, 1920], [2850, 1800],
    [3230, 1520], [3120, 1160], [2720, 1010], [2380, 760],
    [1900, 610], [1420, 700], [1020, 940], [760, 1260], [610, 1610]
  ];

  var ROAD_HALF_WIDTH = 78;      // half the asphalt width
  var SAMPLES_PER_SEGMENT = 64;  // spline samples between control points
  var WORLD_W = 3600;
  var WORLD_H = 2300;

  var points = [];      // sampled centreline: {x, y, angle, curve}
  var cumulative = [];  // arc length at each sample
  var totalLength = 0;
  var spacing = 0;

  function catmullRom(p0, p1, p2, p3, t) {
    var t2 = t * t, t3 = t2 * t;
    return 0.5 * ((2 * p1) + (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
  }

  function buildTrack() {
    var n = CONTROL_POINTS.length;
    var raw = [];
    for (var i = 0; i < n; i++) {
      var p0 = CONTROL_POINTS[(i - 1 + n) % n];
      var p1 = CONTROL_POINTS[i];
      var p2 = CONTROL_POINTS[(i + 1) % n];
      var p3 = CONTROL_POINTS[(i + 2) % n];
      for (var s = 0; s < SAMPLES_PER_SEGMENT; s++) {
        var t = s / SAMPLES_PER_SEGMENT;
        raw.push({
          x: catmullRom(p0[0], p1[0], p2[0], p3[0], t),
          y: catmullRom(p0[1], p1[1], p2[1], p3[1], t)
        });
      }
    }
    // Heading + curvature per sample.
    var m = raw.length;
    for (var j = 0; j < m; j++) {
      var a = raw[(j - 1 + m) % m], b = raw[(j + 1) % m];
      var angle = Math.atan2(b.y - a.y, b.x - a.x);
      var dAngle = angle - Math.atan2(raw[j].y - a.y, raw[j].x - a.x);
      while (dAngle > Math.PI) dAngle -= Math.PI * 2;
      while (dAngle < -Math.PI) dAngle += Math.PI * 2;
      points.push({ x: raw[j].x, y: raw[j].y, angle: angle, curve: dAngle });
    }
    // Arc lengths.
    cumulative.push(0);
    for (var k = 1; k <= m; k++) {
      var pPrev = points[k - 1], pCur = points[k % m];
      totalLength += Math.hypot(pCur.x - pPrev.x, pCur.y - pPrev.y);
      cumulative.push(totalLength);
    }
    spacing = totalLength / m;
  }

  buildTrack();

  /** Brute-force nearest centreline sample, seeded near a previous index. */
  function nearestSample(x, y, hint) {
    var best = hint | 0, bestD = Infinity;
    var m = points.length;
    // Search a window around the hint first (cars move continuously); fall
    // back to a full scan when the hint is stale (e.g. right after a reset).
    var window = 90;
    var start = (hint === undefined) ? 0 : hint - window;
    var end = (hint === undefined) ? m : hint + window;
    for (var i = start; i < end; i++) {
      var idx = ((i % m) + m) % m;
      var dx = points[idx].x - x, dy = points[idx].y - y;
      var d = dx * dx + dy * dy;
      if (d < bestD) { bestD = d; best = idx; }
    }
    if (hint !== undefined && bestD > ROAD_HALF_WIDTH * ROAD_HALF_WIDTH * 9) {
      for (var j = 0; j < m; j++) {
        var p = points[j];
        var ddx = p.x - x, ddy = p.y - y;
        var dd = ddx * ddx + ddy * ddy;
        if (dd < bestD) { bestD = dd; best = j; }
      }
    }
    return { index: best, dist: Math.sqrt(bestD) };
  }

  /** Signed forward step of sample indices, wrapped to (-N/2, N/2]. */
  function indexDelta(from, to) {
    var m = points.length;
    var d = (to - from) % m;
    if (d > m / 2) d -= m;
    if (d < -m / 2) d += m;
    return d;
  }

  /** Recommended speed (px/s) at a sample, from the curvature ahead. */
  function cornerSpeedAt(index, lookAhead) {
    var worst = 0;
    for (var i = 0; i < lookAhead; i++) {
      var c = Math.abs(points[(index + i) % points.length].curve);
      if (c > worst) worst = c;
    }
    // Gentle bends: full speed. Hairpins (curve ~0.06+/sample): crawl.
    var t = Math.min(1, worst / 0.055);
    return 640 - 430 * t * t;
  }

  /** Checkpoint fractions of a lap a car must pass, in order, to count a lap. */
  var CHECKPOINTS = [0.25, 0.5, 0.75];

  window.SenjaTrack = {
    points: points,
    totalLength: totalLength,
    spacing: spacing,
    sampleCount: points.length,
    roadHalfWidth: ROAD_HALF_WIDTH,
    worldW: WORLD_W,
    worldH: WORLD_H,
    checkpoints: CHECKPOINTS,
    nearestSample: nearestSample,
    indexDelta: indexDelta,
    cornerSpeedAt: cornerSpeedAt,
    /** Start/finish sample index (0) and its world position. */
    startPoint: points[0],
    startAngle: points[0].angle
  };
})();
