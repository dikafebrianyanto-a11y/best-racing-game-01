// game.js — the race itself: state machine (title → countdown → racing
// → results), the fixed-step loop, positions, lap bookkeeping, and the
// per-frame glue between input, physics, AI, particles and sound.

(function () {
  'use strict';

  var Input = window.SenjaInput;
  var Track = window.SenjaTrack;
  var Cars = window.SenjaCars;
  var Ai = window.SenjaAi;
  var Particles = window.SenjaParticles;
  var Audio = window.SenjaAudio;
  var Render = window.SenjaRender;
  var Hud = window.SenjaHud;

  var STEP = 1 / 60;
  var TOTAL_LAPS_DEFAULT = 3;

  var state = {
    phase: 'title',           // title | countdown | racing | paused | results
    phaseBeforePause: 'racing',
    cars: [],
    player: null,
    positions: [],
    raceTime: 0,
    totalLaps: TOTAL_LAPS_DEFAULT,
    countdownT: 0,
    countdownLit: 0,
    countdownBeeped: 0,
    selectedCar: 0,
    autodrive: false,
    cam: { x: 0, y: 0 },
    muted: false,
    elapsed: 0
  };

  // Exposed for the AI's look-ahead helper and for the debug hook.
  window.SenjaGame = state;

  function newRace(carDefIndex) {
    Particles.reset();
    state.cars = [];
    state.raceTime = 0;
    state.countdownT = 0;
    state.countdownLit = 0;
    state.countdownBeeped = 0;
    var playerDef = Cars.PLAYER_CARS[carDefIndex];
    var player = Cars.makeCar(playerDef, 0, true);
    player.totalLaps = state.totalLaps;
    state.player = player;
    state.cars.push(player);
    for (var i = 0; i < Cars.AI_CARS.length; i++) {
      var ai = Cars.makeCar(Cars.AI_CARS[i], i + 1, false);
      ai.totalLaps = state.totalLaps;
      state.cars.push(ai);
    }
    state.positions = state.cars.slice();
    state.cam = Render.cameraFor(player, 0);
    state.phase = 'countdown';
  }

  function playerControl() {
    var ctrl = { throttle: 0, brake: 0, steer: 0 };
    if (state.autodrive) return Ai.drivePlayerAuto(state.player, STEP);
    if (Input.held('up')) ctrl.throttle = 1;
    if (Input.held('down')) ctrl.brake = 1;
    if (Input.held('left')) ctrl.steer -= 1;
    if (Input.held('right')) ctrl.steer += 1;
    return ctrl;
  }

  function updatePositions() {
    state.positions = state.cars.slice().sort(function (a, b) {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return Cars.raceProgress(b) - Cars.raceProgress(a);
    });
  }

  function updateCountdown(dt) {
    state.countdownT += dt;
    var lit = Math.min(3, Math.floor(state.countdownT / 0.7));
    if (lit > state.countdownBeeped) {
      state.countdownBeeped = lit;
      Audio.countdownBeep(lit >= 3);
    }
    state.countdownLit = lit;
    if (state.countdownT >= 2.1) {
      state.phase = 'racing';
      for (var i = 0; i < state.cars.length; i++) state.cars[i].lapStartTime = 0;
    }
  }

  function stepRace(dt) {
    state.raceTime += dt;
    var player = state.player;
    for (var i = 0; i < state.cars.length; i++) {
      var car = state.cars[i];
      car.raceTime = state.raceTime;
      var ctrl;
      if (car.isPlayer) ctrl = playerControl();
      else ctrl = Ai.driveAi(car, player, dt);
      if (car.finished) ctrl = { throttle: 0, brake: 0.6, steer: 0 };
      Cars.stepCar(car, ctrl, dt, state.raceTime);
      // Feel: tyre marks + smoke while drifting, dirt off-track, sparks on contact.
      if (car.driftAmount > 0.25 && Math.abs(car.speed) > 200) {
        Particles.addTyreMark(car, dt);
        if (Math.random() < 0.6) Particles.addSmoke(car, 1);
      }
      if (car.offTrack && Math.abs(car.speed) > 80 && Math.random() < 0.5) {
        Particles.addDirt(car, 1);
      }
      if (car.flash > 0) car.flash -= dt;
    }
    // Car-to-car collisions.
    for (var a = 0; a < state.cars.length; a++) {
      for (var b = a + 1; b < state.cars.length; b++) {
        var ca = state.cars[a], cb = state.cars[b];
        var dx = cb.x - ca.x, dy = cb.y - ca.y;
        if (dx * dx + dy * dy < 44 * 44 && ca.flash <= 0 && cb.flash <= 0) {
          Cars.separateCars(ca, cb);
          Particles.addSparks((ca.x + cb.x) / 2, (ca.y + cb.y) / 2);
          Audio.bump();
        }
      }
    }
    updatePositions();
    Particles.update(dt);

    // Audio: engine follows the player's speed, skid follows the slide.
    var ratio = Math.abs(player.speed) / player.def.topSpeed;
    Audio.engine(ratio, Input.held('up') ? 1 : 0);
    Audio.skid(Math.max(player.driftAmount, player.offTrack && Math.abs(player.speed) > 100 ? 0.5 : 0));
    Particles.spawnSpeedLines(ratio, Render.VW, Render.VH);

    // Finish: when the player crosses the line, the race is decided.
    if (player.finished && state.phase === 'racing') {
      state.phase = 'results';
      Audio.engineOff();
      Audio.skid(0);
      Audio.finishFanfare();
    }
    state.cam = Render.cameraFor(player, player.rumble);
  }

  function update(dt) {
    state.elapsed += dt;
    if (Input.pressed('mute')) {
      state.muted = !state.muted;
      Audio.setMuted(state.muted);
    }
    if (state.phase === 'title') {
      if (Input.pressed('left')) state.selectedCar = (state.selectedCar + Cars.PLAYER_CARS.length - 1) % Cars.PLAYER_CARS.length;
      if (Input.pressed('right')) state.selectedCar = (state.selectedCar + 1) % Cars.PLAYER_CARS.length;
      if (Input.pressed('enter') || Input.pressed('space')) {
        Audio.ensure();
        newRace(state.selectedCar);
      }
      // Mouse pick on the title screen.
      var m = Input.mouse;
      if (m.clicked) {
        var cw = 300, gap = 26;
        var total = Cars.PLAYER_CARS.length * cw + (Cars.PLAYER_CARS.length - 1) * gap;
        var x0 = (Render.VW - total) / 2;
        for (var i = 0; i < Cars.PLAYER_CARS.length; i++) {
          var x = x0 + i * (cw + gap);
          if (m.clickX >= x && m.clickX <= x + cw && m.clickY >= 250 && m.clickY <= 500) {
            state.selectedCar = i;
            Audio.ensure();
            newRace(i);
          }
        }
      }
      return;
    }
    if (state.phase === 'paused') {
      if (Input.pressed('pause') || Input.pressed('enter')) state.phase = state.phaseBeforePause;
      if (Input.pressed('restart')) newRace(state.selectedCar);
      return;
    }
    if (state.phase === 'results') {
      if (Input.pressed('enter')) newRace(state.selectedCar);
      if (Input.pressed('restart')) { state.phase = 'title'; }
      return;
    }
    if (Input.pressed('pause')) {
      state.phaseBeforePause = state.phase;
      state.phase = 'paused';
      Audio.engineOff();
      Audio.skid(0);
      return;
    }
    if (Input.pressed('restart')) {
      newRace(state.selectedCar);
      return;
    }
    if (state.phase === 'countdown') {
      updateCountdown(dt);
      // Hold the cars on the grid during the lights.
      state.cam = Render.cameraFor(state.player, 0);
      return;
    }
    if (state.phase === 'racing') stepRace(dt);
  }

  function render(ctx) {
    ctx.clearRect(0, 0, Render.VW, Render.VH);
    if (state.phase === 'title') {
      // Show the circuit behind the title, camera parked over the start straight.
      var sp = Track.startPoint;
      state.cam = { x: Math.max(0, Math.min(Track.worldW - Render.VW, sp.x - Render.VW / 2)), y: Math.max(0, Math.min(Track.worldH - Render.VH, sp.y - Render.VH / 2)) };
      var ghost = { cars: [], cam: state.cam };
      Render.drawWorld(ctx, state.cam, ghost);
      Hud.drawTitle(ctx, state.selectedCar, Cars.PLAYER_CARS);
      return;
    }
    var view = { cars: state.cars, cam: state.cam };
    Render.drawWorld(ctx, state.cam, view);
    Render.drawSpeedLines(ctx, view);
    if (state.phase === 'countdown' || state.phase === 'racing') {
      Hud.drawHud(ctx, state);
    } else if (state.phase === 'paused') {
      Hud.drawHud(ctx, state);
      Hud.drawPause(ctx);
    } else if (state.phase === 'results') {
      Hud.drawResults(ctx, state);
    }
  }

  /** Fixed-step main loop with an accumulator. */
  function run(canvas) {
    var ctx = canvas.getContext('2d');
    var last = performance.now();
    var acc = 0;
    function frame(now) {
      var dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      acc += dt;
      var steps = 0;
      while (acc >= STEP && steps < 5) {
        update(STEP);
        acc -= STEP;
        steps++;
      }
      if (steps === 5) acc = 0;
      render(ctx);
      Input.endFrame();
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  window.SenjaGameLoop = {
    run: run,
    state: state,
    newRace: newRace
  };
})();
