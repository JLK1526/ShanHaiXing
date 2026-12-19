/* 流程串联：选图 → 二次确认 → 全屏俯视游戏 → 任务 → 暂停 / 结算 */
(function (X) {
  'use strict';

  var canvas, ctx;
  var screens = {};
  var state = 'menu';
  var selected = null;
  var map = null, player = null, quest = null;
  var cam = { x: 0, y: 0 };
  var elapsed = 0, lastTime = 0, toastTimer = 0;
  var drawables = [];
  var shopTab = 'skins';
  var bookTab = 'codex';
  var shopFromGame = false;   /* 对局中打开商店：返回时回到对局而非主界面 */

  function show(name, keep) {
    /* force 必须为布尔值：toggle(token, undefined) 会变成「反转」而非「关闭」 */
    var kept = keep || [];
    Object.keys(screens).forEach(function (k) {
      screens[k].classList.toggle('active', k === name || kept.indexOf(k) >= 0);
    });
    /* 仅主界面显示右上角入口，避免与居中弹窗（商店/道籍/登录）重叠 */
    var ca = document.getElementById('corner-auth');
    if (ca) ca.style.display = (name === 'menu') ? '' : 'none';
    /* 提示条随界面切换位置：游戏内居中顶部，主界面/对局商店靠右上，其余面板靠底部 */
    var el = document.getElementById('toast');
    if (el) {
      var corner = (name === 'menu') || (name === 'shop' && shopFromGame);
      el.classList.toggle('corner', corner);
      el.classList.toggle('bottom', !corner && name !== 'game');
    }
  }

  function toast(msg, ms) {
    var el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, ms || 2200);
  }

  function resize() {
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    X.VIEW_W = window.innerWidth;
    X.VIEW_H = window.innerHeight;
    canvas.width = Math.floor(X.VIEW_W * dpr);
    canvas.height = Math.floor(X.VIEW_H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function refreshBalance() {
    var n = X.Meta.data.stones;
    var a = document.getElementById('menu-stones');
    var b = document.getElementById('shop-stones');
    if (a) a.textContent = n;
    /* 存档总数（不含本局灵石） */
    if (b) b.textContent = n;
    /* 对局中：本局灵石单独显示，可当场消费，不计入存档总数 */
    var rb = document.getElementById('shop-run-box');
    var rs = document.getElementById('shop-run-stones');
    if (rb) rb.style.display = (shopFromGame && player) ? 'inline-block' : 'none';
    if (rs) rs.textContent = (shopFromGame && player) ? player.stones : 0;
  }

  /* 右上角：显示当前登录道号 */
  function refreshAuth() {
    var u = X.Meta.data.user || '';
    var el = document.getElementById('auth-user');
    if (el) el.textContent = u ? '道号 · ' + u : '';
    var btn = document.getElementById('btn-login');
    if (btn) btn.textContent = u ? '切换账号' : '登录';
  }

  function openLogin() {
    document.getElementById('login-err').textContent = '';
    document.getElementById('login-user').value = X.Meta.data.user || '';
    document.getElementById('login-pass').value = '';
    state = 'login';
    show('login');
  }

  function doLogin() {
    var u = (document.getElementById('login-user').value || '').trim();
    var p = document.getElementById('login-pass').value || '';
    if (!u || !p) {
      document.getElementById('login-err').textContent = '道号与密令皆不可为空。';
      return;
    }
    X.Meta.setUser(u);
    if (u === 'JLK' && p === '114514') {
      /* 特权道号：灵石直接设为 1000（真实可用，可消费可累积） */
      X.Meta.setStones(1000);
      toast('密令验证通过 · 灵石已至 ' + X.Meta.data.stones, 2600);
    } else {
      toast('欢迎归山 · ' + u, 2000);
    }
    refreshBalance();
    refreshAuth();
    backToMenu();
  }

  /* 成就提示：解锁即发放灵石 */
  function announceAch(unlocked) {
    if (!unlocked || !unlocked.length) return;
    var names = unlocked.map(function (a) { return a.name; }).join('、');
    var sum = unlocked.reduce(function (s, a) { return s + a.reward; }, 0);
    toast('成就达成 · ' + names + '（灵石 +' + sum + '）', 3200);
  }

  /* 对局中余额说明：存档灵石 + 本局灵石；本局灵石花掉不计入存档总数 */
  function runHint(bal) {
    return '　可用 <b class="hint-bal">' + bal + '</b>（存档 ' + X.Meta.data.stones +
      ' + 本局 ' + (player ? player.stones : 0) + '，本局消耗不计入存档总数）。';
  }

  /* 商店：皮肤卡片 / 天赋条目，状态从存档实时读取
     对局中打开时，余额 = 存档灵石 + 本局灵石；本局灵石单独显示，不计入总数 */
  function shopPocket() {
    return (shopFromGame && player) ? player : null;
  }

  function renderShop() {
    var d = X.Meta.data, html = '';
    var pocket = shopPocket();
    var bal = X.Meta.available(pocket);
    if (shopTab === 'skins') {
      html = '<p class="shop-hint">' +
        (shopFromGame ? '对局中换装立即生效。' : '选定装扮后，下一局入界即可生效。') +
        '已购装扮可随时切换。' +
        (shopFromGame ? runHint(bal) : '') +
        '</p><div class="skin-grid">';
      X.Meta.SKINS.forEach(function (s) {
        var owned = d.owned.indexOf(s.id) >= 0;
        var equipped = d.skin === s.id;
        html += '<div class="skin-card' + (equipped ? ' equipped' : '') + '">' +
          '<div class="skin-preview" style="background:linear-gradient(145deg,' + s.robe[0] + ',' + s.robe[2] + ')">' +
            '<span class="skin-orb" style="background:' + s.glow + '"></span>' +
            '<span class="skin-robe" style="background:linear-gradient(160deg,' + s.sleeve[0] + ',' + s.robe[1] + ')"></span>' +
          '</div>' +
          '<div class="skin-name">' + s.name + '</div>' +
          '<div class="skin-desc">' + s.desc + '</div>' +
          '<button class="btn tiny ' + (equipped ? 'ghost' : 'primary') + '" data-skin="' + s.id + '"' +
            (owned && !equipped ? '' : (equipped ? ' disabled' : (bal < s.price ? ' disabled' : ''))) + '>' +
            (equipped ? '使用中' : (owned ? '装备' : '兑换 · ' + s.price + ' 灵石')) +
          '</button></div>';
      });
      html += '</div>';
    } else {
      var isSkill = shopTab === 'skills';
      var list = X.Meta.TALENTS.filter(function (t) { return (t.kind === 'skill') === isSkill; });
      html = '<p class="shop-hint">' +
        (isSkill ? '爱心龙珠：每升一级，攻击范围增加 1 列（32 像素）。' : '天赋永久生效，每级消耗递增灵石。') +
        (shopFromGame ? '　对局中购买立即生效。' + runHint(bal) : '') +
        '</p><div class="talent-list">';
      list.forEach(function (t) {
        var lv = d.talents[t.id] || 0;
        var max = lv >= t.max;
        var price = X.Meta.talentPrice(t, lv);
        html += '<div class="talent-row">' +
          '<div class="talent-info"><b>' + t.name + '</b><span>' + t.desc + '</span></div>' +
          '<div class="talent-level">';
        for (var i = 0; i < t.max; i++) html += '<i class="' + (i < lv ? 'on' : '') + '"></i>';
        html += '</div><button class="btn tiny" data-talent="' + t.id + '"' +
          (max || bal < price ? ' disabled' : '') + '>' +
          (max ? '已满' : '修习 · ' + price) + '</button></div>';
      });
      html += '</div>';
    }
    document.getElementById('shop-body').innerHTML = html;
    refreshBalance();

    var cards = document.querySelectorAll('#shop-body [data-skin]');
    for (var i = 0; i < cards.length; i++) {
      cards[i].addEventListener('click', function () {
        var id = this.getAttribute('data-skin');
        var owned = X.Meta.data.owned.indexOf(id) >= 0;
        var ok = owned ? X.Meta.equipSkin(id) : X.Meta.buySkin(id, shopPocket());
        if (ok) {
          toast(owned ? '已换装' : '兑换成功', 1400);
          announceAch(X.Meta.checkAchievements());
          if (player) player.refreshMeta();
          refreshBalance(); renderShop();
        } else {
          toast('灵石不足', 1400);
        }
      });
    }
    var talents = document.querySelectorAll('#shop-body [data-talent]');
    for (var j = 0; j < talents.length; j++) {
      talents[j].addEventListener('click', function () {
        if (X.Meta.buyTalent(this.getAttribute('data-talent'), shopPocket())) {
          toast('天赋精进', 1400);
          announceAch(X.Meta.checkAchievements());
          if (player) player.refreshMeta();
          refreshBalance(); renderShop();
        } else {
          toast('灵石不足', 1400);
        }
      });
    }
  }

  function openShop(tab) {
    if (typeof tab === 'string') { shopTab = tab; syncShopTabs(); }
    X.Input.reset();
    renderShop();
    state = 'shop';
    show('shop');
  }

  /* 同步商店页签高亮 */
  function syncShopTabs() {
    var tabs = document.querySelectorAll('#screen-shop .shop-tab');
    for (var i = 0; i < tabs.length; i++) {
      tabs[i].classList.toggle('active', tabs[i].getAttribute('data-tab') === shopTab);
    }
  }

  /* 对局中打开商店：暂停战斗、保留对局，返回时回到战斗 */
  function openShopInGame(tab) {
    if (state !== 'playing') return;
    if (tab) { shopTab = tab; syncShopTabs(); }
    shopFromGame = true;
    X.Input.reset();
    renderShop();
    state = 'shop';
    screens.shop.classList.add('in-game');
    show('shop', ['game']);
  }

  function closeShop() {
    if (shopFromGame) {
      shopFromGame = false;
      screens.shop.classList.remove('in-game');
      state = 'playing';
      lastTime = performance.now();
      show('game');
      return;
    }
    state = 'menu';
    show('menu');
    refreshBalance();
  }

  /* ---------- 道籍：图鉴 / 战绩 / 签到 ---------- */

  function refreshDailyBtn() {
    var btn = document.getElementById('btn-daily');
    if (!btn) return;
    var st = X.Meta.dailyStatus();
    btn.textContent = st.claimed ? '每日签到 · 已签' : '每日签到 · 可领 ' + st.reward;
    btn.classList.toggle('ready', !st.claimed);
  }

  function renderBook() {
    var body = document.getElementById('book-body');
    body.innerHTML = X.Codex.render(bookTab);
    var bs = document.getElementById('book-stones');
    if (bs) bs.textContent = X.Meta.data.stones;

    var claim = document.getElementById('btn-daily-claim');
    if (claim) {
      claim.addEventListener('click', function () {
        var r = X.Meta.dailyClaim();
        if (r.ok) {
          toast('签到成功 · 灵石 +' + r.reward + '（连续 ' + r.streak + ' 日）', 2400);
          X.Audio.play('coin');
          refreshBalance();
          refreshDailyBtn();
          renderBook();
        }
      });
    }
  }

  function openBook(tab) {
    if (tab) bookTab = tab;
    var tabs = document.querySelectorAll('#screen-book .shop-tab');
    for (var i = 0; i < tabs.length; i++) {
      tabs[i].classList.toggle('active', tabs[i].getAttribute('data-tab') === bookTab);
    }
    renderBook();
    state = 'book';
    show('book');
  }

  function buildMenu() {
    var html = '';
    X.MAPS.forEach(function (m, i) {
      var thumb = 'background:linear-gradient(180deg,' + m.palette.waterDeep + ' 0%,' + m.palette.grass[0] + ' 60%,' + m.palette.grassAlt + ' 100%)';
      html += '<button class="map-card" data-index="' + i + '">' +
        '<div class="map-thumb" style="' + thumb + '">' +
          '<span class="thumb-hill" style="background:' + m.palette.tree[0] + '"></span>' +
          '<span class="thumb-hill near" style="background:' + m.palette.tree[2] + '"></span>' +
          '<span class="thumb-orb" style="background:' + m.palette.lantern + '"></span>' +
        '</div>' +
        '<span class="idx">仙域 0' + (i + 1) + '</span>' +
        '<span class="tag">' + m.tag + '</span>' +
        '<div class="map-info"><h3>' + m.name + '</h3>' +
          '<p class="desc">' + m.desc + '</p>' +
          '<div class="map-meta"><span>难度 <b class="dots">' + m.stars + '</b></span>' +
          '<span>镇守 · ' + m.boss.name + '</span></div>' +
          '<span class="enter-hint">点击选择 →</span>' +
        '</div></button>';
    });
    document.getElementById('map-list').innerHTML = html;
    refreshBalance();
    var cards = document.querySelectorAll('.map-card');
    for (var i = 0; i < cards.length; i++) {
      cards[i].addEventListener('click', function () {
        selected = X.MAPS[parseInt(this.getAttribute('data-index'), 10)];
        openConfirm();
      });
    }
  }

  function openConfirm() {
    document.getElementById('confirm-name').textContent = selected.name;
    document.getElementById('confirm-desc').textContent = selected.desc;
    document.getElementById('confirm-meta').textContent =
      '难度 ' + selected.stars + '　·　镇守妖邪：' + selected.boss.name +
      '（' + selected.boss.hp + ' 气血）';
    state = 'confirm';
    show('confirm');
  }

  function startGame(cfg) {
    selected = cfg;
    X.Effects.clear();
    map = new X.GameMap(cfg);
    player = new X.Player(X.START.x, X.START.y);
    quest = new X.Quest(map);
    cam.x = X.clamp(player.x - X.VIEW_W / 2, 0, Math.max(0, X.WORLD_W - X.VIEW_W));
    cam.y = X.clamp(player.y - X.VIEW_H / 2, 0, Math.max(0, X.WORLD_H - X.VIEW_H));
    elapsed = 0;
    lastTime = performance.now();
    document.getElementById('hud-map').textContent = cfg.name;
    state = 'playing';
    show('game');
    toast('已入 ' + cfg.name + ' · 跟随小径北行，妖渊在地图尽头', 2800);
  }

  function pause() {
    if (state !== 'playing') return;
    state = 'paused'; show('pause');
  }
  function resume() {
    if (state !== 'paused') return;
    state = 'playing'; lastTime = performance.now(); show('game');
  }
  function backToMenu() {
    state = 'menu'; map = null; player = null; quest = null;
    X.Effects.clear(); show('menu');
    refreshBalance(); refreshDailyBtn();
  }

  function formatTime(s) {
    var m = Math.floor(s / 60), sec = Math.floor(s % 60);
    return (m < 10 ? '0' : '') + m + ':' + (sec < 10 ? '0' : '') + sec;
  }

  function finish(win) {
    if (state !== 'playing') return;
    var earned = player.stones;
    if (earned > 0) { X.Meta.addStones(earned); refreshBalance(); }
    /* 写入战绩并结算成就 */
    var unlocked = X.Meta.addRun({
      win: win, kills: map.kills, earned: earned, time: elapsed,
      mapId: selected.id, mapName: selected.name,
      flawless: player.hurtCount === 0
    });
    X.Audio.play(win ? 'win' : 'fail');
    state = 'result';
    document.getElementById('result-seal').textContent = win ? '胜' : '败';
    document.getElementById('result-title').textContent = win ? '妖邪尽除' : '道消身陨';
    document.getElementById('result-desc').textContent = win
      ? '一剑霜寒，' + selected.boss.name + ' 已伏诛。此界清净。'
      : '气血耗尽，暂且败退。整备后再入此界。';
    if (unlocked.length) {
      document.getElementById('result-desc').textContent +=
        '　新成就：' + unlocked.map(function (a) { return a.name; }).join('、');
    }
    document.getElementById('result-stats').innerHTML =
      '<div><b>' + formatTime(elapsed) + '</b>用时</div>' +
      '<div><b>' + map.kills + '</b>斩妖</div>' +
      '<div><b>' + earned + '</b>本局灵石</div>' +
      (unlocked.length ? '<div><b>' + unlocked.length + '</b>新成就</div>' : '');
    show('result');
    announceAch(unlocked);
  }

  function onBoss(boss) {
    toast('妖气冲天 · ' + boss.name + ' 现身！', 2600);
    X.Audio.play('boss');
  }

  function onQuestDone(q) {
    toast('任务达成 · ' + q.title, 1800);
    X.Audio.play('quest');
  }

  function render() {
    ctx.clearRect(0, 0, X.VIEW_W, X.VIEW_H);
    ctx.save();
    var off = X.Effects.offset();
    ctx.translate(off.x, off.y);

    map.drawGround(ctx, cam);

    drawables.length = 0;
    map.collectDrawables(drawables, cam);
    for (var i = 0; i < map.items.length; i++) {
      var it = map.items[i];
      if (!it.taken && it.x > cam.x - 40 && it.x < cam.x + X.VIEW_W + 40 &&
          it.y > cam.y - 40 && it.y < cam.y + X.VIEW_H + 40) drawables.push(it);
    }
    for (var j = 0; j < map.enemies.length; j++) {
      var e = map.enemies[j];
      if (!e.dead) drawables.push(e);
    }
    if (!player.dead) drawables.push(player);
    drawables.sort(function (a, b) {
      return (a.sortY !== undefined ? a.sortY : a.y) - (b.sortY !== undefined ? b.sortY : b.y);
    });
    for (var k = 0; k < drawables.length; k++) {
      if (drawables[k] === player) player.draw(ctx, cam);
      else if (drawables[k] instanceof X.Item) drawables[k].draw(ctx, cam);
      else if (drawables[k] instanceof X.Enemy) drawables[k].draw(ctx, cam);
      else map.drawDeco(ctx, drawables[k], cam);
    }

    X.Effects.draw(ctx, cam);
    X.HUD.draw(ctx, player, map, quest);
    ctx.restore();
  }

  function frame(ts) {
    var dt = Math.min(0.033, (ts - lastTime) / 1000);
    lastTime = ts;
    if (state === 'playing' && map && player) {
      if (!(dt > 0)) dt = 0;
      elapsed += dt;
      player.update(dt, map, cam);
      /* 帧率无关跟随：不同帧率下摄像机追速一致，避免低帧时角色冲到屏幕边缘的顿挫感 */
      var follow = 1 - Math.pow(1 - 0.16, dt * 60);
      cam.x = X.lerp(cam.x, X.clamp(player.x - X.VIEW_W / 2, 0, Math.max(0, X.WORLD_W - X.VIEW_W)), follow);
      cam.y = X.lerp(cam.y, X.clamp(player.y - X.VIEW_H / 2, 0, Math.max(0, X.WORLD_H - X.VIEW_H)), follow);
      map.update(dt, player, onBoss, function () { finish(true); });
      quest.update(dt, player, onQuestDone);
      X.Effects.update(dt);
      render();
      if (player.dead) finish(false);
    }
    X.Input.endFrame();
    requestAnimationFrame(frame);
  }

  function init() {
    canvas = document.getElementById('game');
    ctx = canvas.getContext('2d');
    screens.menu = document.getElementById('screen-menu');
    screens.shop = document.getElementById('screen-shop');
    screens.book = document.getElementById('screen-book');
    screens.login = document.getElementById('screen-login');
    screens.confirm = document.getElementById('screen-confirm');
    screens.game = document.getElementById('screen-game');
    screens.pause = document.getElementById('screen-pause');
    screens.result = document.getElementById('screen-result');

    resize();
    window.addEventListener('resize', resize);
    X.Input.init(canvas);
    buildMenu();
    refreshAuth();
    refreshDailyBtn();
    show('menu');

    document.getElementById('btn-shop').addEventListener('click', openShop);
    document.getElementById('btn-book').addEventListener('click', function () { openBook('codex'); });
    document.getElementById('btn-daily').addEventListener('click', function () { openBook('daily'); });
    document.getElementById('btn-book-close').addEventListener('click', function () {
      state = 'menu'; show('menu'); refreshBalance(); refreshDailyBtn();
    });
    var bookTabs = document.querySelectorAll('#screen-book .shop-tab');
    for (var bi = 0; bi < bookTabs.length; bi++) {
      bookTabs[bi].addEventListener('click', function () {
        bookTab = this.getAttribute('data-tab');
        openBook(bookTab);
      });
    }
    /* 音效开关 */
    var soundBtn = document.getElementById('btn-sound');
    function refreshSoundBtn() {
      soundBtn.textContent = X.Audio.isEnabled() ? '音效 开' : '音效 关';
    }
    soundBtn.addEventListener('click', function () {
      X.Audio.setEnabled(!X.Audio.isEnabled());
      refreshSoundBtn();
    });
    refreshSoundBtn();
    /* 按钮点击音效 + 首次交互解锁音频上下文 */
    document.addEventListener('click', function (e) {
      if (e.target && e.target.closest && e.target.closest('button')) X.Audio.play('click');
    }, true);
    window.addEventListener('pointerdown', function () { X.Audio.unlock(); }, { once: true });
    document.getElementById('btn-login').addEventListener('click', openLogin);
    document.getElementById('btn-login-cancel').addEventListener('click', backToMenu);
    document.getElementById('btn-login-confirm').addEventListener('click', doLogin);
    ['login-user', 'login-pass'].forEach(function (id) {
      document.getElementById(id).addEventListener('keydown', function (e) {
        if (e.key === 'Enter') doLogin();
      });
    });
    document.getElementById('btn-shop-close').addEventListener('click', closeShop);
    /* 对局中开启商店 / 技能 */
    document.getElementById('btn-game-shop').addEventListener('click', function () { openShopInGame('skins'); });
    document.getElementById('btn-game-skill').addEventListener('click', function () { openShopInGame('skills'); });
    var tabs = document.querySelectorAll('#screen-shop .shop-tab');
    for (var ti = 0; ti < tabs.length; ti++) {
      tabs[ti].addEventListener('click', function () {
        for (var k = 0; k < tabs.length; k++) tabs[k].classList.remove('active');
        this.classList.add('active');
        shopTab = this.getAttribute('data-tab');
        renderShop();
      });
    }
    document.getElementById('btn-cancel').addEventListener('click', backToMenu);
    document.getElementById('btn-enter').addEventListener('click', function () { startGame(selected); });
    document.getElementById('btn-pause').addEventListener('click', pause);
    document.getElementById('btn-resume').addEventListener('click', resume);
    document.getElementById('btn-quit').addEventListener('click', backToMenu);
    document.getElementById('btn-retry').addEventListener('click', function () { startGame(selected); });
    document.getElementById('btn-back').addEventListener('click', backToMenu);
    window.addEventListener('keydown', function (e) {
      if (e.code === 'Escape') {
        if (state === 'playing') pause();
        else if (state === 'paused') resume();
        else if (state === 'shop' && shopFromGame) closeShop();
        return;
      }
      /* 对局中快捷键：B 打开商店，K 打开技能 */
      if (state !== 'playing') return;
      if (e.code === 'KeyB') { openShopInGame('skins'); e.preventDefault(); }
      else if (e.code === 'KeyK') { openShopInGame('skills'); e.preventDefault(); }
    });

    requestAnimationFrame(frame);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

})(window.Xian = window.Xian || {});
