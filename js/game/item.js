/* 俯视拾取物：回春丹（入库）、灵石（计数）、仙水、护盾、聚气、剑刃、冰霜、引雷 */
(function (X) {
  'use strict';

  function Item(x, y, type) {
    this.x = x; this.y = y;
    this.r = 12;
    this.type = type;
    this.t = X.rand(0, 6);
    this.taken = false;
    this.sortY = y;
  }

  Item.prototype.update = function (dt, player, map) {
    this.t += dt;
    if (this.taken || player.dead) return;
    if (X.dist(this.x, this.y, player.x, player.y) < this.r + player.r + 4 + (player.pickupBonus || 0)) {
      this.taken = true;
      player.collected++;
      if (this.type === 'herb') {
        player.potions++;
        X.Effects.text(this.x, this.y - 14, '回春丹 +1', '#8fe9c8', 15);
        X.Effects.burst(this.x, this.y, '#8fe9c8', 12);
        X.Audio.play('pickup');
      } else if (this.type === 'water') {
        var heal = Math.min(30, player.maxHp - player.hp);
        player.hp += heal;
        X.Effects.text(this.x, this.y - 14, '仙水 +' + Math.round(heal), '#7fe3ff', 16);
        X.Effects.burst(this.x, this.y, '#7fe3ff', 14);
        X.Audio.play('heal');
      } else if (this.type === 'shield') {
        player.shield = Math.min(100, player.shield + 50);
        player.shieldMax = Math.max(player.shieldMax, player.shield);
        X.Effects.text(this.x, this.y - 14, '护盾 +50', '#9fe4ff', 16);
        X.Effects.burst(this.x, this.y, '#9fe4ff', 14);
        X.Audio.play('pickup');
      } else if (this.type === 'qi') {
        player.qiTimer = Math.min(14, player.qiTimer + 8);
        X.Effects.text(this.x, this.y - 14, '聚气 · 增伤', player.skin.glow, 16);
        X.Effects.burst(this.x, this.y, player.skin.glow, 14);
        X.Audio.play('pickup');
      } else if (this.type === 'blade') {
        /* 剑刃：短时进入剑意，攻击范围、扇形与伤害全面提升 */
        player.bladeTimer = Math.min(20, player.bladeTimer + 10);
        X.Effects.text(this.x, this.y - 14, '剑意 · 御剑', '#d8e6ff', 16);
        X.Effects.burst(this.x, this.y, '#cfe0ff', 16);
        X.Effects.ring(this.x, this.y, '#d6e4ff', 64, 0.45, 3);
        X.Audio.play('skill');
      } else if (this.type === 'frost') {
        /* 冰霜：范围寒爆，冻结并减速周身妖物 */
        var R = 250, hit = 0;
        if (map) {
          for (var i = 0; i < map.enemies.length; i++) {
            var e = map.enemies[i];
            if (e.dead) continue;
            if (X.dist(this.x, this.y, e.x, e.y) > R + e.r) continue;
            hit++;
            e.hurt(e.isBoss ? 16 : 22, this.x, this.y);
            e.slowTimer = Math.max(e.slowTimer, e.isBoss ? 2.2 : 4.5);
          }
        }
        X.Effects.ring(this.x, this.y, '#a9e4ff', R, 0.62, 4);
        X.Effects.burst(this.x, this.y, '#cfeeff', 24);
        X.Effects.quake(5);
        X.Effects.text(this.x, this.y - 42, hit > 0 ? '玄冰 · 冰封 ' + hit : '玄冰 · 扩散', '#9fe0ff', 17);
        X.Audio.play('skill');
      } else if (this.type === 'thunder') {
        /* 引雷：天雷连击最近数敌，附带短暂眩晕 */
        var cands = [];
        if (map) {
          for (var k = 0; k < map.enemies.length; k++) {
            var en = map.enemies[k];
            if (en.dead) continue;
            var dd = X.dist(this.x, this.y, en.x, en.y);
            if (dd > 420 + en.r) continue;
            cands.push({ e: en, d: dd });
          }
        }
        cands.sort(function (a, b) { return a.d - b.d; });
        var n = Math.min(3, cands.length);
        for (var m = 0; m < n; m++) {
          var tg = cands[m].e;
          tg.hurt(tg.isBoss ? 26 : 40, this.x, this.y);
          tg.stunTimer = Math.max(tg.stunTimer, tg.isBoss ? 0.35 : 1);
          X.Effects.bolt(tg.x, tg.y, '#ffe89a');
          X.Effects.ring(tg.x, tg.y, '#ffd75e', 72, 0.42, 3);
          X.Effects.burst(tg.x, tg.y, '#fff0b0', 12);
        }
        X.Effects.quake(7);
        X.Effects.text(this.x, this.y - 42, n > 0 ? '引雷 · 破邪 ' + n : '引雷 · 空响', '#ffe08a', 17);
        X.Audio.play('skill');
      } else {
        var gain = 1 + (player.stoneGain || 0);
        player.stones += gain;
        X.Effects.text(this.x, this.y - 14, '灵石 +' + gain, '#9ad7ff', 15);
        X.Effects.burst(this.x, this.y, '#9ad7ff', 12);
        X.Audio.play('coin');
      }
    }
  };

  Item.prototype.draw = function (ctx, cam) {
    if (this.taken) return;
    var sx = this.x - cam.x, sy = this.y - cam.y - 4 + Math.sin(this.t * 3) * 3;
    if (sx < -40 || sy < -40 || sx > X.VIEW_W + 40 || sy > X.VIEW_H + 40) return;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.fillStyle = 'rgba(0,0,0,.25)';
    ctx.beginPath(); ctx.ellipse(1, 12, 10, 4, 0, 0, Math.PI * 2); ctx.fill();
    var col = this.type === 'herb' ? '#8fe9c8' : this.type === 'water' ? '#7fe3ff' :
              this.type === 'shield' ? '#9fe4ff' : this.type === 'qi' ? '#e6c4ff' :
              this.type === 'blade' ? '#d8e6ff' : this.type === 'frost' ? '#a9e4ff' :
              this.type === 'thunder' ? '#ffe08a' : '#9ad7ff';
    ctx.globalAlpha = 0.25 + Math.sin(this.t * 4) * 0.07;
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(0, 0, 15, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
    if (this.type === 'herb') {
      ctx.fillStyle = '#d9a05b';
      ctx.beginPath(); ctx.arc(0, -5, 5, 0, Math.PI * 2); ctx.arc(0, 6, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#8a5a36'; ctx.fillRect(-2, -12, 4, 4);
      ctx.fillStyle = '#e3c07a'; ctx.fillRect(-7, -1, 14, 2);
    } else if (this.type === 'water') {
      ctx.fillStyle = '#bff2ff'; ctx.shadowColor = '#7fe3ff'; ctx.shadowBlur = 9;
      ctx.beginPath();
      ctx.moveTo(0, -11); ctx.quadraticCurveTo(7, -2, 7, 3);
      ctx.quadraticCurveTo(7, 10, 0, 10); ctx.quadraticCurveTo(-7, 10, -7, 3);
      ctx.quadraticCurveTo(-7, -2, 0, -11); ctx.closePath(); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(255,255,255,.75)';
      ctx.beginPath(); ctx.ellipse(-2, 2, 1.6, 3, 0.3, 0, Math.PI * 2); ctx.fill();
    } else if (this.type === 'shield') {
      ctx.fillStyle = '#bfe6ff'; ctx.shadowColor = '#9fe4ff'; ctx.shadowBlur = 9;
      ctx.beginPath();
      ctx.moveTo(0, -11); ctx.lineTo(9, -6); ctx.lineTo(9, 3);
      ctx.quadraticCurveTo(9, 9, 0, 12); ctx.quadraticCurveTo(-9, 9, -9, 3);
      ctx.lineTo(-9, -6); ctx.closePath(); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(40,90,130,.6)'; ctx.lineWidth = 1; ctx.stroke();
      ctx.fillStyle = '#5aa8d8';
      ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(4, -2); ctx.lineTo(0, 5); ctx.lineTo(-4, -2); ctx.closePath(); ctx.fill();
    } else if (this.type === 'qi') {
      ctx.rotate(this.t * 1.1);
      ctx.strokeStyle = '#e6c4ff'; ctx.shadowColor = '#d0a0ff'; ctx.shadowBlur = 10;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (var i = 0; i < 8; i++) {
        var a = i * Math.PI / 4, r1 = i % 2 ? 5 : 10, r2 = i % 2 ? 10 : 5;
        if (i === 0) ctx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1);
        else ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
        ctx.lineTo(Math.cos(a + 0.12) * r2, Math.sin(a + 0.12) * r2);
      }
      ctx.closePath(); ctx.stroke(); ctx.shadowBlur = 0;
    } else if (this.type === 'blade') {
      /* 剑刃：悬浮古剑，剑身泛冷光 */
      ctx.rotate(Math.sin(this.t * 1.6) * 0.22 - 0.35);
      ctx.fillStyle = '#e9f1ff'; ctx.shadowColor = '#cfe0ff'; ctx.shadowBlur = 11;
      ctx.beginPath();
      ctx.moveTo(0, -13); ctx.lineTo(3, -8); ctx.lineTo(2.2, 4);
      ctx.lineTo(-2.2, 4); ctx.lineTo(-3, -8); ctx.closePath(); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#d8b45c'; ctx.fillRect(-6, 4, 12, 2.4);
      ctx.fillStyle = '#8a6a34'; ctx.fillRect(-1.6, 6.4, 3.2, 6);
      ctx.fillStyle = '#e3c07a';
      ctx.beginPath(); ctx.arc(0, 13, 2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.8)';
      ctx.fillRect(-0.7, -11, 1.4, 13);
    } else if (this.type === 'frost') {
      /* 冰霜：六角雪花 */
      ctx.rotate(this.t * 0.55);
      ctx.strokeStyle = '#d6f2ff'; ctx.shadowColor = '#8fd8ff'; ctx.shadowBlur = 11;
      ctx.lineWidth = 2; ctx.lineCap = 'round';
      for (var f = 0; f < 6; f++) {
        var fa = f * Math.PI / 3;
        var dx2 = Math.cos(fa), dy2 = Math.sin(fa);
        ctx.beginPath();
        ctx.moveTo(0, 0); ctx.lineTo(dx2 * 11, dy2 * 11);
        ctx.moveTo(dx2 * 7 - dy2 * 4, dy2 * 7 + dx2 * 4);
        ctx.lineTo(dx2 * 11, dy2 * 11);
        ctx.lineTo(dx2 * 7 + dy2 * 4, dy2 * 7 - dx2 * 4);
        ctx.stroke();
      }
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(0, 0, 2.4, 0, Math.PI * 2); ctx.fill();
    } else if (this.type === 'thunder') {
      /* 引雷：紫金雷纹 */
      ctx.rotate(Math.sin(this.t * 2.2) * 0.14);
      ctx.fillStyle = '#ffe89a'; ctx.shadowColor = '#ffc24d'; ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.moveTo(2, -13); ctx.lineTo(-7, 1); ctx.lineTo(-1, 1);
      ctx.lineTo(-3, 13); ctx.lineTo(7, -2); ctx.lineTo(1, -2);
      ctx.closePath(); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(255,255,255,.85)';
      ctx.beginPath();
      ctx.moveTo(1.4, -11); ctx.lineTo(-4, 0); ctx.lineTo(-0.4, 0);
      ctx.closePath(); ctx.fill();
    } else {
      ctx.rotate(this.t * 0.9);
      ctx.fillStyle = '#8fd3f4'; ctx.shadowColor = '#9ad7ff'; ctx.shadowBlur = 10;
      ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(8, 0); ctx.lineTo(0, 10); ctx.lineTo(-8, 0); ctx.closePath(); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(255,255,255,.6)';
      ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(4, -2); ctx.lineTo(0, -3); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  };

  X.Item = Item;

})(window.Xian = window.Xian || {});
