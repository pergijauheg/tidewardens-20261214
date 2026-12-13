/* Board geometry: terrain lookup, movement flood-fill with terrain costs,
   range rings, and the tide's effect on footing. */
(function () {
  'use strict';
  var TW = window.TW;

  TW.key = function (x, y) { return x + ',' + y; };
  TW.inBoard = function (x, y) { return x >= 0 && y >= 0 && x < TW.COLS && y < TW.ROWS; };
  TW.dist = function (a, b) { return Math.abs(a.x - b.x) + Math.abs(a.y - b.y); };

  TW.terrainAt = function (G, x, y) {
    if (!TW.inBoard(x, y)) return TW.TERRAIN.R;
    return TW.TERRAIN[G.rows[y].charAt(x)] || TW.TERRAIN['.'];
  };
  TW.tileChar = function (G, x, y) { return TW.inBoard(x, y) ? G.rows[y].charAt(x) : 'R'; };

  TW.unitAt = function (G, x, y) {
    for (var i = 0; i < G.units.length; i++) {
      var u = G.units[i];
      if (u.hp > 0 && u.x === x && u.y === y) return u;
    }
    return null;
  };

  /* Cost for this unit to enter a tile, or 99 when it cannot. */
  TW.enterCost = function (G, unit, x, y) {
    var ch = TW.tileChar(G, x, y);
    var t = TW.TERRAIN[ch];
    if (ch === '=') return unit.swim ? 1 : 99;
    if (t.cost >= 99) return 99;
    var occ = TW.unitAt(G, x, y);
    if (occ && occ !== unit) return occ.side === unit.side ? t.cost : 99; /* may pass allies, not foes */
    return t.cost;
  };

  TW.movePoints = function (G, unit) {
    var mp = unit.move;
    if (unit.status.slow > 0) mp -= 2;
    if (unit.swim && G.tide === 1) mp += 1; /* High tide */
    return Math.max(1, mp);
  };

  /* Dijkstra flood: every tile the unit can end its move on, with the path. */
  TW.reachable = function (G, unit) {
    var budget = TW.movePoints(G, unit);
    var best = {};   /* key -> {x,y,cost,path} */
    var start = { x: unit.x, y: unit.y, cost: 0, path: [{ x: unit.x, y: unit.y }] };
    best[TW.key(unit.x, unit.y)] = start;
    var frontier = [start];
    while (frontier.length) {
      frontier.sort(function (a, b) { return a.cost - b.cost; });
      var cur = frontier.shift();
      if (best[TW.key(cur.x, cur.y)].cost < cur.cost) continue;
      var dirs = [[1,0],[-1,0],[0,1],[0,-1]];
      for (var i = 0; i < 4; i++) {
        var nx = cur.x + dirs[i][0], ny = cur.y + dirs[i][1];
        if (!TW.inBoard(nx, ny)) continue;
        var step = TW.enterCost(G, unit, nx, ny);
        if (step >= 99) continue;
        var cost = cur.cost + step;
        if (cost > budget) continue;
        var k = TW.key(nx, ny);
        if (!best[k] || cost < best[k].cost) {
          var node = { x: nx, y: ny, cost: cost, path: cur.path.concat([{ x: nx, y: ny }]) };
          best[k] = node;
          frontier.push(node);
        }
      }
    }
    /* Cannot end on another unit's tile. */
    Object.keys(best).forEach(function (k) {
      var n = best[k], occ = TW.unitAt(G, n.x, n.y);
      if (occ && occ !== unit) delete best[k];
    });
    return best;
  };

  /* Tiles a unit could strike from where it stands (for the red overlay). */
  TW.rangeTiles = function (unit, range) {
    var out = [];
    for (var x = 0; x < TW.COLS; x++) for (var y = 0; y < TW.ROWS; y++) {
      var d = Math.abs(x - unit.x) + Math.abs(y - unit.y);
      if (d >= range[0] && d <= range[1]) out.push({ x: x, y: y });
    }
    return out;
  };

  TW.inRange = function (from, to, range) {
    var d = TW.dist(from, to);
    return d >= range[0] && d <= range[1];
  };

  /* The tile directly behind `to`, seen from `from` — where a push sends it. */
  TW.pushTile = function (from, to) {
    var dx = Math.sign(to.x - from.x), dy = Math.sign(to.y - from.y);
    if (Math.abs(to.x - from.x) >= Math.abs(to.y - from.y)) dy = 0; else dx = 0;
    return { x: to.x + dx, y: to.y + dy };
  };
})();
