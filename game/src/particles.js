// particles.js — the visible feel: tyre marks, drift smoke, sparks,
// speed lines and the screen shake that sells off-track rumble.

(function () {
  'use strict';

  var MAX_MARKS = 420;
  var MAX_PARTICLES = 260;

  var tyreMarks = [];   // {x1,y1,x2,y2,life} dark streaks, fade slowly
  var particles = [];   // {x,y,vx,vy,life,maxLife,size,color,kind}
  var speedLines = [];  // {x,y,len,life} white streaks at high speed

  function reset() {
    tyreMarks.length = 0;
    particles.length = 0;
    speedLines.length = 0;
  }

  /** Record a tyre-mark segment between the car's rear wheels. */
  function addTyreMark(car, dt) {
    if (tyreMarks.length >= MAX_MARKS) tyreMarks.splice(0, 2);
    var back = 16;
    var cx = car.x - Math.cos(car.angle) * back;
    var cy = car.y - Math.sin(car.angle) * back;
    var px = Math.cos(car.angle + Math.PI / 2), py = Math.sin(car.angle + Math.PI / 2);
    var half = 9;
    var step = Math.max(2, Math.abs(car.speed) * dt);
    tyreMarks.push({
      x1: cx + px * half, y1: cy + py * half,
      x2: cx + px * half + Math.cos(car.angle) * step, y2: cy + py * half + Math.sin(car.angle) * step,
      life: 1
    });
    tyreMarks.push({
      x1: cx - px * half, y1: cy - py * half,
      x2: cx - px * half + Math.cos(car.angle) * step, y2: cy - py * half + Math.sin(car.angle) * step,
      life: 1
    });
  }

  /** Puff of tyre smoke at the car's rear. */
  function addSmoke(car, n) {
    for (var i = 0; i < n; i++) {
      if (particles.length >= MAX_PARTICLES) return;
      var back = 18 + Math.random() * 6;
      var spread = (Math.random() - 0.5) * 26;
      var px = Math.cos(car.angle + Math.PI / 2), py = Math.sin(car.angle + Math.PI / 2);
      particles.push({
        x: car.x - Math.cos(car.angle) * back + px * spread,
        y: car.y - Math.sin(car.angle) * back + py * spread,
        vx: -Math.cos(car.angle) * car.speed * 0.12 + (Math.random() - 0.5) * 30,
        vy: -Math.sin(car.angle) * car.speed * 0.12 + (Math.random() - 0.5) * 30,
        life: 0.7 + Math.random() * 0.4, maxLife: 1.1,
        size: 5 + Math.random() * 7, color: 'smoke', kind: 'smoke'
      });
    }
  }

  /** Dirt kicked up when a car runs off the tarmac. */
  function addDirt(car, n) {
    for (var i = 0; i < n; i++) {
      if (particles.length >= MAX_PARTICLES) return;
      particles.push({
        x: car.x + (Math.random() - 0.5) * 30,
        y: car.y + (Math.random() - 0.5) * 30,
        vx: (Math.random() - 0.5) * 90, vy: (Math.random() - 0.5) * 90,
        life: 0.4 + Math.random() * 0.3, maxLife: 0.7,
        size: 3 + Math.random() * 4, color: 'dirt', kind: 'dirt'
      });
    }
  }

  /** Sparks + smoke when two cars touch. */
  function addSparks(x, y) {
    for (var i = 0; i < 10; i++) {
      if (particles.length >= MAX_PARTICLES) return;
      var a = Math.random() * Math.PI * 2, s = 60 + Math.random() * 140;
      particles.push({
        x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
        life: 0.25 + Math.random() * 0.2, maxLife: 0.45,
        size: 2 + Math.random() * 2, color: 'spark', kind: 'spark'
      });
    }
  }

  /** White streaks rushing past at high speed (screen space). */
  function spawnSpeedLines(speedRatio, w, h) {
    if (speedRatio < 0.62) return;
    var n = Math.round((speedRatio - 0.6) * 14);
    for (var i = 0; i < n; i++) {
      var edge = Math.floor(Math.random() * 4);
      var x, y;
      if (edge === 0) { x = Math.random() * w; y = -10; }
      else if (edge === 1) { x = Math.random() * w; y = h + 10; }
      else if (edge === 2) { x = -10; y = Math.random() * h; }
      else { x = w + 10; y = Math.random() * h; }
      speedLines.push({ x: x, y: y, len: 40 + speedRatio * 90, life: 0.5, angle: Math.random() * Math.PI * 2 });
    }
  }

  function update(dt) {
    for (var i = tyreMarks.length - 1; i >= 0; i--) {
      tyreMarks[i].life -= dt * 0.06;
      if (tyreMarks[i].life <= 0) tyreMarks.splice(i, 1);
    }
    for (var j = particles.length - 1; j >= 0; j--) {
      var p = particles[j];
      p.life -= dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vx *= (1 - dt * 2); p.vy *= (1 - dt * 2);
      if (p.life <= 0) particles.splice(j, 1);
    }
    for (var k = speedLines.length - 1; k >= 0; k--) {
      speedLines[k].life -= dt * 2.2;
      if (speedLines[k].life <= 0) speedLines.splice(k, 1);
    }
  }

  window.SenjaParticles = {
    reset: reset,
    addTyreMark: addTyreMark,
    addSmoke: addSmoke,
    addDirt: addDirt,
    addSparks: addSparks,
    spawnSpeedLines: spawnSpeedLines,
    update: update,
    tyreMarks: tyreMarks,
    particles: particles,
    speedLines: speedLines
  };
})();
