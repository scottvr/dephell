// Boot, input, fixed-step loop, and the glue between the sim, the renderer, the UI and audio.
//   ?seed=HEX   replay a seed        ?bot=1   watch the autoplayer
//   ?iddqd      nothing can hurt you          ?idkfa   no clock, change freeze or boss: just explore
//               (either, both or neither; a run with one on is not recorded)
//   ?look=ID    try an avatar (resolver|pid1|cursor|goblin|wizard|shepherd)
//   ?color=ID   try its color (cyan|blue|pink|lime|violet|steel)
//   ?class=ID   play a preview class (security); those runs are not recorded
//   ?hat=ID     try a hat (none|headset|hardhat|party|propeller|cone)     ?outline=on
//   ?shot=NAME  jump to a state for screenshots (title|hub|registry|combat|map|deploy|boss|postmortem|release|help|pause|messages|messages-fight|explore-hub|explore-map|explore-done|explore-door|explore-out|avatars|lineup|colors|outfits|wardrobe|class)
(function () {
  const DH = window.DH;
  const S = DH.Sim, UI = DH.UI, Audio = DH.Audio, Render = DH.Render, Bot = DH.Bot;
  const params = new URLSearchParams(location.search);
  const stage = document.getElementById('stage');
  const canvas = document.getElementById('arena');
  let afterDraw = null; // the lineup shot draws its avatars over the arena
  let game = null, acc = 0, last = 0, botWait = 0, frozen = false, seedUsed = false;
  const keys = new Set();
  const pressed = new Set();
  const mouse = { x: 160, y: 96, down: false, used: false, right: false };
  const botMode = params.get('bot') === '1';
  // a bare ?iddqd has an empty value, so test for the name, in any case
  const readCheats = (p) => { const on = new Set([...p.keys()].map((k) => k.toLowerCase())); return { iddqd: on.has('iddqd'), idkfa: on.has('idkfa') }; };
  const cheats = readCheats(params);
  // the class is passed to newGame beside the cheats, which is why it is kept with them
  cheats.cls = Object.prototype.hasOwnProperty.call(DH.content.CLASSES, params.get('class')) ? params.get('class') : Object.keys(DH.content.CLASSES)[0];

  // ------------------------------------------------------------------ persistence
  const readSaved = () => { try { return localStorage.getItem('dephell.meta') || '{}'; } catch (e) { return '{}'; } };
  // ?bot, ?shot and ?selftest read the player's saved data but only ever write to a copy in memory:
  // the code under test still runs, and nothing it does outlives the page
  let sandbox = botMode || params.get('shot') || params.get('selftest') ? readSaved() : null;
  const store = {
    get() { try { return JSON.parse(sandbox || readSaved()); } catch (e) { return {}; } },
    set(m) {
      if (sandbox) { sandbox = JSON.stringify(m); return; }
      try { localStorage.setItem('dephell.meta', JSON.stringify(m)); } catch (e) { /* private mode */ }
    },
  };
  const meta = () => {
    const m = Object.assign({ runs: 0, wins: 0, best: '', proj: {}, last: 'greenfield' }, store.get());
    // records from before projects existed were all greenfield runs; credit them there
    if (m.runs && !Object.keys(m.proj).length) m.proj.greenfield = { runs: m.runs, wins: m.wins, best: m.best };
    return m;
  };
  // the first of these ids that exists, else the default (a saved one may have been removed since)
  const firstOf = (table, ...ids) => ids.find((id) => Object.prototype.hasOwnProperty.call(table, id)) || Object.keys(table)[0];
  // how the player looks: each part comes from the URL (a preview), else what was saved, else the default
  const LOOKS = { look: DH.content.AVATARS, tint: DH.content.TINTS, hat: DH.content.HATS, outline: DH.content.OUTLINES };
  const startMe = (p, m) => Object.keys(LOOKS).reduce((me, k) => Object.assign(me, { [k]: firstOf(LOOKS[k], p.get(k === 'tint' ? 'color' : k), m[k]) }), {});
  function recordEnd(won) {
    if (botMode || game.run.god || game.run.explore || DH.content.CLASSES[game.run.cls].preview) return; // not ordinary runs by the player
    const m = meta();
    const pj = (m.proj[game.run.project] = Object.assign({ runs: 0, wins: 0, best: '' }, m.proj[game.run.project]));
    m.runs++;
    pj.runs++;
    if (won) {
      m.wins++;
      pj.wins++;
      const order = 'DCBAS', g = DH.Reports.build(game).grade;
      if (!m.best || order.indexOf(g) > order.indexOf(m.best)) m.best = g;
      if (!pj.best || order.indexOf(g) > order.indexOf(pj.best)) pj.best = g;
    }
    store.set(m);
  }

  // ------------------------------------------------------------------ run lifecycle
  function newRun(seed, project) {
    Audio.init();
    if (!DH.content.PROJECTS[project]) project = UI.project;
    const m = meta();
    if (m.last !== project) { m.last = project; store.set(m); }
    if (seed == null) {
      seed = params.get('seed') && !seedUsed ? parseInt(params.get('seed'), 16) : (Math.random() * 0xffffffff) >>> 0;
      seedUsed = true;
    }
    game = S.newGame(seed, project, cheats);
    Render.me.cls = game.run.cls;
    window.DH.game = game;
    UI.setGame(game);
    UI.close();
    drain();
    game.dirty = true;
  }

  function drain() {
    for (const ev of game.events) {
      switch (ev.type) {
        case 'sfx': Audio.sfx(ev.name); break;
        case 'log': UI.log(ev.entry); break;
        case 'banner': UI.banner(ev); break;
        case 'bossintro': UI.bossIntro(ev.boss); break;
        case 'enter': canvas.classList.remove('enter'); void canvas.offsetWidth; canvas.classList.add('enter'); break;
        case 'openRegistry': UI.open('registry'); break;
        case 'deployPrompt': UI.open('deploy'); break;
        case 'death': recordEnd(false); setTimeout(() => { if (game.run.phase === 'lost') UI.open('report'); }, 1500); break;
        case 'clockout': UI.open('report'); break;
        case 'win': recordEnd(true); setTimeout(() => { if (game.run.phase === 'won') UI.open('report'); }, 2400); break;
      }
    }
    game.events.length = 0;
  }

  // ------------------------------------------------------------------ input
  function readInput(consume) {
    const inp = { mx: 0, my: 0, fire: false, dash: false, ability: false, interact: false, rollback: false };
    // left, right, up, down; UI.swap (K on the title or help screen) moves with the arrows and aims with WASD
    const wasd = ['KeyA', 'KeyD', 'KeyW', 'KeyS'], arrows = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'];
    const mv = (UI.swap ? arrows : wasd).map((k) => keys.has(k)), am = (UI.swap ? wasd : arrows).map((k) => keys.has(k));
    inp.mx = mv[1] - mv[0];
    inp.my = mv[3] - mv[2];
    const ax = am[1] - am[0], ay = am[3] - am[2];
    if (ax || ay) { inp.aimDir = Math.atan2(ay, ax); inp.fire = true; }
    else if (mouse.used) { inp.aimX = mouse.x; inp.aimY = mouse.y; inp.fire = mouse.down; }
    inp.dash = pressed.has('Space') || pressed.has('ShiftLeft') || pressed.has('ShiftRight');
    inp.ability = pressed.has('KeyQ') || pressed.has('KeyF') || mouse.right;
    inp.interact = pressed.has('KeyE') || pressed.has('Enter');
    inp.rollback = pressed.has('KeyR');
    if (consume) { mouse.right = false; pressed.clear(); } // presses made during hitstop are kept for the next real step
    return inp;
  }

  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey) return;
    const code = e.code;
    if (['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) e.preventDefault();
    Audio.init();
    if (code === 'KeyN' && !e.repeat) { Audio.toggleMute(); return; }
    if (UI.mode) { if (!e.repeat || code.startsWith('Arrow')) UI.key(code, e); return; }
    if (e.repeat) { keys.add(code); return; } // a key held through an overlay still counts as held
    if (!game) return;
    if (code === 'Tab' || code === 'KeyM') { UI.open('map'); return; }
    if (code === 'KeyH') { UI.open('help'); return; }
    if (code === 'Escape') { UI.open('pause'); return; }
    keys.add(code);
    pressed.add(code);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => {
    keys.clear(); mouse.down = false;
    // losing focus pauses. Not with the help screen: a player who clicked away took it for part of the game.
    if (game && !UI.mode && !botMode && (game.run.phase === 'run' || game.run.phase === 'boss')) UI.open('pause');
  });
  function mousePos(e) {
    const r = canvas.getBoundingClientRect();
    mouse.x = ((e.clientX - r.left) / r.width) * S.W;
    mouse.y = ((e.clientY - r.top) / r.height) * S.H;
    mouse.used = true;
  }
  window.addEventListener('mousemove', mousePos);
  canvas.addEventListener('mousedown', (e) => { Audio.init(); mousePos(e); if (e.button === 2) mouse.right = true; else mouse.down = true; });
  window.addEventListener('mouseup', () => { mouse.down = false; });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  function fit() {
    // the stage is laid out at 2560x1440 (see css/game.css) and scaled to the window
    const k = Math.min(window.innerWidth / 2560, window.innerHeight / 1440);
    stage.style.transform = `scale(${k})`;
    stage.style.left = Math.round((window.innerWidth - 2560 * k) / 2) + 'px';
    stage.style.top = Math.round((window.innerHeight - 1440 * k) / 2) + 'px';
  }
  window.addEventListener('resize', fit);

  // ------------------------------------------------------------------ loop
  const STEP = 1 / 60;
  function musicState() {
    const run = game.run, room = game.room;
    let m = 'explore';
    if (UI.mode === 'title' || UI.mode === 'report' || UI.mode === 'wardrobe' || run.phase === 'lost') m = 'quiet';
    else if (run.phase === 'boss') m = 'boss';
    else if (room.combat && !room.cleared) m = room.incident ? 'incident' : 'combat';
    else if (run.cur === 'app') m = 'hub';
    Audio.setState(m, run.debt, run.stability < 30 && run.phase !== 'won' ? 1 : 0);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const t = now / 1000;
    let dt = Math.min(0.1, t - last);
    last = t;
    if (!game) return;
    if (!UI.mode && !frozen) {
      acc += dt;
      let n = 0;
      while (acc >= STEP && n < 4) {
        let inp;
        if (botMode && (game.run.phase === 'run' || game.run.phase === 'boss')) {
          if (game.room.cleared && game.run.phase === 'run' && !game.pickups.length) {
            botWait += STEP;
            inp = { mx: 0, my: 0 };
            if (botWait > 0.9) { botWait = 0; Bot.meta(game); }
          } else inp = Bot.input(game);
          pressed.clear();
        } else inp = readInput(!(game.hitstop > 0 || game.intro > 0));
        S.step(game, STEP, inp);
        drain();
        acc -= STEP;
        n++;
        if (UI.mode) break;
      }
      if (n === 4) acc = 0; // slow machine: drop time rather than spiral
    }
    Render.draw(game, t);
    if (afterDraw) afterDraw();
    UI.sync(t, dt);
    musicState();
  }

  // ------------------------------------------------------------------ screenshot states
  function fastForward(until, policy, maxSteps) {
    let n = 0;
    const idle = { mx: 0, my: 0 };
    while (n++ < (maxSteps || 200000) && !until(game)) {
      game.events.length = 0;
      if (game.run.phase !== 'run' && game.run.phase !== 'boss') break;
      if (game.room.cleared && game.run.phase === 'run') {
        if (game.pickups.length && n % 2) { S.step(game, STEP, idle); continue; }
        if (!Bot.meta(game, policy)) S.step(game, STEP, idle);
        continue;
      }
      S.step(game, STEP, Bot.input(game));
    }
    for (const e of game.run.log.slice(-12)) UI.log(e);
    game.events.length = 0;
    game.dirty = true;
  }

  function shot(name) {
    const seed = parseInt(params.get('seed') || '2F', 16);
    if (name.startsWith('explore-')) cheats.iddqd = cheats.idkfa = true;
    if (name === 'class') cheats.cls = 'security';
    game = S.newGame(seed, params.get('project'), cheats);
    Render.me.cls = game.run.cls;
    window.DH.game = game;
    UI.setGame(game);
    const fighting = (g) => g.room.combat && !g.room.cleared && g.enemies.length >= 3 && g.bullets.length > 2 && g.room.t > 2.5;
    switch (name) {
      case 'title': UI.open('title'); break;
      case 'hub': S.install(game, 0); game.player.x = 190; game.player.y = 80; break;
      case 'registry': UI.open('registry'); break;
      case 'registry2': fastForward((g) => g.run.tick >= 3 && g.run.cur === 'app' && !g.run.offerTaken); UI.open('registry'); break;
      case 'combat': fastForward((g) => g.run.tick >= 4 && fighting(g)); break;
      case 'combat2': fastForward((g) => g.run.tick >= 9 && fighting(g)); break;
      case 'incident': fastForward((g) => g.room.incident && fighting(g), { vet: false }); break;
      case 'map': fastForward((g) => g.run.tick >= 7 && g.room.cleared, { vet: false }); UI.open('map'); break;
      case 'hub2': fastForward((g) => g.run.tick >= 8 && g.room.cleared && g.run.cur === 'app', { vet: false }); break;
      case 'deploy': fastForward((g) => g.run.tick >= 8 && g.room.cleared && g.run.cur === 'app', { vet: false }); UI.open('deploy'); break;
      case 'boss': fastForward((g) => g.run.phase === 'boss' && g.ebullets.length > 12 && g.room.t > 6, { vet: false }); break;
      case 'postmortem': {
        let s = seed;
        while (game.run.phase !== 'lost' && s < seed + 40) { game = S.newGame(s++); window.DH.game = game; UI.setGame(game); game.run.stability = 45; fastForward(() => false, { vet: false }); }
        UI.open('report');
        break;
      }
      case 'release': {
        let s = seed;
        while (game.run.phase !== 'won' && s < seed + 40) { game = S.newGame(s++); window.DH.game = game; UI.setGame(game); fastForward(() => false); }
        UI.open('report');
        break;
      }
      case 'explore-hub': fastForward((g) => g.run.tick >= 40 && g.room.cleared && g.run.cur === 'app'); break;
      case 'explore-map': fastForward((g) => g.run.allDone); UI.open('map'); break;
      case 'explore-done': fastForward((g) => g.run.allDone); S.travel(game, 'app'); break;
      case 'explore-door': fastForward((g) => g.run.tick >= 20 && g.room.cleared && g.run.cur === 'app'); UI.open('deploy'); break;
      case 'explore-out': fastForward(() => false); UI.open('report'); break;
      case 'help': UI.open('help'); break;
      case 'messages':
      case 'messages-fight': {
        // the longest real ones, all at once
        fastForward((g) => (name === 'messages' ? g.run.tick >= 4 && g.room.cleared && g.run.cur !== 'app' : g.run.tick >= 4 && fighting(g)));
        UI.banner({ text: 'FEATURE SHIPPED', sub: 'micro-everything@0.1 integrated  ·  3/3  ·  the DEPLOY door is open', kind: 'good', dur: 60 });
        UI.banner({ text: 'PAGER', sub: 'left-pad@1.3 may be unpublished after the next room. Vetting will not help: pin it.', kind: 'warn', dur: 60 });
        UI.banner({ text: 'INCIDENT', sub: 'runtime@18 shipped a "patch" release — enterprise-bus@11, legacy-auth@0.9, kubernot@1.28, micro-everything@0.1 offline', kind: 'bad', dur: 60 });
        break;
      }
      case 'pause': fastForward((g) => g.run.tick >= 4 && fighting(g)); UI.open('pause'); break;
      case 'avatars': avatarSheet(); break;
      case 'colors': colorSheet(); break;
      case 'outfits': outfitSheet(); break;
      case 'wardrobe': UI.open('wardrobe'); break;
      case 'class': fastForward((g) => g.run.tick >= 3 && g.room.cleared && g.run.graph.nodes['endpoint-agent'].state === 'unvetted'); if (game.run.cur !== 'app') S.travel(game, 'app'); break;
      case 'lineup':
      case 'zoo': {
        // one of everything, for checking sprites
        S.install(game, 0);
        S.travel(game, 'runtime');
        game.enemies = []; game.room.queue = []; game.room.waves = []; game.marks = [];
        const types = ['bug', 'regression', 'nullptr', 'race', 'deprecated', 'breaking', 'forkbomb', 'leak', 'cycle', 'cycle', 'imposter', 'vconflict'];
        types.forEach((t, i) => { const e = S.spawn(game, t, 44 + (i % 6) * 46, 50 + Math.floor(i / 6) * 50, i === 0); e.hp *= 0.6; if (t === 'race') { e.phased = false; e.st = 'wind'; } });
        game.stats.orbitals = 2; game.stats.duck = 3; game.stats.drones = 1; game.player.drones = [{ x: 150, y: 150 }]; game.player.shield = 1;
        game.player.x = 160; game.player.y = 150; game.player.still = 1;
        for (let i = 0; i < 5; i++) game.pickups.push({ x: 60 + i * 12, y: 160, vx: 0, vy: 0, type: i === 4 ? 'heal' : 'commit', t: 0 });
        game.ebullets.push({ x: 230, y: 150, vx: 0, vy: 0, dmg: 1, r: 2.5, life: 9 }, { x: 245, y: 156, vx: 0, vy: 0, dmg: 1, r: 2.5, life: 9 });
        game.puddles.push({ x: 270, y: 150, r: 12, life: 5, warn: 0, tick: 9, src: 'Memory Leak' });
        if (name === 'lineup') lineup();
        break;
      }
    }
    game.events.length = 0;
    frozen = true; // screenshots show the exact state the bot reached
  }

  // Sample class badges for the two sheets below: 3x3, one shape each. Stage 3 picks the real ones.
  const BADGES = ['.#.###.#.', '#.#.#.#.#', '####.####', '###.#..#.', '#..#..###', '###...###'];
  function sampleBadge(c, i, x, y, z) {
    c.fillStyle = '#062226'; c.fillRect(x + 6 * z, y + 7 * z, 3 * z, 3 * z);
    c.fillStyle = '#ffffff';
    [...BADGES[i % BADGES.length]].forEach((ch, k) => { if (ch === '#') c.fillRect(x + (6 + (k % 3)) * z, y + (7 + Math.floor(k / 3)) * z, z, z); });
  }

  // Every avatar at real size among every enemy: standing, walking with a sample badge, and hurt.
  function lineup() {
    const ids = Object.keys(DH.content.AVATARS), ctx = canvas.getContext('2d');
    game.player.x = 160; game.player.y = 164;
    game.player.drones = [{ x: 132, y: 164 }];
    afterDraw = () => ids.forEach((id, i) => {
      [[0, null], [1, null], [0, '#ff4d5e']].forEach(([f, solid], k) => {
        const x = 24 + i * 46 + k * 14, y = 112;
        ctx.drawImage(DH.Sprites.avatar(Object.assign({}, Render.me, { look: id }), f, solid), x - DH.Sprites.FRAME.x, y - DH.Sprites.FRAME.y);
        if (k === 1) sampleBadge(ctx, i, x, y, 1);
      });
    });
  }

  // The whole look at zoom z, with the top left corner of the 12x13 body at (x, y).
  function drawBody(c, me, f, solid, x, y, z) {
    const F = DH.Sprites.FRAME;
    c.drawImage(DH.Sprites.avatar(me, f, solid), x - F.x * z, y - F.y * z, F.w * z, F.h * z);
  }

  // Zoomed-in art review. The badge row uses samples only.
  function avatarSheet() {
    const all = DH.content.AVATARS, ids = Object.keys(all), z = 18, cell = 400, full = document.getElementById('full');
    full.classList.remove('hidden');
    UI.mode = 'title'; // a full-screen overlay; the sheet takes no input
    full.innerHTML = '<canvas width="2560" height="1440" style="position:absolute;left:0;top:0"></canvas>';
    const c = full.firstChild.getContext('2d');
    c.imageSmoothingEnabled = false;
    c.fillStyle = '#05090b'; c.fillRect(0, 0, 2560, 1440);
    ids.forEach((id, i) => {
      const x = 120 + i * cell + cell / 2, lines = [''];
      for (const w of all[id].blurb.split(' ')) {
        if ((lines[lines.length - 1] + ' ' + w).length > 27) lines.push(w);
        else lines[lines.length - 1] = (lines[lines.length - 1] + ' ' + w).trim();
      }
      c.textAlign = 'center';
      c.fillStyle = '#eaffff'; c.font = '30px ui-monospace, Menlo, monospace';
      c.fillText(all[id].name, x, 64);
      c.fillStyle = '#8fb8b2'; c.font = '22px ui-monospace, Menlo, monospace';
      lines.forEach((s, k) => c.fillText(s, x, 102 + k * 27));
      [[0, null], [1, null], [0, '#ff4d5e'], [0, null]].forEach(([f, solid], row) => {
        const left = x - 6 * z, y = 190 + row * 308;
        drawBody(c, Object.assign({}, Render.me, { look: id }), f, solid, left, y, z);
        if (row === 3) sampleBadge(c, i, left, y, z);
      });
    });
    c.textAlign = 'left'; c.fillStyle = '#ffc24a'; c.font = '22px ui-monospace, Menlo, monospace';
    ['STANDING', 'WALKING', 'HURT', 'BADGE'].forEach((s, row) => c.fillText(s, 24, 310 + row * 308));
  }

  // Every body in every hat (the last column is outlined, in another color, and hurt).
  function outfitSheet() {
    const { AVATARS, HATS, TINTS } = DH.content, z = 11, full = document.getElementById('full');
    full.classList.remove('hidden');
    UI.mode = 'title';
    full.innerHTML = '<canvas width="2560" height="1440" style="position:absolute;left:0;top:0"></canvas>';
    const c = full.firstChild.getContext('2d'), hats = Object.keys(HATS), tints = Object.keys(TINTS);
    c.imageSmoothingEnabled = false;
    c.fillStyle = '#05090b'; c.fillRect(0, 0, 2560, 1440);
    c.fillStyle = '#eaffff'; c.font = '24px ui-monospace, Menlo, monospace'; c.textAlign = 'center';
    hats.forEach((hat, i) => c.fillText(HATS[hat].name, 200 + i * 300, 36));
    c.fillText('outlined, hurt', 2180, 36);
    Object.keys(AVATARS).forEach((look, row) => {
      const y = 126 + row * 232;
      hats.forEach((hat, i) => drawBody(c, { look, hat }, 0, null, 200 + i * 300 - 6 * z, y, z));
      const me = { look, hat: hats[(row % (hats.length - 1)) + 1], tint: tints[row], outline: 'on' };
      drawBody(c, me, 0, null, 2060 - 6 * z, y, z);
      drawBody(c, me, 0, '#ff4d5e', 2330 - 6 * z, y, z);
    });
  }

  // Every body in every color, each row beside the enemies and the two enemy-bullet colors.
  function colorSheet() {
    const { AVATARS, TINTS } = DH.content, SP = DH.Sprites, z = 13, full = document.getElementById('full');
    full.classList.remove('hidden');
    UI.mode = 'title';
    full.innerHTML = '<canvas width="2560" height="1440" style="position:absolute;left:0;top:0"></canvas>';
    const c = full.firstChild.getContext('2d');
    c.imageSmoothingEnabled = false;
    c.fillStyle = '#05090b'; c.fillRect(0, 0, 2560, 1440);
    Object.keys(TINTS).forEach((tint, row) => {
      const y = 40 + row * 232;
      c.fillStyle = '#eaffff'; c.font = '26px ui-monospace, Menlo, monospace';
      c.fillText(TINTS[tint].name, 40, y + 92);
      Object.keys(AVATARS).forEach((id, i) => drawBody(c, { look: id, tint }, 0, null, 300 + i * 190, y, z));
      ['bug0', 'nullptr0', 'race0', 'deprecated0', 'breaking0', 'forkbomb0', 'cycle0', 'imposter0'].forEach((e, i) => {
        const img = SP.get(e);
        c.drawImage(img, 1480 + i * 118, y + 40, img.width * 7, img.height * 7);
      });
      [['#b06bff', 1480], ['#4ab8ff', 1530], ['#ff4d5e', 1600], ['#ff8a5e', 1650], ['#12345a', 1720], ['#381f62', 1770]].forEach(([col, x]) => { c.fillStyle = col; c.fillRect(x, y + 146, 42, 42); });
      c.fillStyle = '#5d8a86'; c.font = '20px ui-monospace, Menlo, monospace';
      c.fillText('regression, leak | bullets | puddles', 1830, y + 174);
    });
  }

  // ------------------------------------------------------------------ self-test (?selftest=1)
  // Drives the real input -> sim -> event -> UI path without a human. tools/selftest.js reads the result.
  function selftest() {
    const out = [];
    const check = (name, ok, info) => out.push((ok ? 'PASS ' : 'FAIL ') + name + (info ? '  [' + info + ']' : ''));
    const stepWith = (inp, n, until) => { for (let i = 0; i < n; i++) { S.step(game, STEP, inp(i)); drain(); if (until && until()) return i; } return -1; };
    const walkTo = (x, y, until, extra) => stepWith(() => {
      const p = game.player, dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy) || 1;
      return Object.assign({ mx: dx / d, my: dy / d }, extra || {});
    }, 900, until);
    const real0 = readSaved(), runs0 = meta().runs;
    try {
      newRun(0xC0FFEE);
      check('boot: hub, no overlay', game.run.cur === 'app' && !UI.mode);
      walkTo(S.W / 2, 60, () => game.prompt === 'registry');
      check('walk to registry shows prompt', game.prompt === 'registry');
      stepWith(() => ({ mx: 0, my: 0, interact: true }), 2);
      check('E opens registry', UI.mode === 'registry');
      UI.key('ArrowRight', {}); UI.key('Enter', {});
      const pk = DH.Graph.packages(game.run.graph)[0];
      check('enter installs selected package', !!pk && !UI.mode, pk);
      { // npm install --force: a second package from the same restock
        const c0 = game.run.commits, n0 = DH.Graph.packages(game.run.graph).length;
        game.run.commits = 20; UI.open('registry'); UI.key('Equal', {});
        check('--force reopens the registry with the offers left', !game.run.offerTaken && game.run.offers.length === 2 && game.run.offers.every((id) => !game.run.graph.nodes[id]));
        UI.key('Enter', {});
        check('...and a second package installs', DH.Graph.packages(game.run.graph).length === n0 + 1 && game.run.offerTaken);
        S.uninstall && S.uninstall(game, DH.Graph.packages(game.run.graph)[n0]);
        game.run.commits = c0; UI.close();
      }
      const door = game.room.doors.find((d) => d.to === pk);
      check('hub has a door to the package', !!door);
      walkTo(S.W - 30, door.y, () => Math.abs(game.player.y - door.y) < 3 && game.player.x > S.W - 60);
      stepWith(() => ({ mx: 1, my: 0 }), 300, () => game.run.cur === pk);
      check('walking through the door enters the package room', game.run.cur === pk && game.room.combat);
      stepWith(() => Bot.input(game), 60 * 90, () => game.room.cleared || game.run.phase !== 'run');
      check('room clears, package integrated', game.room.cleared && S.features(game) === 1, 'stability ' + Math.round(game.run.stability));
      stepWith(() => ({ mx: 0, my: 0 }), 90);
      check('tick advanced', game.run.tick === 1 && game.run.ticksLeft === 13);
      UI.open('map');
      check('map opens', UI.mode === 'map' && !!document.getElementById('bigmap'));
      UI.key('ArrowLeft', {}); UI.key('Enter', {});
      check('map: select app + travel', game.run.cur === 'app' && !UI.mode);
      const back = game.room.doors.find((d) => d.to === 'prod');
      walkTo(30, back.y, () => Math.abs(game.player.y - back.y) < 3 && game.player.x < 60);
      stepWith(() => ({ mx: -1, my: 0 }), 300, () => UI.mode === 'deploy');
      check('west door opens deploy prompt (not ready)', UI.mode === 'deploy' && !S.canDeploy(game));
      UI.key('Escape', {});
      UI.open('help'); check('help opens', UI.mode === 'help'); UI.key('Escape', {});
      UI.open('registry'); UI.key('Digit5', {}); UI.key('Escape', {});
      check('registry tool purchase path ran', !UI.mode);
      UI.open('registry');
      document.querySelector('[data-tool="container"]').dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
      check('pointing at a tool explains how to use it', /press C/.test(document.getElementById('toolhow').textContent));
      game.run.commits += 5; UI.key('Digit8', {});
      check('buying with a key shows how to use it', game.run.tools.container >= 1 && /press C/.test(document.getElementById('toolhow').textContent));
      UI.key('KeyE', {});
      check('E closes the registry (no Esc needed: it also leaves browser full screen)', !UI.mode);
      game.dirty = true; UI.sync(0, 0);
      check('a held container says where to place it', /Container/.test(document.getElementById('hint').textContent));
      game.run.tools.container = 0;
      UI.open('map'); document.querySelector('.ov [data-act="close"]').click();
      check('the close label closes the map', !UI.mode);
      UI.open('help'); document.getElementById('overlay').dispatchEvent(new MouseEvent('click', { bubbles: true }));
      check('a click on the backdrop closes help', !UI.mode);
      const press = (code) => window.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true }));
      const blur = () => window.dispatchEvent(new Event('blur'));
      blur();
      const card = document.querySelector('.ov').textContent.match(/[A-Za-z]+/g);
      check('losing focus shows a short pause card, not help', UI.mode === 'pause' && card[0] === 'PAUSED' && card.length < 10, card.join(' '));
      blur(); press('KeyW'); press('Space');
      check('moving, dashing or losing focus again leaves it paused', UI.mode === 'pause');
      press('Enter');
      check('Enter resumes', !UI.mode);
      blur(); document.querySelector('.pause h2').click();
      check('a click on the pause card resumes', !UI.mode);
      blur(); document.getElementById('overlay').click();
      check('a click beside the pause card resumes', !UI.mode);
      blur(); document.querySelector('.pause [data-act="help"]').click();
      check('help is one click from the pause card, on a solid background', UI.mode === 'help' && !document.getElementById('overlay').classList.contains('see'));
      press('KeyH'); blur(); press('KeyH');
      check('...or one key', UI.mode === 'help');
      press('KeyH'); press('Escape');
      check('Esc pauses too', UI.mode === 'pause');
      press('Escape');
      {
        // messages: stacked, each with its own timer, none dropped
        const box = document.getElementById('msgs'), els = [...box.children];
        const tick = (dt) => UI.sync(0, dt);
        const up = () => els.filter((el) => el.classList.contains('on')).map((el) => el.firstElementChild.textContent);
        const say = (text, kind, sub, dur) => UI.banner({ text, sub: sub || '', kind: kind || 'good', dur });
        const flush = () => { for (let i = 0; i < 12; i++) tick(9); };
        const room0 = game.room, intro0 = game.intro;
        flush();
        say('A'); say('B'); say('OUT', 'bad'); say('W', 'warn'); say('C'); say('D'); say('E');
        const seen = new Set();
        tick(0);
        check('three messages show at once, the worst first', up().join() === 'OUT,W,A', up().join());
        for (let i = 0; i < 200; i++) { up().forEach((x) => seen.add(x)); tick(0.1); }
        check('seven messages at once: every one is shown, none dropped', seen.size === 7 && !up().length, [...seen].join());
        say('LONG', 'good', 'x'.repeat(70)); say('SHORT'); tick(0);
        const top = els[0].offsetTop, second = els[1].offsetTop;
        tick(2.4);
        check('short text goes first, longer text stays', up().join() === 'LONG', up().join());
        flush();
        say('SHORT', 'bad'); say('LONG', 'good', 'x'.repeat(70)); tick(0);
        const y0 = els[1].offsetTop;
        tick(2.4);
        check('a message never moves when the one above it ends', up().join() === 'LONG' && els[1].offsetTop === y0 && top < second);
        flush();
        say('G1', 'good', 'x'.repeat(90)); say('G2', 'good', 'x'.repeat(90)); say('G3', 'good', 'x'.repeat(90)); tick(0);
        say('G4'); tick(0.1); say('WARNING', 'warn'); tick(0.1); say('RESULT', 'bad'); tick(0.1);
        check('a message is never cut short of its minimum', up().join() === 'G1,G2,G3', up().join());
        tick(2.1);
        check('then waiting warnings and bad news pass good news, but a warning stays ahead of its result', up().join() === 'WARNING,RESULT,G4', up().join());
        flush();
        const x90 = 'x'.repeat(90);
        say('HARDENED', 'good', x90); say('SHIPPED', 'good', x90); say('PAGER', 'warn', x90); say('OUTAGE', 'bad', x90); tick(0); tick(2.4);
        const kept = up().join();
        flush();
        say('OUT1', 'bad', x90); say('OUT2', 'bad', x90); say('PAGER', 'warn', x90); tick(0); say('GOOD'); tick(2.4);
        const held = up().join();
        say('STRIKE', 'warn'); tick(0);
        check('with every place full, the least urgent makes way: good news never cuts short bad news or a warning', kept === 'OUTAGE,PAGER,SHIPPED' && held === 'OUT1,OUT2,PAGER' && up().join() === 'OUT1,OUT2,STRIKE', [kept, held, up().join()].join(' / '));
        flush();
        for (const t of ['OUT1', 'OUT2', 'OUT3']) say(t, 'bad', x90);
        tick(0); say('GOOD'); say('ROLLBACK'); tick(0.1); say('X IS DOWN', 'bad'); tick(2.3);
        check('a rollback shows ahead of good news, and never after a newer outage', up().sort().join() === 'OUT3,ROLLBACK,X IS DOWN', up().join());
        flush();
        say('HELD'); tick(0);
        UI.open('pause'); tick(9); say('LATER'); tick(9);
        const during = up().join();
        UI.close(); tick(0);
        check('timers hold while a screen is open, and new messages wait for it to close', during === 'HELD' && up().join() === 'HELD,LATER', during + ' / ' + up().join());
        flush();
        game.room = { ...room0, combat: true, cleared: false }; game.intro = 0;
        const long = 'runtime@18 shipped a "patch" release — enterprise-bus@11, legacy-auth@0.9, kubernot@1.28, micro-everything@0.1 offline';
        for (let i = 0; i < 3; i++) say('INCIDENT', 'bad', long);
        tick(0);
        const hintTop = document.getElementById('hint').offsetTop;
        check('mid-fight, three long messages fit between the floor and the hint text', box.classList.contains('low') && box.offsetTop >= 1184 && box.offsetTop + box.offsetHeight <= hintTop + 28 && els.every((el) => el.offsetLeft >= 0 && el.offsetWidth <= 1920 && el.offsetHeight <= 40), `${box.offsetTop}+${box.offsetHeight} ${els.map((el) => el.offsetWidth + 'x' + el.offsetHeight)}`);
        game.room = room0; tick(0);
        check('they move back up after the fight', !box.classList.contains('low') && up().length === 3);
        flush();
        say('GOOD'); say('OUTAGE', 'bad'); tick(0);
        UI.bossIntro({ name: 'BOSS', why: 'why', strikes: [], missing: 0 });
        say('NEXT', 'warn'); tick(1);
        const alone = up().join();
        tick(2.4);
        check('the boss intro shows alone, then unread bad news comes back', alone === 'BOSS' && up().join() === 'OUTAGE,NEXT', alone + ' / ' + up().join());
        say('OLD RUN'); UI.setGame(game); tick(0);
        check('a new run starts with no old messages', !up().length);
        let writes = 0;
        say('STILL'); tick(0);
        const mo = new MutationObserver(() => {});
        mo.observe(box, { subtree: true, childList: true, attributes: true, characterData: true });
        for (let i = 0; i < 20; i++) tick(0.01);
        writes = mo.takeRecords().length; mo.disconnect();
        check('a message that is only waiting out its time never touches the page', writes === 0, String(writes));
        flush();
        game.intro = intro0;
      }
      check('...and resumes', !UI.mode);
      press('KeyH');
      check('H still opens help', UI.mode === 'help');
      press('KeyH'); UI.open('registry'); blur();
      check('losing focus leaves an open screen alone', UI.mode === 'registry');
      press('KeyE');
      { // the registry: what the first visit shows, and whether everything always fits
        const g0 = game, novice0 = UI.novice, over = document.getElementById('overlay');
        const use = (project, opts) => { game = S.newGame(0xC0FFEE, project, opts || {}); window.DH.game = game; UI.setGame(game); return game.run; };
        const shown = () => [...document.querySelectorAll('.tool')].map((el) => el.dataset.tool);
        const words = (sel) => [...document.querySelectorAll(sel)].map((el) => el.textContent).join(' ').match(/[A-Za-z]+/g).length;
        let run = use('greenfield');
        UI.open('registry');
        const firstWords = words('.lede, .toolhead, .tools, .toolhow');
        check('first visit: only tools with something to work on, and ones worth saving for', shown().join() === 'tests,pin,container,rollback,reroll', shown().join());
        check('first visit: the balance and prices say commits', /You have 3 commits/.test(over.textContent) && /Rollback Plan\s*8 commits/.test(over.textContent) && !/\d+c\b/.test(over.textContent));
        check('first visit: few words outside the cards', firstWords <= 95, firstWords + ' words'); // it was 128 before tools were trimmed
        const labels = [...document.querySelectorAll('.tool b')].map((el) => el.textContent.slice(0, 3)).join('');
        check('...and each tool keeps its own key', labels === '[5][7][8][0][-]', labels);
        run.commits = 3; UI.key('Digit7', {});
        check('...which still buys it', run.tools.pin === 1 && run.commits === 0);
        UI.key('Escape', {});
        S.install(game, 0); UI.open('registry');
        check('after the first pick, all nine tools are there', shown().length === 9);
        UI.close();
        // an idle tool is one S.buyTool would refuse with plenty of commits, and nothing else
        const wrong = [];
        for (const project of Object.keys(DH.content.PROJECTS)) for (const taken of [false, true]) for (const frozen0 of [false, true]) for (const tl of DH.content.TOOLS) {
          run = use(project); run.tick = 1; run.commits = 99;
          if (taken) S.install(game, 0);
          run.freeze = frozen0; UI.open('registry');
          const idle = document.querySelector(`[data-tool="${tl.id}"]`).classList.contains('idle');
          UI.close();
          if (S.buyTool(game, tl.id) === idle) wrong.push([project, taken, frozen0, tl.id].join('/'));
        }
        check('tools say they are no use exactly when they would be refused', !wrong.length, wrong.slice(0, 4).join(' '));
        // nothing may run off the screen: every package as an offer, with every warning showing, and the tip
        const cut = new Set(), bottom = (el) => el.getBoundingClientRect().bottom;
        const fits = (label) => {
          for (const el of document.querySelectorAll('.tool')) {
            el.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
            if (bottom(document.getElementById('toolhow')) > bottom(over)) cut.add(label + ': how-to');
          }
        };
        const ids = Object.keys(DH.content.PACKAGES).filter((id) => !DH.content.PACKAGES[id].starter);
        for (const project of ['greenfield', 'monolith', 'template']) for (let i = 0; i < ids.length; i += 3) {
          run = use(project); run.tick = 1; run.commits = 99; UI.novice = true;
          for (const k of [5, 9, 13, 17]) { run.offers = [ids[(i + k) % ids.length]]; run.offerTaken = false; S.install(game, 0); }
          run.offers = ids.slice(i, i + 3).filter((id) => !game.run.graph.nodes[id]); run.offerTaken = false;
          if (!run.offers.length) continue;
          game.stats.obs = 3; UI.open('registry');
          if (document.querySelector('.ov .tip')) fits(project + ' tip');
          run.offers.forEach((id, k) => {
            UI.key('Digit' + (k + 1), {});
            const card = document.querySelector('.card.sel'), go = card.querySelector('.go'), last = go.previousElementSibling;
            if (bottom(last) > go.getBoundingClientRect().top) cut.add(project + ': ' + id + ' +' + Math.round((bottom(last) - go.getBoundingClientRect().top) * card.offsetHeight / card.getBoundingClientRect().height) + 'px' + (document.querySelector('.ov .tip') ? ' tip' : ''));
          });
          UI.close();
        }
        for (const body of ['rebuilding', 'freeze', 'owned']) {
          run = use('greenfield', body === 'owned' ? { idkfa: true } : {}); run.tick = 1;
          if (body === 'rebuilding') run.offerTaken = true; else if (body === 'freeze') run.freeze = true; else fastForward((g) => g.run.allDone);
          if (body === 'owned' && game.run.cur !== 'app') S.travel(game, 'app');
          run.commits = 99; run.tools.rollback = 0;
          if (body !== 'owned') run.ticksLeft = body === 'freeze' ? 0 : 2; // close enough to prod for the rollback tip
          UI.open('registry'); fits(body);
          if (body !== 'owned' && !document.querySelector('.ov .tip')) cut.add(body + ': no tip to test');
          if (body === 'owned') check('with everything installed, --force does not ask for a package', /No packages left/.test(document.querySelector('[data-tool="force"]').textContent));
          UI.close();
        }
        check('registry: no card, warning or how-to is cut off', !cut.size, [...cut].slice(0, 8).join(' | '));
        // the map: a down node's hotfix label spells out its price, inside its panel
        run = use('greenfield'); run.commits = 99; run.graph.nodes.runtime.state = 'down'; run.graph.nodes.runtime.downWhy = 'test';
        UI.open('map');
        for (const k of ['ArrowRight', 'ArrowDown', 'ArrowUp', 'ArrowRight']) { if (document.querySelector('[data-act="hotfix"]')) break; UI.key(k, {}); }
        const fix = document.querySelector('[data-act="hotfix"]'), panel = document.getElementById('mapinfo');
        check('the hotfix price is in commits and fits its panel', !!fix && /2 commits/.test(fix.textContent) && panel.scrollWidth <= panel.clientWidth && panel.scrollHeight <= panel.clientHeight, fix && fix.textContent);
        UI.close();
        game = g0; window.DH.game = g0; UI.setGame(g0); UI.novice = novice0;
      }
      const left0 = game.run.ticksLeft, commits0 = game.run.commits;
      game.run.ticksLeft = 3; game.run.commits = 10; UI.open('registry');
      check('registry suggests a rollback plan when prod is close', /Rollback Plan/.test((document.querySelector('.ov .tip') || {}).textContent || ''));
      UI.key('Escape', {}); game.run.ticksLeft = left0; game.run.commits = commits0;
      // force the end states
      game.run.freeze = true; UI.open('deploy'); UI.key('Enter', {});
      check('deploy enters the boss room', game.run.phase === 'boss' && game.room.kind === 'boss');
      stepWith(() => Bot.input(game), 60 * 6);
      check('boss fight runs', game.enemies.some((e) => e.type === 'boss'));
      const hint = () => { game.dirty = true; UI.sync(0, 0); return document.getElementById('hint').textContent; }; // the HUD redraws on dirty or every 0.25s
      game.run.tools.rollback = 1; game.run.stability = 30;
      check('low stability with a rollback charge says press R', /press R/.test(hint()));
      game.run.tools.rollback = 0; game.run.stability = game.run.maxStability; UI.novice = true; game.player.shotAt = game.run.time;
      check('a beginner who was just shot is told about cover', /racks stop bullets/.test(hint()));
      UI.novice = false;
      check('...and nobody else is', !/racks stop bullets/.test(hint()));
      game.run.stability = 1; game.player.inv = 0;
      stepWith(() => ({ mx: 0, my: 0 }), 60 * 30, () => game.run.phase === 'lost');
      check('death ends the run', game.run.phase === 'lost');
      check('...and is recorded (in the self-test, only in memory)', meta().runs === runs0 + 1);
      UI.open('report');
      check('postmortem renders', !!document.querySelector('.report') && document.querySelector('.report h2').textContent === 'POSTMORTEM');
      check('postmortem says what to try next', [...document.querySelectorAll('.report h4')].some((h) => h.textContent === 'NEXT SPRINT, TRY'));
      UI.key('Enter', {});
      check('report ignores an instant Enter', UI.mode === 'report');
      UI.reportAt -= 1000; UI.key('Enter', {});
      check('enter starts a new run', game.run.phase === 'run' && game.run.tick === 0 && !UI.mode);
      UI.open('title');
      check('title lists every project', document.querySelectorAll('.proj').length === Object.keys(DH.content.PROJECTS).length);
      const saved = store.get();
      store.set({ runs: 33, wins: 3, best: 'S' });
      const mig = meta().proj.greenfield;
      check('pre-project records carry over to greenfield', mig && mig.runs === 33 && mig.wins === 3 && mig.best === 'S');
      store.set(saved);
      const swap0 = UI.swap;
      keys.clear(); keys.add('KeyA'); keys.add('ArrowUp');
      let inp = readInput(false);
      check('default: WASD moves, arrows aim', inp.mx === -1 && inp.my === 0 && inp.fire && Math.abs(inp.aimDir + Math.PI / 2) < 1e-9);
      UI.key('KeyK', {});
      inp = readInput(false);
      check('K on the title swaps: arrows move, WASD aims', UI.swap === !swap0 && !!meta().swap === UI.swap && inp.mx === 0 && inp.my === -1 && inp.fire && Math.abs(Math.abs(inp.aimDir) - Math.PI) < 1e-9 && document.querySelector('.controls').textContent.includes('Arrows move'));
      UI.key('KeyK', {});
      check('K again restores the default', UI.swap === swap0);
      keys.clear();
      UI.key('Digit2', {}); UI.key('Enter', {});
      const G = DH.Graph, g2 = game.run.graph;
      check('monolith starts with two shipped features in debt', game.run.project === 'monolith' && S.features(game) === 2 && game.run.debt >= 25 && game.stats.pierce > 0 && game.run.ticksLeft === 13);
      check('...and an unfinished kubernot migration', !!game.run.graph.nodes.kubernot && !DH.Graph.isIntegrated(game.run.graph, 'kubernot'));
      check('monolith tree is unvetted', G.packages(g2).every((p) => !G.isHardened(g2, p)));
      UI.open('title'); UI.key('Digit3', {}); UI.key('Enter', {});
      check('template starts with its package unshipped and tools', game.run.project === 'template' && S.features(game) === 0 && Object.keys(game.run.graph.nodes).length >= 20 && game.run.tools.rollback === 1 && game.run.ticksLeft === 26 && game.stats.obs >= 2);
      check('starter package is never offered', !game.run.offers.includes('create-app'));
      UI.open('title'); UI.key('Digit4', {}); UI.key('Enter', {});
      check('weekend has a short clock', game.run.ticksLeft === 9 && game.run.commits === 12);
      UI.open('title'); UI.key('Digit1', {}); UI.key('Enter', {});
      check('greenfield starts empty', game.run.project === 'greenfield' && G.packages(game.run.graph).length === 0);
      game.run.offers[0] = 'left-pad'; S.install(game, 0);
      const lp = game.run.graph.nodes['left-pad'];
      lp.state = 'vetted';
      check('a vetted left-pad can still be unpublished', !!lp && S.yankable(lp));
      game.run.tools.pin = 1;
      game.run.offers[0] = 'do-not-delete'; game.run.offerTaken = false; S.install(game, 0);
      const dnd = game.run.graph.nodes['do-not-delete'];
      dnd.state = 'vetted';
      check('do-not-delete starts with no tree, so it ships hardened', DH.Graph.isHardened(game.run.graph, 'do-not-delete'));
      S.grow(game);
      check('...then its cron job grows an unvetted dependency and it un-hardens', dnd.deps.length === 1 && !DH.Graph.isHardened(game.run.graph, 'do-not-delete') && game.run.log.some((e) => e.kind === 'grew'));
      check('rubber-duck has a tree now', DH.Graph.preview(game.run.graph, 'rubber-duck').rooms > 1);
      { // change freeze: stops changes, not incident response
        const nodes = game.run.graph.nodes, grown = dnd.deps[0];
        game.run.freeze = true; nodes.runtime.state = 'down';
        check('in a freeze you can still travel to a down node to fix it', S.canTravel(game, 'runtime'));
        check('...but not into an unvetted room', nodes[grown].state === 'unvetted' && !S.canTravel(game, grown));
        nodes.runtime.state = 'vetted'; game.run.freeze = false;
      }
      check('vendoring it (a pin) is allowed and takes it off the pager', S.pin(game, 'left-pad') && lp.pinned && game.run.log.some((e) => e.kind === 'pin' && /vendored/.test(e.text)));
      { // cheats: two independent switches, and neither touches the records
        const q = (s) => { const c = readCheats(new URLSearchParams(s)); return (c.iddqd ? 'D' : '-') + (c.idkfa ? 'K' : '-'); };
        check('cheat codes parse independently, bare or not', [q(''), q('?iddqd'), q('?idkfa=1'), q('?IDDQD&idkfa&seed=2F')].join() === '--,D-,-K,DK');
        const idle = () => ({ mx: 0, my: 0 }), before = JSON.stringify(store.get());
        const start = (d, k) => { cheats.iddqd = d; cheats.idkfa = k; newRun(0xC0FFEE, 'greenfield'); };
        const enemyHit = () => { game.player.inv = 0; game.ebullets.push({ x: game.player.x, y: game.player.y, vx: 0, vy: 0, dmg: 500, r: 3, life: 2, src: 'a test' }); };
        const fight = () => { S.install(game, 0); S.travel(game, DH.Graph.packages(game.run.graph)[0]); stepWith(idle, 90); };
        start(false, false);
        check('no codes: an ordinary run', !game.run.god && !game.run.explore);
        start(true, false); fight(); enemyHit(); stepWith(idle, 30);
        check('iddqd: a 500-damage hit does nothing', game.run.phase === 'run' && game.run.stability === game.run.maxStability && game.run.stats.dmgTaken === 0);
        check('...and the clock is still running', !game.run.explore && game.run.ticksLeft === 14);
        fastForward((g) => g.run.phase === 'won', { finish: true });
        drain(); recordEnd(true); UI.open('report');
        check('iddqd: a win is neither recorded nor graded', game.run.phase === 'won' && document.querySelector('.report .grade').textContent === '—' && /IDDQD · not recorded/.test(document.querySelector('.report .seed').textContent));
        start(false, true); fight(); enemyHit(); stepWith(idle, 30);
        check('idkfa alone: you can still die', game.run.phase === 'lost');
        recordEnd(false); UI.open('report');
        check('...and the postmortem counts rooms, not T-minus, ungraded', /Total outage after 0 rooms/.test(document.querySelector('.report .sub').textContent) && !/T-\d/.test(document.querySelector('.report').textContent) && document.querySelector('.report .grade').textContent === '—');
        start(true, true);
        fastForward((g) => g.run.tick >= 30 && g.run.cur === 'app' && g.room.cleared);
        check('idkfa: 30 rooms in, no freeze and no deploy', game.run.tick >= 30 && !game.run.freeze && game.run.ticksLeft === 14 && !S.canDeploy(game) && !S.deploy(game));
        const east = game.room.doors.filter((d) => d.side === 'E');
        check('app shows only the doors that fit, and says how many more', east.length === 6 && game.room.moreDoors === game.run.graph.nodes.app.deps.length - 6, east.length + ' +' + game.room.moreDoors);
        const gap = Math.min(...east.slice(1).map((d, i) => d.y - east[i].y));
        check('...far enough apart not to overlap', gap >= 22, gap + 'px');
        const hidden = game.run.graph.nodes.app.deps.find((id) => !east.some((d) => d.to === id));
        S.enterNode(game, 'app', hidden);
        check('coming back from a hidden room, its door is there', game.room.doors.some((d) => d.to === hidden) && game.player.x > S.W / 2);
        fastForward((g) => g.run.allDone);
        check('everything installed and vetted is noticed, and logged', game.run.allDone && game.run.log.filter((e) => e.kind === 'complete').length === 1);
        if (game.run.cur !== 'app') S.travel(game, 'app');
        UI.open('registry');
        check('the empty registry says so', /installed everything/.test(document.getElementById('overlay').textContent));
        game.run.commits = 50;
        check('...and will not sell a pointless refresh', !S.buyTool(game, 'reroll') && game.run.commits === 50);
        UI.close();
        const gone = DH.Graph.packages(game.run.graph).find((p) => p !== 'do-not-delete');
        S.uninstall(game, gone);
        check('uninstalling something then puts it back on offer', game.run.offers.includes(gone) && !game.run.allDone, gone);
        UI.open('help');
        check('help describes exploring, not shipping', /HOW TO EXPLORE/.test(document.querySelector('.ov h2').textContent) && !/DEPLOY/.test(document.querySelector('.ov').textContent));
        UI.close();
        const west = game.room.doors.find((d) => d.to === 'prod');
        game.player.x = 30; game.player.y = west.y; game.player.doorGrace = 0;
        stepWith(() => ({ mx: -1, my: 0 }), 300, () => UI.mode === 'deploy');
        check('the west door asks before clocking out', UI.mode === 'deploy' && /CLOCK OUT/.test(document.querySelector('.ov h2').textContent));
        UI.key('KeyE', {});
        check('E keeps exploring', !UI.mode && game.run.phase === 'run');
        UI.open('deploy'); UI.key('Enter', {}); drain();
        check('Enter clocks out to an ungraded summary', game.run.phase === 'done' && UI.mode === 'report' && document.querySelector('.report h2').textContent === 'CLOCKED OUT' && /IDDQD \+ IDKFA · not recorded/.test(document.querySelector('.report .seed').textContent));
        check('no cheat run touched the saved records', JSON.stringify(store.get()) === before);
        UI.open('title');
        check('the title says which cheats are on', /IDDQD.*IDKFA.*not recorded/.test(document.querySelector('.cheats').textContent));
        cheats.iddqd = cheats.idkfa = false;
        UI.open('title');
        check('...and shows nothing when none are', !document.querySelector('.cheats'));
      }
      { // avatars: art rules, and looks stay out of the sim
        const ids = Object.keys(DH.content.AVATARS), bad = ids.flatMap((id) => DH.Sprites.avatarErrors(id));
        check('every avatar: two 12x13 frames, palette colors, a clear badge spot', ids.length >= 6 && !bad.length, bad.join('; '));
        const px = (id, f) => DH.Sprites.avatar(id, f).toDataURL();
        check('every avatar looks different, and both frames differ', new Set(ids.map((id) => px(id, 0))).size === ids.length && ids.every((id) => px(id, 0) !== px(id, 1)));
        check('an unknown look falls back to the first avatar', ['nope', 'toString', undefined].every((id) => px(id, 0) === px(ids[0], 0)));
        const picOf = (me) => { const cv = document.createElement('canvas'); cv.width = 16; cv.height = 20; cv.getContext('2d').drawImage(DH.Sprites.avatar(me, 0), -1, -1); return cv.toDataURL(); };
        const SPcopy = (id) => picOf(Object.assign({}, Render.me, { look: id }));
        const hooksLook = (id) => document.querySelector(`.who [data-look="${id}"]`).click();
        const look0 = Render.me.look, play = (id) => { Render.me.look = id; const g = S.newGame(0x2F); Render.draw(g, 1); for (let i = 0; i < 60; i++) S.step(g, STEP, { mx: 1, my: 0 }); return JSON.stringify([g.player.x, g.player.y, g.player.r, g.stats]); };
        check('the look changes nothing in the sim', new Set(ids.map(play)).size === 1);
        Render.me.look = look0;
        const me0 = Object.assign({}, Render.me), load = (q, m) => startMe(new URLSearchParams(q), m);
        const bodyOf = (img) => { const cv = document.createElement('canvas'), F = DH.Sprites.FRAME; cv.width = 12; cv.height = 13; cv.getContext('2d').drawImage(img, -F.x, -F.y); return cv.toDataURL(); };
        // the picker on the title screen
        const others = () => { const m = Object.assign({}, store.get()); Object.keys(LOOKS).forEach((k) => delete m[k]); return JSON.stringify(m); };
        const run0 = game, others0 = others(), click = (sel) => document.querySelector(sel).dispatchEvent(new MouseEvent('click', { bubbles: true }));
        UI.open('title');
        click('.who [data-look="goblin"]');
        check('clicking a thumbnail picks it, shows its name and saves it', Render.me.look === 'goblin' && meta().look === 'goblin' && /Security Goblin/.test(document.querySelector('.who h3').textContent) && document.querySelector('.th.sel').dataset.look === 'goblin');
        click('.who .big');
        check('clicking the big picture picks the next one', Render.me.look === ids[ids.indexOf('goblin') + 1]);
        click('.who p');
        check('no click in the picker starts a run', UI.mode === 'title' && game === run0);
        click('.who [data-look="' + ids[0] + '"]');
        const seen = ['ArrowUp', 'ArrowDown', 'KeyS', 'KeyW'].map((k) => { UI.key(k, {}); return Render.me.look; });
        check('up/down and W/S step through them and wrap', seen.join() === [ids[ids.length - 1], ids[0], ids[1], ids[0]].join(), seen.join());
        check('the big picture is the chosen avatar', document.querySelector('.who .big').toDataURL() === SPcopy(Render.me.look));
        UI.key('ArrowRight', {});
        check('choosing a project keeps the avatar, and redraws its picture', document.querySelector('.who .big').toDataURL() === SPcopy(Render.me.look));
        UI.key('ArrowLeft', {});
        check('picking changes no record or other setting', others() === others0);
        check('on loading: ?look, then the saved one, then the default', load('?look=wizard&hat=cone', { look: 'goblin', hat: 'party' }).look === 'wizard' && load('?hat=cone', { look: 'goblin', hat: 'party' }).hat === 'cone' && load('', { look: 'goblin' }).look === 'goblin' && load('?look=nope', { look: 'removed' }).look === ids[0] && JSON.stringify(load('', {})) === JSON.stringify(load('?hat=x&outline=1', { hat: 'toString', outline: true })));
        // colors
        const tints = Object.keys(DH.content.TINTS), art = (id, t, solid) => DH.Sprites.avatar({ look: id, tint: t }, 0, solid).toDataURL();
        click('.who [data-tint="pink"]');
        check('clicking a color picks it, names it and saves it', Render.me.tint === 'pink' && meta().tint === 'pink' && /Pink Slip/.test(document.querySelector('.tints b').textContent) && UI.mode === 'title' && game === run0);
        check('the preview and every thumbnail use the color', [...document.querySelectorAll('.who canvas')].every((cv) => cv.toDataURL() === picOf(Object.assign({}, Render.me, { look: JSON.parse(cv.dataset.me).look }))));
        UI.key('KeyC', {});
        check('C steps to the next color', Render.me.tint === tints[tints.indexOf('pink') + 1]);
        check('every body changes in every color, and the default is the original art', ids.every((id) => new Set(tints.map((t) => art(id, t))).size === tints.length && bodyOf(DH.Sprites.avatar(id, 0)) === DH.Sprites.get('av_' + id + '0').toDataURL()));
        check('the hurt flash is the same in every color', ids.every((id) => new Set(tints.map((t) => art(id, t, '#ff4d5e'))).size === 1));
        check('an unknown color falls back to the default', load('?color=nope', { tint: 'toString' }).tint === tints[0] && load('', { tint: 'steel' }).tint === 'steel' && art(ids[0], 'nope') === art(ids[0], tints[0]));
        // hats, the outline and the wardrobe
        const hats = Object.keys(DH.content.HATS), worn = hats.slice(1), hatBad = ids.flatMap((b) => worn.flatMap((h) => DH.Sprites.hatErrors(b, h)));
        check('every hat fits every body: not cut off, and clear of the eyes and the badge spot', worn.length >= 5 && !hatBad.length, hatBad.slice(0, 4).join('; '));
        const whole = (me, f, solid) => DH.Sprites.avatar(me, f || 0, solid).toDataURL();
        check('every hat shows on every body, standing, walking and hurt', ids.every((look) => [[0, null], [1, null], [0, '#ff4d5e']].every(([f, solid]) => new Set(hats.map((hat) => whole({ look, hat }, f, solid))).size === hats.length)));
        check('a hat or outline never moves or resizes the picture', ids.every((look) => worn.every((hat) => { const cv = DH.Sprites.avatar({ look, hat, outline: 'on' }, 0); return cv.width === DH.Sprites.FRAME.w && cv.height === DH.Sprites.FRAME.h; })) && DH.Sprites.FRAME.w === 12 + 2 * DH.Sprites.FRAME.x && DH.Sprites.FRAME.h === 13 + 2 * DH.Sprites.FRAME.y);
        check('the outline shows on every body, hurt or not', ids.every((look) => [null, '#ff4d5e'].every((solid) => whole({ look, outline: 'on' }, 0, solid) !== whole({ look }, 0, solid))));
        UI.open('title');
        click('.who [data-act="wardrobe"]');
        check('the title opens the wardrobe, without starting a run', UI.mode === 'wardrobe' && game === run0);
        click('.ward [data-set="cone"]');
        check('clicking a hat wears it, names it and saves it', Render.me.hat === 'cone' && meta().hat === 'cone' && /Traffic Cone/.test(document.querySelector('.wr.sel .wl b').textContent));
        UI.key('ArrowDown', {}); UI.key('ArrowRight', {});
        check('arrows choose a row and change it', Render.me.outline === 'on' && meta().outline === 'on');
        check('every picture shows its own look', [...document.querySelectorAll('.ward canvas')].length > 15 && [...document.querySelectorAll('.ward .opt canvas')].every((cv) => cv.toDataURL() === picOf(JSON.parse(cv.dataset.me))));
        UI.key('KeyX', {});
        check('X puts everything back to the default', Object.keys(LOOKS).every((k) => Render.me[k] === Object.keys(LOOKS[k])[0] && meta()[k] === Render.me[k]));
        const mixes = new Set(); for (let i = 0; i < 40; i++) { UI.key('KeyR', {}); mixes.add(JSON.stringify(Render.me)); }
        check('R picks valid looks at random, and leaves the outline alone', mixes.size > 5 && [...mixes].every((s) => { const me = JSON.parse(s); return Object.keys(LOOKS).every((k) => k in me && me[k] in LOOKS[k]) && me.outline === 'off'; }));
        click('.ward h2');
        check('clicking elsewhere in the wardrobe does nothing', UI.mode === 'wardrobe' && game === run0);
        UI.key('Enter', {});
        check('Enter goes back to the title, not into a run', UI.mode === 'title' && game === run0);
        UI.key('KeyO', {}); click('.ward [data-act="done"]');
        check('O opens it and Done closes it', UI.mode === 'title' && game === run0);
        check('looks change no record or other setting', others() === others0);
        hooksLook('shepherd');
        UI.key('Enter', {});
        check('Enter starts a run with the chosen avatar', game !== run0 && game.run.phase === 'run' && !UI.mode && Render.me.look === 'shepherd');
        Render.me = me0;
      }
      { // classes: the Security preview
        const before = JSON.stringify(store.get()), cls0 = cheats.cls;
        check('the default class is the ordinary game, with no agent', cheats.cls === 'generalist' && S.newGame(7).run.cls === 'generalist' && !S.newGame(7).run.graph.nodes['endpoint-agent'] && S.newGame(7, 'greenfield', { cls: 'toString' }).run.cls === 'generalist');
        cheats.cls = 'security'; newRun(0xC0FFEE, 'greenfield');
        const agent = game.run.graph.nodes['endpoint-agent'], log = () => game.run.log.map((e) => e.text).join('|');
        check('Security starts with a vetted agent and an orbital, and says so', agent.state === 'vetted' && game.stats.orbitals === 1 && /orbital online/.test(log()) && /class: Security/.test(log()));
        check('...and the agent has its own door in app', game.room.doors.some((d) => d.to === 'endpoint-agent'));
        check('the HUD, title and help explain it', (() => { UI.sync(1, 0); const hud = /SECURITY.*orbital online/.test(document.getElementById('pkgs').textContent); UI.open('help'); const help = /endpoint agent/.test(document.querySelector('.ov').textContent); UI.close(); UI.open('title'); const title = /Security.*endpoint agent.*not recorded/.test(document.querySelector('.cheats').textContent); UI.close(); return hud && help && title; })());
        check('the HUD badge is really drawn', (() => { game.dirty = true; UI.sync(2, 0); const cv = document.querySelector('#pkgs .badge'); return cv && cv.toDataURL() === DH.Sprites.badge('security').toDataURL(); })());
        check('the badge is on the player, hurt or not', [null, '#ff4d5e'].every((solid) => DH.Sprites.avatar({ look: 'wizard', cls: 'security' }, 0, solid).toDataURL() !== DH.Sprites.avatar({ look: 'wizard', cls: 'generalist' }, 0, solid).toDataURL()) && Render.me.cls === 'security');
        S.install(game, 0);
        const pk = DH.Graph.packages(game.run.graph)[0];
        agent.state = 'down'; agent.downWhy = 'a test';
        check('an agent outage reaches every package', DH.Graph.downCause(game.run.graph, pk) === 'endpoint-agent');
        agent.state = 'vetted';
        fastForward((g) => g.run.log.some((e) => /updated itself/.test(e.text)));
        check('a restock updates it: unvetted, orbital offline, all logged', agent.state === 'unvetted' && game.stats.orbitals === 0 && /updated itself.*orbital offline|orbital offline.*updated itself/.test(log()));
        if (game.run.cur !== 'app') S.travel(game, 'app');
        check('its door lets you vet it in one room', S.canTravel(game, 'endpoint-agent'));
        { // vetting it in the very room that triggers a restock must not be wasted
          agent.state = 'unvetted'; game.run.restockIn = 1; game.run.ticksLeft = 9; S.travel(game, 'endpoint-agent');
          stepWith(() => { game.run.stability = 100; return Bot.input(game); }, 60 * 90, () => game.room.cleared);
          check('vetting the agent on a restock keeps it vetted, with the orbital online', game.room.cleared && game.run.restockIn > 1 && agent.state === 'vetted' && game.stats.orbitals === 1);
        }
        game.run.phase = 'lost'; game.run.death = { source: 'a test', node: 'app', tick: 1, left: 3, degraded: {}, suppressed: {}, obs: 1, inBoss: false, unvetted: 0 };
        recordEnd(false); UI.open('report');
        check('a preview run is not recorded, and the report names the class', JSON.stringify(store.get()) === before && /Security preview · not recorded/.test(document.querySelector('.report .seed').textContent) && /Class\s*Security/.test(document.querySelector('.report .stats').textContent));
        cheats.cls = cls0; newRun(0xC0FFEE, 'greenfield');
        check('without ?class, everything is ordinary again', game.run.cls === 'generalist' && Render.me.cls === 'generalist' && !game.run.graph.nodes['endpoint-agent']);
      }
      check('the self-test left the real saved data alone', readSaved() === real0 && JSON.stringify(store.get()) !== real0);
    } catch (e) { out.push('FAIL exception: ' + (e && e.stack ? e.stack.split('\n').slice(0, 4).join(' | ') : e)); }
    const pre = document.createElement('pre');
    pre.id = 'selftest';
    pre.textContent = out.join('\n');
    document.body.appendChild(pre);
  }

  // ------------------------------------------------------------------ boot
  Render.init(canvas);
  UI.init({ newRun: (project) => newRun(null, project), meta, setSwap: (v) => { const m = meta(); m.swap = v; store.set(m); },
    setMe: (key, id) => { Render.me[key] = id; const m = meta(); m[key] = id; store.set(m); } });
  UI.swap = !!meta().swap;
  UI.project = DH.content.PROJECTS[params.get('project')] ? params.get('project') : DH.content.PROJECTS[meta().last] ? meta().last : 'greenfield';
  Render.me = startMe(params, meta());
  Render.me.cls = cheats.cls;
  UI.cls = () => cheats.cls;
  UI.cheats = cheats;
  UI.bot = botMode;
  fit();
  if (params.get('selftest')) selftest();
  else if (params.get('shot')) shot(params.get('shot'));
  else if (botMode) newRun();
  else { game = S.newGame(1); UI.setGame(game); game.events.length = 0; UI.open('title'); }
  requestAnimationFrame(frame);
})();
