/* 元进度：本地存档（灵石/皮肤/天赋）与个人加成，跨局保留 */
(function (X) {
  'use strict';

  var KEY = 'shanhaixing.save.v1';

  /* 皮肤：多套配色 + 特效（纯代码绘制，零素材） */
  var SKINS = [
    { id: 'moon', name: '月白道袍', desc: '清门正统，素白如雪', price: 10,
      robe: ['#fbfdf7', '#e6f2e8', '#a9ccbd'], edge: 'rgba(38,96,86,.65)',
      sleeve: ['#276a60', '#3f9784'], hair: ['#17292b', '#20383a'],
      hairTop: '#122224', hairIn: '#1d3234', face: '#f0d3b3', pin: '#e9d08a',
      jewel: '#bff0dd', ribbon: 'rgba(70,170,148,.85)', glow: '#b8f5df', halo: 0 },
    { id: 'cinnabar', name: '丹霞剑宗', desc: '赤霞映剑，锋芒如火', price: 12,
      robe: ['#fff3ea', '#f7d9c4', '#d99a7c'], edge: 'rgba(132,58,40,.68)',
      sleeve: ['#9c3f34', '#c36652'], hair: ['#2a1c1a', '#3a2622'],
      hairTop: '#1f1413', hairIn: '#2c1d1a', face: '#f3d4b6', pin: '#f0c46a',
      jewel: '#ffd9a0', ribbon: 'rgba(214,110,80,.9)', glow: '#ffb08a', halo: 1 },
    { id: 'azure', name: '青冥灵君', desc: '踏云驭风，寒意生辉', price: 14,
      robe: ['#f0f9ff', '#cfe6f2', '#8fb8cf'], edge: 'rgba(30,86,116,.7)',
      sleeve: ['#225877', '#3f87a8'], hair: ['#16242e', '#203542'],
      hairTop: '#101d26', hairIn: '#1a2c38', face: '#eed2b6', pin: '#a8dcea',
      jewel: '#b6ecff', ribbon: 'rgba(120,198,226,.9)', glow: '#9fe4ff', halo: 2 },
    { id: 'violet', name: '紫霄秘主', desc: '玄门秘法，紫气东来', price: 17,
      robe: ['#f6efff', '#ddc9ef', '#ac86cf'], edge: 'rgba(92,48,124,.7)',
      sleeve: ['#5c3587', '#8358b0'], hair: ['#1c1626', '#2a2138'],
      hairTop: '#140f1c', hairIn: '#211a2e', face: '#f0d3bd', pin: '#d9b6f0',
      jewel: '#e0baff', ribbon: 'rgba(170,120,220,.9)', glow: '#d9aaff', halo: 3 },
    { id: 'gold', name: '太金战尊', desc: '金甲曜日，万邪辟易', price: 20,
      robe: ['#fff9e6', '#f2e0a8', '#c9a24f'], edge: 'rgba(128,92,26,.72)',
      sleeve: ['#8a6420', '#b8913c'], hair: ['#241d14', '#33291c'],
      hairTop: '#1a150e', hairIn: '#282016', face: '#f2d9b8', pin: '#ffe9a0',
      jewel: '#fff0b0', ribbon: 'rgba(230,190,90,.92)', glow: '#ffe08a', halo: 4 }
  ];

  /* 天赋：攻击生命 / 移速闪避 / 丹药拾取；爱心龙珠为商店技能 */
  var TALENTS = [
    { id: 'atk', name: '锋芒', desc: '每级剑伤 +5', max: 5, base: 12 },
    { id: 'hp', name: '固元', desc: '每级气血上限 +18', max: 5, base: 11 },
    { id: 'spd', name: '疾行', desc: '每级移速 +14', max: 5, base: 10 },
    { id: 'dodge', name: '灵逸', desc: '每级翻滚/冲刺冷却 -9%', max: 4, base: 13 },
    { id: 'potion', name: '丹心', desc: '每级初始丹药 +1、疗效 +10', max: 4, base: 14 },
    { id: 'pickup', name: '纳灵', desc: '每级拾取范围 +5、灵石收益 +1', max: 4, base: 15 },
    { id: 'heartOrb', name: '爱心龙珠', desc: '每级攻击范围 +1 列（32 像素）', max: 5, base: 16, kind: 'skill' }
  ];

  /* 成就：条件达成自动解锁并发放灵石 */
  var ACHIEVEMENTS = [
    { id: 'first_kill', name: '初斩妖邪', desc: '累计斩妖 1 名', need: 1, reward: 10 },
    { id: 'kill_50', name: '斩妖五十', desc: '累计斩妖 50 名', need: 50, reward: 15 },
    { id: 'kill_200', name: '斩妖两百', desc: '累计斩妖 200 名', need: 200, reward: 20 },
    { id: 'first_win', name: '首战告捷', desc: '首次通关任意仙域', need: 1, reward: 15 },
    { id: 'win_10', name: '十战十胜', desc: '累计通关 10 次', need: 10, reward: 20 },
    { id: 'win_30', name: '三十战功', desc: '累计通关 30 次', need: 30, reward: 20 },
    { id: 'swift', name: '一瞬斩妖', desc: '单局通关用时不超过 60 秒', need: 1, reward: 20 },
    { id: 'explorer', name: '踏遍仙域', desc: '通关全部 6 座仙域', need: 6, reward: 20 },
    { id: 'flawless', name: '一界无伤', desc: '单局未被妖物击中即通关', need: 1, reward: 20 },
    { id: 'rich', name: '灵石千涸', desc: '累计入账灵石 1000 枚', need: 1000, reward: 20 },
    { id: 'collector', name: '衣钵传人', desc: '集齐全部 5 套道袍', need: 5, reward: 20 },
    { id: 'master', name: '天道酬勤', desc: '任一天赋修至满级', need: 5, reward: 20 }
  ];

  var defaults = function () {
    return { stones: 0, skin: 'moon', owned: ['moon'], user: '',
      talents: { atk: 0, hp: 0, spd: 0, dodge: 0, potion: 0, pickup: 0, heartOrb: 0 },
      stats: { runs: 0, wins: 0, kills: 0, earned: 0, flawless: 0, fastest: 0, fastestMap: '', maps: {} },
      ach: {},
      daily: { date: '', streak: 0 } };
  };

  var data = defaults();
  var usable = true;

  function load() {
    try {
      var raw = window.localStorage.getItem(KEY);
      if (raw) {
        var d = JSON.parse(raw);
        /* 原地写入：保持 X.Meta.data 引用稳定（重新赋值会让外部引用失效） */
        data.stones = Math.max(0, d.stones | 0);
        data.skin = typeof d.skin === 'string' ? d.skin : 'moon';
        data.user = typeof d.user === 'string' ? d.user.slice(0, 16) : '';
        data.owned = Array.isArray(d.owned) ? d.owned.filter(function (s) { return skinById(s); }) : ['moon'];
        if (data.owned.indexOf('moon') < 0) data.owned.unshift('moon');
        if (data.owned.indexOf(data.skin) < 0) data.skin = 'moon';
        TALENTS.forEach(function (t) {
          data.talents[t.id] = Math.min(t.max, Math.max(0, d.talents && (d.talents[t.id] | 0)));
        });
        var st = d.stats || {};
        data.stats.runs = Math.max(0, st.runs | 0);
        data.stats.wins = Math.max(0, st.wins | 0);
        data.stats.kills = Math.max(0, st.kills | 0);
        data.stats.earned = Math.max(0, st.earned | 0);
        data.stats.flawless = Math.max(0, st.flawless | 0);
        data.stats.fastest = st.fastest > 0 ? st.fastest : 0;
        data.stats.fastestMap = typeof st.fastestMap === 'string' ? st.fastestMap : '';
        data.stats.maps = (st.maps && typeof st.maps === 'object') ? st.maps : {};
        data.ach = (d.ach && typeof d.ach === 'object') ? d.ach : {};
        data.daily = (d.daily && typeof d.daily === 'object')
          ? { date: typeof d.daily.date === 'string' ? d.daily.date : '', streak: Math.max(0, d.daily.streak | 0) }
          : { date: '', streak: 0 };
      }
    } catch (e) { usable = false; }
    return data;
  }

  function save() {
    try { if (usable) window.localStorage.setItem(KEY, JSON.stringify(data)); }
    catch (e) { usable = false; }
  }

  function skinById(id) {
    for (var i = 0; i < SKINS.length; i++) if (SKINS[i].id === id) return SKINS[i];
    return null;
  }

  function talentById(id) {
    for (var i = 0; i < TALENTS.length; i++) if (TALENTS[i].id === id) return TALENTS[i];
    return null;
  }

  /* 单次购买价 = 基础价 + 当前等级：既随等级递增，又始终落在 10-20 灵石 */
  function talentPrice(t, level) { return t.base + level; }

  function addStones(n) {
    data.stones += Math.max(0, n | 0);
    save();
    return data.stones;
  }

  /* 直接设定灵石数额（登录奖励用），保证数值真实可用 */
  function setStones(n) {
    data.stones = Math.max(0, n | 0);
    save();
    return data.stones;
  }

  /* 只存道号，不存密令 */
  function setUser(name) {
    data.user = String(name || '').slice(0, 16);
    save();
    return data.user;
  }

  /* 可用余额：存档灵石 + 对局中的本局灵石（pocket 传入时；本局灵石不计入存档总数） */
  function available(pocket) {
    return data.stones + (pocket ? Math.max(0, pocket.stones | 0) : 0);
  }

  /* 扣费：优先扣本局灵石（不计入存档总数，结算时也不再入账），不足再扣存档灵石 */
  function spend(amount, pocket) {
    var fromPocket = Math.min(pocket ? Math.max(0, pocket.stones | 0) : 0, amount);
    if (pocket) pocket.stones -= fromPocket;
    data.stones -= (amount - fromPocket);
  }

  function buySkin(id, pocket) {
    var s = skinById(id);
    if (!s || data.owned.indexOf(id) >= 0 || available(pocket) < s.price) return false;
    data.owned.push(id);
    data.skin = id;
    spend(s.price, pocket);
    save();
    return true;
  }

  function equipSkin(id) {
    if (data.owned.indexOf(id) < 0) return false;
    data.skin = id;
    save();
    return true;
  }

  function buyTalent(id, pocket) {
    var t = talentById(id), lv = data.talents[id] || 0;
    if (!t || lv >= t.max || available(pocket) < talentPrice(t, lv)) return false;
    data.talents[id] = lv + 1;
    spend(talentPrice(t, lv), pocket);
    save();
    return true;
  }

  /* 汇总加成，供玩家初始化时读取 */
  function bonus() {
    var t = data.talents;
    return {
      atk: t.atk * 5,
      hp: t.hp * 18,
      spd: t.spd * 14,
      dodge: 1 - t.dodge * 0.09,
      potion: t.potion,
      potionHeal: t.potion * 10,
      pickup: t.pickup * 5,
      stoneGain: t.pickup,
      heartOrb: t.heartOrb || 0
    };
  }

  /* ---------- 战绩 ---------- */

  /* 记录一局结果，返回本次新解锁的成就 */
  function addRun(res) {
    var s = data.stats;
    s.runs++;
    s.kills += res.kills || 0;
    s.earned += res.earned || 0;
    if (res.win) {
      s.wins++;
      var t = Math.round((res.time || 0) * 10) / 10;
      if (!s.maps[res.mapId] || t < s.maps[res.mapId]) s.maps[res.mapId] = t;
      if (!s.fastest || t < s.fastest) { s.fastest = t; s.fastestMap = res.mapName || ''; }
      if (res.flawless) s.flawless++;
    }
    save();
    return checkAchievements();
  }

  /* 成就当前进度 */
  function achValue(a) {
    var s = data.stats;
    if (a.id === 'first_kill' || a.id === 'kill_50' || a.id === 'kill_200') return s.kills;
    if (a.id === 'first_win' || a.id === 'win_10' || a.id === 'win_30') return s.wins;
    if (a.id === 'swift') return (s.fastest > 0 && s.fastest <= 60) ? 1 : 0;
    if (a.id === 'explorer') return Object.keys(s.maps).length;
    if (a.id === 'flawless') return s.flawless;
    if (a.id === 'rich') return s.earned;
    if (a.id === 'collector') return data.owned.length;
    if (a.id === 'master') {
      var m = 0;
      TALENTS.forEach(function (t) { m = Math.max(m, data.talents[t.id] || 0); });
      return m;
    }
    return 0;
  }

  /* 达成即解锁并发放灵石 */
  function checkAchievements() {
    var got = [];
    ACHIEVEMENTS.forEach(function (a) {
      if (data.ach[a.id]) return;
      if (achValue(a) >= a.need) {
        data.ach[a.id] = 1;
        data.stones += a.reward;
        got.push(a);
      }
    });
    if (got.length) save();
    return got;
  }

  function isAchUnlocked(id) { return !!data.ach[id]; }

  /* ---------- 每日签到 ---------- */

  function pad2(n) { return n < 10 ? '0' + n : '' + n; }
  function dayKey(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function today() { return dayKey(new Date()); }
  function yesterday() { var d = new Date(); d.setDate(d.getDate() - 1); return dayKey(d); }

  function dailyReward(streakBefore) { return Math.min(30, 10 + Math.max(0, streakBefore) * 4); }

  function dailyStatus() {
    var claimed = data.daily.date === today();
    return {
      claimed: claimed,
      streak: data.daily.streak,
      reward: dailyReward(data.daily.streak)
    };
  }

  function dailyClaim() {
    if (data.daily.date === today()) {
      return { ok: false, reason: '今日已签到', streak: data.daily.streak, reward: 0 };
    }
    var streak = data.daily.date === yesterday() ? data.daily.streak + 1 : 1;
    var reward = dailyReward(streak - 1);
    data.daily.date = today();
    data.daily.streak = streak;
    data.stones += reward;
    save();
    checkAchievements();
    return { ok: true, reward: reward, streak: streak };
  }

  X.Meta = {
    SKINS: SKINS, TALENTS: TALENTS, ACHIEVEMENTS: ACHIEVEMENTS,
    data: data, load: load, save: save,
    skinById: skinById, talentById: talentById, talentPrice: talentPrice,
    currentSkin: function () { return skinById(data.skin) || SKINS[0]; },
    addStones: addStones, setStones: setStones, setUser: setUser,
    buySkin: buySkin, equipSkin: equipSkin,
    buyTalent: buyTalent, bonus: bonus,
    available: available,
    addRun: addRun, checkAchievements: checkAchievements,
    achValue: achValue, isAchUnlocked: isAchUnlocked,
    dailyClaim: dailyClaim, dailyStatus: dailyStatus,
    /* 测试/调试用：重置存档（原地写入，保持 data 引用稳定） */
    reset: function () {
      var d = defaults();
      Object.keys(d).forEach(function (k) { data[k] = d[k]; });
      save();
    }
  };

  load();
})(window.Xian = window.Xian || {});
