/* 通用数学、随机与碰撞工具 */
(function (X) {
  'use strict';

  X.clamp = function (v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); };
  X.lerp = function (a, b, t) { return a + (b - a) * t; };
  X.rand = function (a, b) { return a + Math.random() * (b - a); };
  X.randInt = function (a, b) { return Math.floor(X.rand(a, b + 1)); };
  X.pick = function (arr) { return arr[Math.floor(Math.random() * arr.length)]; };
  X.dist = function (ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); };

  X.overlap = function (a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  };

  /* 确定性伪随机：同一 seed 生成同一地图 */
  X.seeded = function (seed) {
    var s = seed >>> 0;
    return function () {
      s = (s + 0x6D2B79F5) >>> 0;
      var t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  /* 圆角矩形路径 */
  X.roundRect = function (ctx, x, y, w, h, r) {
    var rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.lineTo(x + w - rr, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
    ctx.lineTo(x + w, y + h - rr);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
    ctx.lineTo(x + rr, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
    ctx.lineTo(x, y + rr);
    ctx.quadraticCurveTo(x, y, x + rr, y);
    ctx.closePath();
  };

})(window.Xian = window.Xian || {});
