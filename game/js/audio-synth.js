/* Nusantara Sky Patrol — synthesized audio, no samples.
   Twin-engine drone (two detuned saws through a lowpass), wind noise that
   follows airspeed, a ring-clear chime, a stall warble and a landing thud.
   Everything starts on the first key press or click, per browser rules. */
(function () {
  'use strict';
  var NSP = window.NSP;

  var ctx = null, master = null, engineOsc = [], engineGain = null, windGain = null, windFilter = null;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);

    // Engine: two detuned saws + sub sine through a lowpass.
    var lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 420; lp.Q.value = 2;
    engineGain = ctx.createGain(); engineGain.gain.value = 0.0;
    lp.connect(engineGain); engineGain.connect(master);
    [0, 7, -5].forEach(function (detune, i) {
      var osc = ctx.createOscillator();
      osc.type = i === 2 ? 'sine' : 'sawtooth';
      osc.frequency.value = i === 2 ? 41 : 82;
      osc.detune.value = detune;
      osc.connect(lp);
      osc.start();
      engineOsc.push(osc);
    });
    engineOsc._filter = lp;

    // Wind: looping filtered noise.
    var len = ctx.sampleRate * 2;
    var buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    var data = buffer.getChannelData(0);
    var last = 0;
    for (var i = 0; i < len; i++) {
      var white = Math.random() * 2 - 1;
      last = last * 0.72 + white * 0.28;      // brownish noise
      data[i] = last * 2.4;
    }
    var src = ctx.createBufferSource();
    src.buffer = buffer; src.loop = true;
    windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass'; windFilter.frequency.value = 700; windFilter.Q.value = 0.6;
    windGain = ctx.createGain(); windGain.gain.value = 0.0;
    src.connect(windFilter); windFilter.connect(windGain); windGain.connect(master);
    src.start();
    return true;
  }

  function tone(freq, dur, type, vol, when, slideTo) {
    if (!ctx) return;
    var t0 = ctx.currentTime + (when || 0);
    var osc = ctx.createOscillator();
    var g = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(master);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
  }

  NSP.audio = {
    unlock: function () { ensure(); },
    update: function (S) {
      if (!ctx) return;
      var p = S.plane;
      var rpm = 62 + p.throttle * 88 + p.spd * 0.08;
      engineOsc.forEach(function (osc, i) {
        osc.frequency.setTargetAtTime(i === 2 ? rpm / 2 : rpm, ctx.currentTime, 0.08);
      });
      engineOsc._filter.frequency.setTargetAtTime(300 + p.throttle * 640, ctx.currentTime, 0.1);
      var flying = S.mode === 'fly' ? 1 : 0.25;
      engineGain.gain.setTargetAtTime((0.028 + p.throttle * 0.075) * flying, ctx.currentTime, 0.12);
      windGain.gain.setTargetAtTime(NSP.clamp((p.spd - 55) / 900, 0, 0.16) * flying, ctx.currentTime, 0.15);
      windFilter.frequency.setTargetAtTime(480 + p.spd * 4.2, ctx.currentTime, 0.15);
      if (S.stall && S.mode === 'fly' && Math.floor(S.t * 2.4) !== this._stallTick) {
        this._stallTick = Math.floor(S.t * 2.4);
        tone(880, 0.16, 'square', 0.045);
      }
    },
    chime: function () {
      if (!ensure()) return;
      tone(880, 0.35, 'sine', 0.16);
      tone(1318, 0.5, 'sine', 0.14, 0.09);
      tone(1760, 0.6, 'triangle', 0.08, 0.18);
    },
    thud: function () {
      if (!ensure()) return;
      tone(74, 0.4, 'sine', 0.5, 0, 38);
      tone(140, 0.22, 'triangle', 0.2, 0, 70);
    },
    click: function () { if (ensure()) tone(1200, 0.06, 'triangle', 0.08); },
    fanfare: function () {
      if (!ensure()) return;
      [523, 659, 784, 1046].forEach(function (f, i) { tone(f, 0.55, 'triangle', 0.14, i * 0.13); });
    },
    radio: function () {
      if (!ensure()) return;
      tone(1560, 0.07, 'square', 0.03);
      tone(1180, 0.07, 'square', 0.03, 0.09);
    }
  };
})();
