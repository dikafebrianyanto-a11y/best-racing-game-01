// input.js — keyboard and mouse state for Senja Balap.
// One job: turn raw DOM events into a plain, queryable input state.

(function () {
  'use strict';

  var keysDown = Object.create(null);
  var pressedQueue = [];
  var mouse = { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 };

  function keyName(e) {
    // Normalise to the labels the game logic uses.
    if (e.code === 'ArrowUp' || e.code === 'KeyW') return 'up';
    if (e.code === 'ArrowDown' || e.code === 'KeyS') return 'down';
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') return 'left';
    if (e.code === 'ArrowRight' || e.code === 'KeyD') return 'right';
    if (e.code === 'Enter' || e.code === 'NumpadEnter') return 'enter';
    if (e.code === 'Space') return 'space';
    if (e.code === 'Escape' || e.code === 'KeyP') return 'pause';
    if (e.code === 'KeyR') return 'restart';
    if (e.code === 'KeyM') return 'mute';
    return null;
  }

  window.addEventListener('keydown', function (e) {
    var name = keyName(e);
    if (name) {
      if (['up', 'down', 'left', 'right', 'space'].indexOf(name) >= 0) e.preventDefault();
      if (!keysDown[name]) pressedQueue.push(name);
      keysDown[name] = true;
    }
  });
  window.addEventListener('keyup', function (e) {
    var name = keyName(e);
    if (name) keysDown[name] = false;
  });
  window.addEventListener('blur', function () {
    keysDown = Object.create(null);
  });

  var canvas = null;
  function bindCanvas(c) {
    canvas = c;
    c.addEventListener('mousemove', function (e) {
      var r = c.getBoundingClientRect();
      mouse.x = (e.clientX - r.left) * (c.width / r.width);
      mouse.y = (e.clientY - r.top) * (c.height / r.height);
    });
    c.addEventListener('click', function (e) {
      var r = c.getBoundingClientRect();
      mouse.clickX = (e.clientX - r.left) * (c.width / r.width);
      mouse.clickY = (e.clientY - r.top) * (c.height / r.height);
      mouse.clicked = true;
    });
  }

  /** True while the named control is held down. */
  function held(name) { return !!keysDown[name]; }

  /** True once for each fresh key press; consumed after the frame reads it. */
  function pressed(name) {
    var i = pressedQueue.indexOf(name);
    if (i < 0) return false;
    pressedQueue.splice(i, 1);
    return true;
  }

  /** Drain the press queue at the end of a frame. */
  function endFrame() { pressedQueue.length = 0; mouse.clicked = false; }

  window.SenjaInput = {
    bindCanvas: bindCanvas,
    held: held,
    pressed: pressed,
    endFrame: endFrame,
    mouse: mouse
  };
})();
