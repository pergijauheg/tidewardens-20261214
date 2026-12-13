/* Foe AI: every foe scores every tile it can reach against every warden it
   could strike from there — expected damage, kills, cover, and how exposed
   the tile leaves it. Snails shield, bosses rally their crew, the rest hunt. */
(function () {
  'use strict';
  var TW = window.TW;

  function alive(G, side) { return G.units.filter(function (u) { return u.hp > 0 && u.side === side; }); }

  function dangerAt(G, foe, x, y) {
    /* How many wardens could hit this tile next activation (rough threat). */
    var threat = 0;
    alive(G, 'warden').forEach(function (w) {
      var d = Math.abs(w.x - x) + Math.abs(w.y - y);
      if (d <= w.move + w.range[1]) threat += w.atk * 0.35;
      if (d <= w.range[1]) threat += 2;
    });
    return threat;
  }

  /* Returns {path, target|null, action:'attack'|'shield'|'rally'|'move'} */
  TW.planFoeTurn = function (G, foe) {
    var reach = TW.reachable(G, foe);
    var wardens = alive(G, 'warden');
    var best = null;

    Object.keys(reach).forEach(function (k) {
      var node = reach[k];
      var ghost = Object.assign({}, foe, { x: node.x, y: node.y });
      var tile = TW.terrainAt(G, node.x, node.y);
      var groundBonus = tile.cover * 0.06 + tile.def * 1.2;
      if (TW.tileChar(G, node.x, node.y) === 'P') groundBonus += 1;
      var danger = dangerAt(G, foe, node.x, node.y) * (foe.hp <= foe.maxHp * 0.35 ? 0.55 : 0.3);

      wardens.forEach(function (w) {
        if (!TW.inRange(ghost, w, foe.range)) return;
        var p = TW.preview(G, ghost, w, null);
        var expected = p.dmg * p.hit / 100;
        var score = expected * 2.2 + groundBonus - danger;
        if (p.dmg >= w.hp + w.status.shield) score += 26;          /* secure the kill */
        if (w.hp <= w.maxHp * 0.4) score += 5;                     /* finish the wounded */
        if (w.cls === 'Tidecaller' || w.cls === 'Lantern Scout' || w.cls === 'Brine Alchemist' || w.cls === 'Squall Herald') score += 3.5; /* hunt support */
        if (p.counter) score -= p.counter.dmg * p.counter.hit / 100 * 0.9;
        if (!best || score > best.score) best = { score: score, node: node, target: w, action: 'attack' };
      });

      /* No strike from here: value closing distance, keep some cover. */
      var nearest = Math.min.apply(null, wardens.map(function (w) {
        return Math.abs(w.x - node.x) + Math.abs(w.y - node.y);
      }));
      var moveScore = -nearest * 1.6 + groundBonus - danger * 0.5;
      if (foe.range[0] >= 2 && nearest < 2) moveScore -= 6; /* ranged foes keep their distance */
      if (!best || moveScore > best.score) {
        if (!best || best.action !== 'attack') best = { score: moveScore, node: node, target: null, action: 'move' };
      }
    });

    /* War Snail: shell a wounded friend instead of a weak spit. */
    if (foe.cls === 'War Snail' && foe.cooldown <= 0) {
      var friend = alive(G, 'foe').filter(function (f) {
        return f !== foe && f.status.shield === 0 && f.hp < f.maxHp * 0.75 && TW.dist(foe, f) <= 2;
      })[0];
      if (friend && (!best || best.action !== 'attack' || best.score < 9)) {
        return { path: [{ x: foe.x, y: foe.y }], target: friend, action: 'shield' };
      }
    }
    /* Any boss (Captain, Matriarch, Leviathan): rally the crew when gathered and unbuffed. */
    if (foe.boss && foe.cooldown <= 0) {
      var crew = alive(G, 'foe').filter(function (f) {
        return f !== foe && f.status.rallied === 0 && TW.dist(foe, f) <= 3;
      });
      if (crew.length >= 2 && (!best || best.action !== 'attack')) {
        return { path: [{ x: foe.x, y: foe.y }], target: null, action: 'rally', crew: crew };
      }
    }
    if (!best) return { path: [{ x: foe.x, y: foe.y }], target: null, action: 'move' };
    return { path: best.node.path, target: best.target, action: best.action };
  };
})();
