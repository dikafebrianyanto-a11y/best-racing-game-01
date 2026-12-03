// main.js — bootstrap: bind input, read the query-string hooks, and start
// the game loop. The hooks are harmless test aids: ?autodrive=1 lets a
// headless browser play the race, ?laps=N shortens it, ?car= picks a car.

(function () {
  'use strict';

  var Input = window.SenjaInput;
  var Cars = window.SenjaCars;
  var Loop = window.SenjaGameLoop;

  var canvas = document.getElementById('game');
  Input.bindCanvas(canvas);

  var params = new URLSearchParams(window.location.search);
  var state = Loop.state;

  // ?laps=1..5 — shorten the race for testing (default 3).
  var laps = parseInt(params.get('laps') || '3', 10);
  if (isFinite(laps) && laps >= 1 && laps <= 5) state.totalLaps = laps;

  // ?car=komodo|elang|badak — pre-select a car.
  var carName = (params.get('car') || '').toLowerCase();
  for (var i = 0; i < Cars.PLAYER_CARS.length; i++) {
    if (Cars.PLAYER_CARS[i].id === carName) state.selectedCar = i;
  }

  // ?autodrive=1 — the AI drives the player's car (headless play-testing).
  state.autodrive = params.get('autodrive') === '1';

  // ?mute=1 — start silent.
  if (params.get('mute') === '1') {
    state.muted = true;
    window.SenjaAudio.setMuted(true);
  }

  // Any key or click unlocks the synthesised audio.
  function unlock() { window.SenjaAudio.ensure(); }
  window.addEventListener('keydown', unlock, { once: false });
  window.addEventListener('click', unlock, { once: false });

  // Debug hook for automated play-tests: read-only race state.
  // Harmless in play: it only exposes what the HUD already shows.
  window.__senja = {
    state: function () {
      var p = state.player;
      return {
        phase: state.phase,
        raceTime: state.raceTime,
        totalLaps: state.totalLaps,
        lapCount: p ? p.lapCount : 0,
        lapDistance: p ? p.lapDistance : 0,
        position: p ? state.positions.indexOf(p) + 1 : 0,
        speed: p ? Math.round(Math.abs(p.speed) * 0.42) : 0,
        finished: p ? p.finished : false,
        lapTimes: p ? p.lapTimes.slice() : [],
        cars: state.cars.map(function (c) {
          return { name: c.def.name, lap: c.lapCount, finished: c.finished, x: Math.round(c.x), y: Math.round(c.y) };
        })
      };
    }
  };

  // Autodrive starts the race by itself so a headless run needs no keys.
  if (state.autodrive) {
    setTimeout(function () { Loop.newRace(state.selectedCar); }, 400);
  }

  Loop.run(canvas);
})();
