/* 俯视玩家：屏幕相对 WASD、翻滚/冲刺、指向鼠标的挥剑、Canvas 多层精绘真俯视古风角色 */
(function (X) {
  'use strict';

  var C = X.PLAYER_CFG;

  function hexA(hex, a) {
    var n = parseInt(hex.slice(1), 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  }

  function Player(x, y) {
    var b = X.Meta.bonus();
    this.bonus = b;
    this.skin = X.Meta.currentSkin();
    this.x = x;
    this.y = y;
    this.r = 13;
    this.vx = 0;
    this.vy = 0;
    this.face = -Math.PI / 2;
    this.maxHp = C.hp + b.hp;
    this.hp = this.maxHp;
    this.potions = C.potions + b.potion;
    this.invuln = 0;
    this.attackCd = 0;
    this.attackTimer = 0;
    this.attackId = 0;
    this.attackHitDelay = 0;   /* 命中判定倒计时：跨零时结算一次 */
    this.attackHitDone = true;
    this.rollTimer = 0;
    this.rollCd = 0;
    this.dashTimer = 0;
    this.dashCd = 0;
    this.shield = 0;          /* 护盾：优先吸收伤害 */
    this.shieldMax = 0;
    this.qiTimer = 0;         /* 聚气：限时增伤 */
    this.bladeTimer = 0;      /* 剑意：限时增伤 + 增范围 + 增扇形 */
    this.pickupBonus = b.pickup;
    this.stoneGain = b.stoneGain;
    this.animT = 0;
    this.dead = false;
    this.kills = 0;
    this.stones = 0;
    this.collected = 0;
    this.hurtCount = 0;      /* 本局被击中次数（用于「一界无伤」成就） */
    this.trail = [];
    this.heartMode = false;   /* 爱心世界：攻击自动切换为爱心发射 */
    this.hearts = [];         /* 心形弹道 */
    this.orbLevel = b.heartOrb || 0;
    this.orbRange = this.orbLevel * X.TILE; /* 爱心龙珠：每级 +1 列 */
  }

  /* 对局中购买后即时生效：重新读取加成与装扮并同步到当前角色 */
  Player.prototype.refreshMeta = function () {
    var b = X.Meta.bonus();
    var old = this.bonus || {};
    this.bonus = b;
    this.skin = X.Meta.currentSkin();
    var dhp = b.hp - (old.hp || 0);
    if (dhp > 0) { this.maxHp += dhp; this.hp = Math.min(this.maxHp, this.hp + dhp); }
    var dpot = b.potion - (old.potion || 0);
    if (dpot > 0) this.potions += dpot;
    this.pickupBonus = b.pickup;
    this.stoneGain = b.stoneGain;
    this.orbLevel = b.heartOrb || 0;
    this.orbRange = this.orbLevel * X.TILE;
  };

  Player.prototype.hurt = function (dmg, fromX, fromY) {
    if (this.dead || this.invuln > 0) return false;
    this.invuln = C.hurtInvuln;
    this.hurtCount++;
    X.Audio.play('hurt');
    if (this.shield > 0) {
      var absorbed = Math.min(this.shield, dmg);
      this.shield -= absorbed;
      dmg -= absorbed;
      X.Effects.text(this.x, this.y - 22, '护盾 -' + absorbed, '#9fe4ff', 16);
      X.Effects.burst(this.x, this.y, '#9fe4ff', 8);
    }
    if (dmg > 0) {
      this.hp -= dmg;
      X.Effects.text(this.x, this.y - 30, '-' + dmg, '#ff8b7d', 18);
      X.Effects.burst(this.x, this.y, '#ff8b7d', 10);
    }
    var a = Math.atan2(this.y - fromY, this.x - fromX);
    this.vx = Math.cos(a) * 280;
    this.vy = Math.sin(a) * 280;
    X.Effects.quake(6);
    if (this.hp <= 0) { this.hp = 0; this.dead = true; }
    return true;
  };

  Player.prototype.update = function (dt, map, cam) {
    if (this.dead) return;
    var input = X.Input;
    this.heartMode = !!(map && map.cfg && map.cfg.mode === 'heart');
    this.animT += dt;
    if (this.invuln > 0) this.invuln -= dt;
    if (this.attackCd > 0) this.attackCd -= dt;
    if (this.attackTimer > 0) this.attackTimer -= dt;
    if (this.rollCd > 0) this.rollCd -= dt;
    if (this.dashCd > 0) this.dashCd -= dt;
    if (this.rollTimer > 0) this.rollTimer -= dt;
    if (this.dashTimer > 0) this.dashTimer -= dt;
    if (this.qiTimer > 0) this.qiTimer -= dt;
    if (this.bladeTimer > 0) this.bladeTimer -= dt;

    /* 剑意：攻击范围、扇形与伤害全面提升 */
    var blade = this.bladeTimer > 0;
    var atkRange = C.attackRange + (blade ? 44 : 0) + this.orbRange;
    var atkArc = C.attackArc + (blade ? 0.45 : 0);
    var atkBonus = blade ? 14 : 0;

    /* 屏幕相对输入：W=屏幕上，S=屏幕下，A=左，D=右；触屏摇杆叠加 */
    var ix = (input.anyDown('KeyD', 'ArrowRight') ? 1 : 0) - (input.anyDown('KeyA', 'ArrowLeft') ? 1 : 0);
    var iy = (input.anyDown('KeyS', 'ArrowDown') ? 1 : 0) - (input.anyDown('KeyW', 'ArrowUp') ? 1 : 0);
    if (input.touch.active && (input.touch.mx || input.touch.my)) {
      ix += input.touch.mx; iy += input.touch.my;
    }
    var len = Math.hypot(ix, iy);
    if (len > 0) { ix /= len; iy /= len; }
    var touchRoll = input.touch.rollPressed, touchDash = input.touch.dashPressed;

    /* 翻滚（空格）：短促高速 + 无敌帧 */
    if ((input.anyDown('Space') || touchRoll) && this.rollCd <= 0 && this.rollTimer <= 0 && this.dashTimer <= 0) {
      this.rollTimer = C.rollTime;
      this.rollCd = C.rollCd * this.bonus.dodge;
      this.invuln = Math.max(this.invuln, C.rollTime + 0.08);
      var rd = len ? Math.atan2(iy, ix) : this.face;
      this.rollDir = rd;
      X.Effects.burst(this.x, this.y, '#8fe9c8', 8);
    }
    /* 冲刺（C）：更长位移，带残影 */
    if ((input.anyDown('KeyC') || touchDash) && this.dashCd <= 0 && this.dashTimer <= 0 && this.rollTimer <= 0) {
      this.dashTimer = C.dashTime;
      this.dashCd = C.dashCd * this.bonus.dodge;
      this.invuln = Math.max(this.invuln, C.dashTime * 0.6);
      this.rollDir = len ? Math.atan2(iy, ix) : this.face;
    }

    if (this.rollTimer > 0) {
      this.vx = Math.cos(this.rollDir) * C.rollSpeed;
      this.vy = Math.sin(this.rollDir) * C.rollSpeed;
      this.pushTrail();
    } else if (this.dashTimer > 0) {
      this.vx = Math.cos(this.rollDir) * C.dashSpeed;
      this.vy = Math.sin(this.rollDir) * C.dashSpeed;
      this.pushTrail();
    } else {
      this.vx = ix * (C.speed + this.bonus.spd);
      this.vy = iy * (C.speed + this.bonus.spd);
    }

    /* 击退衰减 */
    if (this.invuln > 0 && this.rollTimer <= 0 && this.dashTimer <= 0 && len === 0) {
      this.vx *= 0.86;
      this.vy *= 0.86;
    }

    var nx = this.x + this.vx * dt, ny = this.y + this.vy * dt;
    map.move(this, this.vx * dt, this.vy * dt);
    if (len > 0 && this.rollTimer <= 0 && this.dashTimer <= 0) this.face = Math.atan2(iy, ix);

    for (var i = this.trail.length - 1; i >= 0; i--) {
      this.trail[i].life -= dt;
      if (this.trail[i].life <= 0) this.trail.splice(i, 1);
    }

    /* 攻击瞄准：键鼠指向鼠标；触屏自动锁定最近敌人，无敌人则沿移动方向 */
    var aim;
    if (input.touch.active && input.touch.attack) {
      var target = null, best = 1e9;
      for (var ti = 0; ti < map.enemies.length; ti++) {
        var cand = map.enemies[ti];
        if (cand.dead) continue;
        var dd = X.dist(this.x, this.y, cand.x, cand.y);
        if (dd < best && dd < atkRange + cand.r + 40) { best = dd; target = cand; }
      }
      aim = target ? Math.atan2(target.y - this.y, target.x - this.x)
                   : (len > 0 ? Math.atan2(iy, ix) : this.face);
    } else {
      var mx = input.mouse.x + cam.x, my = input.mouse.y + cam.y;
      aim = Math.atan2(my - this.y, mx - this.x);
    }
    if ((input.mouse.left || input.touch.attack) && this.attackCd <= 0) {
      this.attackCd = C.attackCd;
      this.attackTimer = 0.24;
      this.attackId++;
      this.face = aim;
      var dmg = C.attackDmg + this.bonus.atk + atkBonus + (this.qiTimer > 0 ? 16 : 0);
      if (this.heartMode) {
        /* 爱心世界：近战扇形判定改为心形弹道，射程同样受爱心龙珠加成 */
        this.attackHitDone = true;
        this.fireHeart(aim, atkRange, dmg);
      } else {
        this.attackHitDelay = 0.1;
        this.attackHitDone = false;
        X.Effects.slash(this.x + Math.cos(aim) * (blade ? 38 : 30), this.y + Math.sin(aim) * (blade ? 38 : 30),
                         aim, blade ? '#dfe9ff' : this.skin.glow);
      }
      X.Audio.play('swing');
    }
    /* 心形弹道推进 + 命中结算（命中一个敌人即消散） */
    for (var hi = this.hearts.length - 1; hi >= 0; hi--) {
      var sh = this.hearts[hi];
      var mx = sh.vx * dt, my = sh.vy * dt;
      sh.x += mx; sh.y += my;
      sh.travelled += Math.hypot(mx, my);
      var hit = false;
      for (var ei = 0; ei < map.enemies.length; ei++) {
        var en = map.enemies[ei];
        if (en.dead) continue;
        if (X.dist(sh.x, sh.y, en.x, en.y) < sh.r + en.r) {
          en.hurt(sh.dmg, sh.x, sh.y);
          X.Effects.hearts(sh.x, sh.y, '#ffd0e4', 10);
          hit = true;
          break;
        }
      }
      if (hit || sh.travelled >= sh.range) this.hearts.splice(hi, 1);
    }
    /* 命中判定：倒计时跨零时结算一次，避免低帧率下整帧跳过判定 */
    if (!this.attackHitDone && this.attackHitDelay > 0) {
      this.attackHitDelay -= dt;
      if (this.attackHitDelay <= 0) {
        this.attackHitDone = true;
        for (var j = 0; j < map.enemies.length; j++) {
          var e = map.enemies[j];
          if (e.dead || e.lastHitId === this.attackId) continue;
          var d = X.dist(this.x, this.y, e.x, e.y);
          if (d > atkRange + e.r) continue;
          var a = Math.atan2(e.y - this.y, e.x - this.x);
          var diff = Math.abs(Math.atan2(Math.sin(a - aim), Math.cos(a - aim)));
          if (diff > atkArc / 2) continue;
          e.lastHitId = this.attackId;
          var dmg = C.attackDmg + this.bonus.atk + atkBonus + (this.qiTimer > 0 ? 16 : 0);
          e.hurt(dmg, this.x, this.y);
        }
      }
    }

    if (input.mouse.rightPressed || input.touch.potionPressed) {
      if (this.potions <= 0) X.Effects.text(this.x, this.y - 24, '丹药已尽', '#e3c07a', 15);
      else if (this.hp >= this.maxHp) X.Effects.text(this.x, this.y - 24, '气血充盈', '#e3c07a', 15);
      else {
        this.potions--;
        var heal = Math.min(C.potionHeal + this.bonus.potionHeal, this.maxHp - this.hp);
        this.hp += heal;
        X.Effects.text(this.x, this.y - 24, '+' + heal, '#8fe9c8', 19);
        X.Effects.burst(this.x, this.y, '#8fe9c8', 14);
        X.Audio.play('heal');
      }
    }
  };

  /* 爱心发射：以心形弹道替代扇形挥砍 */
  Player.prototype.fireHeart = function (aim, range, dmg) {
    var speed = 560;
    var sx = this.x + Math.cos(aim) * 18, sy = this.y + Math.sin(aim) * 18;
    this.hearts.push({ x: sx, y: sy, vx: Math.cos(aim) * speed, vy: Math.sin(aim) * speed,
      range: range, travelled: 0, dmg: dmg, r: 9 });
    X.Effects.hearts(sx, sy, '#ff9fc4', 8);
  };

  Player.prototype.pushTrail = function () {
    this.trail.push({ x: this.x, y: this.y, face: this.face, life: 0.28, max: 0.28 });
    if (this.trail.length > 14) this.trail.shift();
  };

  /* 真俯视角色：从上往下看只见到发顶、双肩、袍摆，整体旋转不会横躺 */
  Player.prototype.draw = function (ctx, cam) {
    var sx = this.x - cam.x, sy = this.y - cam.y;
    if (sx < -90 || sy < -90 || sx > X.VIEW_W + 90 || sy > X.VIEW_H + 90) return;
    var t = this.animT;
    var moving = Math.hypot(this.vx, this.vy) > 30;
    var bob = Math.sin(t * 11) * 1.1 * (moving ? 1 : 0.25);

    /* 残影 */
    for (var i = 0; i < this.trail.length; i++) {
      var tr = this.trail[i];
      ctx.save();
      ctx.globalAlpha = 0.24 * (tr.life / tr.max);
      this.drawBody(ctx, tr.x - cam.x, tr.y - cam.y, tr.face, true, bob);
      ctx.restore();
    }

    /* 护盾环 */
    if (this.shield > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(159,228,255,.75)'; ctx.lineWidth = 2;
      ctx.shadowColor = '#9fe4ff'; ctx.shadowBlur = 10;
      ctx.beginPath(); ctx.arc(sx, sy, 24 + Math.sin(t * 5) * 1.5, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
    /* 聚气光环 */
    if (this.qiTimer > 0) {
      ctx.save();
      ctx.strokeStyle = hexA(this.skin.glow, 0.6 + Math.sin(t * 10) * 0.2);
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(sx, sy, 29, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
    /* 剑意：三柄飞剑环绕 + 剑气外环 */
    if (this.bladeTimer > 0) {
      ctx.save();
      var aura = ctx.createRadialGradient(sx, sy, 18, sx, sy, 46);
      aura.addColorStop(0, 'rgba(200,222,255,0)');
      aura.addColorStop(0.72, 'rgba(200,222,255,.18)');
      aura.addColorStop(1, 'rgba(200,222,255,0)');
      ctx.fillStyle = aura;
      ctx.beginPath(); ctx.arc(sx, sy, 46, 0, Math.PI * 2); ctx.fill();
      /* 剑气外环 */
      ctx.strokeStyle = 'rgba(206,226,255,.45)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.ellipse(sx, sy, 38, 28, 0, 0, Math.PI * 2); ctx.stroke();
      for (var b = 0; b < 3; b++) {
        var ba = t * 2.3 + b * (Math.PI * 2 / 3);
        var bx = sx + Math.cos(ba) * 36, by = sy + Math.sin(ba) * 26;
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(ba + Math.PI / 2);
        ctx.globalAlpha = 0.92;
        ctx.fillStyle = '#e9f1ff';
        ctx.shadowColor = '#bcd8ff'; ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.moveTo(0, -11); ctx.lineTo(2.6, -7); ctx.lineTo(2, 3);
        ctx.lineTo(-2, 3); ctx.lineTo(-2.6, -7); ctx.closePath(); ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#d8b45c'; ctx.fillRect(-4.6, 3, 9.2, 2);
        ctx.restore();
      }
      ctx.restore();
    }

    ctx.save();
    if (this.invuln > 0 && Math.floor(this.invuln * 18) % 2 === 0) ctx.globalAlpha = 0.5;
    this.drawBody(ctx, sx, sy, this.face, false, bob);
    ctx.restore();

    /* 爱心龙珠：环绕的粉色心珠，等级越高越多 */
    if (this.orbLevel > 0) {
      ctx.save();
      ctx.fillStyle = '#ff9fc4'; ctx.shadowColor = '#ff7aa8'; ctx.shadowBlur = 10;
      for (var o = 0; o < this.orbLevel; o++) {
        var oa = t * 2 + o * (Math.PI * 2 / this.orbLevel);
        X.Effects.heartPath(ctx, sx + Math.cos(oa) * 25, sy + Math.sin(oa) * 19, 4);
        ctx.fill();
      }
      ctx.restore();
    }

    /* 爱心发射：飞行中的心形弹道 */
    for (var h = 0; h < this.hearts.length; h++) {
      var sh = this.hearts[h];
      var hsx = sh.x - cam.x, hsy = sh.y - cam.y;
      ctx.save();
      ctx.globalAlpha = Math.max(0.25, 1 - sh.travelled / sh.range);
      ctx.shadowColor = '#ff7aa8'; ctx.shadowBlur = 14;
      ctx.fillStyle = '#ff6f9e';
      X.Effects.heartPath(ctx, hsx, hsy, 9);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#ffe0ec';
      X.Effects.heartPath(ctx, hsx - 1, hsy - 1, 4);
      ctx.fill();
      ctx.restore();
    }

    /* 攻击弧光：以角色为中心，指向面朝方向 */
    if (this.attackTimer > 0 && !this.heartMode) {
      var p = 1 - this.attackTimer / 0.24;
      var bladeNow = this.bladeTimer > 0;
      var ar = (bladeNow ? 64 : 46) + this.orbRange;
      var acol = bladeNow ? '#dfe9ff' : this.skin.glow;
      var half = bladeNow ? 1.1 : 0.85;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.globalAlpha = 0.85 * (1 - p);
      var ag = ctx.createRadialGradient(0, 0, 16, 0, 0, ar);
      ag.addColorStop(0, hexA(acol, 0));
      ag.addColorStop(0.7, hexA(acol, 0.45));
      ag.addColorStop(1, hexA(acol, 0));
      ctx.fillStyle = ag;
      ctx.beginPath();
      ctx.arc(0, 0, ar, this.face - half + p * 0.5, this.face + half + p * 0.5);
      ctx.lineTo(0, 0); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = acol; ctx.lineWidth = bladeNow ? 4 : 3; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, ar - 6, this.face - (half - 0.05) + p * 0.5, this.face + (half - 0.05) + p * 0.5);
      ctx.stroke();
      ctx.restore();
    }
    /* 爱心世界出招反馈：心形气环 */
    if (this.attackTimer > 0 && this.heartMode) {
      ctx.save();
      ctx.globalAlpha = this.attackTimer / 0.24;
      ctx.strokeStyle = '#ff9fc4'; ctx.lineWidth = 2;
      ctx.shadowColor = '#ff7aa8'; ctx.shadowBlur = 10;
      ctx.beginPath(); ctx.arc(sx, sy, 22, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
  };

  /* drawBody 保留在下方，此处不再有图片分支 */

  Player.prototype.drawBody = function (ctx, sx, sy, face, ghost, bob) {
    var t = this.animT;
    var s = this.skin;
    bob = bob || 0;
    ctx.save();
    ctx.translate(sx, sy + bob);

    /* 皮肤光环：高阶皮肤专属辉光 */
    if (!ghost && s.halo > 0) {
      var hr = 30 + s.halo * 3;
      var hg = ctx.createRadialGradient(0, 0, 14, 0, 0, hr);
      hg.addColorStop(0, 'rgba(0,0,0,0)');
      hg.addColorStop(0.72, 'rgba(0,0,0,0)');
      hg.addColorStop(1, hexA(s.glow, 0.28 + Math.sin(t * 3) * 0.08));
      ctx.fillStyle = hg;
      ctx.beginPath(); ctx.arc(0, 0, hr, 0, Math.PI * 2); ctx.fill();
    }

    /* 投影：固定不旋转 */
    if (!ghost) {
      var sh = ctx.createRadialGradient(1, 11, 1, 1, 11, 20);
      sh.addColorStop(0, 'rgba(4,18,16,.42)'); sh.addColorStop(1, 'rgba(4,18,16,0)');
      ctx.fillStyle = sh;
      ctx.beginPath(); ctx.ellipse(1, 11, 19, 9, 0, 0, Math.PI * 2); ctx.fill();
    }

    ctx.rotate(face + Math.PI / 2); /* 局部 -Y 为面朝方向 */

    /* 飘带：身后动态摆动 */
    ctx.save();
    ctx.strokeStyle = ghost ? s.glow : s.ribbon;
    ctx.lineWidth = 3.2; ctx.lineCap = 'round';
    var sw = Math.sin(t * 7) * 4;
    ctx.beginPath();
    ctx.moveTo(-8, 7); ctx.quadraticCurveTo(-19 + sw, 17, -13 + sw * 1.6, 27);
    ctx.moveTo(8, 7); ctx.quadraticCurveTo(19 - sw, 17, 13 - sw * 1.6, 27);
    ctx.stroke();
    ctx.restore();

    /* 袍摆：俯视外轮廓（梨形），多层渐变 + 描边 + 衣褶 */
    var robe = ctx.createLinearGradient(-16, -14, 14, 16);
    robe.addColorStop(0, ghost ? s.glow : s.robe[0]);
    robe.addColorStop(0.45, ghost ? s.glow : s.robe[1]);
    robe.addColorStop(1, ghost ? s.glow : s.robe[2]);
    ctx.fillStyle = robe;
    ctx.beginPath();
    ctx.moveTo(-11, -11);
    ctx.quadraticCurveTo(-17, -4, -15, 8);
    ctx.quadraticCurveTo(-12, 17, 0, 18);
    ctx.quadraticCurveTo(12, 17, 15, 8);
    ctx.quadraticCurveTo(17, -4, 11, -11);
    ctx.quadraticCurveTo(0, -15, -11, -11);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = ghost ? s.glow : s.edge; ctx.lineWidth = 1.2; ctx.stroke();

    if (!ghost) {
      /* 衣褶：从中心向外 */
      ctx.strokeStyle = 'rgba(70,130,116,.35)'; ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-3, -8); ctx.quadraticCurveTo(-6, 4, -9, 13);
      ctx.moveTo(3, -8); ctx.quadraticCurveTo(6, 4, 9, 13);
      ctx.moveTo(0, -7); ctx.lineTo(0, 15);
      ctx.stroke();
      /* 前襟交领：玉色 V 形 */
      ctx.strokeStyle = s.jewel; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(-7, -9); ctx.lineTo(0, -2); ctx.lineTo(7, -9); ctx.stroke();
      ctx.strokeStyle = s.edge; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(-7, -9); ctx.lineTo(0, -2); ctx.lineTo(7, -9); ctx.stroke();
      /* 腰封玉佩 */
      ctx.fillStyle = s.sleeve[0];
      ctx.beginPath(); ctx.ellipse(0, 8, 8, 3.2, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = s.pin;
      ctx.beginPath(); ctx.arc(0, 8, 2.6, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#cbb26a'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(-1.5, 11); ctx.lineTo(-2, 15); ctx.stroke();
    }

    /* 宽袖：左右对称青色披帛，俯视为椭圆 */
    var sleeve = ctx.createLinearGradient(-18, 0, -8, 0);
    sleeve.addColorStop(0, ghost ? s.glow : s.sleeve[0]);
    sleeve.addColorStop(1, ghost ? s.glow : s.sleeve[1]);
    ctx.fillStyle = sleeve;
    ctx.beginPath(); ctx.ellipse(-14, -3, 6.5, 10.5, -0.28, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(14, -3, 6.5, 10.5, 0.28, 0, Math.PI * 2); ctx.fill();
    if (!ghost) {
      ctx.strokeStyle = hexA(s.pin, 0.8); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.ellipse(-14, -3, 6.5, 10.5, -0.28, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(14, -3, 6.5, 10.5, 0.28, 0, Math.PI * 2); ctx.stroke();
    }

    /* 背剑：斜跨身后 */
    ctx.save();
    ctx.translate(-1, 6); ctx.rotate(-0.62);
    ctx.fillStyle = ghost ? s.glow : s.pin; ctx.fillRect(-2.4, -4, 4.8, 9);
    ctx.fillStyle = ghost ? s.glow : '#e7eef0'; ctx.fillRect(-1.6, -32, 3.2, 28);
    ctx.fillStyle = ghost ? s.glow : s.glow; ctx.fillRect(-1.6, -32, 3.2, 4);
    if (!ghost) {
      ctx.fillStyle = s.jewel;
      ctx.beginPath(); ctx.arc(0, -36, 2.4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();

    /* 头部：俯视主要见发顶；面朝前端露额头与面部 */
    ctx.fillStyle = ghost ? s.glow : s.hair[0];
    ctx.beginPath(); ctx.ellipse(0, -6, 10.5, 9.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = ghost ? s.glow : s.hair[1];
    ctx.beginPath(); ctx.ellipse(0, -4, 9, 7.5, 0, Math.PI, 0); ctx.fill();
    if (!ghost) {
      /* 面部：面朝前端的一小块肤色 */
      ctx.fillStyle = s.face;
      ctx.beginPath(); ctx.ellipse(0, -11.5, 6.5, 3.4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#2a3a3c';
      ctx.beginPath(); ctx.ellipse(-2.6, -12, 1, 1.3, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(2.6, -12, 1, 1.3, 0, 0, Math.PI * 2); ctx.fill();
    }
    /* 发髻 + 玉簪 */
    ctx.fillStyle = ghost ? s.glow : s.hairTop;
    ctx.beginPath(); ctx.arc(0, -3, 5.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = ghost ? s.glow : s.hairIn;
    ctx.beginPath(); ctx.arc(0, -3, 3, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = ghost ? s.glow : s.pin; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-7, -3); ctx.lineTo(7, -1.5); ctx.stroke();
    if (!ghost) {
      ctx.fillStyle = s.jewel;
      ctx.beginPath(); ctx.arc(7.5, -1.4, 1.8, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  };

  X.Player = Player;

})(window.Xian = window.Xian || {});
