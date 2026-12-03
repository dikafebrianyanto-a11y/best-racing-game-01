// cars.js — the cars: three selectable player cars with different
// accel / top speed / handling, four AI liveries, and the shared arcade
// physics step (acceleration, braking, steering, drift, off-track drag).

(function () {
  'use strict';

  var Track = window.SenjaTrack;

  // Player-selectable cars. Same top speed unit: px/s on tarmac.
  var PLAYER_CARS = [
    {
      id: 'komodo', name: 'KOMODO', color: '#2fae5f', dark: '#1c7a3e',
      desc: 'Grippy all-rounder', accel: 430, topSpeed: 560, grip: 1.15,
      steer: 2.9, drift: 0.55, shape: 'coupe'
    },
    {
      id: 'elang', name: 'ELANG', color: '#e8b93a', dark: '#a87f14',
      desc: 'Fastest on the straight', accel: 380, topSpeed: 640, grip: 0.92,
      steer: 2.5, drift: 0.8, shape: 'dart'
    },
    {
      id: 'badak', name: 'BADAK', color: '#4f7fd0', dark: '#2c4f8f',
      desc: 'Heavy and unshakeable', accel: 500, topSpeed: 520, grip: 1.3,
      steer: 2.6, drift: 0.35, shape: 'brick'
    }
  ];

  // AI opponents: distinct silhouettes and colours so the field reads at a glance.
  var AI_CARS = [
    { id: 'ai-merah', name: 'MERAH', color: '#e8443a', dark: '#96221c', shape: 'coupe', skill: 0.985, accel: 420, topSpeed: 575, grip: 1.05, steer: 2.8, drift: 0.5 },
    { id: 'ai-ungu', name: 'UNGU', color: '#9b59d0', dark: '#5f2f86', shape: 'dart', skill: 0.965, accel: 410, topSpeed: 565, grip: 1.0, steer: 2.7, drift: 0.55 },
    { id: 'ai-putih', name: 'PUTIH', color: '#e8e6df', dark: '#8f8c82', shape: 'brick', skill: 0.945, accel: 430, topSpeed: 550, grip: 1.1, steer: 2.6, drift: 0.45 },
    { id: 'ai-oranye', name: 'ORANYE', color: '#ef7d2e', dark: '#9c4a12', shape: 'coupe', skill: 0.925, accel: 400, topSpeed: 540, grip: 1.0, steer: 2.7, drift: 0.5 }
  ];

  var CAR_LENGTH = 46;
  var CAR_WIDTH = 24;

  /** A fresh car state placed on the grid behind the start line. */
  function makeCar(def, slot, isPlayer) {
    // Walk back along the centreline so the grid follows the road's curve
    // instead of a straight tangent that would leave the tarmac.
    var n = Track.sampleCount;
    var backSamples = Math.round((70 + slot * 62) / Track.spacing);
    var idx = (((0 - backSamples) % n) + n) % n;
    var sp = Track.points[idx];
    var side = (slot % 2 === 0) ? -34 : 34;  // staggered left/right
    var nx = Math.cos(sp.angle + Math.PI / 2), ny = Math.sin(sp.angle + Math.PI / 2);
    return {
      def: def, isPlayer: !!isPlayer, slot: slot,
      x: sp.x + nx * side,
      y: sp.y + ny * side,
      angle: sp.angle, speed: 0, steerVis: 0,
      driftAmount: 0, offTrack: false, rumble: 0,
      sampleIndex: idx, lastSampleIndex: idx,
      lapDistance: -backSamples * Track.spacing, lap: 0, lapCount: 1,
      lapTimes: [], lapStartTime: 0, finished: false, finishTime: 0,
      raceTime: 0, lastCheckpoint: 0, checkpointsHit: 0,
      skidLeft: 0, skidRight: 0, flash: 0
    };
  }

  /**
   * One physics step. `ctrl` is {throttle: 0..1, brake: 0..1, steer: -1..1}.
   * Returns nothing; mutates the car and reports drift/off-track on it.
   */
  function stepCar(car, ctrl, dt, raceTime) {
    var def = car.def;
    var onTarmac = true;
    var near = Track.nearestSample(car.x, car.y, car.sampleIndex);
    car.sampleIndex = near.index;
    car.offTrack = near.dist > Track.roadHalfWidth;
    if (car.offTrack) onTarmac = false;

    var top = def.topSpeed * (onTarmac ? 1 : 0.55);
    var accel = def.accel * (onTarmac ? 1 : 0.45);

    if (ctrl.throttle > 0) car.speed += accel * ctrl.throttle * dt;
    if (ctrl.brake > 0) {
      if (car.speed > 20) car.speed -= 900 * ctrl.brake * dt;
      else car.speed -= 260 * ctrl.brake * dt; // reverse, capped below
    }
    // Rolling drag + aero drag.
    car.speed -= car.speed * 0.12 * dt + (car.speed * Math.abs(car.speed)) * 0.00042 * dt;
    if (car.speed > top) car.speed = Math.max(top, car.speed - 500 * dt);
    if (car.speed < -120) car.speed = -120;
    if (Math.abs(car.speed) < 4 && ctrl.throttle <= 0 && ctrl.brake <= 0) car.speed = 0;

    // Steering: sharper at low speed, and drift bleeds grip when pushed hard.
    var spd = Math.abs(car.speed);
    var steerAuthority = def.steer * Math.min(1, spd / 160) * (onTarmac ? 1 : 0.7);
    var wantDrift = Math.abs(ctrl.steer) > 0.75 && spd > 260 && onTarmac;
    var driftTarget = wantDrift ? def.drift : 0;
    car.driftAmount += (driftTarget - car.driftAmount) * Math.min(1, dt * 5);
    var gripFactor = 1 - car.driftAmount * 0.35;
    var turnRate = steerAuthority * ctrl.steer * gripFactor * (car.speed >= 0 ? 1 : -1);
    car.angle += turnRate * dt * (0.55 + 0.45 * Math.min(1, spd / 300));
    car.steerVis += (ctrl.steer - car.steerVis) * Math.min(1, dt * 10);

    // Drift adds a sideways slide: velocity direction lags the nose.
    var slide = car.driftAmount * 0.35 * (car.speed >= 0 ? 1 : -1);
    var moveAngle = car.angle + slide * ctrl.steer * 0.45;
    car.x += Math.cos(moveAngle) * car.speed * dt;
    car.y += Math.sin(moveAngle) * car.speed * dt;

    // Soft world bounds: the circuit sits inside the world with runoff room.
    car.x = Math.max(40, Math.min(Track.worldW - 40, car.x));
    car.y = Math.max(40, Math.min(Track.worldH - 40, car.y));

    car.rumble = car.offTrack && spd > 60 ? 1 : Math.max(0, car.rumble - dt * 4);

    updateLapProgress(car, raceTime);
  }

  /** Lap + checkpoint bookkeeping from centreline progress. */
  function updateLapProgress(car, raceTime) {
    var m = Track.sampleCount;
    var delta = Track.indexDelta(car.lastSampleIndex === undefined ? car.sampleIndex : car.lastSampleIndex, car.sampleIndex);
    // A jump bigger than the car could drive in one frame is a cut or a
    // teleport: ignore it so cutting the track cannot skip checkpoints.
    var maxStep = Math.ceil((Math.abs(car.speed) * (1 / 60) + 6) / Track.spacing) + 2;
    if (Math.abs(delta) <= maxStep) {
      car.lapDistance += delta * Track.spacing;
    }
    car.lastSampleIndex = car.sampleIndex;

    // Checkpoints gate the lap: all three must be passed, in order.
    var frac = ((car.lapDistance / Track.totalLength) % 1 + 1) % 1;
    var nextCp = Track.checkpoints[car.checkpointsHit];
    if (nextCp !== undefined && frac >= nextCp && frac < nextCp + 0.25) {
      car.checkpointsHit++;
    }
    if (car.lapDistance >= Track.totalLength && car.checkpointsHit >= Track.checkpoints.length) {
      var lapTime = raceTime - car.lapStartTime;
      car.lapTimes.push(lapTime);
      car.lapDistance -= Track.totalLength;
      car.checkpointsHit = 0;
      car.lapCount++;
      car.lapStartTime = raceTime;
      if (car.lapCount > car.lap) {
        car.lap = car.lapCount;
        if (car.lapCount > car.totalLaps && !car.finished) {
          car.finished = true;
          car.finishTime = raceTime;
        }
      }
    }
  }

  /** Total race progress (px along the circuit, laps included) for ranking. */
  function raceProgress(car) {
    var lapsDone = Math.min(car.lapCount - 1, car.totalLaps);
    var prog = lapsDone * Track.totalLength + Math.max(0, car.lapDistance);
    if (car.finished) prog += (car.totalLaps * Track.totalLength) * 10; // finished cars rank by finish time first
    return prog;
  }

  /** Push two overlapping cars apart (simple circle collision). */
  function separateCars(a, b) {
    var dx = b.x - a.x, dy = b.y - a.y;
    var d = Math.hypot(dx, dy);
    var min = 44;
    if (d > 0.01 && d < min) {
      var push = (min - d) / 2;
      var ux = dx / d, uy = dy / d;
      a.x -= ux * push; a.y -= uy * push;
      b.x += ux * push; b.y += uy * push;
      var avg = (a.speed + b.speed) / 2;
      a.speed = a.speed * 0.92 + avg * 0.08;
      b.speed = b.speed * 0.92 + avg * 0.08;
      a.flash = 0.12; b.flash = 0.12;
    }
  }

  window.SenjaCars = {
    PLAYER_CARS: PLAYER_CARS,
    AI_CARS: AI_CARS,
    CAR_LENGTH: CAR_LENGTH,
    CAR_WIDTH: CAR_WIDTH,
    makeCar: makeCar,
    stepCar: stepCar,
    raceProgress: raceProgress,
    separateCars: separateCars
  };
})();
