// Pixel art, authored as ASCII so the game stays zero-build and asset-free.
// Each sprite: rows of palette characters ('.' = transparent). Pre-rendered to canvases at load.
(function () {
  const DH = (window.DH = window.DH || {});
  const SP = {};
  const cache = {};

  const PAL = {
    c: '#3ef0e0', C: '#1fa89e', w: '#eaffff', k: '#062226', r: '#ff4d5e', R: '#a01828', p: '#b06bff', P: '#6a35b8',
    m: '#ff5ad0', M: '#a02a80', y: '#ffe14a', Y: '#b89a1e', g: '#8a8f98', G: '#4a4f58', a: '#ffc24a', o: '#ff9a3d',
    O: '#b85a12', n: '#5bff8a', N: '#22a04a', t: '#3ef0e0', T: '#167a72', b: '#4ab8ff', B: '#1e5fa8', d: '#0e1c20',
    s: '#31454a', S: '#1c2b2f', l: '#5bff8a', e: '#ff4d5e', h: '#c8d2d6', L: '#d2ff00', q: '#ffc3ff', v: '#b496f0', W: '#ffffff', x: '#000000',
  };

  const ART = {
    av_resolver0: [
      '....cccc....',
      '...cccccc...',
      '..cwwwwwwc..',
      '..cwkwwkwc..',
      '..cwwwwwwc..',
      '...cccccc...',
      '..CccccccC..',
      '.CCccccccCC.',
      '.CCccccccCC.',
      '..CccccccC..',
      '...cc..cc...',
      '...cc..cc...',
      '...CC..CC...',
    ],
    av_resolver1: [
      '....cccc....',
      '...cccccc...',
      '..cwwwwwwc..',
      '..cwkwwkwc..',
      '..cwwwwwwc..',
      '...cccccc...',
      '..CccccccC..',
      '.CCccccccCC.',
      '.CCccccccCC.',
      '..CccccccC..',
      '...cc..cc...',
      '..cc....cc..',
      '..CC....CC..',
    ],
    av_pid10: [
      '.....ww.....',
      '.....cc.....',
      '..cccccccc..',
      '..ckkwkkkc..',
      'CCckwwkkkcCC',
      '..ckkwkkkc..',
      'CCckwwwkkcCC',
      '..cccccccc..',
      'CCccccccccCC',
      '..CCCCCCCC..',
      '............',
      '...cc..cc...',
      '...CC..CC...',
    ],
    av_pid11: [
      '.....cc.....',
      '.....cc.....',
      '..cccccccc..',
      '..ckkwkkkc..',
      'CCckwwkkkcCC',
      '..ckkwkkkc..',
      'CCckwwwkkcCC',
      '..cccccccc..',
      'CCccccccccCC',
      '..CCCCCCCC..',
      '............',
      '..cc....cc..',
      '..CC....CC..',
    ],
    av_cursor0: [
      '..cccccccc..',
      '..cccccccc..',
      '..cwwccwwc..',
      '..cwkccwkc..',
      '..cccccccc..',
      '..cccccccc..',
      '..cccccccc..',
      '..cccccccc..',
      '..cccccccc..',
      '..CCCCCCCC..',
      '............',
      'wwwwwwwwwwww',
      'CCCCCCCCCCCC',
    ],
    av_cursor1: [
      '..cccccccc..',
      '..cccccccc..',
      '..cwwccwwc..',
      '..cwkccwkc..',
      '..cccccccc..',
      '..cccccccc..',
      '..cccccccc..',
      '..cccccccc..',
      '..cccccccc..',
      '..CCCCCCCC..',
      '............',
      '............',
      'CCCCCCCCCCCC',
    ],
    av_goblin0: [
      '............',
      '....cccc....',
      '...cccccc...',
      '...cccccc...',
      'cCCwkcckwCCc',
      '.cCwwccwwCc.',
      '..cckwwkcc..',
      '...cccccc...',
      '..CccccccC..',
      '.CCccccccCC.',
      '...cccccc...',
      '..cc....cc..',
      '.CC......CC.',
    ],
    av_goblin1: [
      '............',
      '....cccc....',
      '...cccccc...',
      '...cccccc...',
      'cCCwkcckwCCc',
      '.cCwwccwwCc.',
      '..cckwwkcc..',
      '...cccccc...',
      '..CccccccC..',
      '.CCccccccCC.',
      '...cccccc...',
      '...cc..cc...',
      '...CC..CC...',
    ],
    av_wizard0: [
      '....cccc....',
      '...cccccc...',
      '.hhcccccchh.',
      'hhckwkkwkchh',
      'hhcccccccchh',
      '.wwwwwwwwww.',
      '.wwwwwwwwww.',
      '..wwwwccck..',
      '..kwwwccck..',
      '.CkwwcccckC.',
      '..CCwCCCCC..',
      '...CC..CC...',
      '...hh..hh...',
    ],
    av_wizard1: [
      '....cccc....',
      '...cccccc...',
      '.hhcccccchh.',
      'hhckwkkwkchh',
      'hhcccccccchh',
      '.wwwwwwwwww.',
      '.wwwwwwwwww.',
      '..wwwwccck..',
      '..kwwwccck..',
      '.CkwwcccckC.',
      '..CCwCCCCC..',
      '..CC....CC..',
      '..hh....hh..',
    ],
    av_shepherd0: [
      '........hhh.',
      '...cccc.h.h.',
      '..cccccc..h.',
      '..cwwwwc..h.',
      '..ckwwkc..h.',
      '..cwwwwc..h.',
      '...cccc...h.',
      '..cccccccCh.',
      '.Cccccccc.h.',
      '.CccccccCCh.',
      'CCcccccccCh.',
      'CCCCCCCCCCh.',
      '..cc..cc..h.',
    ],
    av_shepherd1: [
      '........hhh.',
      '...cccc.h.h.',
      '..cccccc..h.',
      '..cwwwwc..h.',
      '..ckwwkc..h.',
      '..cwwwwc..h.',
      '...cccc...h.',
      '..cccccccCh.',
      '.Cccccccc.h.',
      '.CccccccCCh.',
      'CCcccccccCh.',
      'CCCCCCCCCCh.',
      '.cc....cc.h.',
    ],
    hat_headset: [
      '..hhhhhh..',
      '.hh....hh.',
      'bb......bb',
      'bb......bb',
      'bb......bb',
    ],
    hat_hardhat: [
      '...hwwh...',
      '..hwwwwh..',
      '.hwwwwwwh.',
      'hhhhhhhhhh',
    ],
    hat_party: [
      '..WW..',
      '..qq..',
      '..bb..',
      '.qqqq.',
      '.bbbb.',
      'qqqqqq',
    ],
    hat_propeller: [
      'hhh..hhh',
      '...ww...',
      '..bbvv..',
      '.bbbvvv.',
      'BBBBBBBB',
    ],
    hat_cone: [
      '...LL...',
      '...LL...',
      '..WWWW..',
      '..LLLL..',
      '.WWWWWW.',
      '.LLLLLL.',
      'LLLLLLLL',
    ],
    bug0: [
      '.r........r.',
      '..r......r..',
      '...rrrrrr...',
      '..rrrrrrrr..',
      '.rrwrrrrwrr.',
      'rrrkrrrrkrrr',
      'r.rrrrrrrr.r',
      'r.r......r.r',
      '...rr..rr...',
    ],
    bug1: [
      '..r......r..',
      '...r....r...',
      '...rrrrrr...',
      '..rrrrrrrr..',
      '.rrwrrrrwrr.',
      'rrrkrrrrkrrr',
      '.rrrrrrrrrr.',
      '..r......r..',
      '.r........r.',
    ],
    nullptr0: [
      '...mmmm...',
      '..m....mm.',
      '.m....mm.m',
      '.m...mm..m',
      '.m..mm...m',
      '.m.mm....m',
      '.mmm....m.',
      '..mm...m..',
      '...mmmm...',
    ],
    race0: [
      '.....yyy..',
      '....yyy...',
      '...yyy....',
      '..yyyyyy..',
      '.....yyy..',
      '....yyy...',
      '...yyy....',
      '..yyy.....',
      '.yy.......',
      '.y........',
    ],
    deprecated0: [
      '...gggggggg...',
      '..gggggggggg..',
      '.gggggggggggg.',
      '.ggkkkkkkkkgg.',
      '.ggkaakkaakgg.',
      '.ggkakkkkakgg.',
      '.ggkkkaakkkgg.',
      '.ggkkkkkkkkgg.',
      '.gggggggggggg.',
      '.gGGggggggGGg.',
      '.gggggggggggg.',
      'GGGGGGGGGGGGGG',
      'GGGGGGGGGGGGGG',
    ],
    breaking0: [
      'o............o',
      'oo..........oo',
      '.ooo......ooo.',
      '..oooooooooo..',
      '..oooooooooo..',
      '.oowwoooowwoo.',
      '.ookwoooowkoo.',
      '.oooooooooooo.',
      '..ooooOOoooo..',
      '..oooooooooo..',
      '...ooo..ooo...',
      '...OO....OO...',
    ],
    forkbomb0: [
      '.nn..nn..nn.',
      '.nn..nn..nn.',
      '.nn..nn..nn.',
      '..nn.nn.nn..',
      '...nnnnnn...',
      '....nnnn....',
      '...nnnnnn...',
      '..nnnnnnnn..',
      '..nnknnknn..',
      '..nnnnnnnn..',
      '...NnnnnN...',
      '....NNNN....',
    ],
    cycle0: [
      '....tttt....',
      '..tttttttt..',
      '.ttt....ttt.',
      '.tt......tt.',
      'tt...ww...tt',
      'tt..wwww..tt',
      'tt..wwww..tt',
      'tt...ww...tt',
      '.tt......tt.',
      '.ttt....ttt.',
      '..tttttttt..',
      '....tttt....',
    ],
    imposter0: [
      '....nn....',
      '...nnnn...',
      '..nnnnnn..',
      '.nnWnnWnn.',
      '.nnknnknn.',
      '.nnnnnnnn.',
      '.nWrWrWrn.',
      '..nrrrrn..',
      '...nnnn...',
      '....nn....',
    ],
    commit: [
      '...n...',
      '..nnn..',
      '.nnWnn.',
      'nnWnnnn',
      '.nnnnN.',
      '..nNN..',
      '...N...',
    ],
    heal: [
      '.hhhhhh..',
      '.hrrrrhhh',
      '.hrrrrh.h',
      '.hrrrrhhh',
      '.hrrrrh..',
      '.hhhhhh..',
      '..GGGG...',
    ],
    duck: [
      '..yy...',
      '.yyky..',
      '.yyyoo.',
      'yyyyy..',
      'yyyyyy.',
      '.yyyy..',
    ],
    rack: [
      'SSSSSSSSSSSSSSSS',
      'SssssssssssssssS',
      'SsddddddddddddsS',
      'SsdlddddddddedsS',
      'SsddddddddddddsS',
      'SssssssssssssssS',
      'SsddddddddddddsS',
      'SsdddlddddddddsS',
      'SsddddddddddddsS',
      'SssssssssssssssS',
      'SsddddddddddddsS',
      'SsdlddddddadddsS',
      'SsddddddddddddsS',
      'SssssssssssssssS',
      'SSSSSSSSSSSSSSSS',
      'dddddddddddddddd',
    ],
    terminal: [
      '..ssssssssssssssss..',
      '.sSSSSSSSSSSSSSSSSs.',
      '.sSkkkkkkkkkkkkkkSs.',
      '.sSknnnkkkkkkkkkkSs.',
      '.sSkkkkkkkkkkkkkkSs.',
      '.sSknnnnnnkkkkkkkSs.',
      '.sSkkkkkkkkkkkkkkSs.',
      '.sSknnnnkkkkkkkkkSs.',
      '.sSkkkkkkkkkkkkkkSs.',
      '.sSknnkkkkkkkkkkkSs.',
      '.sSkkkkkkkkkkkkkkSs.',
      '.sSSSSSSSSSSSSSSSSs.',
      '..ssssssssssssssss..',
      '.......ssssss.......',
      '.......ssssss.......',
      '.....ssssssssss.....',
      '....SSSSSSSSSSSS....',
    ],
    boss: [
      '........................',
      '..hh................hh..',
      '..hhh..............hhh..',
      '...hhssssssssssssssshh..',
      '....ssssssssssssssss....',
      '...ssddddddddddddddss...',
      '...sdllddllddaaddllds...',
      '...ssddddddddddddddss...',
      '...ssssssssssssssssss...',
      '...sseeeesssssseeeess...',
      '...sseWWesssssseWWess...',
      '...sseeeesssssseeeess...',
      '...ssssssssssssssssss...',
      '...ssddddddddddddddss...',
      '...sdllddaaddllddllds...',
      '...ssddddddddddddddss...',
      '...ssssssssssssssssss...',
      '...sskkkkkkkkkkkkkkss...',
      '...sskWkWkWkWkWkWkkss...',
      '...sskkWkWkWkWkWkkkss...',
      '...ssssssssssssssssss...',
      '....ssssssssssssssss....',
      '....ss....ssss....ss....',
      '...sss....ssss....sss...',
    ],
  };

  function render(rows, pal, solid) {
    const w = Math.max(...rows.map((r) => r.length)), h = rows.length;
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const ctx = cv.getContext('2d');
    for (let y = 0; y < h; y++) for (let x = 0; x < rows[y].length; x++) {
      const ch = rows[y][x];
      if (ch === '.') continue;
      ctx.fillStyle = solid || pal[ch] || '#f0f';
      ctx.fillRect(x, y, 1, 1);
    }
    return cv;
  }

  // name, optional palette overrides (recolors), optional solid color (hit flash)
  SP.get = function (name, swap, solid) {
    const key = name + '|' + (swap ? JSON.stringify(swap) : '') + '|' + (solid || '');
    if (!cache[key]) cache[key] = render(ART[name], swap ? Object.assign({}, PAL, swap) : PAL, solid);
    return cache[key];
  };
  SP.has = (name) => !!ART[name];
  // Where each body's head is: [center column, top row]. RISE is how many rows of a hat sit above that.
  const HEAD = { resolver: [6, 0], pid1: [6, 1], cursor: [6, 0], goblin: [6, 1], wizard: [6, 0], shepherd: [5, 1] };
  const RISE = { headset: 1, hardhat: 2, party: 5, propeller: 3, cone: 6 };
  // Every look is drawn on one canvas size, with the 12x13 body in the middle, so a hat or an outline
  // never moves the body.
  const FRAME = (SP.FRAME = { w: 18, h: 27, x: 3, y: 7 });
  const hatAt = (body, hat) => [HEAD[body][0] - ART['hat_' + hat][0].length / 2, HEAD[body][1] - RISE[hat]]; // in body pixels
  const looks = {};
  // The player's look: one frame (0 or 1) of `me` ({look, tint, hat, outline}, or just a body id).
  // Unknown ids get the default. Each look is built once, so drawing the player stays one drawImage.
  SP.avatar = function (me, frame, solid) {
    if (!me || typeof me !== 'object') me = { look: me };
    const key = me.look + '|' + frame + '|' + (solid || me.tint) + '|' + me.hat + '|' + me.outline + '|' + me.cls;
    if (looks[key]) return looks[key];
    const { AVATARS, TINTS } = DH.content, own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
    const body = own(AVATARS, me.look) ? me.look : Object.keys(AVATARS)[0];
    const t = !solid && own(TINTS, me.tint) ? { c: TINTS[me.tint].c, C: TINTS[me.tint].C } : null;
    const build = (color) => {
      const cv = document.createElement('canvas');
      cv.width = FRAME.w; cv.height = FRAME.h;
      const ctx = cv.getContext('2d');
      ctx.drawImage(SP.get('av_' + body + frame, t, color), FRAME.x, FRAME.y);
      const badge = color !== '#ffffff' && own(DH.content.CLASSES, me.cls) && DH.content.CLASSES[me.cls].badge;
      if (badge) ctx.drawImage(SP.badge(me.cls), FRAME.x + 6, FRAME.y + 7); // on the chest, hurt or not
      if (own(RISE, me.hat)) { const [x, y] = hatAt(body, me.hat); ctx.drawImage(SP.get('hat_' + me.hat, null, color), FRAME.x + x, FRAME.y + y); }
      return cv;
    };
    let img = build(solid);
    if (me.outline === 'on') {
      const cv = document.createElement('canvas'), ctx = cv.getContext('2d'), edge = build('#ffffff');
      cv.width = FRAME.w; cv.height = FRAME.h;
      for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) ctx.drawImage(edge, x, y);
      ctx.drawImage(img, 0, 0);
      img = cv;
    }
    return (looks[key] = img);
  };
  // A class badge: 3x3, its shape in white on a dark backing. Pictures of it are scaled up by CSS.
  SP.badge = function (cls) {
    const key = 'badge|' + cls;
    if (looks[key]) return looks[key];
    const cv = document.createElement('canvas'), ctx = cv.getContext('2d');
    cv.width = cv.height = 3;
    [...DH.content.CLASSES[cls].badge].forEach((ch, i) => { ctx.fillStyle = ch === '#' ? '#ffffff' : '#062226'; ctx.fillRect(i % 3, Math.floor(i / 3), 1, 1); });
    return (looks[key] = cv);
  };
  // Problems with one hat on one body, for the self-test: no head position, cut off, or covering something.
  SP.hatErrors = function (body, hat) {
    const name = hat + ' on ' + body, rows = ART['hat_' + hat];
    if (!HEAD[body] || !rows || !(hat in RISE)) return [name + ': no art or head position'];
    const [x0, y0] = hatAt(body, hat), bad = new Set();
    if (x0 % 1) bad.add(name + ': the hat must be an even number of pixels wide');
    rows.forEach((r, j) => [...r].forEach((ch, i) => {
      if (ch === '.') return;
      const x = x0 + i, y = y0 + j, cx = FRAME.x + x, cy = FRAME.y + y;
      if (!PAL[ch]) bad.add(name + ': color not in the palette');
      if (cx < 1 || cy < 1 || cx > FRAME.w - 2 || cy > FRAME.h - 2) bad.add(name + ': cut off (leave a pixel for the outline)');
      if (x >= 6 && x <= 8 && y >= 7 && y <= 9) bad.add(name + ': covers the badge spot');
      for (const f of [0, 1]) if (((ART['av_' + body + f][y] || '')[x]) === 'k') bad.add(name + ': covers the eyes or screen');
    }));
    return [...bad];
  };
  SP.hatColors = (hat) => [...new Set((ART['hat_' + hat] || []).join('').replace(/\./g, ''))].map((ch) => PAL[ch]);
  // The color a sprite uses most, so content-lint can compare player colors with real enemy art.
  SP.mainColor = function (name) {
    const n = {};
    for (const ch of (ART[name] || []).join('')) if (ch !== '.') n[ch] = (n[ch] || 0) + 1;
    return PAL[Object.keys(n).sort((a, b) => n[b] - n[a])[0]];
  };
  // Problems with an avatar's art, for the self-test. Pixels (6,7)-(8,9) are kept clear for a 3x3 class badge.
  SP.avatarErrors = function (id) {
    const bad = [];
    for (const f of [0, 1]) {
      const rows = ART['av_' + id + f];
      if (!rows) { bad.push(id + f + ' missing'); continue; }
      if (rows.length !== 13 || rows.some((r) => r.length !== 12)) bad.push(id + f + ' is not 12x13');
      if (rows.some((r) => [...r].some((ch) => ch !== '.' && !PAL[ch]))) bad.push(id + f + ' uses a color not in the palette');
      if ([7, 8, 9].some((y) => [6, 7, 8].some((x) => !/[cC]/.test((rows[y] || '')[x] || '')))) bad.push(id + f + ' covers the badge spot');
    }
    return bad;
  };

  // ---------------------------------------------------------------- 3x5 pixel font
  const F = {
    A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110', E: '111100110100111',
    F: '111100110100100', G: '011100101101011', H: '101101111101101', I: '111010010010111', J: '001001001101010',
    K: '101101110101101', L: '100100100100111', M: '101111111101101', N: '110101101101101', O: '010101101101010',
    P: '110101110100100', Q: '010101101110011', R: '110101110101101', S: '011100010001110', T: '111010010010010',
    U: '101101101101111', V: '101101101101010', W: '101101111111101', X: '101101010101101', Y: '101101010010010',
    Z: '111001010100111', 0: '111101101101111', 1: '010110010010111', 2: '110001010100111', 3: '110001010001110',
    4: '101101111001001', 5: '111100110001110', 6: '011100111101111', 7: '111001010010010', 8: '111101111101111',
    9: '111101111001110', '.': '000000000000010', ',': '000000000010100', ':': '000010000010000', '-': '000000111000000',
    '+': '000010111010000', '!': '010010010000010', '?': '110001010000010', '/': '001001010100100', '%': '101001010100101',
    '[': '110100100100110', ']': '011001001001011', '(': '010100100100010', ')': '010001001001010', '>': '100010001010100',
    '<': '001010100010001', '=': '000111000111000', '*': '000101010101000', _: '000000000000111', '#': '101111101111101',
    "'": '010010000000000', '@': '111101111100011', ' ': '000000000000000',
  };
  const ORDER = Object.keys(F);
  const atlases = {};
  function atlas(color) {
    if (atlases[color]) return atlases[color];
    const cv = document.createElement('canvas');
    cv.width = ORDER.length * 4; cv.height = 5;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = color;
    ORDER.forEach((ch, i) => {
      const bits = F[ch];
      for (let k = 0; k < 15; k++) if (bits[k] === '1') ctx.fillRect(i * 4 + (k % 3), (k / 3) | 0, 1, 1);
    });
    return (atlases[color] = cv);
  }
  const INDEX = {};
  ORDER.forEach((ch, i) => { INDEX[ch] = i; });

  SP.textWidth = (str, scale) => str.length * 4 * (scale || 1) - (scale || 1);
  // align: 0 left, 0.5 center, 1 right
  SP.text = function (ctx, str, x, y, color, scale, align) {
    scale = scale || 1;
    str = String(str).toUpperCase();
    const at = atlas(color || '#eaffff');
    x = Math.round(x - (align || 0) * SP.textWidth(str, scale));
    y = Math.round(y);
    for (let i = 0; i < str.length; i++) {
      const idx = INDEX[str[i]];
      if (idx != null && str[i] !== ' ') ctx.drawImage(at, idx * 4, 0, 3, 5, x + i * 4 * scale, y, 3 * scale, 5 * scale);
    }
  };

  // A YAML spike tile, 16px, drawn straight onto ctx at its top-left corner. state: 'flat' | 'warn' | 'up'.
  // Shared by the arena and the manual so the manual's picture is the game's.
  SP.spikeTile = function (ctx, x, y, state) {
    const up = state === 'up';
    ctx.fillStyle = up ? '#ffc24a' : state === 'warn' ? '#7a5a1e' : '#1c2a22';
    for (let i = 0; i < 4; i++) {
      const h = up ? 6 : 2;
      ctx.fillRect(x + 2 + i * 4, y + 8 - h / 2 + (i % 2) * 3 - 1, 2, h);
    }
    if (up) { ctx.fillStyle = '#eaffff'; for (let i = 0; i < 4; i++) ctx.fillRect(x + 2 + i * 4, y + 4 + (i % 2) * 3, 2, 1); }
  };

  DH.Sprites = SP;
})();
