/* 俯视大地图：确定性地块生成、分层绘制、障碍碰撞、BOSS 区域 */
(function (X) {
  'use strict';

  var T = X.TILE, GW = 160, GH = 120;
  var T_GRASS = 0, T_PATH = 1, T_WATER = 2, T_STONE = 3;
  var CHUNK_TILES = 16, CHUNK_PX = CHUNK_TILES * T; /* 地面静态层分块缓存，避免逐帧重绘上千格子 */

  function hash2(x, y, seed) {
    var h = Math.imul(x + 1013, 374761393) + Math.imul(y + 2267, 668265263) + Math.imul(seed, 1442695041);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  function GameMap(cfg) {
    var self = this;
    this.cfg = cfg;
    this.tiles = new Uint8Array(GW * GH);
    this.decos = [];
    this.obstacles = [];
    this.enemies = [];
    this.items = [];
    this.boss = null;
    this.bossSpawned = false;
    this.bossDefeated = false;
    this.bossZoneReached = false;
    this.t = 0;
    this.kills = 0;
    this.chunks = {}; /* key "cx,cy" -> canvas，静态地面缓存 */

    this.rng = X.seeded(cfg.seed);
    this.generateTiles();
    this.generateDecos();
    this.spawnEnemies();
    cfg.items.forEach(function (it, i) {
      var fixed = it[2];
      var type = fixed || ['stone', 'water', 'herb', 'shield', 'qi', 'blade', 'frost', 'thunder'][i % 8];
      self.items.push(new X.Item(it[0] * T + T / 2, it[1] * T + T / 2, type));
    });
    /* 沿路径与野外补充随机道具：仙水 / 护盾 / 聚气 / 丹药 / 灵石 / 剑刃 / 冰霜 / 引雷 */
    var extras = [['water', 14], ['shield', 9], ['qi', 9], ['herb', 12], ['stone', 12],
                  ['blade', 8], ['frost', 8], ['thunder', 6]];
    extras.forEach(function (pair) {
      for (var k = 0; k < pair[1]; k++) {
        var tx, ty, tries = 0;
        do {
          tx = 3 + Math.floor(self.rng() * (GW - 6));
          ty = 3 + Math.floor(self.rng() * (GH - 6));
          tries++;
        } while (tries < 20 && (self.tileAt(tx, ty) === T_WATER || self.blocked(tx * T, ty * T, 12)));
        self.items.push(new X.Item(tx * T + T / 2, ty * T + T / 2, pair[0]));
      }
    });
  }

  GameMap.prototype.idx = function (tx, ty) { return ty * GW + tx; };

  GameMap.prototype.generateTiles = function () {
    var self = this;
    var cfg = this.cfg;
    var path = cfg.path;

    function paint(x, y, r, type) {
      for (var dy = -r; dy <= r; dy++) {
        for (var dx = -r; dx <= r; dx++) {
          if (dx * dx + dy * dy > r * r + 1) continue;
          var tx = x + dx, ty = y + dy;
          if (tx < 1 || ty < 1 || tx >= GW - 1 || ty >= GH - 1) continue;
          self.tiles[self.idx(tx, ty)] = type;
        }
      }
    }

    for (var i = 0; i < path.length - 1; i++) {
      var a = path[i], b = path[i + 1];
      var steps = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])) * 3;
      for (var s = 0; s <= steps; s++) {
        var t = s / steps;
        paint(Math.round(X.lerp(a[0], b[0], t)), Math.round(X.lerp(a[1], b[1], t)), 2, T_PATH);
      }
    }

    cfg.ponds.forEach(function (p) {
      for (var dy = -p[3]; dy <= p[3]; dy++) {
        for (var dx = -p[2]; dx <= p[2]; dx++) {
          if ((dx * dx) / (p[2] * p[2]) + (dy * dy) / (p[3] * p[3]) > 1) continue;
          var tx = p[0] + dx, ty = p[1] + dy;
          if (tx < 1 || ty < 1 || tx >= GW - 1 || ty >= GH - 1) continue;
          self.tiles[self.idx(tx, ty)] = T_WATER;
        }
      }
    });

    var ar = cfg.arena;
    for (var dy = -ar[2]; dy <= ar[2]; dy++) {
      for (var dx = -ar[2]; dx <= ar[2]; dx++) {
        if (dx * dx + dy * dy > ar[2] * ar[2]) continue;
        var tx = ar[0] + dx, ty = ar[1] + dy;
        if (tx < 1 || ty < 1 || tx >= GW - 1 || ty >= GH - 1) continue;
        self.tiles[self.idx(tx, ty)] = T_STONE;
      }
    }
    /* 保证出生点与竞技场入口连通 */
    paint(X.START.x / T, X.START.y / T, 3, T_PATH);
    paint(cfg.arena[0], cfg.arena[1] + cfg.arena[2], 3, T_PATH);
  };

  GameMap.prototype.tileAt = function (tx, ty) {
    if (tx < 0 || ty < 0 || tx >= GW || ty >= GH) return T_WATER;
    return this.tiles[this.idx(tx, ty)];
  };

  GameMap.prototype.tileAtWorld = function (x, y) {
    return this.tileAt(Math.floor(x / T), Math.floor(y / T));
  };

  GameMap.prototype.addObstacle = function (o) { this.obstacles.push(o); };

  GameMap.prototype.generateDecos = function () {
    var self = this;
    var rng = this.rng;
    var palette = this.cfg.palette;
    var cnt = { tree: 0, rock: 0, flower: 0, tuft: 0 };

    function free(tx, ty, margin) {
      if (tx < 2 || ty < 2 || tx > GW - 3 || ty > GH - 3) return false;
      if (self.tileAt(tx, ty) !== T_GRASS) return false;
      var d = X.dist(tx * T, ty * T, X.START.x, X.START.y);
      if (d < 5 * T) return false;
      d = X.dist(tx * T, ty * T, X.BOSS_ZONE.x, X.BOSS_ZONE.y);
      if (d < 9 * T) return false;
      for (var i = 0; i < self.obstacles.length; i++) {
        var o = self.obstacles[i];
        if (o.rect) {
          if (Math.abs(tx * T - (o.x + o.w / 2)) < o.w / 2 + margin &&
              Math.abs(ty * T - (o.y + o.h / 2)) < o.h / 2 + margin) return false;
        } else if (X.dist(tx * T, ty * T, o.x, o.y) < o.r + margin) return false;
      }
      return true;
    }

    /* 出生点旁小屋 */
    var house = { type: 'house', x: 74 * T, y: 105 * T, w: 5 * T, h: 4 * T };
    house.sortY = house.y + house.h;
    house.draw = drawHouse;
    this.decos.push(house);
    this.addObstacle({ rect: true, x: house.x + 8, y: house.y + 8, w: house.w - 16, h: house.h - 12 });
    /* 妖渊石碑阵 */
    [[-7, -7], [7, -7], [-7, 7], [7, 7]].forEach(function (p) {
      var px = X.BOSS_ZONE.x + p[0] * T, py = X.BOSS_ZONE.y + p[1] * T;
      if (self.tileAtWorld(px, py) === T_GRASS) self.tiles[self.idx(Math.floor(px / T), Math.floor(py / T))] = T_STONE;
      var d = { type: 'pillar', x: px, y: py, sortY: py + 10 };
      d.draw = drawPillar;
      self.decos.push(d);
      self.addObstacle({ x: px, y: py, r: 15 });
    });

    for (var i = 0; i < 1400; i++) {
      var tx = 2 + Math.floor(rng() * (GW - 4));
      var ty = 2 + Math.floor(rng() * (GH - 4));
      if (!free(tx, ty, 30)) continue;
      var x = tx * T + rng() * 14, y = ty * T + rng() * 14;
      var type, radius;
      if (cnt.tree < 380 && rng() < 0.3) { type = 'tree'; radius = 13; cnt.tree++; }
      else if (cnt.rock < 130 && rng() < 0.22) { type = 'rock'; radius = 13; cnt.rock++; }
      else if (cnt.flower < 240 && rng() < 0.4) { type = 'flower'; radius = 0; cnt.flower++; }
      else if (cnt.tuft < 300) { type = 'tuft'; radius = 0; cnt.tuft++; }
      else continue;
      var d = { type: type, x: x, y: y, sortY: y + (type === 'tree' ? 26 : 8), seed: rng() * 100,
                colorIndex: Math.floor(rng() * 3), flowerIndex: Math.floor(rng() * 3) };
      d.draw = type === 'tree' ? drawTree : type === 'rock' ? drawRock : type === 'flower' ? drawFlower : drawTuft;
      this.decos.push(d);
      if (radius) this.addObstacle({ x: x, y: y, r: radius });
      if (this.decos.length > 1050) break;
    }
    /* 沿路灯笼 */
    this.cfg.path.forEach(function (p, i) {
      if (i % 2 !== 0) return;
      var lx = p[0] * T + 26, ly = p[1] * T + 6;
      var d = { type: 'lantern', x: lx, y: ly, sortY: ly + 10 };
      d.draw = drawLantern;
      self.decos.push(d);
    });
    this.decos.sort(function (a, b) { return a.sortY - b.sortY; });
  };

  GameMap.prototype.spawnEnemies = function () {
    var self = this;
    this.cfg.zones.forEach(function (z) {
      for (var i = 0; i < z.count; i++) {
        var a = self.rng() * Math.PI * 2, r = Math.sqrt(self.rng()) * z.r * T;
        var x = z.x * T + Math.cos(a) * r, y = z.y * T + Math.sin(a) * r;
        x = X.clamp(x, T, X.WORLD_W - T);
        y = X.clamp(y, T, X.WORLD_H - T);
        if (self.blocked(x, y, 16)) { x = z.x * T; y = z.y * T; }
        self.enemies.push(new X.Enemy(self.cfg, x, y, z.tier));
      }
    });
  };

  GameMap.prototype.blocked = function (x, y, r) {
    if (x - r < 4 || y - r < 4 || x + r > X.WORLD_W - 4 || y + r > X.WORLD_H - 4) return true;
    var pts = [[x - r, y - r], [x + r, y - r], [x - r, y + r], [x + r, y + r]];
    for (var i = 0; i < 4; i++) {
      if (this.tileAtWorld(pts[i][0], pts[i][1]) === T_WATER) return true;
    }
    for (var j = 0; j < this.obstacles.length; j++) {
      var o = this.obstacles[j];
      if (o.rect) {
        if (x + r > o.x && x - r < o.x + o.w && y + r > o.y && y - r < o.y + o.h) return true;
      } else if (X.dist(x, y, o.x, o.y) < r + o.r) return true;
    }
    return false;
  };

  GameMap.prototype.move = function (ent, dx, dy) {
    if (dx && !this.blocked(ent.x + dx, ent.y, ent.r)) ent.x += dx;
    if (dy && !this.blocked(ent.x, ent.y + dy, ent.r)) ent.y += dy;
  };

  GameMap.prototype.update = function (dt, player, onBoss, onWin) {
    this.t += dt;
    var i;
    for (i = 0; i < this.items.length; i++) this.items[i].update(dt, player, this);
    for (i = this.enemies.length - 1; i >= 0; i--) {
      var e = this.enemies[i];
      if (!e.dead && X.dist(e.x, e.y, player.x, player.y) < 760) e.update(dt, player, this);
      if (e.dead) {
        this.kills++;
        if (this.rng() < 0.38) {
          var roll = this.rng();
          var drop = roll < 0.58 ? 'herb' : roll < 0.84 ? 'stone' : roll < 0.94 ? 'frost' : 'blade';
          this.items.push(new X.Item(e.x, e.y, drop));
        }
        this.enemies.splice(i, 1);
      }
    }
    if (!this.bossZoneReached && X.dist(player.x, player.y, X.BOSS_ZONE.x, X.BOSS_ZONE.y) < X.BOSS_ZONE.r) {
      this.bossZoneReached = true;
      if (!this.bossSpawned) {
        this.bossSpawned = true;
        this.boss = new X.Enemy(this.cfg, X.BOSS_ZONE.x, X.BOSS_ZONE.y - T, 0);
        this.enemies.push(this.boss);
        X.Effects.quake(16);
        if (onBoss) onBoss(this.boss);
      }
    }
    if (this.boss && !this.bossDefeated && this.boss.dead) {
      this.bossDefeated = true;
      if (onWin) onWin();
    }
  };

  function hexA(hex, a) {
    var n = parseInt(hex.slice(1), 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  }

  /* 静态地面分块：首访绘制一次，之后直接贴图，避免每帧上千次渐变/椭圆光栅化 */
  GameMap.prototype.buildChunk = function (cx, cy) {
    var key = cx + ',' + cy;
    if (this.chunks[key]) return this.chunks[key];
    var cv = document.createElement('canvas');
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = CHUNK_PX * dpr; cv.height = CHUNK_PX * dpr;
    var g = cv.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    var pal = this.cfg.palette, seed = this.cfg.seed;
    var tx0 = cx * CHUNK_TILES, ty0 = cy * CHUNK_TILES;
    g.fillStyle = pal.grass[2];
    g.fillRect(0, 0, CHUNK_PX, CHUNK_PX);
    for (var ty = ty0; ty < ty0 + CHUNK_TILES; ty++) {
      if (ty < 0 || ty >= GH) continue;
      for (var tx = tx0; tx < tx0 + CHUNK_TILES; tx++) {
        if (tx < 0 || tx >= GW) continue;
        var h = hash2(tx, ty, seed), h2 = hash2(tx + 777, ty - 331, seed);
        var type = this.tiles[this.idx(tx, ty)];
        var px = (tx - tx0) * T, py = (ty - ty0) * T;
        if (type === T_WATER) {
          var wg = g.createLinearGradient(px, py, px, py + T);
          wg.addColorStop(0, pal.water); wg.addColorStop(1, pal.waterDeep);
          g.fillStyle = wg; g.fillRect(px, py, T, T);
        } else if (type === T_PATH) {
          g.fillStyle = pal.path;
          g.fillRect(px, py, T, T);
          g.fillStyle = hexA(h > 0.4 ? pal.pathEdge : '#e0c79c', 0.22);
          g.beginPath(); g.ellipse(px + h * 30, py + h2 * 28, 20, 13, 0, 0, Math.PI * 2); g.fill();
          if (h > 0.55) {
            g.fillStyle = 'rgba(90,70,45,.28)';
            g.beginPath(); g.ellipse(px + 8 + h2 * 8, py + 12, 2.4, 1.6, h2 * 3, 0, Math.PI * 2); g.fill();
          }
          if (h2 > 0.7) {
            g.strokeStyle = 'rgba(110,88,58,.32)'; g.lineWidth = 1;
            g.beginPath();
            g.moveTo(px + 4, py + 20); g.quadraticCurveTo(px + 16, py + 23, px + 28, py + 19);
            g.stroke();
          }
        } else if (type === T_STONE) {
          var sg = g.createLinearGradient(px, py, px + T, py + T);
          sg.addColorStop(0, h > 0.5 ? pal.stone : pal.stoneDark);
          sg.addColorStop(1, pal.stoneDark);
          g.fillStyle = sg; g.fillRect(px, py, T, T);
          g.strokeStyle = 'rgba(30,40,38,.28)'; g.lineWidth = 1;
          g.strokeRect(px + 0.5, py + 0.5, T - 1, T - 1);
          if (h2 > 0.62) {
            g.strokeStyle = 'rgba(40,50,48,.3)';
            g.beginPath();
            g.moveTo(px + 6, py + 4); g.lineTo(px + 13, py + 14); g.lineTo(px + 10, py + 26);
            g.stroke();
          }
          g.fillStyle = 'rgba(255,255,255,.06)';
          g.fillRect(px + 2, py + 2, T - 4, 3);
        } else {
          var ci = Math.floor(h * pal.grass.length);
          g.fillStyle = hexA(pal.grass[ci], 0.5);
          g.beginPath();
          g.ellipse(px + 16 + (h - 0.5) * 10, py + 16 + (h2 - 0.5) * 10, 20, 17, h2 * 3, 0, Math.PI * 2);
          g.fill();
          g.fillStyle = hexA(pal.grassAlt, 0.16);
          g.beginPath(); g.ellipse(px + h2 * 32, py + h * 32, 13, 9, h2 * 3, 0, Math.PI * 2); g.fill();
          g.strokeStyle = hexA(pal.grassAlt, 0.5); g.lineWidth = 1;
          var gx = px + 5 + h * 20, gy = py + 20 + h2 * 8;
          g.beginPath();
          g.moveTo(gx, gy); g.lineTo(gx - 2, gy - 6);
          g.moveTo(gx + 4, gy + 1); g.lineTo(gx + 5, gy - 5);
          g.moveTo(gx + 9, gy); g.lineTo(gx + 11, gy - 4);
          g.stroke();
          if (h2 > 0.8) {
            g.fillStyle = 'rgba(255,244,200,.5)';
            g.beginPath(); g.arc(px + 24, py + 8, 1.6, 0, Math.PI * 2); g.fill();
          }
        }
      }
    }
    this.chunks[key] = cv;
    return cv;
  };

  GameMap.prototype.drawGround = function (ctx, cam) {
    var pal = this.cfg.palette;
    ctx.save();
    ctx.fillStyle = pal.grass[2];
    ctx.fillRect(0, 0, X.VIEW_W, X.VIEW_H);

    /* 静态层：按可见分块贴图 */
    var cx0 = Math.max(0, Math.floor(cam.x / CHUNK_PX));
    var cy0 = Math.max(0, Math.floor(cam.y / CHUNK_PX));
    var cx1 = Math.floor((cam.x + X.VIEW_W) / CHUNK_PX);
    var cy1 = Math.floor((cam.y + X.VIEW_H) / CHUNK_PX);
    for (var cy = cy0; cy <= cy1; cy++) {
      for (var cx = cx0; cx <= cx1; cx++) {
        ctx.drawImage(this.buildChunk(cx, cy), cx * CHUNK_PX - cam.x, cy * CHUNK_PX - cam.y, CHUNK_PX, CHUNK_PX);
      }
    }

    /* 动态水波纹：仅可见水域，逐帧绘制 */
    var x0 = Math.max(0, Math.floor(cam.x / T) - 1);
    var y0 = Math.max(0, Math.floor(cam.y / T) - 1);
    var x1 = Math.min(GW - 1, Math.ceil((cam.x + X.VIEW_W) / T) + 1);
    var y1 = Math.min(GH - 1, Math.ceil((cam.y + X.VIEW_H) / T) + 1);
    ctx.strokeStyle = pal.waterEdge; ctx.lineWidth = 1.2;
    for (var ty = y0; ty <= y1; ty++) {
      for (var tx = x0; tx <= x1; tx++) {
        if (this.tiles[this.idx(tx, ty)] !== T_WATER) continue;
        var px = tx * T - cam.x, py = ty * T - cam.y;
        ctx.globalAlpha = 0.22 + Math.sin(this.t * 2 + tx * 0.8 + ty * 0.6) * 0.1;
        var wy = py + 9 + Math.sin(this.t * 2 + ty) * 3;
        ctx.beginPath();
        ctx.moveTo(px + 3, wy); ctx.quadraticCurveTo(px + 10, wy - 2, px + 18, wy);
        ctx.moveTo(px + 13, wy + 9); ctx.quadraticCurveTo(px + 20, wy + 7, px + 27, wy + 9);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    ctx.restore();
    this.drawArena(ctx, cam);
  };

  GameMap.prototype.drawArena = function (ctx, cam) {
    var cx = X.BOSS_ZONE.x - cam.x, cy = X.BOSS_ZONE.y - cam.y;
    var r = X.BOSS_ZONE.r + 36;
    if (cx < -r || cy < -r || cx > X.VIEW_W + r || cy > X.VIEW_H + r) return;
    var col = this.cfg.boss.glow;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(this.t * 0.16);
    ctx.strokeStyle = col;
    ctx.globalAlpha = 0.22 + Math.sin(this.t * 1.6) * 0.08;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(0, 0, r - 16, 0, Math.PI * 2); ctx.stroke();
    for (var i = 0; i < 8; i++) {
      var a = i * Math.PI / 4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * (r - 22), Math.sin(a) * (r - 22));
      ctx.lineTo(Math.cos(a) * (r - 8), Math.sin(a) * (r - 8));
      ctx.stroke();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  };

  GameMap.prototype.collectDrawables = function (out, cam) {
    for (var i = 0; i < this.decos.length; i++) {
      var d = this.decos[i];
      if (d.x < cam.x - 90 || d.x > cam.x + X.VIEW_W + 90 ||
          d.y < cam.y - 110 || d.y > cam.y + X.VIEW_H + 110) continue;
      out.push(d);
    }
  };

  GameMap.prototype.drawMinimap = function (ctx, x, y, w, h, player) {
    var sx = w / X.WORLD_W, sy = h / X.WORLD_H;
    ctx.save();
    ctx.fillStyle = 'rgba(6,16,18,.82)';
    X.roundRect(ctx, x - 5, y - 5, w + 10, h + 10, 6); ctx.fill();
    ctx.strokeStyle = 'rgba(127,227,196,.35)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = this.cfg.palette.grass[1];
    ctx.fillRect(x, y, w, h);
    var self = this;
    this.cfg.path.forEach(function (p, i) {
      if (i === 0) return;
      var prev = self.cfg.path[i - 1];
      ctx.strokeStyle = self.cfg.palette.path;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x + prev[0] * T * sx, y + prev[1] * T * sy);
      ctx.lineTo(x + p[0] * T * sx, y + p[1] * T * sy);
      ctx.stroke();
    });
    this.cfg.ponds.forEach(function (p) {
      ctx.fillStyle = self.cfg.palette.water;
      ctx.beginPath();
      ctx.ellipse(x + p[0] * T * sx, y + p[1] * T * sy, p[2] * T * sx, p[3] * T * sy, 0, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.fillStyle = this.cfg.boss.glow;
    ctx.beginPath();
    ctx.arc(x + X.BOSS_ZONE.x * sx, y + X.BOSS_ZONE.y * sy, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,150,120,.85)';
    for (var i = 0; i < this.enemies.length; i++) {
      var e = this.enemies[i];
      if (e.dead) continue;
      ctx.fillRect(x + e.x * sx - 1, y + e.y * sy - 1, 2, 2);
    }
    ctx.fillStyle = '#eafff5';
    ctx.beginPath();
    ctx.arc(x + player.x * sx, y + player.y * sy, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  /* ---- 装饰绘制：Canvas 多层精绘 ---- */
  function drawTree(ctx, d, cam, map) {
    var x = d.x - cam.x, y = d.y - cam.y;
    var pal = map.cfg.palette;
    /* 投影 */
    var sh = ctx.createRadialGradient(x + 4, y + 8, 2, x + 4, y + 8, 26);
    sh.addColorStop(0, 'rgba(0,0,0,.3)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sh;
    ctx.beginPath(); ctx.ellipse(x + 4, y + 8, 24, 9, 0, 0, Math.PI * 2); ctx.fill();
    /* 树干 */
    var tg = ctx.createLinearGradient(x - 5, 0, x + 5, 0);
    tg.addColorStop(0, pal.trunk); tg.addColorStop(0.5, '#8a6448'); tg.addColorStop(1, pal.trunk);
    ctx.fillStyle = tg;
    ctx.fillRect(x - 5, y - 12, 10, 22);
    /* 三层树冠：渐变球簇 */
    var c = pal.tree[d.colorIndex % pal.tree.length];
    var crowns = [[-11, -24, 16], [11, -26, 15], [0, -38, 19]];
    for (var i = 0; i < crowns.length; i++) {
      var cc = crowns[i];
      var cg = ctx.createRadialGradient(x + cc[0] - 4, y + cc[1] - 6, 2, x + cc[0], y + cc[1], cc[2]);
      cg.addColorStop(0, '#7fbf86'); cg.addColorStop(0.5, c); cg.addColorStop(1, '#1f5540');
      ctx.fillStyle = cg;
      ctx.beginPath(); ctx.arc(x + cc[0], y + cc[1], cc[2], 0, Math.PI * 2); ctx.fill();
    }
    /* 高光 + 果实点缀 */
    ctx.fillStyle = 'rgba(220,255,225,.28)';
    ctx.beginPath(); ctx.arc(x - 6, y - 44, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = pal.lantern; ctx.globalAlpha = 0.85;
    ctx.beginPath(); ctx.arc(x + 8, y - 30, 2.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x - 14, y - 22, 2, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  }

  function drawRock(ctx, d, cam, map) {
    var x = d.x - cam.x, y = d.y - cam.y;
    var sh = ctx.createRadialGradient(x + 3, y + 6, 1, x + 3, y + 6, 16);
    sh.addColorStop(0, 'rgba(0,0,0,.28)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sh;
    ctx.beginPath(); ctx.ellipse(x + 3, y + 6, 15, 6, 0, 0, Math.PI * 2); ctx.fill();
    /* 岩石：多边形 + 渐变 + 亮面 */
    var rg = ctx.createLinearGradient(x - 12, y - 12, x + 12, y + 8);
    rg.addColorStop(0, '#b9c0bb'); rg.addColorStop(0.5, map.cfg.palette.rock); rg.addColorStop(1, '#5f6a64');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.moveTo(x - 12, y + 5); ctx.lineTo(x - 8, y - 9); ctx.lineTo(x + 3, y - 13);
    ctx.lineTo(x + 12, y - 4); ctx.lineTo(x + 9, y + 6); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(30,40,36,.4)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.25)';
    ctx.beginPath(); ctx.moveTo(x - 8, y - 9); ctx.lineTo(x + 3, y - 13); ctx.lineTo(x + 1, y - 3); ctx.closePath(); ctx.fill();
    /* 苔藓 */
    ctx.fillStyle = 'rgba(90,140,90,.5)';
    ctx.beginPath(); ctx.ellipse(x - 5, y + 2, 4, 2.5, 0.4, 0, Math.PI * 2); ctx.fill();
  }

  function drawFlower(ctx, d, cam, map) {
    var x = d.x - cam.x, y = d.y - cam.y;
    ctx.strokeStyle = '#4c7c4e'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 7); ctx.stroke();
    ctx.fillStyle = map.cfg.palette.flower[d.flowerIndex % 3];
    for (var i = 0; i < 4; i++) {
      var a = i * Math.PI / 2;
      ctx.beginPath(); ctx.arc(x + Math.cos(a) * 3, y - 8 + Math.sin(a) * 3, 2.4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#f5e6a8';
    ctx.fillRect(x - 1, y - 9, 2, 2);
  }

  function drawTuft(ctx, d, cam, map) {
    var x = d.x - cam.x, y = d.y - cam.y;
    ctx.strokeStyle = map.cfg.palette.grassAlt;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x - 3, y); ctx.lineTo(x - 4, y - 5);
    ctx.moveTo(x, y + 1); ctx.lineTo(x + 1, y - 6);
    ctx.moveTo(x + 3, y); ctx.lineTo(x + 5, y - 4);
    ctx.stroke();
  }

  function drawLantern(ctx, d, cam, map) {
    var x = d.x - cam.x, y = d.y - cam.y;
    ctx.fillStyle = '#5b4638'; ctx.fillRect(x - 2, y - 8, 4, 18);
    ctx.fillStyle = '#3a2f2a'; ctx.fillRect(x - 7, y - 14, 14, 7);
    ctx.fillStyle = map.cfg.palette.lantern;
    ctx.shadowColor = map.cfg.palette.lantern; ctx.shadowBlur = 12;
    ctx.fillRect(x - 4, y - 12, 8, 5);
    ctx.shadowBlur = 0;
  }

  function drawHouse(ctx, d, cam, map) {
    var x = d.x - cam.x, y = d.y - cam.y, pal = map.cfg.palette;
    /* 投影 */
    ctx.fillStyle = 'rgba(0,0,0,.28)';
    ctx.fillRect(x + 10, y + d.h - 4, d.w, 12);
    /* 墙体 */
    var wg = ctx.createLinearGradient(x, 0, x + d.w, 0);
    wg.addColorStop(0, '#c9b894'); wg.addColorStop(0.5, pal.wall); wg.addColorStop(1, '#b8a682');
    ctx.fillStyle = wg;
    ctx.fillRect(x, y + 20, d.w, d.h - 20);
    /* 屋顶：渐变 + 瓦楞 */
    var rg = ctx.createLinearGradient(x, y - 14, x, y + 26);
    rg.addColorStop(0, '#a86a50'); rg.addColorStop(0.5, pal.roof); rg.addColorStop(1, '#6d4030');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.moveTo(x - 14, y + 24); ctx.lineTo(x + d.w / 2, y - 14); ctx.lineTo(x + d.w + 14, y + 24);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(40,20,14,.35)'; ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x - 14, y + 24); ctx.lineTo(x + d.w / 2, y - 14); ctx.lineTo(x + d.w + 14, y + 24); ctx.stroke();
    for (var i = 1; i < 6; i++) {
      var t = i / 6;
      ctx.beginPath();
      ctx.moveTo(x + d.w / 2, y - 14 + t * 8);
      ctx.lineTo(x + d.w / 2 + (d.w / 2 + 14) * t, y + 24 - (24 - 8) * (1 - t));
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x + d.w / 2, y - 14 + t * 8);
      ctx.lineTo(x + d.w / 2 - (d.w / 2 + 14) * t, y + 24 - (24 - 8) * (1 - t));
      ctx.stroke();
    }
    /* 屋脊玉饰 */
    ctx.fillStyle = '#e3c07a';
    ctx.beginPath(); ctx.arc(x + d.w / 2, y - 15, 3.5, 0, Math.PI * 2); ctx.fill();
    /* 门 */
    ctx.fillStyle = '#5c4636';
    ctx.fillRect(x + d.w / 2 - 13, y + d.h - 30, 26, 30);
    ctx.strokeStyle = '#3e2f24'; ctx.lineWidth = 1;
    ctx.strokeRect(x + d.w / 2 - 13, y + d.h - 30, 26, 30);
    ctx.fillStyle = pal.lantern; ctx.globalAlpha = 0.7;
    ctx.shadowColor = pal.lantern; ctx.shadowBlur = 10;
    ctx.fillRect(x + 12, y + 30, 14, 12); ctx.fillRect(x + d.w - 26, y + 30, 14, 12);
    ctx.shadowBlur = 0; ctx.globalAlpha = 1;
  }

  function drawPillar(ctx, d, cam, map) {
    var x = d.x - cam.x, y = d.y - cam.y, col = map.cfg.boss.glow, pal = map.cfg.palette;
    ctx.fillStyle = 'rgba(0,0,0,.25)';
    ctx.beginPath(); ctx.ellipse(x + 2, y + 8, 16, 6, 0, 0, Math.PI * 2); ctx.fill();
    /* 碑身：渐变 + 顶盖 */
    var pg = ctx.createLinearGradient(x - 10, 0, x + 10, 0);
    pg.addColorStop(0, pal.stoneDark); pg.addColorStop(0.5, pal.stone); pg.addColorStop(1, pal.stoneDark);
    ctx.fillStyle = pg;
    ctx.fillRect(x - 9, y - 30, 18, 38);
    ctx.fillStyle = '#aeb8b2';
    ctx.fillRect(x - 11, y - 35, 22, 7);
    ctx.fillStyle = pal.stoneDark;
    ctx.fillRect(x - 13, y + 7, 26, 5);
    /* 发光符文 */
    ctx.strokeStyle = col; ctx.lineWidth = 1.6;
    ctx.shadowColor = col; ctx.shadowBlur = 10; ctx.globalAlpha = 0.85;
    ctx.strokeRect(x - 5, y - 24, 10, 14);
    ctx.beginPath(); ctx.moveTo(x - 3, y - 17); ctx.lineTo(x + 3, y - 17);
    ctx.moveTo(x, y - 22); ctx.lineTo(x, y - 12); ctx.stroke();
    ctx.shadowBlur = 0; ctx.globalAlpha = 1;
  }

  /* 装饰统一入口：由 main 按 y 排序后调用 */
  function drawDeco(ctx, d, cam, map) { d.draw(ctx, d, cam, map); }

  GameMap.prototype.drawDeco = function (ctx, d, cam) { drawDeco(ctx, d, cam, this); };

  X.GameMap = GameMap;

})(window.Xian = window.Xian || {});
