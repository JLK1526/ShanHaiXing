/* 飘字、粒子、剑光、屏幕震动（世界坐标） */
(function (X) {
  'use strict';

  var texts = [];
  var particles = [];
  var slashes = [];
  var rings = [];
  var bolts = [];
  var shake = 0;

  function text(x, y, str, color, size) {
    texts.push({ x: x, y: y, vy: -46, life: 0.95, max: 0.95, str: str, color: color || '#fff', size: size || 16 });
  }
  function burst(x, y, color, n) {
    for (var i = 0; i < (n || 10); i++) {
      var a = X.rand(0, Math.PI * 2), s = X.rand(60, 210);
      particles.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 30,
        life: X.rand(0.3, 0.7), max: 0.7, color: color || '#fff', size: X.rand(2, 5) });
    }
  }
  function slash(x, y, angle, color) {
    slashes.push({ x: x, y: y, angle: angle, life: 0.2, max: 0.2, color: color || '#b8f5df' });
  }
  /* 心形路径：爱心世界专用，供弹道与粒子共用 */
  function heartPath(ctx, x, y, size) {
    ctx.beginPath();
    ctx.moveTo(x, y + size * 0.72);
    ctx.bezierCurveTo(x - size * 1.35, y - size * 0.18, x - size * 0.62, y - size * 1.05, x, y - size * 0.42);
    ctx.bezierCurveTo(x + size * 0.62, y - size * 1.05, x + size * 1.35, y - size * 0.18, x, y + size * 0.72);
    ctx.closePath();
  }
  /* 爱心迸射粒子 */
  function hearts(x, y, color, n) {
    for (var i = 0; i < (n || 8); i++) {
      var a = X.rand(0, Math.PI * 2), s = X.rand(50, 170), life = X.rand(0.45, 0.85);
      particles.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40,
        life: life, max: life, color: color || '#ff8fb8', size: X.rand(3, 7), shape: 'heart' });
    }
  }
  /* 扩散光环：冰爆 / 剑意 / 落雷的范围反馈 */
  function ring(x, y, color, maxR, life, width) {
    var l = life || 0.5;
    rings.push({ x: x, y: y, color: color || '#bfeaff', maxR: maxR || 120,
                 life: l, max: l, width: width || 3 });
  }
  /* 落雷：俯视以竖直折线 + 地面冲击环表现 */
  function bolt(x, y, color) {
    bolts.push({ x: x, y: y, color: color || '#efe0ff', life: 0.34, max: 0.34,
                 seed: X.rand(0, 100) });
  }

  function update(dt) {
    var i;
    for (i = texts.length - 1; i >= 0; i--) {
      texts[i].y += texts[i].vy * dt; texts[i].life -= dt;
      if (texts[i].life <= 0) texts.splice(i, 1);
    }
    for (i = particles.length - 1; i >= 0; i--) {
      var p = particles[i];
      p.vy += 420 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }
    for (i = slashes.length - 1; i >= 0; i--) {
      slashes[i].life -= dt;
      if (slashes[i].life <= 0) slashes.splice(i, 1);
    }
    for (i = rings.length - 1; i >= 0; i--) {
      rings[i].life -= dt;
      if (rings[i].life <= 0) rings.splice(i, 1);
    }
    for (i = bolts.length - 1; i >= 0; i--) {
      bolts[i].life -= dt;
      if (bolts[i].life <= 0) bolts.splice(i, 1);
    }
    if (shake > 0) shake = Math.max(0, shake - dt * 26);
  }

  function draw(ctx, cam) {
    var i;
    ctx.save();
    ctx.translate(-cam.x, -cam.y);
    for (i = 0; i < particles.length; i++) {
      var p = particles[i];
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      if (p.shape === 'heart') {
        heartPath(ctx, p.x, p.y, p.size);
        ctx.fill();
      } else {
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      }
    }
    for (i = 0; i < slashes.length; i++) {
      var s = slashes[i];
      ctx.save();
      ctx.translate(s.x, s.y); ctx.rotate(s.angle);
      ctx.globalAlpha = 0.9 * (s.life / s.max);
      ctx.strokeStyle = s.color; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.arc(0, 0, 36, -0.95, 0.95); ctx.stroke();
      ctx.globalAlpha = 0.35 * (s.life / s.max); ctx.lineWidth = 14; ctx.stroke();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    /* 扩散光环：冰爆 / 剑意冲击 */
    for (i = 0; i < rings.length; i++) {
      var rg = rings[i];
      var rp = 1 - rg.life / rg.max;
      ctx.globalAlpha = (1 - rp) * 0.85;
      ctx.strokeStyle = rg.color; ctx.lineWidth = rg.width * (1 - rp * 0.6);
      ctx.beginPath(); ctx.arc(rg.x, rg.y, rg.maxR * rp, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = (1 - rp) * 0.14;
      ctx.fillStyle = rg.color;
      ctx.beginPath(); ctx.arc(rg.x, rg.y, rg.maxR * rp, 0, Math.PI * 2); ctx.fill();
    }
    /* 落雷：自上而下的折线 + 地面爆点 */
    for (i = 0; i < bolts.length; i++) {
      var bl = bolts[i];
      var bk = bl.life / bl.max;
      ctx.save();
      ctx.globalAlpha = bk;
      ctx.strokeStyle = bl.color;
      ctx.shadowColor = bl.color; ctx.shadowBlur = 12;
      ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(bl.x, bl.y - 86);
      var by = bl.y - 86, bx = bl.x;
      for (var seg = 0; seg < 5; seg++) {
        by += 86 / 5;
        bx += (X.rand(-1, 1)) * 12;
        ctx.lineTo(bx, by);
      }
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.globalAlpha = bk * 0.8;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.ellipse(bl.x, bl.y, 7 * bk, 4 * bk, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    for (i = 0; i < texts.length; i++) {
      var t = texts[i];
      ctx.globalAlpha = Math.min(1, t.life / 0.35);
      ctx.font = '600 ' + t.size + 'px "Microsoft YaHei", sans-serif';
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(4,12,14,.85)';
      ctx.strokeText(t.str, t.x, t.y);
      ctx.fillStyle = t.color; ctx.fillText(t.str, t.x, t.y);
    }
    ctx.restore();
    ctx.globalAlpha = 1; ctx.textAlign = 'left';
  }

  X.Effects = {
    text: text, burst: burst, slash: slash, ring: ring, bolt: bolt,
    heartPath: heartPath, hearts: hearts,
    update: update, draw: draw,
    quake: function (v) { shake = Math.max(shake, v); },
    offset: function () { return shake > 0 ? { x: X.rand(-shake, shake), y: X.rand(-shake, shake) } : { x: 0, y: 0 }; },
    clear: function () { texts.length = 0; particles.length = 0; slashes.length = 0; rings.length = 0; bolts.length = 0; shake = 0; }
  };

})(window.Xian = window.Xian || {});
