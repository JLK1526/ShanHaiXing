/* 道籍：图鉴（仙域 / 妖皇 / 灵物 / 衣钵）、战绩与成就、每日签到 */
(function (X) {
  'use strict';

  /* ---------- 设定文本 ---------- */

  var MAP_LORE = {
    qingyun: '仙门第一阶。云海翻涌时，山中旧剑冢会传出低鸣，似在择主。',
    youming: '此界不在阳间，跌入者须以阳火护魂，方能循着磷火返阳。',
    chiyan: '昔为丹宗炉口，废弃后地火自燃，聚成妖巢，昼夜不熄。',
    aixin: '以情丝织界，桃源深处藏着一段未了的因果，斩妖即是断情。',
    leixiao: '悬于九霄之巅，专司惩戒逆天之人，殿前雷池终年翻滚。',
    xueyue: '万古禁地。血月当空时，渊底魔祖苏醒半刻，生灵皆为其血食。'
  };

  var BOSS_LORE = {
    '青云蛟': '化蛟未成龙，困于云海之巅，最喜以雷雨戏弄过路修士。',
    '幽冥鬼将': '生前为黄泉守将，败后魂魄不散，仍守着无人的关隘。',
    '赤炎魔君': '吞了丹宗半座炉火，自称焚世之主，一步踏下便是灰烬。',
    '爱心龙姬': '掌一界情丝，伤心时落花如雨，欢喜时满界生红。',
    '九霄雷君': '代天行刑者，不问善恶，只问逆否，雷下无完人。',
    '血月魔祖': '魔渊最古的存在，斩过的仙门弟子多到记不清名字。'
  };

  var ITEMS = [
    { key: 'herb', name: '回春丹', color: '#8fe9c8', desc: '九转丹方所制，入口即愈三十点气血。' },
    { key: 'stone', name: '灵石', color: '#9ad7ff', desc: '灵脉凝结的碎晶，既是货币，也是阵法之基。' },
    { key: 'water', name: '仙水', color: '#7fe3ff', desc: '一瓢仙泉，饮之则伤愈，缺憾自补。' },
    { key: 'shield', name: '护盾', color: '#9fe4ff', desc: '玄冰凝成，护体五十点伤害，碎于妖爪之下。' },
    { key: 'qi', name: '聚气符', color: '#e6c4ff', desc: '聚灵符箓，限时增伤十六点，气尽则散。' },
    { key: 'blade', name: '剑刃', color: '#d8e6ff', desc: '上古剑意附体十息，范围、扇形与剑伤齐升。' },
    { key: 'frost', name: '冰霜', color: '#a9e4ff', desc: '玄冰寒爆，冻结周身妖物，妖皇亦难免迟滞。' },
    { key: 'thunder', name: '引雷', color: '#ffe08a', desc: '天雷连击最近三敌，落地即眩晕，妖皇亦被短暂锁住。' }
  ];

  /* ---------- 图鉴 ---------- */

  function renderCodex() {
    var h = '';

    h += '<div class="cx-h">仙 域 志</div><div class="cx-grid">';
    X.MAPS.forEach(function (m) {
      h += '<div class="cx-card">' +
        '<h4>' + m.name + '<span class="cx-tag">' + m.stars + '</span></h4>' +
        '<p>' + m.desc + '</p>' +
        '<p class="cx-lore">' + (MAP_LORE[m.id] || '') + '</p>' +
        '<p class="cx-meta">镇守 · ' + m.boss.name + '（' + m.boss.hp + ' 气血）　妖物 · ' + m.mobNames.join('、') + '</p>' +
        '</div>';
    });
    h += '</div>';

    h += '<div class="cx-h">妖 皇 录</div><div class="cx-grid">';
    X.MAPS.forEach(function (m) {
      var b = m.boss;
      h += '<div class="cx-card">' +
        '<h4>' + b.name + '<span class="cx-tag">' + b.title + '</span></h4>' +
        '<p class="cx-lore">' + (BOSS_LORE[b.name] || '') + '</p>' +
        '<p class="cx-meta">气血 ' + b.hp + '　伤害 ' + b.dmg + '　身法 ' + b.speed + '</p>' +
        '</div>';
    });
    h += '</div>';

    h += '<div class="cx-h">灵 物 志</div><div class="cx-grid">';
    ITEMS.forEach(function (it) {
      h += '<div class="cx-card cx-item">' +
        '<h4><i class="cx-dot" style="background:' + it.color + '"></i>' + it.name + '</h4>' +
        '<p>' + it.desc + '</p></div>';
    });
    h += '</div>';

    h += '<div class="cx-h">衣 钵 阁</div><div class="cx-grid">';
    X.Meta.SKINS.forEach(function (s) {
      var owned = X.Meta.data.owned.indexOf(s.id) >= 0;
      var equipped = X.Meta.data.skin === s.id;
      h += '<div class="cx-card cx-item">' +
        '<h4><i class="cx-dot" style="background:' + s.glow + '"></i>' + s.name +
          '<span class="cx-tag">' + (equipped ? '使用中' : (owned ? '已拥有' : s.price + ' 灵石')) + '</span></h4>' +
        '<p>' + s.desc + '</p></div>';
    });
    h += '</div>';

    return h;
  }

  /* ---------- 战绩与成就 ---------- */

  function fmtTime(s) {
    if (!s) return '—';
    var m = Math.floor(s / 60), sec = Math.floor(s % 60);
    return (m < 10 ? '0' : '') + m + ':' + (sec < 10 ? '0' : '') + sec;
  }

  function renderStats() {
    var s = X.Meta.data.stats;
    var lose = Math.max(0, s.runs - s.wins);
    var rate = s.runs > 0 ? Math.round(s.wins / s.runs * 100) : 0;
    var h = '';

    h += '<div class="stat-grid">' +
      '<div class="stat-cell"><b>' + s.runs + '</b><span>入界次数</span></div>' +
      '<div class="stat-cell"><b>' + s.wins + '</b><span>通关次数</span></div>' +
      '<div class="stat-cell"><b>' + lose + '</b><span>败退次数</span></div>' +
      '<div class="stat-cell"><b>' + rate + '%</b><span>胜率</span></div>' +
      '<div class="stat-cell"><b>' + s.kills + '</b><span>累计斩妖</span></div>' +
      '<div class="stat-cell"><b>' + s.earned + '</b><span>累计灵石</span></div>' +
      '<div class="stat-cell"><b>' + fmtTime(s.fastest) + '</b><span>最快通关</span></div>' +
      '<div class="stat-cell"><b>' + Object.keys(s.maps).length + '/6</b><span>踏遍仙域</span></div>' +
      '</div>';

    if (s.fastestMap) {
      h += '<p class="cx-meta">最快纪录：' + s.fastestMap + ' · ' + fmtTime(s.fastest) + '</p>';
    }

    h += '<div class="cx-h">各 域 通 关 记 录</div><div class="cx-grid">';
    X.MAPS.forEach(function (m) {
      var t = s.maps[m.id];
      h += '<div class="cx-card cx-item"><h4>' + m.name +
        '<span class="cx-tag">' + (t ? fmtTime(t) : '未通关') + '</span></h4>' +
        '<p class="cx-meta">镇守 · ' + m.boss.name + '</p></div>';
    });
    h += '</div>';

    var unlocked = 0;
    h += '<div class="cx-h">成 就 榜</div><div class="ach-list">';
    X.Meta.ACHIEVEMENTS.forEach(function (a) {
      var done = X.Meta.isAchUnlocked(a.id);
      if (done) unlocked++;
      var cur = Math.min(a.need, X.Meta.achValue(a));
      var pct = Math.round(cur / a.need * 100);
      h += '<div class="ach-row' + (done ? ' done' : '') + '">' +
        '<div class="ach-info"><b>' + a.name + '</b><span>' + a.desc + '　奖励 ' + a.reward + ' 灵石</span>' +
        '<div class="ach-bar"><i style="width:' + pct + '%"></i></div></div>' +
        '<div class="ach-state">' + (done ? '已达成' : cur + ' / ' + a.need) + '</div>' +
        '</div>';
    });
    h += '</div><p class="cx-meta">已达成 ' + unlocked + ' / ' + X.Meta.ACHIEVEMENTS.length + ' 项成就</p>';

    return h;
  }

  /* ---------- 每日签到 ---------- */

  function renderDaily() {
    var st = X.Meta.dailyStatus();
    var h = '<div class="daily-box">';
    h += '<h3 class="daily-title">每 日 修 炁</h3>';
    h += '<p class="cx-meta">每日可领取灵石，连续签到奖励递增（上限 30 枚 / 日）。</p>';
    h += '<div class="daily-streak">';
    for (var i = 0; i < 7; i++) {
      var on = i < Math.min(st.streak, 7);
      h += '<div class="daily-dot' + (on ? ' on' : '') + '">' + (i + 1) + '</div>';
    }
    h += '</div>';
    h += '<p class="daily-info">连续签到 <b>' + st.streak + '</b> 日　·　今日可领 <b>' + st.reward + '</b> 灵石</p>';
    h += '<button class="btn primary" id="btn-daily-claim"' + (st.claimed ? ' disabled' : '') + '>' +
      (st.claimed ? '今日已签到' : '领取 ' + st.reward + ' 灵石') + '</button>';
    h += '</div>';
    return h;
  }

  /* ---------- 出口 ---------- */

  function render(tab) {
    if (tab === 'stats') return renderStats();
    if (tab === 'daily') return renderDaily();
    return renderCodex();
  }

  X.Codex = { render: render, LORE: { MAP_LORE: MAP_LORE, BOSS_LORE: BOSS_LORE, ITEMS: ITEMS } };

})(window.Xian = window.Xian || {});
