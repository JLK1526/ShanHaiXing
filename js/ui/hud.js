/* 画布内 HUD：气血、丹药、灵石、任务追踪、BOSS 血条、小地图 */
(function (X) {
  'use strict';

  function panel(ctx, x, y, w, h) {
    ctx.fillStyle = 'rgba(7,20,22,.8)';
    X.roundRect(ctx, x, y, w, h, 8); ctx.fill();
    ctx.strokeStyle = 'rgba(127,227,196,.28)'; ctx.lineWidth = 1; ctx.stroke();
  }

  function draw(ctx, player, map, quest) {
    var W = X.VIEW_W, H = X.VIEW_H;
    var w = Math.min(276, Math.max(220, W * 0.2));
    var x = 16, y = 52;

    /* 气血 */
    panel(ctx, x, y, w, 80);
    ctx.font = '12px "Microsoft YaHei", sans-serif';
    ctx.fillStyle = '#e8f2ec'; ctx.fillText('气血', x + 12, y + 20);
    ctx.fillStyle = '#8fa9a2'; ctx.textAlign = 'right';
    ctx.fillText(Math.ceil(player.hp) + ' / ' + player.maxHp, x + w - 12, y + 20);
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(0,0,0,.55)'; X.roundRect(ctx, x + 12, y + 28, w - 24, 12, 3); ctx.fill();
    var ratio = Math.max(0, player.hp / player.maxHp);
    var grad = ctx.createLinearGradient(x + 12, 0, x + w - 12, 0);
    grad.addColorStop(0, ratio > 0.35 ? '#4fb99c' : '#c85045');
    grad.addColorStop(1, ratio > 0.35 ? '#9ff0d4' : '#ff8b7d');
    ctx.fillStyle = grad; X.roundRect(ctx, x + 12, y + 28, (w - 24) * ratio, 12, 3); ctx.fill();

    X.drawQuestIcon(ctx, 'herb', x + 20, y + 58, 7, '#d9a05b');
    ctx.fillStyle = '#e8f2ec'; ctx.font = '13px "Microsoft YaHei", sans-serif';
    ctx.fillText('回春丹 × ' + player.potions, x + 34, y + 63);
    X.drawQuestIcon(ctx, 'gem', x + w * 0.58, y + 58, 7, '#9ad7ff');
    ctx.fillText('灵石 × ' + player.stones, x + w * 0.58 + 14, y + 63);

    /* 任务追踪（右上） */
    var qw = Math.min(300, Math.max(240, W * 0.24));
    quest.draw(ctx, W - qw - 18, 52, qw);

    /* BOSS 血条（顶部居中，避开两侧面板） */
    if (map.boss && !map.boss.dead) {
      var bw = Math.min(440, Math.max(240, W * 0.32));
      var leftEdge = x + w + 20, rightEdge = W - qw - 28;
      var bx = (leftEdge + rightEdge) / 2 - bw / 2;
      if (bx < leftEdge) bx = leftEdge;
      var by = 52;
      panel(ctx, bx - 12, by, bw + 24, 56);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffe0a0'; ctx.font = '600 14px "Microsoft YaHei", sans-serif';
      ctx.fillText(map.cfg.boss.name + ' · ' + map.cfg.boss.title, bx + bw / 2, by + 23);
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(0,0,0,.55)'; X.roundRect(ctx, bx, by + 32, bw, 12, 3); ctx.fill();
      var br = Math.max(0, map.boss.hp / map.boss.maxHp);
      ctx.fillStyle = br > 0.3 ? '#e2684a' : '#ff9a6b';
      X.roundRect(ctx, bx, by + 32, bw * br, 12, 3); ctx.fill();
    }

    /* 小地图（右下） */
    var mw = Math.min(178, Math.max(120, W * 0.13));
    var mh = mw * 0.75;
    map.drawMinimap(ctx, W - mw - 18, H - mh - 30, mw, mh, player);

    /* 状态提示（左下） */
    var sy = H - 62;
    if (player.shield > 0) {
      ctx.fillStyle = '#9fe4ff'; ctx.font = '12px "Microsoft YaHei", sans-serif';
      ctx.fillText('护盾 ' + Math.ceil(player.shield), 20, sy); sy -= 18;
    }
    if (player.qiTimer > 0) {
      ctx.fillStyle = player.skin.glow; ctx.font = '12px "Microsoft YaHei", sans-serif';
      ctx.fillText('聚气 · 增伤 ' + player.qiTimer.toFixed(1) + 's', 20, sy); sy -= 18;
    }
    if (player.bladeTimer > 0) {
      ctx.fillStyle = '#d8e6ff'; ctx.font = '12px "Microsoft YaHei", sans-serif';
      ctx.fillText('剑意 · 御剑 ' + player.bladeTimer.toFixed(1) + 's', 20, sy); sy -= 18;
    }
    if (player.rollTimer > 0) { ctx.fillStyle = '#8fe9c8'; ctx.font = '12px "Microsoft YaHei", sans-serif'; ctx.fillText('翻滚 · 无敌', 20, sy); sy -= 18; }
    if (player.dashTimer > 0) { ctx.fillStyle = '#8fe9c8'; ctx.font = '12px "Microsoft YaHei", sans-serif'; ctx.fillText('御风冲刺', 20, sy); }
  }

  X.HUD = { draw: draw };

})(window.Xian = window.Xian || {});
