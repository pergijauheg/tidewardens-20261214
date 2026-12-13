/* TIDEWARDENS data: 6 warden classes, 6 foe kinds, 3 reef maps, 3 tides.
   Every number in the title is counted from these tables. */
(function () {
  'use strict';
  var TW = window.TW = window.TW || {};

  TW.COLS = 12;
  TW.ROWS = 9;
  TW.TILE = 64;

  /* Terrain: move cost to enter, cover = hit-chance penalty for attackers,
     def = armour bonus for a unit standing there. cost 99 = impassable. */
  TW.TERRAIN = {
    '.': { name: 'Warm sand',   cost: 1,  cover: 0,  def: 0, desc: 'Open ground. No cover, easy footing.' },
    '~': { name: 'Shallows',    cost: 2,  cover: 0,  def: 0, desc: 'Knee-deep water: costs 2 to enter. At Flood tide, non-swimmers also lose 10 hit.' },
    '=': { name: 'Deep channel',cost: 99, cover: 0,  def: 0, desc: 'Too deep to stand in. Only swimmers may enter. Pushed foes take a soaking.' },
    'C': { name: 'Coral stand', cost: 2,  cover: 15, def: 1, desc: 'Living coral: attackers lose 15 hit, defender gains +1 armour. Archers love the height.' },
    'K': { name: 'Kelp curtain',cost: 2,  cover: 20, def: 0, desc: 'Thick kelp hides a unit: attackers lose 20 hit. Volleys ignore half of it.' },
    'R': { name: 'Basalt rock', cost: 99, cover: 0,  def: 0, desc: 'Solid rock. Blocks movement; shoving a foe into it hurts.' },
    'P': { name: 'Tide pool',   cost: 1,  cover: 0,  def: 0, desc: 'Glowing pool: a unit standing here gains +10 hit and mends 2 HP each round.' }
  };

  TW.TIDES = [
    { name: 'Low',   note: 'Low tide: shallows are calm, everyone shoots true.' },
    { name: 'High',  note: 'High tide: swimmers gain +1 move; the reef feels smaller.' },
    { name: 'Flood', note: 'Flood tide: non-swimmers in shallows lose 10 hit. Push foes into the deep!' }
  ];

  /* Warden classes. range = [min, max] Manhattan. ability has its own range. */
  TW.WARDENS = {
    spear:   { cls: 'Spearwarden',  name: 'Bram',  glyph: 'S', hp: 26, atk: 8,  def: 3, move: 4, range: [1, 1], hit: 90, speed: 7, crit: 10,
               ability: 'thrust', color: '#2fd4b6',
               desc: 'Harpoon and tower shield. Piercing Thrust shoves a foe one tile — into deep water or rock for bonus hurt.' },
    tide:    { cls: 'Tidecaller',   name: 'Sella', glyph: 'T', hp: 20, atk: 7,  def: 1, move: 4, range: [1, 2], hit: 88, speed: 8, crit: 5,
               ability: 'mend', color: '#57c8ff',
               desc: 'Sings the water into shape. Tide Bolt reaches 2; Mend restores an ally and washes away poison and slow.' },
    breaker: { cls: 'Shellbreaker', name: 'Odric', glyph: 'B', hp: 28, atk: 9,  def: 4, move: 3, range: [1, 1], hit: 85, speed: 4, crit: 15,
               ability: 'crack', color: '#f2c14e',
               desc: 'A maul of fossil coral. Crack Shell ignores armour and leaves the foe Cracked (−3 armour) for everyone else.' },
    scout:   { cls: 'Lantern Scout',name: 'Pip',   glyph: 'L', hp: 19, atk: 6,  def: 1, move: 6, range: [1, 2], hit: 92, speed: 11, crit: 20, swim: true,
               ability: 'mark', color: '#ffe27a',
               desc: 'A lanternfish rider who swims the deep channels. Lantern Mark: allies gain +20 hit and +2 damage on that foe.' },
    archer:  { cls: 'Kelpstring',   name: 'Yara',  glyph: 'A', hp: 20, atk: 8,  def: 1, move: 4, range: [2, 3], hit: 88, speed: 9, crit: 15,
               ability: 'volley', color: '#9be15d',
               desc: 'Kelp-fibre longbow, range 2–3. Volley arcs over kelp and coral; standing on coral adds +2 damage.' },
    aegis:   { cls: 'Coral Aegis',  name: 'Maren', glyph: 'G', hp: 32, atk: 7,  def: 5, move: 3, range: [1, 1], hit: 88, speed: 5, crit: 5,
               ability: 'guard', color: '#ff9ecb',
               desc: 'A walking reef wall. Coral Guard wraps an ally (or herself) in a shield that absorbs the next hits.' }
  };

  TW.FOES = {
    crab:    { cls: 'Snapping Crab',  glyph: 'c', hp: 22, atk: 8,  def: 3, move: 4, range: [1, 1], hit: 86, speed: 6, crit: 10,
               desc: 'Armoured claws, sideways temper.' },
    snail:   { cls: 'War Snail',      glyph: 'w', hp: 26, atk: 7,  def: 4, move: 3, range: [1, 2], hit: 84, speed: 3, crit: 5,
               desc: 'Spits grit at range 2 and shells its friends.' },
    eel:     { cls: 'Spit Eel',       glyph: 'e', hp: 17, atk: 7,  def: 1, move: 5, range: [1, 2], hit: 88, speed: 10, crit: 10, swim: true,
               desc: 'Swims the deep; its spit Slows (−2 move) whatever it hits.' },
    urchin:  { cls: 'Urchin Brute',   glyph: 'u', hp: 30, atk: 10, def: 4, move: 3, range: [1, 1], hit: 82, speed: 4, crit: 10,
               desc: 'A slow ball of spears. Do not hug.' },
    jelly:   { cls: 'Jelly Drifter',  glyph: 'j', hp: 18, atk: 6,  def: 0, move: 4, range: [1, 2], hit: 90, speed: 8, crit: 5, swim: true,
               desc: 'Stings at range 2 and leaves Poison (3 HP a round).' },
    captain: { cls: 'Hermit Captain', glyph: 'H', hp: 42, atk: 11, def: 5, move: 3, range: [1, 1], hit: 88, speed: 6, crit: 15, boss: true,
               desc: 'Boss of the dry dock. Rallies nearby foes (+2 attack) and hits like a falling mast.' }
  };

  TW.ABILITIES = {
    thrust: { name: 'Piercing Thrust', range: [1, 1], cooldown: 2, target: 'foe',
              desc: 'Attack and push the foe 1 tile. Deep water or rock behind it: +4 damage and Slowed.' },
    mend:   { name: 'Mend',            range: [0, 3], cooldown: 2, target: 'ally',
              desc: 'Heal an ally for 10 HP and cleanse poison and slow.' },
    crack:  { name: 'Crack Shell',     range: [1, 1], cooldown: 3, target: 'foe',
              desc: 'Attack ignoring armour; the foe is Cracked (−3 armour, 2 rounds).' },
    mark:   { name: 'Lantern Mark',    range: [1, 3], cooldown: 2, target: 'foe',
              desc: 'Mark a foe: allies gain +20 hit and +2 damage against it (2 rounds). Always lands.' },
    volley: { name: 'Kelp Volley',     range: [2, 3], cooldown: 2, target: 'foe',
              desc: 'Arcing shot: ignores half of cover, +2 damage. Best from coral.' },
    guard:  { name: 'Coral Guard',     range: [0, 2], cooldown: 3, target: 'ally',
              desc: 'Give an ally a 10 HP coral shield that absorbs damage first.' }
  };

  /* Three reefs. Rows are 12 wide, 9 tall. Wardens deploy west, foes east. */
  TW.MAPS = [
    {
      name: 'Reef 1 · Shallows of the First Bell',
      objective: 'Defeat all 4 foes. Learn the ground: coral and kelp are cover, deep water is a wall — and a weapon.',
      rows: [
        '....~~......',
        '..K.~~..C...',
        '....~~......',
        '.C..~~..K.R.',
        '....PP......',
        '.K..~~...C..',
        '....~~......',
        '..C.~~..K...',
        '....~~......'
      ],
      wardens: [[1,1],[1,3],[0,4],[2,5],[1,7],[0,6]],
      foes: [['crab',9,2],['eel',10,4],['crab',9,6],['snail',11,4]]
    },
    {
      name: 'Reef 2 · The Kelp Cathedral',
      objective: 'Defeat all 5 foes among the kelp pillars. Mark the urchin, crack its shell, then volley it down.',
      rows: [
        '..K....K....',
        '.K..CC...K..',
        '....~~......',
        '.K..~~..K.R.',
        '....PP..C...',
        '.K..~~......',
        '....~~..K...',
        '..C....K..C.',
        '....K.......'
      ],
      wardens: [[1,1],[1,3],[0,4],[2,6],[1,7],[0,5]],
      foes: [['urchin',9,4],['eel',10,2],['jelly',10,6],['crab',8,7],['eel',11,4]]
    },
    {
      name: 'Reef 3 · The Hermit Captain’s Dry Dock',
      objective: 'Break the Hermit Captain and his 4 crew. He rallies his own — pull him off the coral and shove him deep.',
      rows: [
        '....R.......',
        '..K....C..K.',
        '....==......',
        '.C..==..R...',
        '....PP..C...',
        '.K..==......',
        '....==..K...',
        '..C....C....',
        '.......R....'
      ],
      wardens: [[1,1],[1,3],[0,4],[2,6],[1,7],[0,5]],
      foes: [['captain',9,4],['urchin',8,2],['snail',11,3],['jelly',10,6],['crab',8,7]]
    }
  ];

  TW.WARDEN_ORDER = ['spear', 'tide', 'breaker', 'scout', 'archer', 'aegis'];
})();
