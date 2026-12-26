/* ============================================================
   DATA — NARUTO CARD GAME (Bandai) revealed cards (pre-release)
   Sources: naruto-cardgame.com, official Overview Trailer,
   Gen Con 2026 English demo cards (transcribed). See research/bandai.
   ============================================================ */
(function () {
  const NS = window.NTCG = window.NTCG || {};
  const B = 'https://www.naruto-cardgame.com';

  // Official art sources. box = [x, y, w, h] of the card face inside the source image.
  const SRC = {
    leaders: { url: B + '/images/welcome/feature_img02_en.webp?v1', w: 610, h: 458 },
    naruto_leader: { url: B + '/images/welcome/type_img01_en.webp', w: 439, h: 341 },
    ino_shika: { url: B + '/images/welcome/type_img02_en.webp', w: 568, h: 362 },
    gamabunta: { url: B + '/images/welcome/type_img03_en.webp', w: 439, h: 340 },
    chakra: { url: B + '/images/welcome/type_img04_en.webp', w: 439, h: 341 },
    summon: { url: B + '/images/welcome/type_img05_en.webp', w: 439, h: 341 },
    ino: { url: B + '/images/welcome/feature_img03_en.webp', w: 610, h: 458 },
  };
  const gallery = n => ({ url: `${B}/images/welcome/card/en/card${n}.webp${n === '02' ? '?v1' : ''}`, w: 600, h: 838, box: [0, 0, 600, 838] }); // full official showcase card (its printed stats are placeholders; real values are in the text panel)
  const face = (src, box) => Object.assign({}, SRC[src], { box });

  NS.ASSETS = {
    keyArt: B + '/images/top/mv.webp',
    swirl: B + '/images/common/bg_pc.webp',
    swirlPage: B + '/images/page/bg_pc.webp',
    playmat: B + '/images/welcome/pc/mv_bg.webp',
    welcome: B + '/images/top/welcome_bg.webp',
    logo: B + '/images/common/logo.webp',
    logoNaruto: B + '/images/welcome/logo_naruto_en.webp?v1',
    kishimoto: B + '/images/top/comment_en.webp',
    video: B + '/video/pv_en.mp4',
    chakraFace: { url: 'cards/hd/C-001.webp', full: true },
    summonFace: { url: 'cards/hd/S-001.webp', full: true },
  };
  // Chakra and Summon card art (cosmetic; every version has the same text). 'sample' is the first image Bandai showed
  // (July 2026); the others are the printings revealed in October 2026 for the Premium Card Collection vol.00 CHAKRA
  // and the CP-001 convention promo. Picked in Settings.
  const NEWS = B + '/en/images/news/premier-demo-deck-event/';
  NS.CHAKRA_ARTS = [
    { id: 'sample', name: 'First sample (swirl)', face: NS.ASSETS.chakraFace },
    { id: 'C-001', name: 'C-001 Naruto Uzumaki', face: { url: NEWS + 'C-001.webp', full: true } },
    { id: 'C-002', name: 'C-002 Sasuke Uchiha', face: { url: NEWS + 'C-002.webp', full: true } },
    { id: 'C-003', name: 'C-003 Sakura Haruno', face: { url: NEWS + 'C-003.webp', full: true } },
    { id: 'C-004', name: 'C-004 Kakashi Hatake', face: { url: NEWS + 'C-004.webp', full: true } },
    { id: 'C-005', name: 'C-005 Gaara', face: { url: NEWS + 'C-005.webp', full: true } },
    { id: 'CP-001', name: 'CP-001 convention promo', face: { url: B + '/jp/images/news/premier-demo-deck-event/CP-001.webp', full: true } },
  ];
  NS.SUMMON_ARTS = [
    { id: 'sample', name: 'First sample (silhouette)', face: NS.ASSETS.summonFace },
    { id: 'S-001', name: 'S-001 Naruto Uzumaki', face: { url: NEWS + 'S-001.webp', full: true } },
  ];

  // mode: 'face' = real official card face (text printed on it),
  //       'art'  = official illustration with simulator frame,
  //       'plain'= art not revealed yet (simulator frame only)
  const C = [
    // ---------------- RED (Naruto) ----------------
    {
      id: 'N-001', type: 'leader', name: 'Naruto Uzumaki', color: 'red', dmg: 1, pow: 3, life: 15, rarity: 'L',
      traits: ['Wind', 'Jinchuriki', 'Hidden Leaf Village', 'Team 7'],
      text: [
        '[Activate: Main] Flip 1 of your CHAKRA face-down and choose 1 Character: The chosen card gets +3 power during this turn.',
        '[Recovery] If it is your second turn or later, rest this card and flip all of your CHAKRA face-up.',
      ],
      mode: 'face', conf: 'official',
    },
    {
      id: 'N-003', type: 'ex', name: 'Naruto Uzumaki', color: 'red', dmg: 4, pow: 11, hp: 10, rarity: 'SR',
      traits: ['Wind', 'Jinchuriki', 'Hidden Leaf Village', 'Team 7'],
      text: [
        'This card cannot be summoned normally.',
        '[Summon Requirements] Place 2 of your Characters with 10 or more power in your trash.',
        '[Rush] (This card can attack on the turn in which it is summoned.)',
        '[On Summon] Summon up to 1 card with the same name as this card from your deck or trash with its effects negated.',
      ],
      mode: 'face', conf: 'trailer', updated: 'Summon Requirements now need 2 Characters with 10+ power; DMG 3 to 4.', dmgNote: true,
    },
    {
      id: 'N-004', type: 'character', name: 'Naruto Uzumaki', color: 'red', dmg: 1, pow: 5, hp: 4, rarity: 'R',
      traits: ['Special', 'Jinchuriki', 'Hidden Leaf Village', 'Team 7'],
      support: { name: 'Rasengan', cost: 2, timing: 'main', text: 'K.O. all Characters.' },
      mode: 'face', conf: 'demo',
    },
    {
      id: 'N-005', type: 'ex', name: 'Gamabunta', color: 'red', dmg: 3, pow: 10, hp: 8, rarity: 'C',
      traits: ['Water', 'Hidden Leaf Village', 'Toad'],
      text: [
        'This card cannot be summoned normally.',
        '[Summon Requirements] Place 1 of your Characters with 10 or more power in your trash.',
        '[On Summon] Summon up to 1 [Jiraiya] Character from your deck or trash.',
      ],
      mode: 'face', conf: 'trailer', updated: 'On Summon now brings a Jiraiya from your deck or trash (was a Naruto, Jiraiya or Minato from the trash); DMG 2 to 3.', dmgNote: true,
    },
    {
      id: 'N-006', type: 'character', name: 'Jiraiya', color: 'red', dmg: 1, pow: 7, hp: 4, rarity: 'SR',
      traits: ['Fire', 'The Legendary Sannin', 'Hidden Leaf Village'],
      support: { name: 'Fire Style: Toad Flame Bombs', cost: 2, timing: 'oppAttack', text: 'Choose up to 2 rested Characters: K.O. the chosen cards.' },
      mode: 'face', conf: 'demo',
    },
    {
      id: 'N-007', type: 'character', name: 'Minato Namikaze', color: 'red', dmg: 2, pow: 8, hp: 8, rarity: 'SR',
      traits: ['Special', 'Hidden Leaf Village', 'The Five Kage'],
      text: ['[Your Turn] If this Character has 10 or more power, this Character gains [Rush].'],
      mode: 'face', conf: 'trailer', updated: 'New traits: Special / Hidden Leaf Village / The Five Kage.', minor: true,
    },
    {
      id: 'N-008', type: 'character', name: 'Shikamaru Nara', color: 'red', dmg: 1, pow: 6, hp: 4, rarity: 'C',
      traits: ['Special', 'Hidden Leaf Village', 'Team 10'],
      support: { name: 'Shadow Possession Jutsu', cost: 1, timing: 'oppAttack', text: 'Summon this card and interrupt that attack.' },
      mode: 'face', conf: 'official',
    },
    {
      id: 'N-009', type: 'character', name: 'Kakashi Hatake', color: 'red', dmg: 1, pow: 7, hp: 4, rarity: 'R',
      traits: ['Lightning', 'Hidden Leaf Village', 'Team 7'],
      support: { name: 'Lightning Blade', cost: 1, timing: 'supportActivated', text: 'Negate that card. Then, reduce your life by 1.' },
      mode: 'face', conf: 'trailer', updated: 'Lightning Blade now costs you 1 Life (was 2).',
    },
    {
      id: 'N-011', type: 'character', name: 'Ino Yamanaka', color: 'red', dmg: 3, pow: 7, hp: 7, rarity: 'C',
      traits: ['Special', 'Hidden Leaf Village', 'Team 10'],
      mode: 'face', conf: 'trailer', updated: 'Now a vanilla Character: no ability, POW 7 / HP 7 (was POW 5 / HP 8 with the Ino-Shika-Cho formation); DMG 2 to 3.', dmgNote: true,
    },
    {
      id: 'N-002', type: 'character', name: 'Choji Akimichi', color: 'red', dmg: 1, pow: 7, hp: 3, rarity: 'C',
      traits: ['Taijutsu', 'Hidden Leaf Village', 'Team 10'],
      support: { name: 'Expansion Jutsu', cost: 1, timing: 'quick', text: "Choose 1 Character: Summon this card, and the chosen card's power is doubled during this turn." },
      mode: 'face', conf: 'demo',
    },
    {
      id: 'N-020', type: 'character', name: 'Sakura Haruno', color: 'blue', dmg: 1, pow: 6, hp: 4, rarity: 'R',
      traits: ['Taijutsu', 'Hidden Leaf Village', 'Team 7'],
      support: { name: 'Cha!', cost: 1, timing: 'oppAttack', text: "Choose 1 Character: Return the chosen card to the owner's hand." },
      mode: 'face', conf: 'demo',
    },
    {
      id: 'N-010', type: 'character', name: 'Hinata Hyuga', color: 'red', dmg: 1, pow: 5, hp: 5, rarity: 'R',
      traits: ['Hyuga Clan', 'Hidden Leaf Village', 'Team 8'],
      support: { name: '[8-TRIGRAM] Air Palm', cost: 1, timing: 'oppAttack', text: 'Choose 1 non-EX Character: K.O. the chosen card.' },
      mode: 'face', conf: 'trailer', updated: 'Card number is now N-010 (was N-018, which is now Karin).', minor: true,
    },
    // ---------------- BLUE (Sasuke) ----------------
    {
      id: 'N-012', type: 'leader', name: 'Sasuke Uchiha', color: 'blue', dmg: 1, pow: 3, life: 15, rarity: 'L',
      traits: ['Fire', 'Lightning', 'Uchiha Clan', 'The Taka'],
      text: [
        '[Activate: Main] [Once Per Turn] Draw 1 card and place 1 card from your hand on the top of your deck.',
        '[Recovery] If it is your second turn or later, rest this card and flip all of your CHAKRA face-up.',
      ],
      mode: 'face', conf: 'official',
    },
    {
      id: 'N-018', type: 'character', name: 'Karin', color: 'blue', dmg: 1, pow: 4, hp: 6, rarity: 'C',
      traits: ['Special', 'The Taka'],
      support: { name: 'Hurry up and bite me!', cost: 1, timing: 'oppAttack', text: 'Summon this card. Then, increase your life by 2.' },
      mode: 'face', conf: 'trailer', updated: 'Card number is now N-018 (was N-010, which is now Hinata). Same effect, new wording.', minor: true,
    },
    {
      id: 'N-013', type: 'character', name: 'Itachi Uchiha', color: 'blue', dmg: 2, pow: 8, hp: 8, rarity: 'SR',
      traits: ['Fire', 'Genjutsu', 'Uchiha Clan', 'Akatsuki'],
      text: ['[On Summon] Choose 1 Leader or Character: Reveal the top card of your deck, and if the revealed card has the {Uchiha Clan} type, the chosen card cannot attack during your opponent\'s next turn.'],
      mode: 'face', conf: 'trailer', updated: 'Trait Illusion is now Genjutsu. Same effect.', minor: true,
    },
    {
      id: 'N-014', type: 'ex', name: 'Sasuke Uchiha', color: 'blue', dmg: 4, pow: 10, hp: 11, rarity: 'SR',
      traits: ['Fire', 'Lightning', 'Uchiha Clan', 'The Taka'],
      text: [
        'This card cannot be summoned normally.',
        '[Summon Requirements] Place 2 of your Characters in your trash.',
        '[Rush] (This card can attack on the turn in which it is summoned.)',
        '[On Summon] Choose 1 Leader or Character: the chosen card cannot attack during your opponent\'s next turn.',
      ],
      mode: 'face', conf: 'trailer', updated: 'Summon Requirements are now any 2 Characters (was 1 plus 1 The Taka); On Summon now stops 1 Leader or Character from attacking next turn (was K.O. 1 Character); DMG 3 to 4.', dmgNote: true,
    },
    {
      id: 'N-016', type: 'character', name: 'Shisui Uchiha', color: 'blue', dmg: 1, pow: 5, hp: 6, rarity: 'R',
      traits: ['Illusion', 'Uchiha Clan', 'Hidden Leaf Village'],
      support: { name: 'Koto Amatsukami', cost: 1, timing: 'supportActivated', text: 'Negate that card. Then, reduce your life by 1.' },
      mode: 'face', conf: 'trailer', updated: 'Koto Amatsukami now costs you 1 Life (it used to stop your Chakra flipping face-up until the end of your next turn).',
    },
    {
      id: 'N-019', type: 'character', name: 'Jugo', color: 'blue', dmg: 3, pow: 7, hp: 7, rarity: 'C',
      traits: ['Special', 'The Taka'],
      mode: 'face', conf: 'trailer', updated: 'Now a vanilla Character: no ability, POW 7 / HP 7 (was POW 9 with a [When Attacking] reveal); DMG 2 to 3.', dmgNote: true,
    },
    {
      id: 'N-021', type: 'character', name: 'Suigetsu Hozuki', color: 'blue', dmg: 1, pow: 5, hp: 5, rarity: 'C',
      traits: ['Water', 'The Taka'],
      support: { name: 'Water Transformation Jutsu', cost: 1, timing: 'quick', text: 'Summon this card. Then, look at the top card of your deck and place it on the top or bottom of your deck.' },
      mode: 'face', conf: 'trailer', updated: 'Water Transformation Jutsu now looks at your top card (it used to shield a Character from Supports).',
    },
    {
      id: 'N-022', type: 'ex', name: 'Manda', color: 'blue', dmg: 3, pow: 8, hp: 10, rarity: 'C',
      traits: ['Special', 'Python'],
      text: [
        'This card cannot be summoned normally.',
        '[Summon Requirements] Place 1 of your Characters in your trash.',
        '[On Summon] Reveal the top card of your deck, and if the revealed card is a non-EX Character, summon that card.',
      ],
      mode: 'face', conf: 'trailer', updated: 'Trait Snake is now Python; DMG 2 to 3.', dmgNote: true,
    },
    {
      id: 'N-015', type: 'character', name: 'Sasuke Uchiha', color: 'blue', dmg: 1, pow: 4, hp: 5, rarity: 'R',
      traits: ['Lightning', 'Uchiha Clan'],
      support: { name: 'Chidori: One Thousand Birds', cost: 2, timing: 'main', text: 'K.O. all Characters.' },
      mode: 'face', conf: 'demo',
    },
    {
      id: 'N-017', type: 'character', name: 'Orochimaru', color: 'blue', dmg: 1, pow: 4, hp: 7, rarity: 'SR',
      traits: ['Special', 'The Legendary Sannin', 'Hidden Sound Village'],
      support: { name: 'Striking Shadow Snake', cost: 2, timing: 'oppAttack', text: 'Choose up to 2 rested Characters: K.O. the chosen cards.' },
      mode: 'face', conf: 'demo',
    },
  ];

  const TIMING = {
    main: '[During Your Main]',
    oppAttack: "[During Your Opponent's Attack]",
    quick: '[Quick]',
    supportActivated: '[Support Activated]',
  };

  // House rules: every rule Bandai has not published yet. Editable in Settings.
  // Defaults follow the community "Naruto Card Game Rulebook v1.4" (The Lookout / fan Discord, from Gen Con demos).
  NS.HOUSE_DEFAULTS = {
    deckSize: 30,        // Gen Con demo decks: 30 cards (official retail decks: 50)
    copyLimit: 3,        // demo decks ran 3 copies of each card
    handSize: 5,
    mulligan: true,      // only the second player may mulligan
    drawPerTurn: 2,      // everyone draws 2 ...
    firstTurnDraw: 1,    // ... except the first player's very first draw
    firstPlayerDraws: true,
    firstRoundAttacks: false, // neither player can attack during their first turn (even with Rush)
    handSupports: true,  // turn player may activate Supports from hand
    damagePersists: true,     // damage stays on a Character until end of turn
    charLimit: 5,
    battle: 'powVsHp',   // attacker POW >= target HP -> K.O.
    exUsesSummonCard: false,
    setLimitPerTurn: 0,  // 0 = unlimited (area max 5)
    deckOutLoses: true,
    leaderCanAttack: true,
    attackRestedOnly: true,
    clock: true,         // online only: 20 min per player, 3 min per turn, 1 min per answer in the opponent's turn
  };

  // Retail Leaders, revealed December 2026 on naruto-cardgame.com for the STARTER DECKs ST-01 / ST-02 / ST-03
  // (June 25, 2027). Text checked against the official card faces. 20 Life; every ability once per turn. Their art is
  // linked from the official site (img). Gaara (green) has no green deck yet.
  const P = B + '/en/images/products/decks/';
  C.push(
    {
      id: 'ST01-001', type: 'leader', name: 'Naruto Uzumaki', color: 'red', dmg: 1, pow: 3, life: 20, rarity: 'L',
      traits: ['Wind', 'Hidden Leaf Village', 'Team 7', 'Jinchuriki'],
      text: [
        '[Activate: Main] [Once Per Turn] Flip 1 of your CHAKRA cards face-down and choose 1 Character: The chosen card gets +3 Power during this turn.',
        '[Recovery] From your second turn or later, rest this card and flip all of your CHAKRA cards face-up.',
      ],
      mode: 'face', conf: 'official', retail: 'ST-01', img: P + 'st01/card01.webp',
    },
    {
      id: 'ST02-001', type: 'leader', name: 'Sasuke Uchiha', color: 'blue', dmg: 1, pow: 3, life: 20, rarity: 'L',
      traits: ['Fire', 'Lightning', 'Rogue Ninja'],
      text: [
        '[Activate: Main] [Once Per Turn] Flip 1 of your CHAKRA cards face-down: Draw 1 card, then exile 1 card from your hand.',
        '[Recovery] From your second turn or later, rest this card and flip all of your CHAKRA cards face-up.',
      ],
      mode: 'face', conf: 'official', retail: 'ST-02', img: P + 'st02/card01.webp',
    },
    {
      id: 'ST03-001', type: 'leader', name: 'Gaara', color: 'green', dmg: 1, pow: 3, life: 20, rarity: 'L',
      traits: ['Wind', 'Earth', 'Hidden Sand Village', 'The Five Kage'],
      text: [
        '[Activate: Main] [Once Per Turn] Flip 1 of your CHAKRA cards face-down: If you have 1 or fewer Characters, set your Summon card as active.',
        '[Recovery] From your second turn or later, rest this card and flip all of your CHAKRA cards face-up.',
      ],
      mode: 'face', conf: 'official', retail: 'ST-03', img: P + 'st03/card01.webp',
    },
  );

  const STARTERS = [
    {
      id: 'st-red', name: 'Will of Fire (Red)', leader: 'N-001', color: 'red',
      desc: 'Naruto leader. The red demo deck: 3 of each red card. Power up to 10 for EX Naruto and Gamabunta, Rasengan and Minato.',
      cards: { 'N-002': 3, 'N-003': 3, 'N-004': 3, 'N-005': 3, 'N-006': 3, 'N-007': 3, 'N-008': 3, 'N-009': 3, 'N-011': 3, 'N-010': 3 },
    },
    {
      id: 'st-blue', name: 'Path of Revenge (Blue)', leader: 'N-012', color: 'blue',
      desc: 'Sasuke leader. The blue demo deck: 3 of each blue card. Team Taka, Uchiha genjutsu, Chidori, EX Sasuke and Manda.',
      cards: { 'N-018': 3, 'N-013': 3, 'N-014': 3, 'N-015': 3, 'N-016': 3, 'N-017': 3, 'N-019': 3, 'N-020': 3, 'N-021': 3, 'N-022': 3 },
    },
  ];

  // the demo decks with the retail Leaders (the same 30 cards): kept apart from STARTERS, which training and tests use
  NS.RETAIL_STARTERS = [
    Object.assign({}, STARTERS[0], { id: 'st-red-retail', name: 'Will of Fire (Retail Naruto)', leader: 'ST01-001', desc: 'The red demo deck led by the retail ST-01 Naruto: 20 Life, +3 Power once per turn.' }),
    Object.assign({}, STARTERS[1], { id: 'st-blue-retail', name: 'Path of Revenge (Retail Sasuke)', leader: 'ST02-001', desc: 'The blue demo deck led by the retail ST-02 Sasuke: 20 Life, draw 1 then exile 1, once per turn.' }),
  ];

  // real card faces (scans from the ExBurst card database), hosted with the game; retail cards link the official image
  C.forEach(c => { c.art = { url: c.img || 'cards/hd/' + c.id + '.webp', full: true }; });
  NS.CARD_DATA = C;
  NS.TIMING = TIMING;
  NS.STARTERS = STARTERS;
})();
