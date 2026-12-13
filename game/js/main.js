/* TIDEWARDENS game state and flow: initiative turns (fastest first),
   move-then-act activations, honest previews, foe AI turns, 3 reefs. */
(function () {
  'use strict';
  var TW = window.TW;
  var $ = function (id) { return document.getElementById(id); };
  var canvas = $('board'), ctx = canvas.getContext('2d');

  /* deterministic RNG so a shared seed replays the same battle */
  var seed = 20261214;
  var params = new URLSearchParams(location.search);
  if (params.get('seed')) seed = parseInt(params.get('seed'), 10) || seed;
  function rng() {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    var t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  var G = {
    mapIndex: 0, rows: [], units: [], round: 1, tide: 0,
    queue: [], qIndex: 0, current: null, phase: 'title', /* title|player|enemy|over */
    mode: 'move', reach: null, hover: null, hoverPath: null, target: null,
    movedFrom: null, busy: false, floaters: [], foesFelled: 0, startedAt: 0
  };
  TW.G = G;

  function makeUnit(kind, side, x, y) {
    var base = side === 'warden' ? TW.WARDENS[kind] : TW.FOES[kind];
    return {
      kind: kind, side: side, x: x, y: y,
      name: base.name || base.cls, cls: base.cls, glyph: base.glyph,
      hp: base.hp, maxHp: base.hp, atk: base.atk, def: base.def, move: base.move,
      range: base.range, hit: base.hit, speed: base.speed, crit: base.crit,
      swim: !!base.swim, boss: !!base.boss, ability: base.ability || null,
      color: base.color || '#e85d3f', desc: base.desc, cooldown: 0, acted: false, flash: 0,
      status: { marked: 0, cracked: 0, poison: 0, slow: 0, shield: 0, rallied: 0 }
    };
  }

  function log(msg, cls) {
    var el = document.createElement('div');
    if (cls) el.className = cls;
    el.textContent = msg;
    var box = $('log');
    box.appendChild(el);
    while (box.children.length > 60) box.removeChild(box.firstChild);
    box.scrollTop = box.scrollHeight;
  }
  function floater(unit, text, color, big) {
    G.floaters.push({ x: unit.x, y: unit.y, text: text, color: color, big: !!big, born: performance.now() });
  }

  function loadMap(index, keepWardens) {
    var map = TW.MAPS[index];
    G.mapIndex = index;
    G.rows = map.rows;
    G.round = 1; G.tide = 0; G.target = null; G.hoverPath = null;
    var old = {};
    if (keepWardens) G.units.forEach(function (u) { if (u.side === 'warden') old[u.kind] = u; });
    G.units = [];
    TW.WARDEN_ORDER.forEach(function (kind, i) {
      var pos = map.wardens[i];
      var u = makeUnit(kind, 'warden', pos[0], pos[1]);
      if (old[kind]) { /* carry wounds between reefs, mend 40% on the swim over */
        u.hp = Math.min(u.maxHp, Math.max(1, old[kind].hp) + Math.round(u.maxHp * 0.4));
        if (old[kind].hp <= 0) u.hp = Math.round(u.maxHp * 0.5); /* dragged ashore, half strength */
      }
      G.units.push(u);
    });
    map.foes.forEach(function (f) { G.units.push(makeUnit(f[0], 'foe', f[1], f[2])); });
    $('objectiveText').textContent = map.objective;
    log('— ' + map.name + ' —', 'sys');
    startRound(true);
  }

  function alive(side) { return G.units.filter(function (u) { return u.hp > 0 && (!side || u.side === side); }); }

  function startRound(first) {
    G.tide = Math.floor((G.round - 1) / 2) % 3;
    G.queue = alive().sort(function (a, b) {
      return b.speed - a.speed || (a.side === 'warden' ? -1 : 1);
    });
    G.queue.forEach(function (u) { u.acted = false; });
    G.qIndex = 0;
    if (!first) log('Round ' + G.round + ' — ' + TW.TIDES[G.tide].name + ' tide. ' + TW.TIDES[G.tide].note, 'sys');
    /* tide pools mend */
    alive().forEach(function (u) {
      if (TW.tileChar(G, u.x, u.y) === 'P' && u.hp < u.maxHp) {
        u.hp = Math.min(u.maxHp, u.hp + 2);
        floater(u, '+2 pool', '#7df0c2');
      }
    });
    nextActivation();
  }

  function endActivation() {
    var u = G.current;
    if (u) {
      u.acted = true;
      ['marked', 'cracked', 'poison', 'slow', 'rallied'].forEach(function (k) {
        if (u.status[k] > 0) u.status[k]--;
      });
      if (u.cooldown > 0) u.cooldown--;
    }
    G.target = null; G.movedFrom = null; G.hoverPath = null;
    if (checkEnd()) return;
    G.qIndex++;
    nextActivation();
  }

  function nextActivation() {
    while (G.qIndex < G.queue.length && G.queue[G.qIndex].hp <= 0) G.qIndex++;
    if (G.qIndex >= G.queue.length) { G.round++; startRound(false); return; }
    G.current = G.queue[G.qIndex];
    G.mode = 'move';
    var u = G.current;
    if (u.status.poison > 0) {
      var lost = TW.applyDamage(u, 3);
      floater(u, '☠ −' + lost, '#c792ff');
      log(u.name + ' takes ' + lost + ' poison damage.', u.side === 'warden' ? 'bad' : 'good');
      if (u.hp <= 0) { log(u.name + ' succumbs to poison!', 'sys'); G.foesFelled += u.side === 'foe' ? 1 : 0; endActivation(); return; }
    }
    G.reach = TW.reachable(G, u);
    refreshPanel();
    if (u.side === 'foe') { G.phase = 'enemy'; refreshPanel(); foeTurn(u); }
    else {
      G.phase = 'player';
      TW.sfx.turn();
      log(u.name + ' the ' + u.cls + ' to act (move ' + TW.movePoints(G, u) + ', range ' + u.range[0] + '–' + u.range[1] + ').');
      refreshPanel();
    }
  }

  function checkEnd() {
    if (alive('foe').length === 0) {
      G.phase = 'over';
      if (G.mapIndex < TW.MAPS.length - 1) {
        showOverlay('REEF HELD!', TW.MAPS[G.mapIndex].name + ' is safe. The Wardens mend 40% on the swim to the next reef — the tide, as ever, is turning.',
          'Swim to ' + TW.MAPS[G.mapIndex + 1].name.split('·')[1].trim(), function () {
            hideOverlay(); loadMap(G.mapIndex + 1, true);
          });
        TW.sfx.win();
      } else {
        var standing = alive('warden').length;
        showOverlay('THE REEF IS YOURS',
          'The Hermit Captain’s shell sits empty on the dry dock. All 14 foes felled across 3 reefs, through Low, High and Flood tide.',
          'Play again', function () { hideOverlay(); G.foesFelled = 0; loadMap(0, false); },
          standing + ' of 6 Wardens standing · finished in round ' + G.round + ' of the last reef');
        TW.sfx.win();
      }
      refreshPanel();
      return true;
    }
    if (alive('warden').length === 0) {
      G.phase = 'over';
      showOverlay('THE TIDE TAKES THE REEF',
        'Every Warden is down. The foes keep ' + TW.MAPS[G.mapIndex].name + ' — this time. Mark, crack, push them into the deep, and try again.',
        'Re-deploy', function () { hideOverlay(); G.foesFelled = 0; loadMap(0, false); });
      TW.sfx.lose();
      refreshPanel();
      return true;
    }
    return false;
  }

  /* ---------- animation helpers ---------- */
  function animateMove(unit, path) {
    return new Promise(function (resolve) {
      if (!path || path.length < 2) { unit.x = path[0].x; unit.y = path[0].y; resolve(); return; }
      var seg = 0, t0 = performance.now(), per = 150;
      TW.sfx.move();
      function step(now) {
        var t = (now - t0) / per;
        while (t >= 1 && seg < path.length - 2) { seg++; t0 += per; t = (now - t0) / per; }
        var a = path[seg], b = path[Math.min(seg + 1, path.length - 1)];
        var f = Math.min(1, t);
        unit.px = (a.x + (b.x - a.x) * f) * TW.TILE + 32;
        unit.py = (a.y + (b.y - a.y) * f) * TW.TILE + 34;
        if (seg >= path.length - 2 && f >= 1) {
          unit.x = path[path.length - 1].x; unit.y = path[path.length - 1].y;
          delete unit.px; delete unit.py;
          resolve();
        } else requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    });
  }

  function playEvents(events) {
    events.forEach(function (e) {
      log(e.log, e.cls);
      var color = e.type === 'miss' ? '#bcd8ff' : e.type === 'death' ? '#ffdf8a' :
        e.type === 'status' ? '#c792ff' : (e.unit.side === 'foe' ? '#7df0c2' : '#ffa294');
      floater(e.unit, e.text, color, e.type === 'death' || /CRIT/.test(e.text));
      if (e.type === 'hit' || e.type === 'counter') { e.unit.flash = 6; TW.sfx[/CRIT/.test(e.text) ? 'crit' : 'hit'](); }
      if (e.type === 'miss') TW.sfx.miss();
      if (e.type === 'death') { TW.sfx.death(); if (e.unit.side === 'foe') G.foesFelled++; }
    });
  }

  /* ---------- player actions ---------- */
  function setMode(mode) {
    if (G.phase !== 'player' || G.busy) return;
    var u = G.current;
    if (mode === 'ability' && u.cooldown > 0) { log(u.abilityName || 'Ability', 'sys'); return; }
    G.mode = mode;
    G.target = null;
    if (mode === 'move') G.reach = TW.reachable(G, u);
    refreshPanel();
  }

  function abilityReady(u) { return u.ability && u.cooldown <= 0; }

  async function playerMoveTo(node) {
    var u = G.current;
    G.busy = true;
    G.movedFrom = { x: u.x, y: u.y };
    G.hoverPath = null;
    await animateMove(u, node.path);
    G.busy = false;
    G.mode = 'attack';
    log(u.name + ' moves to ' + TW.terrainAt(G, u.x, u.y).name.toLowerCase() + '. Choose: attack, ability, or wait. (U undoes the move.)');
    refreshPanel();
  }

  async function playerStrike(target, abilityId) {
    var u = G.current;
    G.busy = true;
    if (abilityId === 'mark') {
      target.status.marked = 2;
      u.cooldown = TW.ABILITIES.mark.cooldown;
      log(u.name + ' hangs lantern-light on ' + target.name + ': allies +20 hit, +2 damage.', 'sys');
      floater(target, '◎ MARKED', '#ffe27a', true);
      TW.sfx.mark();
      await sleep(450);
    } else if (abilityId === 'mend') {
      var healed = Math.min(10, target.maxHp - target.hp);
      target.hp += healed;
      target.status.poison = 0; target.status.slow = 0;
      u.cooldown = TW.ABILITIES.mend.cooldown;
      log(u.name + ' mends ' + target.name + ' for ' + healed + ' HP and washes away poison and slow.', 'good');
      floater(target, '+' + healed + ' HP', '#7df0c2', true);
      TW.sfx.heal();
      await sleep(450);
    } else if (abilityId === 'guard') {
      target.status.shield += 10;
      u.cooldown = TW.ABILITIES.guard.cooldown;
      log(u.name + ' wraps ' + target.name + ' in a coral shield (+10).', 'good');
      floater(target, '🛡 +10', '#9be7ff', true);
      TW.sfx.heal();
      await sleep(450);
    } else {
      if (abilityId) u.cooldown = TW.ABILITIES[abilityId].cooldown;
      var events = TW.resolveStrike(G, u, target, abilityId, rng);
      playEvents(events);
      await sleep(650);
    }
    G.busy = false;
    endActivation();
  }

  /* ---------- foe turns ---------- */
  async function foeTurn(foe) {
    G.busy = true;
    refreshPanel();
    await sleep(520);
    if (foe.hp <= 0) { G.busy = false; endActivation(); return; }
    var plan = TW.planFoeTurn(G, foe);
    if (plan.path.length > 1) await animateMove(foe, plan.path);
    if (plan.action === 'attack' && plan.target && plan.target.hp > 0) {
      G.target = plan.target;
      refreshPanel();
      await sleep(380);
      playEvents(TW.resolveStrike(G, foe, plan.target, null, rng));
      await sleep(620);
    } else if (plan.action === 'shield' && plan.target) {
      plan.target.status.shield += 8;
      foe.cooldown = 3;
      log(foe.name + ' shells ' + plan.target.name + ' (+8 shield).', 'bad');
      floater(plan.target, '🛡 +8', '#9be7ff');
      await sleep(500);
    } else if (plan.action === 'rally') {
      plan.crew.forEach(function (f) { f.status.rallied = 2; floater(f, '⚑ RALLIED', '#ff9a7a'); });
      foe.cooldown = 3;
      log('The Hermit Captain rallies his crew: +2 attack!', 'bad');
      TW.sfx.mark();
      await sleep(560);
    } else {
      log(foe.name + ' the ' + foe.cls + ' scuttles closer, watching for an opening.');
      await sleep(320);
    }
    G.busy = false;
    endActivation();
  }

  /* ---------- panel ---------- */
  function refreshPanel() {
    $('hReef').textContent = (G.mapIndex + 1) + ' / 3';
    $('hRound').textContent = G.round;
    $('hTide').textContent = TW.TIDES[G.tide].name;
    $('hFoes').textContent = alive('foe').length;
    $('tideNote').textContent = '· ' + TW.TIDES[G.tide].note;

    var order = $('turnOrder');
    order.innerHTML = '';
    G.queue.forEach(function (u) {
      var chip = document.createElement('span');
      chip.className = 'chip ' + u.side + (u === G.current && G.phase !== 'over' ? ' now' : '') +
        (u.hp <= 0 ? ' dead' : u.acted ? ' done' : '');
      chip.innerHTML = '<span class="dot">' + u.glyph + '</span>' + u.name + ' ' + Math.max(0, u.hp) + 'hp';
      chip.title = u.name + ' the ' + u.cls + ' — speed ' + u.speed;
      order.appendChild(chip);
    });

    var shown = G.target || G.current;
    if (shown) {
      $('unitName').textContent = shown.name + ' · ' + shown.cls + (shown.boss ? ' ★ BOSS' : '');
      $('unitMeta').textContent = (shown.side === 'warden' ? 'Warden' : 'Foe') +
        (shown === G.current ? ' — acting now' : '') +
        ' · standing on ' + TW.terrainAt(G, shown.x, shown.y).name.toLowerCase();
      var frac = Math.max(0, shown.hp / shown.maxHp * 100);
      $('unitHpFill').style.width = frac + '%';
      $('unitHpFill').style.background = frac > 50 ? '' : frac > 25 ? 'linear-gradient(90deg,#c98f1d,#f2c14e)' : 'linear-gradient(90deg,#c23b2e,#ff6b5e)';
      $('unitHpText').textContent = 'HP ' + Math.max(0, shown.hp) + ' / ' + shown.maxHp +
        (shown.status.shield > 0 ? '  ·  shield ' + shown.status.shield : '');
      var st = [];
      if (shown.status.marked) st.push('◎ Marked');
      if (shown.status.cracked) st.push('✕ Cracked');
      if (shown.status.poison) st.push('☠ Poisoned');
      if (shown.status.slow) st.push('≋ Slowed');
      if (shown.status.rallied) st.push('⚑ Rallied');
      $('unitStats').innerHTML =
        '<span class="pill">ATK <b>' + shown.atk + '</b></span>' +
        '<span class="pill">ARM <b>' + shown.def + '</b></span>' +
        '<span class="pill">MOVE <b>' + TW.movePoints(G, shown) + '</b></span>' +
        '<span class="pill">RANGE <b>' + shown.range[0] + '–' + shown.range[1] + '</b></span>' +
        '<span class="pill">HIT <b>' + shown.hit + '%</b></span>' +
        '<span class="pill">SPD <b>' + shown.speed + '</b></span>' +
        (shown.swim ? '<span class="pill">🏊 swims deep</span>' : '') +
        st.map(function (s) { return '<span class="pill"><b>' + s + '</b></span>'; }).join('');
      $('unitDesc').textContent = shown.desc +
        (shown.ability ? ' Ability: ' + TW.ABILITIES[shown.ability].name + ' — ' + TW.ABILITIES[shown.ability].desc : '');
    }

    var u = G.current;
    var playerTurn = G.phase === 'player' && !G.busy;
    $('btnAttack').disabled = !playerTurn;
    $('btnAbility').disabled = !playerTurn || !abilityReady(u);
    $('btnAbility').textContent = u && u.ability
      ? '2 · ' + TW.ABILITIES[u.ability].name + (u.cooldown > 0 ? ' (' + u.cooldown + ')' : '')
      : '2 · Ability';
    $('btnUndo').disabled = !playerTurn || !G.movedFrom;
    $('btnWait').disabled = !playerTurn;
    $('btnAttack').className = 'act primary' + (G.mode === 'attack' ? ' armed' : '');
    $('btnAbility').className = 'act' + (G.mode === 'ability' ? ' armed' : '');
    updatePreview();
  }

  function updatePreview() {
    var box = $('preview');
    var u = G.current, t = G.target;
    if (!u || G.phase !== 'player') {
      box.innerHTML = G.phase === 'enemy' && u
        ? '<span class="big">' + u.name + ' the ' + u.cls + '</span> is acting… watch the log for why each blow lands or misses.'
        : 'Hover or click a foe in range to see hit chance, damage and counter before you commit.';
      return;
    }
    if (!t) {
      box.innerHTML = G.mode === 'move'
        ? '<span class="big">' + u.name + '</span> to act. Blue tiles are reachable (terrain costs apply). ' +
          'After moving you may attack (range ' + u.range[0] + '–' + u.range[1] + '), use <b>' +
          (u.ability ? TW.ABILITIES[u.ability].name : 'an ability') + '</b>, or wait. Click your own tile to stay put.'
        : 'Red tiles are in range. Hover a foe for the exact preview, click to strike. ' +
          'Green ability targets are allies. <b>U</b> undoes the move.';
      return;
    }
    if (G.mode === 'ability' && TW.ABILITIES[u.ability].target === 'ally') {
      box.innerHTML = '<span class="big">' + TW.ABILITIES[u.ability].name + ' → ' + t.name + '</span><br>' +
        TW.ABILITIES[u.ability].desc + '<br>Click again (or Enter) to confirm.';
      return;
    }
    var abilityId = G.mode === 'ability' ? u.ability : null;
    if (abilityId === 'mark') {
      box.innerHTML = '<span class="big">Lantern Mark → ' + t.name + '</span><br>' +
        '<span class="hit">Always lands.</span> Allies gain +20 hit and +2 damage against ' + t.name +
        ' for 2 rounds. Click again to confirm.';
      return;
    }
    var p = TW.preview(G, u, t, abilityId);
    var kill = p.dmg + (p.push ? p.push.bonus : 0) >= t.hp + t.status.shield;
    box.innerHTML =
      '<span class="big">' + u.name + ' → ' + t.name + '</span> ' +
      (abilityId ? '(' + TW.ABILITIES[abilityId].name + ')' : '(attack)') + '<br>' +
      '<span class="hit">' + p.hit + '% to hit</span> · <span class="dmg">' + p.dmg +
      (p.push && p.push.bonus ? '+' + p.push.bonus : '') + ' damage</span> · crit ' + p.crit + '% (×1.5)' +
      (kill ? ' · <b style="color:#7df0c2">LETHAL</b>' : '') + '<br>' +
      (p.counter
        ? '<span class="counter">Counter: ' + t.name + ' strikes back ' + p.counter.hit + '% for ' + p.counter.dmg + '.</span>'
        : '<span style="color:#7df0c2">No counter</span> — ' + t.name + ' cannot reach you from there.') +
      (p.notes.length ? '<ul>' + p.notes.map(function (n) { return '<li>' + n + '</li>'; }).join('') + '</ul>' : '') +
      '<div style="margin-top:4px">Click again (or Enter) to strike.</div>';
  }

  /* ---------- input ---------- */
  function tileFromEvent(e) {
    var r = canvas.getBoundingClientRect();
    var x = Math.floor((e.clientX - r.left) / r.width * TW.COLS);
    var y = Math.floor((e.clientY - r.top) / r.height * TW.ROWS);
    return TW.inBoard(x, y) ? { x: x, y: y } : null;
  }

  function hoverTile(t) {
    G.hover = t;
    G.hoverPath = null;
    if (!t) { refreshPanel(); return; }
    var terrain = TW.terrainAt(G, t.x, t.y);
    var occ = TW.unitAt(G, t.x, t.y);
    $('terrainInfo').innerHTML = '<b>' + terrain.name + '</b> — ' + terrain.desc +
      (occ ? '<br><b>' + occ.name + ' · ' + occ.cls + '</b> (' + (occ.side === 'warden' ? 'Warden' : 'Foe') +
        ', HP ' + occ.hp + '/' + occ.maxHp + ')' : '');
    var u = G.current;
    if (G.phase === 'player' && u && !G.busy) {
      if (G.mode === 'move' && G.reach && G.reach[TW.key(t.x, t.y)]) {
        G.hoverPath = G.reach[TW.key(t.x, t.y)].path;
      }
      if ((G.mode === 'attack' || G.mode === 'ability') && occ && occ !== u) {
        var range = G.mode === 'attack' ? u.range : TW.ABILITIES[u.ability].range;
        var wantSide = G.mode === 'ability' && TW.ABILITIES[u.ability].target === 'ally' ? 'warden' : 'foe';
        if (occ.side === wantSide && TW.inRange(u, occ, range)) G.target = occ;
      }
    }
    refreshPanel();
  }

  canvas.addEventListener('mousemove', function (e) { hoverTile(tileFromEvent(e)); });
  canvas.addEventListener('mouseleave', function () { G.hover = null; G.hoverPath = null; });
  canvas.addEventListener('click', function (e) {
    canvas.focus();
    var t = tileFromEvent(e);
    if (t) clickTile(t);
  });

  function clickTile(t) {
    if (G.phase !== 'player' || G.busy) return;
    var u = G.current;
    var occ = TW.unitAt(G, t.x, t.y);
    TW.sfx.select();
    if (G.mode === 'move') {
      var node = G.reach && G.reach[TW.key(t.x, t.y)];
      if (node && (t.x !== u.x || t.y !== u.y)) { playerMoveTo(node); return; }
      if (t.x === u.x && t.y === u.y) { G.mode = 'attack'; log(u.name + ' holds position. Attack, ability, or wait.'); refreshPanel(); return; }
      if (occ && occ.side === 'foe' && TW.inRange(u, occ, u.range)) {
        G.mode = 'attack'; G.target = occ; refreshPanel(); return;
      }
      log('Out of reach — blue tiles only. Deep water and rock block most units; kelp and coral cost 2.', 'miss');
      return;
    }
    /* attack / ability mode */
    var range = G.mode === 'attack' ? u.range : TW.ABILITIES[u.ability].range;
    var wantSide = G.mode === 'ability' && TW.ABILITIES[u.ability].target === 'ally' ? 'warden' : 'foe';
    if (occ && occ.side === wantSide && TW.inRange(u, occ, range)) {
      if (G.target === occ) { playerStrike(occ, G.mode === 'ability' ? u.ability : null); }
      else { G.target = occ; refreshPanel(); }
      return;
    }
    if (occ === u && G.mode === 'ability' && TW.ABILITIES[u.ability].target === 'ally' && range[0] === 0) {
      if (G.target === u) playerStrike(u, u.ability); else { G.target = u; refreshPanel(); }
      return;
    }
    log('No valid target there — ' + (wantSide === 'ally' ? 'green' : 'red') + ' tiles are in range (' + range[0] + '–' + range[1] + ').', 'miss');
  }

  $('btnAttack').addEventListener('click', function () { setMode('attack'); });
  $('btnAbility').addEventListener('click', function () { setMode('ability'); });
  $('btnUndo').addEventListener('click', undoMove);
  $('btnWait').addEventListener('click', function () {
    if (G.phase !== 'player' || G.busy) return;
    log(G.current.name + ' waits, lantern low, watching the tide.');
    endActivation();
  });
  function undoMove() {
    if (G.phase !== 'player' || G.busy || !G.movedFrom) return;
    G.current.x = G.movedFrom.x; G.current.y = G.movedFrom.y;
    G.movedFrom = null; G.mode = 'move'; G.target = null;
    G.reach = TW.reachable(G, G.current);
    log(G.current.name + ' steps back — move undone.');
    refreshPanel();
  }
  $('btnSound').addEventListener('click', toggleSound);
  function toggleSound() {
    TW.soundOn = !TW.soundOn;
    $('btnSound').textContent = TW.soundOn ? 'Sound on' : 'Sound off';
  }
  $('btnHelp').addEventListener('click', showHelp);

  document.addEventListener('keydown', function (e) {
    var k = e.key.toLowerCase();
    if (k === 'm') { toggleSound(); return; }
    if (k === 'h') { showHelp(); return; }
    if (G.phase !== 'player' || G.busy) return;
    if (!G.hover) G.hover = { x: G.current.x, y: G.current.y };
    if (k === 'arrowleft') { G.hover.x = Math.max(0, G.hover.x - 1); hoverTile(G.hover); e.preventDefault(); }
    else if (k === 'arrowright') { G.hover.x = Math.min(TW.COLS - 1, G.hover.x + 1); hoverTile(G.hover); e.preventDefault(); }
    else if (k === 'arrowup') { G.hover.y = Math.max(0, G.hover.y - 1); hoverTile(G.hover); e.preventDefault(); }
    else if (k === 'arrowdown') { G.hover.y = Math.min(TW.ROWS - 1, G.hover.y + 1); hoverTile(G.hover); e.preventDefault(); }
    else if (k === 'enter') { if (G.target && G.mode !== 'move') clickTile({ x: G.target.x, y: G.target.y }); else clickTile(G.hover); }
    else if (k === '1') setMode('attack');
    else if (k === '2') setMode('ability');
    else if (k === 'u') undoMove();
    else if (k === ' ' || k === 'e') { e.preventDefault(); $('btnWait').click(); }
    else if (k === 'escape') { G.target = null; if (G.movedFrom) undoMove(); else setMode('move'); refreshPanel(); }
  });

  /* ---------- overlay / help ---------- */
  var overlayAction = null;
  function showOverlay(title, text, btn, action, small) {
    $('ovTitle').textContent = title;
    $('ovText').textContent = text;
    $('ovBtn').textContent = btn;
    $('ovSmall').textContent = small || '';
    $('ovStats').innerHTML =
      '<span class="pill">Wardens <b>6</b></span><span class="pill">Reefs <b>3</b></span>' +
      '<span class="pill">Foes <b>14</b></span><span class="pill">Tides <b>3</b></span>' +
      '<span class="pill">Felled <b>' + G.foesFelled + '</b></span>';
    overlayAction = action;
    $('overlay').classList.remove('hidden');
  }
  function hideOverlay() { $('overlay').classList.add('hidden'); }
  $('ovBtn').addEventListener('click', function () { if (overlayAction) overlayAction(); });

  function showHelp() {
    var wasPhase = G.phase;
    showOverlay('HOW TO PLAY',
      'Units act in turn order, fastest first (see the chips). On a Warden’s turn: click a blue tile to move ' +
      '(coral and kelp cost 2 and give cover; deep water blocks all but swimmers), then attack, use the class ' +
      'ability, or wait. Hover any foe for the exact hit %, damage, counter and the reasons behind them — ' +
      'then click twice to commit. Combos win reefs: Lantern Mark (+20 hit) → Crack Shell (−3 armour) → ' +
      'Kelp Volley; or Piercing Thrust a foe into deep water at Flood tide. The tide turns every 2 rounds. ' +
      'Clear all 3 reefs and fell all 14 foes.',
      wasPhase === 'title' ? 'Deploy the Wardens' : 'Back to the reef',
      function () {
        hideOverlay();
        if (wasPhase === 'title') { G.foesFelled = 0; loadMap(0, false); }
      },
      'Keys: arrows + Enter, 1 attack, 2 ability, U undo move, Space wait, M sound, H help.');
  }

  /* ---------- staged scenes for screenshots (?shot=cover|reef|boss|victory) ---------- */
  function stageShot(name) {
    hideOverlay();
    $('log').innerHTML = '';
    if (name === 'reef') {
      loadMap(0, false);
      var spear = G.units[0];
      G.queue = [spear].concat(G.queue.filter(function (u) { return u !== spear; }));
      G.qIndex = 0; G.current = spear; G.phase = 'player'; G.mode = 'move';
      G.reach = TW.reachable(G, spear);
      G.hover = { x: 4, y: 3 }; G.hoverPath = G.reach[TW.key(4, 3)] ? G.reach[TW.key(4, 3)].path : null;
      log('Bram the Spearwarden to act — blue tiles are reachable; kelp and coral cost 2.');
      refreshPanel();
      return;
    }
    if (name === 'boss' || name === 'victory') {
      loadMap(2, false);
      place(G, 'spear', 6, 4); place(G, 'breaker', 6, 3); place(G, 'archer', 3, 2);
      place(G, 'scout', 5, 6); place(G, 'tide', 3, 4); place(G, 'aegis', 6, 5);
      hurt(G, 'captain', 17); hurt(G, 'urchin', 12); hurt(G, 'spear', 8); hurt(G, 'aegis', 10);
      find(G, 'captain').status.marked = 2;
      find(G, 'captain').status.cracked = 2;
      find(G, 'aegis').status.shield = 10;
      G.round = 5; G.tide = 2;
      var brk = find(G, 'breaker');
      G.queue = [brk].concat(G.queue.filter(function (u) { return u !== brk; }));
      G.qIndex = 0; G.current = brk; G.phase = 'player'; G.mode = 'ability';
      /* breaker at 6,3; captain at 9,4 — move breaker into thrust range for the preview */
      place(G, 'breaker', 8, 4);
      G.target = find(G, 'captain');
      G.hover = { x: 9, y: 4 };
      log('Pip marks the Hermit Captain ◎ — lantern-light holds him.');
      log('Odric cracks the Captain’s shell ✕ — armour down for everyone.');
      log('Flood tide: shallows bite. Odric lines up Crack Shell on the marked, cracked Captain.');
      refreshPanel();
      if (name === 'victory') {
        G.units.forEach(function (u) { if (u.side === 'foe') u.hp = 0; });
        G.foesFelled = 14;
        checkEnd();
      }
      return;
    }
    /* cover: mid-battle in the Kelp Cathedral, archer volley preview up */
    loadMap(1, false);
    place(G, 'spear', 5, 4); place(G, 'breaker', 6, 5); place(G, 'archer', 5, 2);
    place(G, 'scout', 7, 6); place(G, 'tide', 3, 5); place(G, 'aegis', 6, 3);
    hurt(G, 'urchin', 14); hurt(G, 'crab', 9); hurt(G, 'spear', 7); hurt(G, 'aegis', 12); hurt(G, 'jelly', 6);
    find(G, 'urchin').status.marked = 2;
    find(G, 'urchin').status.cracked = 2;
    find(G, 'aegis').status.shield = 7;
    find(G, 'crab').status.slow = 1;
    G.round = 3; G.tide = 1;
    var archer = find(G, 'archer');
    G.queue = [archer].concat(G.queue.filter(function (u) { return u !== archer; }));
    G.queue.forEach(function (u, i) { u.acted = i > 4; });
    G.qIndex = 0; G.current = archer; G.phase = 'player'; G.mode = 'ability';
    G.target = find(G, 'urchin'); /* archer 5,2 -> urchin 9,4 is range 6: step archer closer */
    place(G, 'archer', 7, 3);
    G.hover = { x: 9, y: 4 };
    log('Pip marks the Urchin Brute ◎ (+20 hit, +2 damage for allies).');
    log('Odric cracks its shell ✕ (−3 armour). Bram shoves the crab into the shallows — Slowed ≋.');
    log('Yara the Kelpstring lines up a volley on the marked, cracked urchin…');
    refreshPanel();
  }
  function find(G, kind) { return G.units.filter(function (u) { return u.kind === kind; })[0]; }
  function place(G, kind, x, y) { var u = find(G, kind); u.x = x; u.y = y; }
  function hurt(G, kind, amount) { var u = find(G, kind); u.hp = Math.max(1, u.hp - amount); }

  /* ---------- boot + render loop ---------- */
  loadMap(0, false);
  G.phase = 'title';
  showOverlay('TIDEWARDENS',
    'Six Wardens hold a lantern-lit reef against 14 foes across 3 reefs, while Low, High and Flood tide ' +
    'rewrite the shallows every two rounds. Grid tactics with honest previews: mark them, crack them, ' +
    'shove them into the deep.',
    'Deploy the Wardens',
    function () { hideOverlay(); G.foesFelled = 0; loadMap(0, false); },
    'Mouse + keyboard · every damage preview shows its working · sound on M');
  refreshPanel();
  if (params.get('shot')) stageShot(params.get('shot'));

  function frame(now) {
    G.units.forEach(function (u) { if (u.flash > 0) u.flash--; });
    TW.drawBoard(ctx, G, now);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
