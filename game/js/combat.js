/* Combat maths: the honest preview (hit, damage, counter, and WHY),
   then resolution with the same numbers — no hidden dice. */
(function () {
  'use strict';
  var TW = window.TW;

  function clampHit(h) { return Math.max(5, Math.min(100, Math.round(h))); }

  /* Preview one strike. abilityId null = basic attack.
     Returns {hit, dmg, crit, notes[], counter:{hit,dmg}|null, push} */
  TW.preview = function (G, atk, def, abilityId) {
    var notes = [];
    var hit = atk.hit;
    var dmg = atk.atk;
    var defTile = TW.terrainAt(G, def.x, def.y);
    var atkTile = TW.tileChar(G, atk.x, atk.y);

    if (abilityId === 'volley') { dmg += 2; notes.push('Kelp Volley: +2 damage, arcs over cover'); }
    if (abilityId === 'thrust') { notes.push('Piercing Thrust: pushes the foe 1 tile'); }
    if (abilityId === 'crack') { notes.push('Crack Shell: ignores armour, leaves Cracked −3'); }

    var cover = defTile.cover;
    if (abilityId === 'volley') cover = Math.floor(cover / 2);
    if (cover > 0) { hit -= cover; notes.push(defTile.name + ' cover: −' + cover + ' hit'); }

    if (def.status.marked > 0 && atk.side === 'warden') {
      var markDmg = TW.hasRelic(G, 'lantern2') ? 3 : 2;
      hit += 20; dmg += markDmg;
      notes.push('Lantern Mark: +20 hit, +' + markDmg + ' damage' + (markDmg === 3 ? ' (Second Lantern relic)' : ''));
    }
    if (atkTile === 'P') { hit += 10; notes.push('Tide pool glow: +10 hit'); }
    if (atk.cls === 'Kelpstring' && atkTile === 'C') { hit += 10; dmg += 2; notes.push('Coral perch: +10 hit, +2 damage'); }
    if (G.tide === 2 && !atk.swim && atkTile === '~') { hit -= 10; notes.push('Flood tide, standing in shallows: −10 hit'); }
    if (atk.status.rallied > 0) { dmg += 2; notes.push('Rallied by the boss: +2 damage'); }
    if (atk.cls === 'Spit Eel' || atk.cls === 'Lantern Angler') notes.push(atk.cls + ': a hit Slows the target (−2 move)');
    if (atk.cls === 'Jelly Drifter') notes.push('Jelly Drifter: a hit Poisons the target (3 HP/round)');

    var armour = def.def + defTile.def;
    if (def.status.cracked > 0) { armour -= 3; notes.push('Cracked shell: −3 armour'); }
    if (defTile.def > 0) notes.push(defTile.name + ': +' + defTile.def + ' armour');
    if (abilityId === 'crack') armour = 0;
    dmg = Math.max(1, dmg - Math.max(0, armour));

    var push = null;
    if (abilityId === 'thrust') {
      var dest = TW.pushTile(atk, def);
      var ch = TW.tileChar(G, dest.x, dest.y);
      var blocked = !TW.inBoard(dest.x, dest.y) || ch === 'R' || !!TW.unitAt(G, dest.x, dest.y);
      var shoveBonus = 4 + (atk.side === 'warden' && TW.hasRelic(G, 'breakwater') ? 2 : 0);
      var shoveNote = shoveBonus > 4 ? ' (incl. Breakwater Charm relic +2)' : '';
      if (blocked) { push = { kind: 'slam', bonus: shoveBonus }; notes.push('Shove into rock/unit: +' + shoveBonus + ' damage, Slowed' + shoveNote); }
      else if (ch === '=' && !def.swim) { push = { kind: 'deep', bonus: shoveBonus, x: dest.x, y: dest.y }; notes.push('Shove into deep water: +' + shoveBonus + ' damage, Slowed' + shoveNote); }
      else push = { kind: 'move', bonus: 0, x: dest.x, y: dest.y };
    }

    /* Chain Squall / Acid Flask: foes standing beside the target. */
    var splash = null;
    if (abilityId === 'chain' || abilityId === 'acid') {
      var beside = G.units.filter(function (u) {
        return u.hp > 0 && u !== def && u.side !== atk.side && TW.dist(u, def) === 1;
      });
      if (abilityId === 'chain') {
        var splashDmg = Math.max(1, Math.floor(dmg / 2));
        splash = { kind: 'chain', dmg: splashDmg, targets: beside };
        notes.push(beside.length
          ? 'Chain Squall splash: ' + splashDmg + ' damage to ' + beside.length + ' foe(s) beside the target (' +
            beside.map(function (u) { return u.name; }).join(', ') + ')'
          : 'Chain Squall: no foe beside the target to splash');
      } else {
        splash = { kind: 'acid', targets: beside };
        notes.push('Acid Flask: Poisons the target' + (beside.length
          ? ' and ' + beside.length + ' foe(s) beside it (' + beside.map(function (u) { return u.name; }).join(', ') + ')'
          : ' (no foe beside it)') + ' — 3 HP/round');
      }
    }

    /* Counter: defender strikes back at half strength if attacker is in its basic range. */
    var counter = null;
    if (TW.inRange(def, atk, def.range)) {
      var cHit = def.hit - 10;
      var aCover = TW.terrainAt(G, atk.x, atk.y).cover;
      if (aCover > 0) cHit -= aCover;
      var cDmg = Math.max(1, Math.ceil(def.atk / 2) - atk.def);
      if (atk.side === 'warden' && TW.hasRelic(G, 'mirror')) {
        cDmg = Math.max(1, Math.ceil(cDmg / 2));
        notes.push('Mirror Shell relic: counter damage taken halved');
      }
      counter = { hit: clampHit(cHit), dmg: cDmg };
    }

    return { hit: clampHit(hit), dmg: dmg, crit: atk.crit, notes: notes, counter: counter, push: push, splash: splash };
  };

  /* Apply damage through a coral shield first. Returns hp actually lost. */
  TW.applyDamage = function (unit, amount) {
    var left = amount;
    if (unit.status.shield > 0) {
      var absorbed = Math.min(unit.status.shield, left);
      unit.status.shield -= absorbed;
      left -= absorbed;
    }
    unit.hp = Math.max(0, unit.hp - left);
    return left;
  };

  /* Resolve a strike. rng() in [0,1). Returns an event list for log + floaters. */
  TW.resolveStrike = function (G, atk, def, abilityId, rng) {
    var p = TW.preview(G, atk, def, abilityId);
    var events = [];
    var roll = rng() * 100;
    if (roll >= p.hit) {
      var why = p.notes.length ? p.notes[0].split(':')[0].toLowerCase() : 'open ground';
      events.push({ type: 'miss', unit: def, text: 'MISS', log: atk.name + ' misses ' + def.name +
        ' (' + p.hit + '% — ' + why + ' saved it).', cls: atk.side === 'warden' ? 'miss' : 'good' });
      return events;
    }
    var crit = rng() * 100 < p.crit;
    var dmg = crit ? Math.round(p.dmg * 1.5) : p.dmg;
    var bonus = p.push ? p.push.bonus : 0;
    var lost = TW.applyDamage(def, dmg + bonus);
    events.push({ type: 'hit', unit: def, text: (crit ? 'CRIT ' : '') + '−' + (dmg + bonus),
      log: atk.name + (crit ? ' crits ' : ' hits ') + def.name + ' for ' + (dmg + bonus) +
        (bonus ? ' (incl. +' + bonus + ' shove)' : '') + (lost < dmg + bonus ? ' — shield ate ' + (dmg + bonus - lost) : '') + '.',
      cls: atk.side === 'warden' ? 'good' : 'bad' });

    if (abilityId === 'crack' && def.hp > 0) {
      def.status.cracked = 2;
      events.push({ type: 'status', unit: def, text: 'CRACKED', log: def.name + ' is Cracked (−3 armour).', cls: 'sys' });
    }
    if ((atk.cls === 'Spit Eel' || atk.cls === 'Lantern Angler') && def.hp > 0) {
      def.status.slow = 2;
      events.push({ type: 'status', unit: def, text: 'SLOWED', log: def.name + ' is Slowed (−2 move) by the ' + atk.cls + '.', cls: 'bad' });
    }
    if (atk.cls === 'Jelly Drifter' && def.hp > 0) {
      def.status.poison = 2;
      events.push({ type: 'status', unit: def, text: 'POISONED', log: def.name + ' is Poisoned (3 HP/round).', cls: 'bad' });
    }
    if (p.push && def.hp > 0) {
      if (p.push.kind === 'move' || p.push.kind === 'deep') { def.x = p.push.x; def.y = p.push.y; }
      if (p.push.kind !== 'move') def.status.slow = Math.max(def.status.slow, 1);
    }
    /* Chain Squall splash / Acid Flask poison — lands even if the target falls. */
    if (p.splash && p.splash.kind === 'chain') {
      p.splash.targets.forEach(function (u) {
        if (u.hp <= 0) return;
        TW.applyDamage(u, p.splash.dmg);
        events.push({ type: 'hit', unit: u, text: '⚡−' + p.splash.dmg,
          log: 'Chain Squall splashes ' + u.name + ' for ' + p.splash.dmg + '.', cls: 'good' });
        if (u.hp <= 0) events.push({ type: 'death', unit: u, text: 'FELLED',
          log: u.name + ' the ' + u.cls + ' is felled by the squall!', cls: 'good' });
      });
    }
    if (p.splash && p.splash.kind === 'acid') {
      [def].concat(p.splash.targets).forEach(function (u) {
        if (u.hp <= 0) return;
        u.status.poison = 2;
        events.push({ type: 'status', unit: u, text: 'POISONED',
          log: 'Acid Flask poisons ' + u.name + ' (3 HP/round).', cls: 'good' });
      });
    }
    if (def.hp <= 0) {
      events.push({ type: 'death', unit: def, text: 'FELLED',
        log: def.name + ' the ' + def.cls + ' is felled!', cls: def.side === 'foe' ? 'good' : 'bad' });
      return events; /* the dead do not counter */
    }
    if (p.counter) {
      var cRoll = rng() * 100;
      if (cRoll < p.counter.hit) {
        TW.applyDamage(atk, p.counter.dmg);
        events.push({ type: 'counter', unit: atk, text: '−' + p.counter.dmg,
          log: def.name + ' counters ' + atk.name + ' for ' + p.counter.dmg + '.', cls: atk.side === 'warden' ? 'bad' : 'good' });
        if (atk.hp <= 0) events.push({ type: 'death', unit: atk, text: 'FELLED',
          log: atk.name + ' the ' + atk.cls + ' is felled by the counter!', cls: atk.side === 'foe' ? 'good' : 'bad' });
      } else {
        events.push({ type: 'miss', unit: atk, text: 'COUNTER MISSED',
          log: def.name + '’s counter misses ' + atk.name + ' (' + p.counter.hit + '%).', cls: 'miss' });
      }
    }
    return events;
  };
})();
