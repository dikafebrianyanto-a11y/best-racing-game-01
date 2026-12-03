// ai.js — the AI drivers: follow the racing line, brake for corners,
// and rubber-band so the field stays close for the whole race.

(function () {
  'use strict';

  var Track = window.SenjaTrack;

  /**
   * Drive one AI car for a frame. Returns {throttle, brake, steer}.
   * `player` is the player's car (for rubber-banding); `all` is every car.
   */
  function driveAi(car, player, dt) {
    var m = Track.sampleCount;
    var def = car.def;

    // Look ahead along the centreline: further when fast.
    var speed = Math.abs(car.speed);
    var look = Math.round(6 + speed * 0.045);
    var targetIdx = (car.sampleIndex + look) % m;
    var target = Track.points[targetIdx];

    // Steer toward the target point.
    var wantAngle = Math.atan2(target.y - car.y, target.x - car.x);
    var diff = wantAngle - car.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    var steer = Math.max(-1, Math.min(1, diff * 2.4));

    // Target speed from the corner ahead, scaled by skill and rubber band.
    var cornerSpeed = Track.cornerSpeedAt(car.sampleIndex, look + 14);
    var baseTarget = Math.min(def.topSpeed, cornerSpeed);
    var targetSpeed = baseTarget * def.skill;

    // Rubber band: reel a leader back, push a straggler forward.
    if (player && !player.finished) {
      var gap = window.SenjaCars.raceProgress(player) - window.SenjaCars.raceProgress(car);
      var band = Math.max(-0.10, Math.min(0.16, gap / Track.totalLength * 0.9));
      targetSpeed *= (1 + band);
    }
    // Small per-car wobble so the field does not drive in lockstep.
    targetSpeed *= 1 + 0.02 * Math.sin(car.raceTime * 0.7 + car.slot * 2.1);

    var ctrl = { throttle: 0, brake: 0, steer: steer };
    if (speed < targetSpeed) ctrl.throttle = 1;
    else if (speed > targetSpeed + 25) ctrl.brake = 0.85;
    else ctrl.throttle = 0.35;

    // Do not ram the car ahead: lift off when closing in.
    var ahead = nearestCarAhead(car, player);
    if (ahead && ahead.gap < 70 && ahead.gap > 0) {
      if (car.speed > ahead.car.speed + 30) ctrl.throttle = 0.25;
    }
    return ctrl;
  }

  /** The closest car roughly ahead of `car` along the track, if any. */
  function nearestCarAhead(car, player) {
    var best = null;
    var cars = window.SenjaGame && window.SenjaGame.cars ? window.SenjaGame.cars : [];
    var all = cars.length ? cars : (player ? [player] : []);
    for (var i = 0; i < all.length; i++) {
      var other = all[i];
      if (other === car) continue;
      var dx = other.x - car.x, dy = other.y - car.y;
      var forward = dx * Math.cos(car.angle) + dy * Math.sin(car.angle);
      var lateral = Math.abs(-dx * Math.sin(car.angle) + dy * Math.cos(car.angle));
      if (forward > 0 && forward < 130 && lateral < 55) {
        if (!best || forward < best.gap) best = { car: other, gap: forward };
      }
    }
    return best;
  }

  /** Autodrive for the player car (used by the ?autodrive=1 test hook). */
  function drivePlayerAuto(car, dt) {
    return driveAi(car, null, dt);
  }

  window.SenjaAi = {
    driveAi: driveAi,
    drivePlayerAuto: drivePlayerAuto
  };
})();
