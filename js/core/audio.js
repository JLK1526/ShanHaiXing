/* 合成音效：WebAudio 实时生成，零外部素材（无 mp3 / 无图片） */
(function (X) {
  'use strict';

  var KEY = 'shanhaixing.sound';
  var ctx = null, master = null, noiseBuf = null;
  var enabled = true;

  try {
    if (window.localStorage.getItem(KEY) === '0') enabled = false;
  } catch (e) { /* 隐私模式下忽略 */ }

  function ensure() {
    if (ctx) return ctx;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try { ctx = new AC(); } catch (e) { return null; }
    master = ctx.createGain();
    master.gain.value = 0.3;
    master.connect(ctx.destination);
    var len = Math.floor(ctx.sampleRate * 0.5);
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    var d = noiseBuf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return ctx;
  }

  /* 首次交互时解锁音频上下文 */
  function unlock() {
    var c = ensure();
    if (c && c.state === 'suspended') { try { c.resume(); } catch (e) {} }
  }

  /* 单音：type 波形，f0 → f1 频率滑音，dur 时长，vol 音量 */
  function tone(type, f0, f1, dur, vol, delay) {
    var c = ensure();
    if (!c) return;
    var t0 = c.currentTime + (delay || 0);
    var o = c.createOscillator(), g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t0);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(master);
    o.start(t0); o.stop(t0 + dur + 0.03);
  }

  /* 噪声：带通滤波扫频，用于挥剑与爆裂 */
  function noise(dur, vol, f0, f1) {
    var c = ensure();
    if (!c) return;
    var t0 = c.currentTime;
    var s = c.createBufferSource();
    s.buffer = noiseBuf;
    var bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(f0, t0);
    bp.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t0 + dur);
    bp.Q.value = 1.1;
    var g = c.createGain();
    g.gain.setValueAtTime(Math.max(0.0002, vol), t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(bp); bp.connect(g); g.connect(master);
    s.start(t0); s.stop(t0 + dur + 0.03);
  }

  var SOUNDS = {
    swing:  function () { noise(0.13, 0.45, 2600, 700); },
    hit:    function () { tone('square', 340, 150, 0.09, 0.2); noise(0.07, 0.2, 1600, 500); },
    kill:   function () { tone('sawtooth', 220, 90, 0.22, 0.18); noise(0.16, 0.26, 900, 200); },
    hurt:   function () { tone('sawtooth', 260, 70, 0.3, 0.26); },
    pickup: function () { tone('sine', 720, 1150, 0.12, 0.18); tone('sine', 1150, 1560, 0.1, 0.12, 0.07); },
    coin:   function () { tone('sine', 1320, 1760, 0.1, 0.14); },
    heal:   function () { tone('sine', 480, 900, 0.22, 0.18); },
    skill:  function () { tone('triangle', 520, 1560, 0.3, 0.2); tone('sine', 1040, 2080, 0.22, 0.1, 0.05); },
    boss:   function () { tone('sawtooth', 110, 70, 0.6, 0.28); tone('square', 220, 160, 0.5, 0.1, 0.05); noise(0.5, 0.18, 400, 120); },
    quest:  function () { tone('triangle', 660, 660, 0.14, 0.16); tone('triangle', 880, 880, 0.16, 0.16, 0.12); tone('triangle', 1320, 1320, 0.22, 0.14, 0.24); },
    win:    function () { [523, 659, 784, 1046].forEach(function (f, i) { tone('triangle', f, f, 0.28, 0.16, i * 0.12); }); },
    fail:   function () { tone('sawtooth', 300, 110, 0.6, 0.2); },
    click:  function () { tone('sine', 900, 700, 0.05, 0.12); }
  };

  function play(name) {
    if (!enabled) return;
    var c = ensure();
    if (!c) return;
    if (c.state === 'suspended') { try { c.resume(); } catch (e) {} }
    var f = SOUNDS[name];
    if (f) { try { f(); } catch (e) {} }
  }

  function setEnabled(v) {
    enabled = !!v;
    try { window.localStorage.setItem(KEY, enabled ? '1' : '0'); } catch (e) {}
    if (enabled) unlock();
    return enabled;
  }

  X.Audio = {
    play: play,
    unlock: unlock,
    setEnabled: setEnabled,
    isEnabled: function () { return enabled; }
  };

})(window.Xian = window.Xian || {});
