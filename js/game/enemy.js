/* 俯视妖物：三档小怪 + 专属 BOSS，Canvas 多层精绘、发光器官、蓄力冲锋 */
(function (X) {
  'use strict';

  function Enemy(cfg, x, y, tier) {
    var boss = !tier;
    var base = boss ? cfg.boss : X.MOB_TIERS[tier];
    var col = boss ? { body: cfg.boss.color, dark: cfg.boss.dark, glow: cfg.boss.glow } : cfg.mobColors[tier];
    this.isBoss = boss;
    this.cfgId = cfg.id;
    this.tier = tier || 0;
    this.name = boss ? cfg.boss.name : cfg.mobNames[tier - 1];
    this.realm = boss ? '妖皇' : ['炼气', '筑基', '金丹'][tier - 1];
    this.x = x; this.y = y;
    this.hx = x; this.hy = y;
    this.r = boss ? cfg.boss.r : base.r;
    this.maxHp = boss ? cfg.boss.hp : Math.round(base.hp * (1 + (cfg.difficulty - 1) * 0.12));
    this.hp = this.maxHp;
    this.dmg = boss ? cfg.boss.dmg : base.dmg + (cfg.difficulty - 1) * 2;
    this.speed = boss ? cfg.boss.speed : base.speed;
    this.col = col;
    this.atkCd = 0;
    this.hurtFlash = 0;
    this.animT = X.rand(0, 7);
    this.lastHitId = -1;
    this.dead = false;
    this.face = -Math.PI / 2;
    this.chargeCd = 2.8;
    this.chargeState = 'idle';
    this.chargeTimer = 0;
    this.chargeDir = 0;
    this.aggro = boss ? 620 : 340;
    this.slowTimer = 0;   /* 冰霜减速剩余时间 */
    this.stunTimer = 0;   /* 引雷眩晕剩余时间 */
  }

  Enemy.prototype.hurt = function (dmg, fromX, fromY) {
    if (this.dead) return;
    this.hp -= dmg;
    this.hurtFlash = 0.16;
    X.Audio.play('hit');
    X.Effects.text(this.x, this.y - this.r - 12, '-' + dmg, '#ffe0a0', this.isBoss ? 19 : 15);
    X.Effects.burst(this.x, this.y, this.col.glow, this.isBoss ? 16 : 8);
    if (!this.isBoss) {
      var a = Math.atan2(this.y - fromY, this.x - fromX);
      var nx = this.x + Math.cos(a) * 16, ny = this.y + Math.sin(a) * 16;
      this.x = nx; this.y = ny;
    }
    if (this.hp <= 0) {
      this.hp = 0; this.dead = true;
      X.Audio.play('kill');
      X.Effects.burst(this.x, this.y, this.col.glow, this.isBoss ? 46 : 18);
      X.Effects.text(this.x, this.y - this.r - 20, this.isBoss ? '妖皇伏诛' : '斩', this.col.glow, this.isBoss ? 26 : 18);
      X.Effects.quake(this.isBoss ? 18 : 3);
    }
  };

  Enemy.prototype.update = function (dt, player, map) {
    if (this.dead) return;
    this.animT += dt;
    if (this.atkCd > 0) this.atkCd -= dt;
    if (this.hurtFlash > 0) this.hurtFlash -= dt;
    if (this.slowTimer > 0) this.slowTimer -= dt;
    if (this.stunTimer > 0) this.stunTimer -= dt;

    var d = X.dist(this.x, this.y, player.x, player.y);
    var a = Math.atan2(player.y - this.y, player.x - this.x);
    var dx = 0, dy = 0;

    /* 冰霜减速：BOSS 抗性更高，仅小幅减速 */
    var spd = this.speed * (this.slowTimer > 0 ? (this.isBoss ? 0.62 : 0.34) : 1);

    /* 引雷眩晕：完全无法行动 */
    if (this.stunTimer > 0) {
      this.face += dt * 6;
      return;
    }

    if (this.isBoss) {
      this.chargeCd -= dt;
      if (this.chargeState === 'windup') {
        this.chargeTimer -= dt;
        if (this.chargeTimer <= 0) {
          this.chargeState = 'charge'; this.chargeTimer = 0.6;
          X.Effects.quake(6);
        }
      } else if (this.chargeState === 'charge') {
        this.chargeTimer -= dt;
        dx = Math.cos(this.chargeDir) * spd * 2.6;
        dy = Math.sin(this.chargeDir) * spd * 2.6;
        if (this.chargeTimer <= 0 || map.blocked(this.x + dx, this.y + dy, this.r)) {
          this.chargeState = 'idle'; this.chargeCd = 3.6;
        }
      } else {
        if (d < this.aggro) { dx = Math.cos(a) * spd; dy = Math.sin(a) * spd; }
        if (this.chargeCd <= 0 && d < 480) {
          this.chargeState = 'windup'; this.chargeTimer = 0.7; this.chargeDir = a;
          X.Effects.text(this.x, this.y - this.r - 22, '妖气凝聚', this.col.glow, 17);
        }
      }
    } else {
      if (d < this.aggro) {
        dx = Math.cos(a) * spd;
        dy = Math.sin(a) * spd;
      } else {
        var w = this.animT * 0.7 + this.x * 0.01;
        dx = Math.cos(w) * spd * 0.18;
        dy = Math.sin(w * 1.3) * spd * 0.18;
      }
    }

    map.move(this, dx * dt, dy * dt);
    if (d > 0.1) this.face = a;

    if (!player.dead && this.atkCd <= 0 && d < this.r + player.r + 6) {
      var dmg = this.chargeState === 'charge' ? Math.round(this.dmg * 1.4) : this.dmg;
      if (player.hurt(dmg, this.x, this.y)) {
        this.atkCd = 0.95;
        if (map.cfg && map.cfg.mode === 'heart') X.Effects.hearts(this.x, this.y, '#ff8fb8', 8);
      }
    }
  };

  Enemy.prototype.draw = function (ctx, cam) {
    if (this.dead) return;
    var sx = this.x - cam.x, sy = this.y - cam.y;
    if (sx < -140 || sy < -140 || sx > X.VIEW_W + 140 || sy > X.VIEW_H + 140) return;
    var pulse = 0.5 + Math.sin(this.animT * 4) * 0.5;

    ctx.save();
    ctx.translate(sx, sy);
    /* 投影 */
    var sh = ctx.createRadialGradient(2, this.r * 0.6, 1, 2, this.r * 0.6, this.r * 1.2);
    sh.addColorStop(0, 'rgba(0,0,0,.34)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sh;
    ctx.beginPath(); ctx.ellipse(2, this.r * 0.62, this.r * 1.15, this.r * 0.5, 0, 0, Math.PI * 2); ctx.fill();

    if (this.isBoss) this.drawBoss(ctx, pulse);
    else if (this.tier === 1) this.drawTier1(ctx, pulse);
    else if (this.tier === 2) this.drawTier2(ctx, pulse);
    else this.drawTier3(ctx, pulse);

    /* 冰霜：寒气环 + 环绕冰晶 */
    if (this.slowTimer > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(150,225,255,.85)'; ctx.lineWidth = 2;
      ctx.shadowColor = '#9fe0ff'; ctx.shadowBlur = 10;
      ctx.beginPath(); ctx.ellipse(0, this.r * 0.1, this.r * 1.08, this.r, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 0.8;
      ctx.fillStyle = '#cfeeff';
      for (var f = 0; f < 5; f++) {
        var fa = this.animT * 1.2 + f * (Math.PI * 2 / 5);
        var fx = Math.cos(fa) * this.r * 0.95, fy = Math.sin(fa) * this.r * 0.95;
        ctx.beginPath();
        ctx.moveTo(fx, fy - 4.2); ctx.lineTo(fx + 3, fy); ctx.lineTo(fx, fy + 4.2); ctx.lineTo(fx - 3, fy);
        ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    }
    /* 眩晕：头顶雷芒 */
    if (this.stunTimer > 0) {
      ctx.save();
      ctx.strokeStyle = '#ffe89a'; ctx.lineWidth = 2;
      ctx.shadowColor = '#ffd75e'; ctx.shadowBlur = 10;
      for (var k2 = 0; k2 < 3; k2++) {
        var ka = this.animT * 7 + k2 * (Math.PI * 2 / 3);
        var kx = Math.cos(ka) * 9, ky = -this.r * 1.15 + Math.sin(ka) * 4;
        ctx.beginPath();
        ctx.moveTo(kx - 4, ky - 5); ctx.lineTo(kx + 1, ky); ctx.lineTo(kx - 2, ky);
        ctx.lineTo(kx + 4, ky + 5);
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.restore();
    if (!this.isBoss) this.drawHp(ctx, sx, sy);
  };

  Enemy.prototype.eye = function (ctx, x, y, r, pulse) {
    ctx.fillStyle = this.col.glow;
    ctx.shadowColor = this.col.glow; ctx.shadowBlur = 10 + pulse * 8;
    ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.75, 0, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
  };

  /* 炼气小妖：尖耳、蓬松兽毛、尾焰，俯视多层 */
  Enemy.prototype.drawTier1 = function (ctx, pulse) {
    var r = this.r, c = this.col, flash = this.hurtFlash > 0;
    ctx.save(); ctx.rotate(this.face + Math.PI / 2);
    /* 尾焰（身后） */
    ctx.fillStyle = c.glow; ctx.globalAlpha = 0.35 + pulse * 0.35;
    ctx.beginPath(); ctx.ellipse(0, r * 1.05, r * 0.5, r * 0.28, 0, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
    /* 兽毛外圈：锯齿蓬松 */
    ctx.fillStyle = flash ? '#fff' : c.dark;
    for (var i = 0; i < 10; i++) {
      var a = i * Math.PI * 2 / 10;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a - 0.28) * r * 0.7, Math.sin(a - 0.28) * r * 0.7);
      ctx.lineTo(Math.cos(a) * r * 1.12, Math.sin(a) * r * 1.12);
      ctx.lineTo(Math.cos(a + 0.28) * r * 0.7, Math.sin(a + 0.28) * r * 0.7);
      ctx.closePath(); ctx.fill();
    }
    /* 身体渐变 */
    var g = ctx.createRadialGradient(-r * 0.25, -r * 0.3, 1, 0, 0, r);
    g.addColorStop(0, flash ? '#fff' : c.body); g.addColorStop(1, c.dark);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(0, 0, r * 0.92, r * 0.85, 0, 0, Math.PI * 2); ctx.fill();
    /* 尖耳 */
    ctx.fillStyle = flash ? '#fff' : c.dark;
    ctx.beginPath(); ctx.moveTo(-r * 0.72, -r * 0.5); ctx.lineTo(-r * 0.6, -r * 1.6); ctx.lineTo(-r * 0.2, -r * 0.62); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(r * 0.72, -r * 0.5); ctx.lineTo(r * 0.6, -r * 1.6); ctx.lineTo(r * 0.2, -r * 0.62); ctx.closePath(); ctx.fill();
    ctx.fillStyle = c.glow; ctx.globalAlpha = 0.55;
    ctx.beginPath(); ctx.moveTo(-r * 0.62, -r * 0.62); ctx.lineTo(-r * 0.56, -r * 1.35); ctx.lineTo(-r * 0.32, -r * 0.66); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(r * 0.62, -r * 0.62); ctx.lineTo(r * 0.56, -r * 1.35); ctx.lineTo(r * 0.32, -r * 0.66); ctx.closePath(); ctx.fill();
    ctx.globalAlpha = 1;
    /* 面部斑纹 + 眼 */
    ctx.strokeStyle = 'rgba(0,0,0,.3)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(-r * 0.5, -r * 0.15); ctx.quadraticCurveTo(0, -r * 0.45, r * 0.5, -r * 0.15); ctx.stroke();
    this.eye(ctx, -r * 0.36, -r * 0.28, 2.8, pulse);
    this.eye(ctx, r * 0.36, -r * 0.28, 2.8, pulse);
    ctx.restore();
  };

  /* 筑基披甲妖修：肩甲、角、胸甲符纹 */
  Enemy.prototype.drawTier2 = function (ctx, pulse) {
    var r = this.r, c = this.col, flash = this.hurtFlash > 0;
    ctx.save(); ctx.rotate(this.face + Math.PI / 2);
    var g = ctx.createRadialGradient(-r * 0.3, -r * 0.35, 1, 0, 0, r);
    g.addColorStop(0, flash ? '#fff' : c.body); g.addColorStop(1, c.dark);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.95, 0, 0, Math.PI * 2); ctx.fill();
    /* 肩甲：左右金属护肩 */
    var mg = ctx.createLinearGradient(-r, 0, -r * 0.5, 0);
    mg.addColorStop(0, '#8d8268'); mg.addColorStop(1, '#d8c79a');
    ctx.fillStyle = flash ? '#fff' : mg;
    ctx.beginPath(); ctx.ellipse(-r * 0.82, -r * 0.32, r * 0.42, r * 0.4, -0.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(r * 0.82, -r * 0.32, r * 0.42, r * 0.4, 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(60,50,36,.55)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(-r * 0.82, -r * 0.32, r * 0.42, r * 0.4, -0.4, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(r * 0.82, -r * 0.32, r * 0.42, r * 0.4, 0.4, 0, Math.PI * 2); ctx.stroke();
    /* 骨角 */
    ctx.fillStyle = flash ? '#fff' : '#e2d6b2';
    ctx.beginPath(); ctx.moveTo(-r * 0.62, -r * 0.58); ctx.lineTo(-r * 0.46, -r * 1.45); ctx.lineTo(-r * 0.14, -r * 0.7); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(r * 0.62, -r * 0.58); ctx.lineTo(r * 0.46, -r * 1.45); ctx.lineTo(r * 0.14, -r * 0.7); ctx.closePath(); ctx.fill();
    /* 胸甲符纹：旋转的灵环 */
    ctx.strokeStyle = c.glow; ctx.globalAlpha = 0.55 + pulse * 0.35; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, r * 0.1, r * 0.5, 0.2, Math.PI * 1.8); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-r * 0.28, r * 0.1); ctx.lineTo(0, -r * 0.18); ctx.lineTo(r * 0.28, r * 0.1); ctx.stroke();
    ctx.globalAlpha = 1;
    this.eye(ctx, -r * 0.34, -r * 0.3, 3.2, pulse);
    this.eye(ctx, r * 0.34, -r * 0.3, 3.2, pulse);
    ctx.restore();
  };

  /* 金丹精英妖将：尖刺鬃毛、符印、核芯 */
  Enemy.prototype.drawTier3 = function (ctx, pulse) {
    var r = this.r, c = this.col, flash = this.hurtFlash > 0;
    ctx.save(); ctx.rotate(this.face + Math.PI / 2);
    /* 鬃毛尖刺：双层 */
    ctx.fillStyle = c.dark;
    for (var i = 0; i < 12; i++) {
      var a = i * Math.PI * 2 / 12;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a - 0.15) * r * 0.78, Math.sin(a - 0.15) * r * 0.78);
      ctx.lineTo(Math.cos(a) * r * 1.42, Math.sin(a) * r * 1.42);
      ctx.lineTo(Math.cos(a + 0.15) * r * 0.78, Math.sin(a + 0.15) * r * 0.78);
      ctx.closePath(); ctx.fill();
    }
    var g = ctx.createRadialGradient(-r * 0.3, -r * 0.35, 1, 0, 0, r);
    g.addColorStop(0, flash ? '#fff' : c.body); g.addColorStop(1, c.dark);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(0, 0, r * 0.98, r * 0.9, 0, 0, Math.PI * 2); ctx.fill();
    /* 额头符印：菱形发光 */
    ctx.fillStyle = c.glow; ctx.shadowColor = c.glow; ctx.shadowBlur = 12;
    ctx.globalAlpha = 0.6 + pulse * 0.35;
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.72); ctx.lineTo(r * 0.12, -r * 0.5);
    ctx.lineTo(0, -r * 0.28); ctx.lineTo(-r * 0.12, -r * 0.5); ctx.closePath(); ctx.fill();
    ctx.shadowBlur = 0; ctx.globalAlpha = 1;
    /* 胸甲符环 */
    ctx.strokeStyle = c.glow; ctx.lineWidth = 1.8; ctx.globalAlpha = 0.65 + pulse * 0.3;
    ctx.beginPath(); ctx.arc(0, r * 0.12, r * 0.52, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-r * 0.3, 0); ctx.lineTo(0, r * 0.34); ctx.lineTo(r * 0.3, 0); ctx.stroke();
    ctx.globalAlpha = 1;
    this.eye(ctx, -r * 0.32, -r * 0.3, 3.6, pulse);
    this.eye(ctx, r * 0.32, -r * 0.3, 3.6, pulse);
    /* 核芯 */
    ctx.fillStyle = c.glow; ctx.globalAlpha = 0.45 + pulse * 0.4;
    ctx.beginPath(); ctx.arc(0, r * 0.15, r * 0.2, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.restore();
  };

  /* BOSS：真俯视盘绕妖皇，双层符环、犄角、妖须、鳞甲、额印与核芯 */
  Enemy.prototype.drawBoss = function (ctx, pulse) {
    var r = this.r, c = this.col, flash = this.hurtFlash > 0, t = this.animT;
    ctx.save();
    /* 蓄力光晕 */
    if (this.chargeState === 'windup') {
      var glow = ctx.createRadialGradient(0, 0, r * 0.5, 0, 0, r * 1.9);
      glow.addColorStop(0, 'rgba(0,0,0,0)');
      glow.addColorStop(0.7, c.glow); glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow; ctx.globalAlpha = 0.2 + pulse * 0.22;
      ctx.beginPath(); ctx.arc(0, 0, r * 1.9, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
    /* 双层旋转符环 */
    ctx.save();
    ctx.rotate(t * (this.chargeState === 'windup' ? 1.8 : 0.35));
    ctx.strokeStyle = c.glow; ctx.globalAlpha = 0.28 + pulse * 0.24; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, r * 1.48, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 1.2;
    for (var i = 0; i < 16; i++) {
      var a = i * Math.PI / 8;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 1.3, Math.sin(a) * r * 1.3);
      ctx.lineTo(Math.cos(a) * r * 1.6, Math.sin(a) * r * 1.6);
      ctx.stroke();
    }
    ctx.restore();
    ctx.save();
    ctx.rotate(-t * 0.5);
    ctx.strokeStyle = c.glow; ctx.globalAlpha = 0.18 + pulse * 0.14; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, r * 1.24, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = 1; ctx.restore();

    /* 盘绕身躯：俯视螺旋，外圈粗、内圈细 */
    ctx.save();
    ctx.rotate(this.face + Math.PI / 2);
    ctx.strokeStyle = flash ? '#fff' : c.dark;
    ctx.lineCap = 'round';
    ctx.lineWidth = r * 0.42;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.78, -0.4, Math.PI * 1.55);
    ctx.stroke();
    ctx.strokeStyle = flash ? '#fff' : c.body;
    ctx.lineWidth = r * 0.3;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.78, -0.4, Math.PI * 1.55);
    ctx.stroke();
    /* 鳞甲弧纹 */
    ctx.strokeStyle = 'rgba(255,255,255,.2)'; ctx.lineWidth = 1;
    for (var s = 0; s < 4; s++) {
      ctx.beginPath();
      ctx.arc(0, 0, r * (0.66 + s * 0.07), 0.2, Math.PI * 1.5);
      ctx.stroke();
    }
    /* 头部：面朝前端的大圆 */
    var hg = ctx.createRadialGradient(-r * 0.25, -r * 0.35, 2, 0, -r * 0.5, r * 0.8);
    hg.addColorStop(0, flash ? '#fff' : c.body); hg.addColorStop(1, c.dark);
    ctx.fillStyle = hg;
    ctx.beginPath(); ctx.ellipse(0, -r * 0.5, r * 0.8, r * 0.72, 0, 0, Math.PI * 2); ctx.fill();
    /* 犄角 */
    ctx.fillStyle = flash ? '#fff' : '#e6d9b6';
    ctx.beginPath(); ctx.moveTo(-r * 0.6, -r * 0.78); ctx.lineTo(-r * 0.5, -r * 1.85); ctx.lineTo(-r * 0.16, -r * 0.92); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(r * 0.6, -r * 0.78); ctx.lineTo(r * 0.5, -r * 1.85); ctx.lineTo(r * 0.16, -r * 0.92); ctx.closePath(); ctx.fill();
    /* 妖须 */
    ctx.strokeStyle = c.glow; ctx.lineWidth = 2; ctx.globalAlpha = 0.8;
    ctx.beginPath(); ctx.moveTo(-r * 0.32, -r * 0.6);
    ctx.quadraticCurveTo(-r * 1.25, -r * 0.4 + Math.sin(t * 5) * 4, -r * 1.5, r * 0.25); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(r * 0.32, -r * 0.6);
    ctx.quadraticCurveTo(r * 1.25, -r * 0.4 + Math.sin(t * 5 + 1) * 4, r * 1.5, r * 0.25); ctx.stroke();
    ctx.globalAlpha = 1;
    /* 双眼 */
    this.eye(ctx, -r * 0.34, -r * 0.62, 5.4, pulse);
    this.eye(ctx, r * 0.34, -r * 0.62, 5.4, pulse);
    /* 额印：菱形灵纹 */
    ctx.fillStyle = '#fff4cc'; ctx.shadowColor = c.glow; ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.02); ctx.lineTo(r * 0.14, -r * 0.76);
    ctx.lineTo(0, -r * 0.52); ctx.lineTo(-r * 0.14, -r * 0.76); ctx.closePath(); ctx.fill();
    ctx.shadowBlur = 0;
    /* 血盆大口：獠牙 */
    ctx.fillStyle = 'rgba(30,8,12,.85)';
    ctx.beginPath(); ctx.ellipse(0, -r * 0.24, r * 0.3, r * 0.16, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f4ead2';
    ctx.beginPath(); ctx.moveTo(-r * 0.2, -r * 0.3); ctx.lineTo(-r * 0.14, -r * 0.16); ctx.lineTo(-r * 0.08, -r * 0.3); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(r * 0.2, -r * 0.3); ctx.lineTo(r * 0.14, -r * 0.16); ctx.lineTo(r * 0.08, -r * 0.3); ctx.closePath(); ctx.fill();
    /* 核芯 */
    ctx.fillStyle = c.glow; ctx.globalAlpha = 0.5 + pulse * 0.4;
    ctx.beginPath(); ctx.arc(0, r * 0.42, r * 0.24, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.restore();
    ctx.restore();
  };

  Enemy.prototype.drawHp = function (ctx, sx, sy) {
    var w = 38, y = sy - this.r - 14;
    ctx.fillStyle = 'rgba(5,14,16,.75)'; ctx.fillRect(sx - w / 2, y, w, 5);
    ctx.fillStyle = this.hp / this.maxHp > 0.4 ? '#7fe3c4' : '#ff8b7d';
    ctx.fillRect(sx - w / 2 + 1, y + 1, (w - 2) * (this.hp / this.maxHp), 3);
    ctx.fillStyle = '#e3c07a';
    ctx.font = '10px "Microsoft YaHei", sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(this.realm, sx, y - 4);
    ctx.textAlign = 'left';
  };

  X.Enemy = Enemy;

})(window.Xian = window.Xian || {});
