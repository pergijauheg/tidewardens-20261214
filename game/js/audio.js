/* Tiny WebAudio synth: no files, no network. M toggles. */
(function () {
  'use strict';
  var TW = window.TW;
  var ctx = null;
  TW.soundOn = true;

  function ac() {
    if (!ctx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!TW.soundOn) return;
    var a = ac(); if (!a) return;
    var o = a.createOscillator(), g = a.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, a.currentTime);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, a.currentTime + dur);
    g.gain.setValueAtTime(vol || 0.12, a.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, a.currentTime + dur);
    o.connect(g); g.connect(a.destination);
    o.start(); o.stop(a.currentTime + dur);
  }

  TW.sfx = {
    move:   function () { tone(320, 0.09, 'sine', 0.05, 420); },
    select: function () { tone(660, 0.06, 'triangle', 0.07); },
    hit:    function () { tone(180, 0.16, 'square', 0.10, 70); },
    crit:   function () { tone(880, 0.2, 'square', 0.10, 220); tone(1320, 0.14, 'triangle', 0.08); },
    miss:   function () { tone(520, 0.14, 'sine', 0.07, 240); },
    heal:   function () { tone(523, 0.16, 'sine', 0.09); setTimeout(function () { tone(784, 0.2, 'sine', 0.09); }, 90); },
    mark:   function () { tone(1046, 0.18, 'triangle', 0.1, 1568); },
    death:  function () { tone(300, 0.4, 'sawtooth', 0.08, 60); },
    turn:   function () { tone(440, 0.1, 'triangle', 0.07); setTimeout(function () { tone(587, 0.12, 'triangle', 0.07); }, 80); },
    win:    function () { [523, 659, 784, 1046].forEach(function (f, i) { setTimeout(function () { tone(f, 0.28, 'triangle', 0.11); }, i * 130); }); },
    lose:   function () { [392, 330, 262, 196].forEach(function (f, i) { setTimeout(function () { tone(f, 0.3, 'sine', 0.1); }, i * 150); }); }
  };
})();
