// audio.js — all sound is synthesised with WebAudio: engine hum, tyre
// skid, countdown beeps and a finish fanfare. No audio files anywhere.

(function () {
  'use strict';

  var ctx = null;
  var master = null;
  var engineOsc1 = null, engineOsc2 = null, engineGain = null, engineFilter = null;
  var skidSource = null, skidGain = null, skidFilter = null;
  var muted = false;
  var started = false;

  /** Create the context on first user gesture (browsers require it). */
  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.5;
      master.connect(ctx.destination);

      // Engine: two detuned saws through a lowpass.
      engineOsc1 = ctx.createOscillator();
      engineOsc1.type = 'sawtooth';
      engineOsc2 = ctx.createOscillator();
      engineOsc2.type = 'square';
      engineFilter = ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 900;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      engineOsc1.connect(engineFilter);
      engineOsc2.connect(engineFilter);
      engineFilter.connect(engineGain);
      engineGain.connect(master);
      engineOsc1.start();
      engineOsc2.start();

      // Skid: looped noise through a bandpass.
      var len = ctx.sampleRate * 1;
      var buf = ctx.createBuffer(1, len, ctx.sampleRate);
      var data = buf.getChannelData(0);
      for (var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      skidSource = ctx.createBufferSource();
      skidSource.buffer = buf;
      skidSource.loop = true;
      skidFilter = ctx.createBiquadFilter();
      skidFilter.type = 'bandpass';
      skidFilter.frequency.value = 1100;
      skidFilter.Q.value = 0.8;
      skidGain = ctx.createGain();
      skidGain.gain.value = 0;
      skidSource.connect(skidFilter);
      skidFilter.connect(skidGain);
      skidGain.connect(master);
      skidSource.start();
      started = true;
      return true;
    } catch (e) {
      ctx = null;
      return false;
    }
  }

  function setMuted(m) {
    muted = !!m;
    if (master) master.gain.value = muted ? 0 : 0.5;
  }

  function isMuted() { return muted; }

  /** Engine pitch follows speed; call every frame while racing. */
  function engine(speedRatio, throttle) {
    if (!ctx || !started) return;
    var t = ctx.currentTime;
    var freq = 55 + speedRatio * 165 + (throttle ? 12 : 0);
    engineOsc1.frequency.setTargetAtTime(freq, t, 0.05);
    engineOsc2.frequency.setTargetAtTime(freq * 1.5 + 3, t, 0.05);
    engineFilter.frequency.setTargetAtTime(500 + speedRatio * 2200, t, 0.08);
    engineGain.gain.setTargetAtTime(0.05 + speedRatio * 0.075 + (throttle ? 0.02 : 0), t, 0.09);
  }

  function engineOff() {
    if (!ctx || !engineGain) return;
    engineGain.gain.setTargetAtTime(0, ctx.currentTime, 0.1);
  }

  /** Skid noise amount 0..1, from drift + off-track slide. */
  function skid(amount) {
    if (!ctx || !skidGain) return;
    skidGain.gain.setTargetAtTime(Math.max(0, Math.min(1, amount)) * 0.14, ctx.currentTime, 0.05);
  }

  function beep(freq, dur, type, vol, when) {
    if (!ctx) return;
    var t0 = ctx.currentTime + (when || 0);
    var o = ctx.createOscillator();
    var g = ctx.createGain();
    o.type = type || 'sine';
    o.frequency.value = freq;
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol || 0.25, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g);
    g.connect(master);
    o.start(t0);
    o.stop(t0 + dur + 0.05);
  }

  function countdownBeep(final) {
    beep(final ? 880 : 440, final ? 0.5 : 0.18, 'square', 0.22);
  }

  function finishFanfare() {
    var notes = [523, 659, 784, 1047];
    for (var i = 0; i < notes.length; i++) beep(notes[i], 0.35, 'triangle', 0.25, i * 0.13);
  }

  function bump() { beep(140, 0.12, 'sawtooth', 0.2); }

  window.SenjaAudio = {
    ensure: ensure,
    setMuted: setMuted,
    isMuted: isMuted,
    engine: engine,
    engineOff: engineOff,
    skid: skid,
    countdownBeep: countdownBeep,
    finishFanfare: finishFanfare,
    bump: bump
  };
})();
