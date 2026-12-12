/* 轻量任务系统：顺序追踪、进度、完成反馈、矢量任务图标 */
(function (X) {
  'use strict';

  var TITLES = {
    kill: ['初入仙域', '斩杀妖物'],
    collect: ['拾遗补缺', '收集灵物'],
    reach: ['妖渊探查', '抵达妖渊'],
    boss: ['斩妖除魔', '击败妖皇']
  };

  function Quest(map) {
    this.map = map;
    this.items = X.QUEST_DEFS.map(function (d, i) {
      return { type: d.type, icon: d.icon, need: d.need, title: TITLES[d.type][0],
               objective: TITLES[d.type][1], progress: 0, done: false, active: i === 0 };
    });
    this.bossName = map.cfg.boss.name;
    this.flash = 0;
    this.doneCount = 0;
  }

  Quest.prototype.value = function (type, map, player) {
    if (type === 'kill') return map.kills;
    if (type === 'collect') return player.collected;
    if (type === 'reach') return map.bossZoneReached ? 1 : 0;
    if (type === 'boss') return map.bossDefeated ? 1 : 0;
    return 0;
  };

  Quest.prototype.update = function (dt, player, onComplete) {
    if (this.flash > 0) this.flash -= dt;
    for (var i = 0; i < this.items.length; i++) {
      var q = this.items[i];
      if (!q.active || q.done) continue;
      q.progress = Math.min(q.need, this.value(q.type, this.map, player));
      if (q.progress >= q.need) {
        q.done = true; q.active = false; this.flash = 1.1; this.doneCount++;
        X.Effects.text(player.x, player.y - 36, '任务达成 · ' + q.title, '#e3c07a', 17);
        X.Effects.burst(player.x, player.y, '#e3c07a', 20);
        if (onComplete) onComplete(q);
        if (i + 1 < this.items.length) this.items[i + 1].active = true;
      }
      break;
    }
  };

  Quest.prototype.current = function () {
    for (var i = 0; i < this.items.length; i++) if (this.items[i].active) return this.items[i];
    return null;
  };

  Quest.prototype.draw = function (ctx, x, y, w) {
    var q = this.current();
    var h = 92;
    ctx.save();
    ctx.fillStyle = 'rgba(7,20,22,.82)';
    X.roundRect(ctx, x, y, w, h, 8); ctx.fill();
    ctx.strokeStyle = this.flash > 0 ? 'rgba(227,192,122,.9)' : 'rgba(127,227,196,.32)';
    ctx.lineWidth = this.flash > 0 ? 2 : 1; ctx.stroke();

    ctx.fillStyle = '#e3c07a';
    ctx.font = '600 12px "Microsoft YaHei", sans-serif';
    ctx.fillText('仙 缘 任 务', x + 14, y + 20);
    ctx.fillStyle = '#8fa9a2';
    ctx.font = '11px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(this.doneCount + ' / ' + this.items.length, x + w - 12, y + 20);
    ctx.textAlign = 'left';

    if (!q) {
      ctx.fillStyle = '#e8f2ec'; ctx.font = '14px "Microsoft YaHei", sans-serif';
      ctx.fillText('此界任务已尽', x + 14, y + 50);
      ctx.restore(); return;
    }

    /* 任务图标徽章 */
    ctx.fillStyle = 'rgba(127,227,196,.1)';
    X.roundRect(ctx, x + 12, y + 30, 32, 32, 6); ctx.fill();
    drawIcon(ctx, q.icon, x + 28, y + 46, 10, '#7fe3c4');

    ctx.fillStyle = '#e8f2ec'; ctx.font = '14px "Microsoft YaHei", sans-serif';
    ctx.fillText(q.title, x + 52, y + 45);
    var obj = q.objective + (q.type === 'boss' ? ' · ' + this.bossName : '');
    ctx.fillStyle = '#8fa9a2'; ctx.font = '11px "Microsoft YaHei", sans-serif';
    ctx.fillText(obj, x + 52, y + 61);

    var barX = x + 14, barY = y + 72, barW = w - 28;
    ctx.fillStyle = 'rgba(0,0,0,.5)'; X.roundRect(ctx, barX, barY, barW, 8, 3); ctx.fill();
    ctx.fillStyle = '#7fe3c4';
    X.roundRect(ctx, barX, barY, Math.max(3, barW * (q.progress / q.need)), 8, 3); ctx.fill();
    ctx.fillStyle = '#cfe6dd'; ctx.font = '10px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'right'; ctx.fillText(q.progress + ' / ' + q.need, x + w - 18, barY - 3);
    ctx.textAlign = 'left';
    ctx.restore();
  };

  /* 矢量任务图标：剑 / 葫芦 / 罗盘 / 骷髅 */
  function drawIcon(ctx, type, x, y, s, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = color; ctx.fillStyle = color;
    ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (type === 'sword') {
      ctx.beginPath(); ctx.moveTo(-s * 0.8, s * 0.8); ctx.lineTo(s * 0.8, -s * 0.8); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-s * 0.3, s * 0.1); ctx.lineTo(s * 0.1, s * 0.5); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(s * 0.4, -s * 0.9); ctx.lineTo(s * 0.9, -s * 0.4); ctx.stroke();
    } else if (type === 'herb') {
      ctx.beginPath(); ctx.arc(0, -s * 0.4, s * 0.4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(0, s * 0.35, s * 0.6, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(-s * 0.18, -s, s * 0.36, s * 0.3);
    } else if (type === 'gem') {
      ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(s * 0.85, 0); ctx.lineTo(0, s); ctx.lineTo(-s * 0.85, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.55)';
      ctx.beginPath(); ctx.moveTo(0, -s * 0.9); ctx.lineTo(s * 0.45, 0); ctx.lineTo(0, -s * 0.1); ctx.closePath(); ctx.fill();
    } else if (type === 'compass') {
      ctx.beginPath(); ctx.arc(0, 0, s * 0.9, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, -s * 0.7); ctx.lineTo(s * 0.35, 0); ctx.lineTo(0, s * 0.7); ctx.lineTo(-s * 0.35, 0); ctx.closePath(); ctx.fill();
    } else if (type === 'skull') {
      ctx.beginPath(); ctx.arc(0, -s * 0.2, s * 0.8, Math.PI, 0); ctx.lineTo(s * 0.55, s * 0.35);
      ctx.lineTo(-s * 0.55, s * 0.35); ctx.closePath(); ctx.fill();
      ctx.fillRect(-s * 0.45, s * 0.35, s * 0.9, s * 0.45);
      ctx.fillStyle = '#0b1a1c';
      ctx.beginPath(); ctx.arc(-s * 0.32, -s * 0.15, s * 0.16, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(s * 0.32, -s * 0.15, s * 0.16, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  X.Quest = Quest;
  X.drawQuestIcon = drawIcon;

})(window.Xian = window.Xian || {});
