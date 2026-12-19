/* 全局配置：俯视世界、三张地图、数值与任务定义 */
(function (X) {
  'use strict';

  X.TILE = 32;
  X.VIEW_W = 960;
  X.VIEW_H = 540;
  X.WORLD_W = 160 * X.TILE;
  X.WORLD_H = 120 * X.TILE;
  X.START = { x: 80 * X.TILE, y: 109 * X.TILE };
  X.BOSS_ZONE = { x: 80 * X.TILE, y: 12 * X.TILE, r: 4.5 * X.TILE };

  X.PLAYER_CFG = {
    w: 26, h: 30,
    hp: 100,
    speed: 232,
    rollSpeed: 560, rollTime: 0.26, rollCd: 0.85,
    dashSpeed: 430, dashTime: 0.5, dashCd: 1.15,
    attackCd: 0.3, attackDmg: 28, attackRange: 112, attackArc: 1.9,
    hurtInvuln: 0.7,
    potions: 3, potionHeal: 35
  };

  X.MOB_TIERS = {
    1: { hp: 40, dmg: 7, speed: 84, r: 15 },
    2: { hp: 68, dmg: 11, speed: 94, r: 18 },
    3: { hp: 102, dmg: 15, speed: 104, r: 21 }
  };

  X.QUEST_DEFS = [
    { type: 'kill', icon: 'sword', need: 5 },
    { type: 'collect', icon: 'herb', need: 3 },
    { type: 'reach', icon: 'compass', need: 1 },
    { type: 'boss', icon: 'skull', need: 1 }
  ];

  X.MAPS = [
    {
      id: 'qingyun',
      name: '青云山',
      tag: '初入仙门',
      difficulty: 1,
      stars: '★☆☆',
      desc: '云海松涛，山魈啸于林间。登顶可见蛟影盘云。',
      seed: 202401,
      path: [[80, 109], [80, 96], [70, 86], [70, 74], [82, 64], [82, 52], [72, 42], [72, 30], [80, 20], [80, 12]],
      ponds: [[42, 78, 12, 8], [118, 44, 10, 7]],
      arena: [80, 12, 7],
      palette: {
        grass: ['#5b8f5a', '#62965e', '#6b9d63', '#558a56'],
        grassAlt: '#7aa86b',
        path: '#c8ad7f', pathEdge: '#b79a6d',
        water: '#4e93a8', waterDeep: '#356f86', waterEdge: '#8fc9cf',
        stone: '#9aa6a0', stoneDark: '#7f8d87',
        tree: ['#2f6b4a', '#357653', '#3d8059'], trunk: '#6b4a34',
        rock: '#8d9590', flower: ['#f2d06b', '#e7a4b8', '#dbe6ef'],
        fence: '#a3805a', roof: '#8d5a46', wall: '#e4d5b7', lantern: '#ffd98a'
      },
      mobNames: ['山魈', '林魈', '魈王'],
      mobColors: {
        1: { body: '#8b7a5c', dark: '#5c4f3c', glow: '#ffe0a0' },
        2: { body: '#7f8f5a', dark: '#4f5c36', glow: '#c9f08a' },
        3: { body: '#a36c4a', dark: '#6a4230', glow: '#ffbd72' }
      },
      boss: {
        name: '青云蛟', title: '兴风作浪', hp: 520, dmg: 16, speed: 112, r: 46,
        color: '#3f9e8a', dark: '#1e5e55', glow: '#a5f5db'
      },
      zones: [
        { tier: 1, x: 80, y: 100, r: 13, count: 6 },
        { tier: 1, x: 66, y: 80, r: 12, count: 5 },
        { tier: 2, x: 78, y: 60, r: 12, count: 6 },
        { tier: 2, x: 70, y: 40, r: 11, count: 5 },
        { tier: 3, x: 82, y: 28, r: 10, count: 4 }
      ],
      items: [[75, 104], [86, 92], [68, 76], [74, 58], [86, 46], [70, 34], [80, 26],
              [80, 100, 'stone'], [72, 80, 'stone'], [80, 70, 'stone'], [76, 48, 'stone'], [80, 18, 'stone']]
    },
    {
      id: 'youming',
      name: '幽冥谷',
      tag: '阴气森森',
      difficulty: 2,
      stars: '★★☆',
      desc: '磷火幽幽，怨魂徘徊。谷底镇压着一位战败的鬼将。',
      seed: 202402,
      path: [[80, 109], [78, 96], [90, 86], [90, 72], [76, 62], [76, 50], [88, 40], [88, 28], [80, 18], [80, 12]],
      ponds: [[48, 70, 11, 9], [112, 52, 12, 8]],
      arena: [80, 12, 7],
      palette: {
        grass: ['#4b5566', '#515d6f', '#586478', '#465062'],
        grassAlt: '#68738a',
        path: '#8c8593', pathEdge: '#736d7c',
        water: '#4a5b84', waterDeep: '#333f66', waterEdge: '#8b9fd0',
        stone: '#83899c', stoneDark: '#6a7186',
        tree: ['#38435c', '#3f4b66', '#46536f'], trunk: '#4b4050',
        rock: '#72798d', flower: ['#c5b3ee', '#9fd8d0', '#e5d7f2'],
        fence: '#6a6070', roof: '#5c4a68', wall: '#c9c3d6', lantern: '#b7a6ff'
      },
      mobNames: ['游魂', '怨灵', '尸魇'],
      mobColors: {
        1: { body: '#7f86ad', dark: '#4a5074', glow: '#cdd6ff' },
        2: { body: '#927fb4', dark: '#584972', glow: '#d9c2ff' },
        3: { body: '#a87894', dark: '#6b4560', glow: '#ffc2e0' }
      },
      boss: {
        name: '幽冥鬼将', title: '黄泉守门', hp: 660, dmg: 21, speed: 120, r: 48,
        color: '#8069bd', dark: '#46365f', glow: '#d7c3ff'
      },
      zones: [
        { tier: 1, x: 80, y: 100, r: 13, count: 7 },
        { tier: 1, x: 90, y: 80, r: 12, count: 6 },
        { tier: 2, x: 80, y: 60, r: 12, count: 7 },
        { tier: 2, x: 88, y: 40, r: 11, count: 6 },
        { tier: 3, x: 80, y: 26, r: 10, count: 5 }
      ],
      items: [[76, 104], [88, 90], [88, 74], [74, 56], [88, 44], [76, 30], [80, 22],
              [80, 100, 'stone'], [86, 80, 'stone'], [84, 66, 'stone'], [80, 54, 'stone'], [84, 34, 'stone']]
    },
    {
      id: 'chiyan',
      name: '赤炎峰',
      tag: '烈焰焚天',
      difficulty: 3,
      stars: '★★★',
      desc: '岩浆横流，炎妖巢穴。峰顶魔君执掌焚世之火。',
      seed: 202403,
      path: [[80, 109], [84, 96], [72, 86], [72, 72], [86, 62], [86, 48], [74, 38], [74, 26], [80, 18], [80, 12]],
      ponds: [[44, 62, 10, 8], [116, 74, 11, 8]],
      arena: [80, 12, 7],
      palette: {
        grass: ['#6d5648', '#755c4c', '#7d6352', '#665042'],
        grassAlt: '#8a6e58',
        path: '#b08a63', pathEdge: '#967454',
        water: '#d06a3a', waterDeep: '#a94928', waterEdge: '#ffb26b',
        stone: '#8e7b6f', stoneDark: '#6f5d53',
        tree: ['#6d4134', '#7a4a38', '#87523c'], trunk: '#4b342c',
        rock: '#8a7468', flower: ['#ffb26b', '#ff8a6b', '#f5d3a0'],
        fence: '#8a6a52', roof: '#a05238', wall: '#ddc9ac', lantern: '#ffb26b'
      },
      mobNames: ['火蜥', '炎妖', '熔骸'],
      mobColors: {
        1: { body: '#b46b4a', dark: '#6f3f2d', glow: '#ffc07a' },
        2: { body: '#c87945', dark: '#7d4529', glow: '#ffd08a' },
        3: { body: '#d68a52', dark: '#8a4c2b', glow: '#ffe0a0' }
      },
      boss: {
        name: '赤炎魔君', title: '焚世之主', hp: 820, dmg: 26, speed: 126, r: 50,
        color: '#cb5634', dark: '#7d2f22', glow: '#ffbb72'
      },
      zones: [
        { tier: 1, x: 80, y: 100, r: 13, count: 7 },
        { tier: 1, x: 72, y: 80, r: 12, count: 6 },
        { tier: 2, x: 84, y: 62, r: 12, count: 7 },
        { tier: 2, x: 74, y: 40, r: 11, count: 6 },
        { tier: 3, x: 80, y: 26, r: 10, count: 6 }
      ],
      items: [[78, 104], [72, 88], [86, 72], [84, 54], [74, 40], [80, 28], [82, 20],
              [82, 100, 'stone'], [76, 80, 'stone'], [80, 66, 'stone'], [80, 44, 'stone'], [78, 32, 'stone']]
    },
    {
      id: 'aixin',
      name: '爱心世界',
      tag: '情定三生',
      difficulty: 2,
      stars: '★★☆',
      desc: '桃花漫天，情丝绕指。此界攻守皆化作漫天爱心，出招即为「爱心发射」。',
      seed: 202404,
      mode: 'heart',
      path: [[80, 109], [78, 96], [88, 86], [88, 72], [74, 62], [74, 50], [86, 40], [86, 28], [80, 18], [80, 12]],
      ponds: [[46, 74, 11, 8], [114, 58, 10, 7]],
      arena: [80, 12, 7],
      palette: {
        grass: ['#e79bb2', '#eda9bd', '#f2b6c6', '#e08fa9'],
        grassAlt: '#f7c9d4',
        path: '#f7d9c4', pathEdge: '#e6bca6',
        water: '#b56fa8', waterDeep: '#8e4f8c', waterEdge: '#f2b8dc',
        stone: '#d9a7b8', stoneDark: '#b98499',
        tree: ['#d46f97', '#dd82a5', '#e794b3'], trunk: '#7a4a5c',
        rock: '#c79aac', flower: ['#ff7aa8', '#ffd1e0', '#fff0f4'],
        fence: '#b98294', roof: '#d2688e', wall: '#ffe3e8', lantern: '#ff9fc0'
      },
      mobNames: ['桃妖', '心魔', '情魅'],
      mobColors: {
        1: { body: '#f098b4', dark: '#b96082', glow: '#ffd3e2' },
        2: { body: '#e878a8', dark: '#a64570', glow: '#ffc0dc' },
        3: { body: '#d9659a', dark: '#93385f', glow: '#ffadd4' }
      },
      boss: {
        name: '爱心龙姬', title: '情牵三界', hp: 600, dmg: 18, speed: 116, r: 48,
        color: '#e86f9e', dark: '#a63f6c', glow: '#ffd0e4'
      },
      zones: [
        { tier: 1, x: 80, y: 100, r: 13, count: 6 },
        { tier: 1, x: 72, y: 80, r: 12, count: 6 },
        { tier: 2, x: 86, y: 60, r: 12, count: 6 },
        { tier: 2, x: 74, y: 40, r: 11, count: 5 },
        { tier: 3, x: 80, y: 26, r: 10, count: 5 }
      ],
      items: [[76, 104], [88, 90], [72, 74], [84, 56], [74, 42], [88, 30], [80, 22],
              [80, 100, 'stone'], [84, 80, 'stone'], [80, 66, 'stone'], [80, 44, 'stone'], [84, 34, 'stone']]
    },
    {
      id: 'leixiao',
      name: '雷霄殿',
      tag: '天罚降世',
      difficulty: 4,
      stars: '★★★★',
      desc: '雷池翻涌，天罚之殿悬于云上。殿主执掌九霄雷劫，犯天威者皆化为齑粉。',
      seed: 202405,
      path: [[80, 109], [82, 96], [70, 86], [70, 72], [84, 62], [84, 50], [72, 40], [72, 28], [80, 18], [80, 12]],
      ponds: [[44, 68, 11, 9], [116, 82, 10, 8]],
      arena: [80, 12, 7],
      palette: {
        grass: ['#4a4a72', '#51517e', '#5a5a89', '#434369'],
        grassAlt: '#6b6b9c',
        path: '#9a94b5', pathEdge: '#827ba1',
        water: '#6a5ea8', waterDeep: '#473d7d', waterEdge: '#b9a6ee',
        stone: '#8a89a8', stoneDark: '#6a6988',
        tree: ['#4a4b80', '#55568f', '#60619d'], trunk: '#46415f',
        rock: '#7b7a99', flower: ['#c9b6ff', '#a8d8ff', '#e8dfff'],
        fence: '#6a6587', roof: '#5b4f86', wall: '#d5d0e8', lantern: '#c2a8ff'
      },
      mobNames: ['雷妖', '电魅', '劫灵'],
      mobColors: {
        1: { body: '#8b86c4', dark: '#55518a', glow: '#d9ccff' },
        2: { body: '#9a8fd8', dark: '#61598f', glow: '#e2d4ff' },
        3: { body: '#b09ae0', dark: '#6d5699', glow: '#f0d8ff' }
      },
      boss: {
        name: '九霄雷君', title: '天罚执掌', hp: 1000, dmg: 30, speed: 130, r: 52,
        color: '#8f7ad6', dark: '#4b3a78', glow: '#dfceff'
      },
      zones: [
        { tier: 1, x: 80, y: 100, r: 13, count: 7 },
        { tier: 1, x: 70, y: 80, r: 12, count: 7 },
        { tier: 2, x: 84, y: 60, r: 12, count: 7 },
        { tier: 2, x: 72, y: 40, r: 11, count: 7 },
        { tier: 3, x: 80, y: 26, r: 10, count: 6 }
      ],
      items: [[78, 104], [70, 88], [84, 72], [84, 54], [72, 40], [80, 28], [80, 20],
              [82, 100, 'stone'], [72, 80, 'stone'], [80, 66, 'stone'], [78, 44, 'stone'], [80, 18, 'stone']]
    },
    {
      id: 'xueyue',
      name: '血月魔渊',
      tag: '血月当空',
      difficulty: 5,
      stars: '★★★★★',
      desc: '血月映照魔渊，怨煞凝成不朽魔躯。渊底魔祖苏醒，生灵尽为其血食。',
      seed: 202406,
      path: [[80, 109], [76, 96], [88, 86], [88, 72], [74, 62], [74, 50], [86, 40], [86, 28], [80, 18], [80, 12]],
      ponds: [[48, 58, 10, 8], [112, 70, 11, 9]],
      arena: [80, 12, 7],
      palette: {
        grass: ['#5a3038', '#63353d', '#6c3c43', '#522a32'],
        grassAlt: '#7d4a50',
        path: '#8f6a63', pathEdge: '#75534e',
        water: '#9c3a46', waterDeep: '#6f2530', waterEdge: '#e08a8f',
        stone: '#8c6e6e', stoneDark: '#6a5050',
        tree: ['#6b2f3c', '#793845', '#87414d'], trunk: '#4b2a2c',
        rock: '#7d6161', flower: ['#ff8a8a', '#ffc0b0', '#e8b0c0'],
        fence: '#6e4d4d', roof: '#8c3d46', wall: '#e0c4b8', lantern: '#ff9a8a'
      },
      mobNames: ['血煞', '魔瞳', '渊魔'],
      mobColors: {
        1: { body: '#b0616b', dark: '#6e3540', glow: '#ffb3b8' },
        2: { body: '#c16a70', dark: '#7a3a44', glow: '#ffc2c0' },
        3: { body: '#d07874', dark: '#8a4042', glow: '#ffd0c0' }
      },
      boss: {
        name: '血月魔祖', title: '渊底苏醒', hp: 1300, dmg: 34, speed: 138, r: 54,
        color: '#c04a56', dark: '#70242e', glow: '#ffb0b8'
      },
      zones: [
        { tier: 1, x: 80, y: 100, r: 13, count: 8 },
        { tier: 1, x: 88, y: 80, r: 12, count: 7 },
        { tier: 2, x: 74, y: 60, r: 12, count: 8 },
        { tier: 2, x: 86, y: 40, r: 11, count: 7 },
        { tier: 3, x: 80, y: 26, r: 10, count: 7 }
      ],
      items: [[76, 104], [88, 88], [74, 72], [86, 54], [74, 40], [86, 28], [80, 20],
              [82, 100, 'stone'], [88, 80, 'stone'], [80, 66, 'stone'], [82, 44, 'stone'], [80, 18, 'stone']]
    }
  ];

})(window.Xian = window.Xian || {});
