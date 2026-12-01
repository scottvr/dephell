// DOM layer: HUD, sidebar, registry, map, deploy confirm, help, title and reports.
// The arena is a pixel canvas; everything text-heavy is crisp DOM over it.
(function () {
  const DH = (window.DH = window.DH || {});
  const S = DH.Sim, G = DH.Graph, Rn = DH.Render;
  const { TUNE, PACKAGES, PROJECTS, TOOLS, CLASSES, AVATARS, TINTS, HATS, OUTLINES } = DH.content;
  const UI = { mode: null, reportAt: 0 };
  const TOOL_KEYS = ['Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0', 'Minus', 'Equal']; // never letters: WASD/E are in the player's hands
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  let game = null, hooks = null;
  let regSel = 0, mapSel = 'app', mapPos = null, confirmX = null, lastMini = 0, cache = {}, seenCombat = false;

  const setText = (id, v) => { if (cache[id] !== v) { cache[id] = v; $(id).textContent = v; } };
  // true if it changed anything, so a caller can redraw a canvas inside it
  const setHTML = (id, v) => { if (cache[id] === v) return false; cache[id] = v; $(id).innerHTML = v; return true; };
  const setClass = (id, v) => { if (cache['c:' + id] !== v) { cache['c:' + id] = v; $(id).className = v; } };

  const TOOL_HOW_DEFAULT = 'Press a tool\'s key or click it. Point at one to see how it works.';
  const commits = (n) => `${n} commit${n === 1 ? '' : 's'}`;
  UI.init = function (h) {
    hooks = h;
    // the registry's how-to line follows whichever tool is under the pointer
    $('overlay').addEventListener('mouseover', (e) => {
      if (UI.mode !== 'registry') return;
      const el = e.target.closest('[data-tool]'), how = $('toolhow');
      if (!how) return;
      const tl = el && TOOLS[+el.dataset.i];
      const txt = tl ? `<b>${esc(tl.name)}</b> — ${esc(tl.how)}` : TOOL_HOW_DEFAULT;
      if (how.innerHTML !== txt) how.innerHTML = txt;
    });
    $('minimap').addEventListener('click', () => { if (!UI.mode && game) UI.open('map'); });
    $('overlay').addEventListener('click', onOverlayClick);
    $('full').addEventListener('click', (e) => {
      if (UI.mode === 'title') {
        if (e.target.closest('a')) return; // the manual link opens in a new tab; do not start a run
        if (e.target.closest('[data-act="swap"]')) { UI.toggleSwap(); return; }
        // the avatar picker: a thumbnail picks that one, the big preview the next; none of it starts a run
        const who = e.target.closest('.who');
        if (who) {
          const pick = e.target.closest('[data-look]');
          const color = e.target.closest('[data-tint]');
          if (e.target.closest('[data-act="wardrobe"]')) { UI.open('wardrobe'); return; }
          if (pick) pickLook(pick.dataset.look); else if (color) pickTint(color.dataset.tint); else if (e.target.closest('.big')) stepLook(1);
          return;
        }
        // a project card selects on first click and starts on the second; anywhere else starts the selected one
        const card = e.target.closest('[data-proj]');
        if (card && card.dataset.proj !== UI.project) { pickProject(card.dataset.proj); return; }
        hooks.newRun(UI.project);
      } else if (UI.mode === 'wardrobe') {
        const opt = e.target.closest('[data-set]'), act = e.target.closest('[data-act]');
        if (opt) { wardRow = +opt.dataset.row; setMe(WARD[wardRow].key, opt.dataset.set); } else if (act) wardAct(act.dataset.act);
      } else if (UI.mode === 'report' && performance.now() - UI.reportAt > 700) {
        if (e.target.closest('[data-act="projects"]')) UI.open('title'); else hooks.newRun(UI.project);
      }
    });
  };
  // which cluster moves and which aims; main.js reads UI.swap in readInput
  const moveKeys = () => (UI.swap ? 'Arrows' : 'WASD'), aimKeys = () => (UI.swap ? 'WASD' : 'Arrows');
  UI.toggleSwap = function () {
    UI.swap = !UI.swap;
    hooks.setSwap(UI.swap);
    if (UI.mode === 'title') renderTitle();
    else if (UI.mode === 'help') renderHelp();
    DH.Audio.sfx('ui');
  };
  // UI.novice: no shipped release yet, so show the beginner hints
  UI.setGame = function (g) { game = g; UI.novice = !(hooks.meta().wins > 0); cache = {}; seenCombat = false; mapSel = 'app'; $('log').innerHTML = ''; clearMsgs(); };

  // ------------------------------------------------------------------ HUD sync
  const riskGlyph = (n) => (n.risk >= 3 ? ' ☠' : n.risk === 2 ? ' ▲' : '');
  const flagText = { cve: 'known CVE', abandoned: 'abandoned', unpublish: 'unpublishable', license: 'license trouble' };

  function hintText() {
    const run = game.run, room = game.room, g = run.graph;
    const fighting = run.phase === 'boss' || (run.phase === 'run' && room.combat && !room.cleared);
    if (fighting && seenCombat) {
      // the two things a struggling player most needs mid-fight, both learned the hard way by a playtester
      if (run.tools.rollback && run.stability <= 40) return 'Stability low: press <kbd>R</kbd> to roll back (+25 stability, every downed node restored).';
      if (UI.novice && run.time - game.player.shotAt < 3) return 'Server racks stop bullets. Fight from behind them; step out to shoot.';
    }
    if (run.phase === 'boss') return 'Prod strikes every <b>unvetted</b> node as its health drops. Vetted nodes hold.';
    if (run.phase !== 'run') return '';
    const pk = G.packages(g);
    const downs = Object.keys(g.nodes).filter((id) => g.nodes[id].state === 'down');
    if (room.combat && !room.cleared) {
      if (!seenCombat) return `<kbd>${moveKeys()}</kbd> move · <kbd>Mouse</kbd> aim + hold to fire (or <kbd>${aimKeys()}</kbd>) · <kbd>Space</kbd> dash through danger`;
      if (room.incident) return 'INCIDENT ROOM: clear it to bring the node back up.';
      return '';
    }
    if (run.freeze && downs.length) {
      // only a down node with a vetted parent can be reached: frozen rooms cannot be crossed
      const reach = downs.find((id) => G.enterable(g, id));
      if (reach) return `CHANGE FREEZE, but <b style="color:#ff4d5e">${esc(g.nodes[reach].name)} is DOWN</b>: incident response is allowed. <kbd>Tab</kbd> map → travel there and fix it, then deploy.`;
      return `CHANGE FREEZE: <b style="color:#ff4d5e">${esc(g.nodes[downs[0]].name)} is DOWN</b> behind rooms you never vetted. Hotfix it from the map (<kbd>Tab</kbd>, <kbd>H</kbd>)${run.tools.rollback ? ' or roll back (<kbd>R</kbd>)' : ''}, or deploy without it.`;
    }
    if (run.freeze) return run.cur === 'app' ? 'CHANGE FREEZE: walk into the <b>DEPLOY</b> door on the west wall.' : 'CHANGE FREEZE: press <kbd>Tab</kbd> and travel back to <b>app</b> to deploy.';
    if (downs.length) return `<b style="color:#ff4d5e">${esc(g.nodes[downs[0]].name)} is DOWN</b> — everything that depends on it is offline. <kbd>Tab</kbd> map → travel there and clear it (or hotfix it).`;
    // a charge bought and not yet placed: say where it goes
    if (run.tools.container) return `You hold a <b>Container</b>: <kbd>Tab</kbd> map, pick a dependency, press <kbd>C</kbd>. Its outages will stay its own.`;
    if (run.tools.pin) return `You hold a <b>Pin</b>: <kbd>Tab</kbd> map, pick an unvetted node, press <kbd>P</kbd>. The pager will skip it.`;
    const agent = g.nodes[CLASSES[run.cls].agent];
    if (agent && agent.state === 'unvetted' && !run.freeze && run.cur === 'app') return `<b>${esc(agent.name)}</b> updated itself, so your orbital is offline. Go through its door (or <kbd>Tab</kbd> map) and vet it.`;
    if (agent && !run.tick && run.cur === 'app' && pk.length) return `${CLASSES[run.cls].name}: ${esc(CLASSES[run.cls].power)} ${esc(CLASSES[run.cls].cost)}`;
    if (run.allDone && run.cur === 'app') return 'Nothing left to install, and everything is vetted. Clock out at the west door, or <kbd>Tab</kbd> map, uninstall something (<kbd>X</kbd>) and install it again.';
    if (run.cur === 'app') {
      if (!pk.length) return 'Walk up to the <b>REGISTRY</b> terminal and press <kbd>E</kbd>. Every package is a power — and a dungeon.';
      if (!run.offerTaken && run.offers.length) return 'The registry has new packages (<kbd>E</kbd> at the terminal). East doors lead into your dependencies.';
      if (S.canDeploy(game)) return `${S.features(game)} features shipped: the <b>DEPLOY</b> door (west) is open — or keep vetting to harden your build first.`;
      if (room.moreDoors) return `East doors show what needs you most. The other ${room.moreDoors} rooms are on the map: <kbd>Tab</kbd>, pick one, <kbd>Enter</kbd>.`;
      return `East doors lead into your packages. Clear a package's room to <b>integrate</b> it${run.explore ? '' : ' (ship the feature)'}.`;
    }
    if (room.cleared) return 'Vetted. East doors go deeper into the tree · west goes back · <kbd>Tab</kbd> map + fast travel';
    return '';
  }

  UI.sync = function (t, dt) {
    if (!game) return;
    const run = game.run, g = run.graph, room = game.room, st = game.stats;
    if (room.combat && !room.cleared && game.enemies.length && run.time > 6) seenCombat = seenCombat || run.stats.kills > 2;

    if (!UI.mode) syncMsgs(dt); // timers hold while a screen covers the game
    if (t - lastMini > 0.2) {
      lastMini = t;
      const c = $('minimap').getContext('2d');
      c.setTransform(2, 0, 0, 2, 0, 0);
      Rn.drawGraph(c, game, 296, 170, { t });
      if (UI.mode === 'map') drawBigMap(t);
    }
    if (!game.dirty && t - (cache.t || 0) < 0.25) return;
    game.dirty = false;
    cache.t = t;

    // top bar
    const node = g.nodes[run.cur];
    setClass('room-name', (run.cur === 'prod' ? run.boss.name : node.name).length > 19 ? 'long' : '');
    if (run.cur === 'prod') { setText('room-name', run.boss.name); setText('room-sub', 'PRODUCTION · ' + run.boss.why); }
    else {
      setText('room-name', node.name);
      const state = run.cur === 'app' ? 'HOME' : node.state === 'down' ? 'DOWN — ' + node.downWhy : node.state.toUpperCase();
      setText('room-sub', state + (st.obs >= 1 && node.risk >= 2 ? ' · risk' + riskGlyph(node) : '') + ' · ' + node.blurb);
    }
    const pct = Math.max(0, Math.round((run.stability / run.maxStability) * 100));
    $('stb-fill').style.width = pct + '%';
    setText('stb-val', run.god ? '∞' : String(Math.max(0, Math.ceil(run.stability))));
    setClass('m-stb', 'meter' + (pct < 30 ? ' low' : pct < 60 ? ' mid' : ''));
    setText('commits', String(run.commits));
    setText('debt', String(Math.round(run.debt)));
    setText('debt-label', DH.Reports.debtLabel(run.debt));
    setClass('debt-box', 'stat l' + Math.min(3, S.debtLevel(run)));
    setText('obs', '●'.repeat(st.obs) + '○'.repeat(Math.max(0, 4 - st.obs)));

    // sidebar: release train
    const used = run.ticksTotal - run.ticksLeft;
    const feats = S.features(game);
    // rooms left against rooms still to vet: amber once vetting everything no longer fits
    const todo = Object.keys(g.nodes).filter((id) => id !== 'app' && g.nodes[id].state !== 'vetted').length;
    const todoTxt = run.freeze ? '' : ` <span style="color:${todo > run.ticksLeft ? '#ffc24a' : '#5d8a86'}">· ${todo} unvetted</span>`;
    if (run.explore) {
      const own = S.catalog.filter((p) => g.nodes[p]).length;
      setHTML('train', `<h2>20% TIME <b>room ${run.tick} <span style="color:#5d8a86">· ${todo} unvetted</span></b></h2>` +
        `<div class="pips"><i>${'■'.repeat(S.catalog.length - own)}</i>${'■'.repeat(own)}</div>` +
        `<div>installed <b style="color:#5bff8a">${own}/${S.catalog.length}</b>` +
        (own === S.catalog.length ? ' <span style="color:#5d8a86">· that is all</span>'
          : run.offerTaken || !run.offers.length ? ` <span style="color:#5d8a86">· registry restocks in ${run.restockIn}</span>` : ' <span style="color:#5bff8a">· registry: NEW</span>') + '</div>');
    } else setHTML('train', `<h2>RELEASE TRAIN <b>${run.freeze ? 'CHANGE FREEZE' : 'T-' + run.ticksLeft + ' rooms'}${todoTxt}</b></h2>` +
      `<div class="pips"><i>${'■'.repeat(used)}</i>${'■'.repeat(run.ticksLeft)}</div>` +
      `<div>features shipped <b style="color:${feats >= TUNE.featuresNeeded ? '#5bff8a' : '#ffc24a'}">${feats}/${TUNE.featuresNeeded}</b>` +
      (run.offerTaken || run.freeze ? ` <span style="color:#5d8a86">· registry restocks in ${run.restockIn}</span>` : ' <span style="color:#5bff8a">· registry: NEW</span>') + '</div>');
    setClass('train', run.freeze ? 'freeze' : '');
    // pager
    const pg = run.pager;
    let ptxt;
    if (run.phase === 'boss') ptxt = `<div class="tgt">prod is auditing your architecture</div>`;
    else if (run.freeze) ptxt = `<div class="q">silenced for the deploy</div>`;
    else if (pg.target && st.obs >= 2) ptxt = `<div class="tgt">▶ ${esc(g.nodes[pg.target].name)}${riskGlyph(g.nodes[pg.target])}${S.yankable(g.nodes[pg.target]) ? ' may be unpublished next room</div><div class="q">vetting will not help: pin it' : ' goes down next room</div><div class="q">vet it now, or pin it'}</div>`;
    else if (pg.in === 1 && pg.target) ptxt = `<div class="tgt">something goes down next room</div><div class="q">target unknown (observability 2 shows it)</div>`;
    else ptxt = `<div class="q">next incident in ${pg.in} rooms</div>`;
    setHTML('pager', `<h2>PAGER</h2>${ptxt}`);
    setClass('pager', pg.in === 1 && pg.target && run.phase === 'run' ? 'hot' : '');
    // packages
    // exploring can install all of them: past what fits, list the ones with something to say first
    let shown = G.packages(g), more = 0;
    if (run.explore && shown.length > 9) {
      const rank = (p) => ({ down: 0, conflict: 1, ok: 2, hard: 3 }[S.pkgStatus(game, p)]);
      more = shown.length - 8;
      shown = shown.slice().sort((a, b) => rank(a) - rank(b)).slice(0, 8);
    }
    const rows = shown.map((p) => {
      const s = S.pkgStatus(game, p), n = g.nodes[p];
      const icon = { ok: '●', hard: '★', down: '✖', conflict: '⚡' }[s];
      let txt = PACKAGES[p].power.split('  ')[0];
      if (s === 'hard') txt += ' +';
      if (s === 'down') txt = '← ' + g.nodes[run.degraded[p]].name + ' down';
      if (s === 'conflict') txt = run.suppressed[p] + ' conflict';
      if (s !== 'down' && !G.isIntegrated(g, p)) txt += ' (not integrated)';
      return `<div class="row ${s}"><span>${icon}</span><span class="nm">${esc(n.name.split('@')[0])}</span><span>${esc(txt)}</span></div>`;
    });
    const tl = run.tools;
    const flag = st.flag ? `<div class="tl">FLAG <b>[Q]</b> ${game.player.flagCd > 0 ? Math.ceil(game.player.flagCd) + 's' : 'ready'}</div>` : '';
    const agent = g.nodes[CLASSES[run.cls].agent];
    const clsLine = agent ? `<div class="tl"><canvas class="badge" width="3" height="3"></canvas>${CLASSES[run.cls].name.toUpperCase()} <b style="color:${run.classOrbs ? '#5bff8a' : '#ff4d5e'}">orbital ${run.classOrbs ? 'online' : 'offline: ' + esc(agent.name) + ' is ' + agent.state}</b></div>` : '';
    const drewPkgs = setHTML('pkgs', `<h2>PACKAGES</h2>${rows.join('') || '<div class="none">none installed. patch gun only.</div>'}${more ? `<div class="none">+${more} more on the map</div>` : ''}` + clsLine + flag +
      (tl.pin + tl.container + tl.rollback ? `<div class="tl">pin <b>${tl.pin}</b> · container <b>${tl.container}</b> · rollback <b>${tl.rollback}</b>${tl.rollback ? ' [R]' : ''}</div>` : ''));
    const badge = drewPkgs && $('pkgs').querySelector('.badge');
    if (badge) badge.getContext('2d').drawImage(DH.Sprites.badge(run.cls), 0, 0);
    setHTML('hint', UI.mode ? '' : hintText());
  };

  UI.log = function (entry) {
    const el = $('log');
    const d = document.createElement('div');
    d.className = 'lg-' + entry.kind;
    d.innerHTML = `<i>${DH.Reports.when(entry)}</i> ${esc(entry.text)}`;
    el.appendChild(d);
    while (el.children.length > 12) el.removeChild(el.firstChild);
  };

  // ------------------------------------------------------------------ messages
  // Up to three show at once, each in its own place with its own timer. The rest wait; none is dropped.
  const MSG_MIN = 2.3, MSG_MAX = 6;
  const slots = [null, null, null]; // what each place shows: { b, age, dur }
  let msgNew = [], msgWait = [], msgLow = false;
  // a rollback answers a key press, and "restored" must not show up after that node goes down again: it ranks with warnings
  const urgency = (b) => (b.kind === 'bad' ? 0 : b.kind === 'warn' || b.text === 'ROLLBACK' ? 1 : 2);
  const readTime = (b) => b.dur || Math.min(MSG_MAX, Math.max(MSG_MIN, 1 + (b.text.length + b.sub.length) / 18));
  const msgEl = (i) => $('msgs').children[i];
  function endMsg(i) { slots[i] = null; msgEl(i).className = 'msg off'; }
  function showMsg(i, b) {
    if (!slots.some(Boolean)) for (const el of $('msgs').children) el.className = 'msg'; // nothing to hold still: start from the first place
    slots[i] = { b, age: 0, dur: readTime(b) };
    msgEl(i).firstElementChild.textContent = b.text;
    msgEl(i).lastElementChild.textContent = b.sub;
    msgEl(i).className = 'msg on ' + b.kind;
  }
  function clearMsgs() {
    slots.fill(null);
    msgNew = []; msgWait = [];
    for (const el of $('msgs').children) el.className = 'msg';
  }
  function syncMsgs(dt) {
    slots.forEach((s, i) => { if (s && (s.age += dt) >= s.dur) endMsg(i); });
    // Messages from the same moment: bad news first. Bad news and warnings also pass any good news still
    // waiting, but never each other, so a strike's warning stays ahead of its result.
    for (const b of msgNew.sort((x, y) => urgency(x) - urgency(y))) {
      let at = msgWait.length;
      if (urgency(b) < 2) while (at > 0 && urgency(msgWait[at - 1]) === 2) at--;
      msgWait.splice(at, 0, b);
    }
    msgNew = [];
    while (msgWait.length && !slots.some((s) => s && s.b.solo)) {
      let i = slots.indexOf(null);
      if (i < 0) {
        // full: the least urgent makes way, then the oldest, once it has had its minimum.
        // Good news never cuts short bad news or a warning.
        const can = [0, 1, 2].filter((k) => slots[k].age >= MSG_MIN && (urgency(msgWait[0]) < 2 || urgency(slots[k].b) === 2));
        if (!can.length) break;
        i = can.sort((x, y) => urgency(slots[y].b) - urgency(slots[x].b) || slots[y].age - slots[x].age)[0];
      }
      showMsg(i, msgWait.shift());
    }
    const low = !!(game.room.combat && !game.room.cleared && game.intro <= 0); // keep the arena clear mid-fight
    if (low !== msgLow) { msgLow = low; $('msgs').className = low ? 'low' : ''; }
  }
  UI.banner = function (b) { msgNew.push(b); };
  UI.bossIntro = function (boss) {
    const real = boss.strikes.filter((s) => s.why !== 'probe');
    const sub = boss.why + '\n' + (real.length
      ? `ARCHITECTURE AUDIT: ${real.length} weak point${real.length > 1 ? 's' : ''} will be struck` + (game.stats.obs >= 2 ? ': ' + real.map((s) => s.shim ? s.shim + ' shim' : game.run.graph.nodes[s.node].name).join(', ') : '')
      : 'ARCHITECTURE AUDIT: no weak points found. It is merely a boss.') +
      (boss.missing ? `\n${boss.missing} feature${boss.missing > 1 ? 's' : ''} unshipped: stakeholders are enraged` : '');
    // the intro has the screen to itself; bad news nobody has had time to read comes back after it
    const unread = slots.filter((s) => s && s.age < MSG_MIN).map((s) => s.b).concat(msgWait, msgNew).filter((b) => b.kind === 'bad');
    clearMsgs();
    showMsg(0, { text: boss.name, sub, kind: 'bad', dur: 3.3, solo: true });
    msgWait = unread;
  };

  // ------------------------------------------------------------------ overlays
  UI.open = function (mode) {
    UI.mode = mode;
    confirmX = null;
    if (mode === 'report') UI.reportAt = performance.now();
    const ov = $('overlay'), full = $('full');
    ov.classList.add('hidden'); full.classList.add('hidden');
    ov.classList.toggle('see', mode === 'pause'); // the pause card leaves the frozen fight in view
    if (mode === 'title' || mode === 'report' || mode === 'wardrobe') { full.classList.remove('hidden'); if (mode === 'title') renderTitle(); else if (mode === 'wardrobe') renderWardrobe(); else { full.innerHTML = reportHTML(); drawReportGraph(); } }
    else {
      ov.classList.remove('hidden');
      if (mode === 'registry') { regSel = Math.min(regSel, Math.max(0, game.run.offers.length - 1)); renderRegistry(); }
      if (mode === 'map') { if (!game.run.graph.nodes[mapSel]) mapSel = 'app'; if (game.run.cur !== 'prod') mapSel = game.run.cur; renderMap(); }
      if (mode === 'deploy') renderDeploy();
      if (mode === 'help') renderHelp();
      if (mode === 'pause') renderPause();
    }
    $('hint').innerHTML = '';
    DH.Audio.sfx('ui');
  };
  UI.close = function () {
    if (UI.mode === 'deploy' && game) { game.player.doorGrace = 1.2; game.player.vx = 0; }
    UI.mode = null;
    $('overlay').classList.add('hidden');
    $('full').classList.add('hidden');
    if (game) game.dirty = true;
  };

  // ---- registry
  function treeHTML(pv, obs) {
    const tree = pv.tree, lines = [], lastAt = [];
    let hidden = 0;
    tree.forEach((n, i) => {
      if (n.depth === 0) { lines.push(`<b style="color:#eaffff">${esc(n.name)}</b>`); return; }
      if (obs < 1 && n.depth > 1) { hidden++; return; }
      let last = true;
      for (let j = i + 1; j < tree.length; j++) {
        if (tree[j].depth < n.depth) break;
        if (tree[j].depth === n.depth && !(obs < 1 && tree[j].depth > 1)) { last = false; break; }
      }
      lastAt[n.depth] = last;
      let pre = '';
      for (let d = 1; d < n.depth; d++) pre += lastAt[d] ? '   ' : '│  ';
      pre += last ? '└─ ' : '├─ ';
      const see = obs >= 2 || (obs >= 1 && n.depth <= 1);
      let cls = '', note = '';
      if (n.exists) { cls = 'sh'; note = ' ← shared'; }
      else if (n.repeat) { cls = 'unk'; note = ' (deduped)'; }
      else if (see) { if (n.risk >= 3) { cls = 'r3'; note = ' ☠' + (n.flag ? ' ' + flagText[n.flag] : ''); } else if (n.risk === 2) { cls = 'r2'; note = ' ▲' + (n.flag ? ' ' + flagText[n.flag] : ''); } }
      else if (!n.exists) note = ' ?';
      lines.push(`${pre}<span class="${cls}">${esc(n.name)}${note}</span>`);
    });
    if (hidden) lines.push(`<span class="unk">   … +${hidden} transitive (unknown)</span>`);
    if (tree.length === 1) lines.push('<span class="unk">└─ (no dependencies)</span>');
    return lines.join('\n');
  }

  // Why a tool would do nothing right now, whatever you can afford ('' if it would work). Matches S.buyTool.
  function noUse(id) {
    const run = game.run, g = run.graph;
    if (id === 'drink' && run.stability >= run.maxStability) return 'Your stability is full.';
    if (id === 'tests' && run.obsBase >= 3) return 'It has nothing more to add.';
    if (id === 'shim' && !G.activeConflicts(g, run.shims).length) return 'No version conflict to hide.';
    if (id === 'refactor' && run.debt <= 0) return 'No debt to pay down.';
    if ((id === 'reroll' || id === 'force') && run.freeze) return 'Not during a change freeze.';
    if (id === 'reroll' && S.ownsAll(game)) return 'You have every package.';
    if (id === 'reroll' && run.offerTaken) return 'Wait for the next restock.';
    if (id === 'force' && run.offers.every((o) => g.nodes[o])) return 'No packages left to take.';
    if (id === 'force' && !run.offerTaken) return 'Take a package first.';
    return '';
  }

  function renderRegistry() {
    const run = game.run, g = run.graph, obs = game.stats.obs;
    let body;
    if (run.freeze) body = `<div class="empty"><b>CHANGE FREEZE</b>The registry is read-only. Tools are still for sale. Deploy when ready.</div>`;
    else if (S.ownsAll(game)) body = `<div class="empty"><b>You have installed everything.</b>There are no other packages. Tools are still for sale.</div>`;
    else if (run.offerTaken || !run.offers.length) body = `<div class="empty"><b>Registry is rebuilding its index.</b>New packages in ${run.restockIn} room${run.restockIn === 1 ? '' : 's'}. Go vet something.</div>`;
    else {
      body = '<div class="cards">' + run.offers.map((id, i) => {
        const def = PACKAGES[id], pv = G.preview(g, id);
        const [pname, pdesc] = def.power.split('  ');
        let warn = '';
        if (pv.conflicts.length) {
          warn = obs >= 2
            ? pv.conflicts.map((c) => `<div class="warn">⚠ VERSION CONFLICT: ${esc(c.mine)} ↔ ${esc(c.theirs)} (${esc(c.pkgs.map((p) => g.nodes[p].name.split('@')[0]).join(', '))}). One side fails to load each fight until both are vetted, or shimmed.</div>`).join('')
            : obs >= 1 ? '<div class="warn">⚠ Something in this tree may conflict with what you have. (Observability 2 would say what.)</div>' : '';
        }
        const couple = obs >= 1 ? pv.coupled.filter((c) => c.pkgs.length).map((c) => `<div class="couple">⛓ shares ${esc(g.nodes[c.id].name)} with ${esc(c.pkgs.map((p) => g.nodes[p].name.split('@')[0]).join(', '))}: one outage, both offline.</div>`).join('') : '';
        return `<div class="card${i === regSel ? ' sel' : ''}" data-card="${i}"><span class="num">[${i + 1}]</span>
          <h3>${esc(def.name)}</h3><div class="tag">${esc(def.tag)}</div>
          <div class="pw"><b>${esc(pname)}</b> ${esc(pdesc || '')}</div><div class="hd">★ hardened: ${esc(def.hard)}</div>
          <pre>${treeHTML(pv, obs)}</pre>
          <div class="cost">+${pv.rooms} room${pv.rooms > 1 ? 's' : ''} to the dungeon${def.debt ? ` · <span style="color:#ffc24a">+${def.debt} debt</span>` : ''}${def.risk >= 2 && obs >= 1 ? ` · <span style="color:#ffc24a">risky itself${def.flag ? ' (' + flagText[def.flag] + ')' : ''}</span>` : ''}</div>
          ${warn}${couple}${def.flag === 'unpublish' ? '<div class="warn">⚠ UNPUBLISHABLE: its author can pull it any time. Vetting will not stop the pager taking it down; a pin will.</div>' : ''}${def.grows ? '<div class="warn">⚠ GROWS: every registry restock it starts calling one more legacy dependency, unvetted.</div>' : ''}<div class="go">ENTER — npm install</div></div>`;
      }).join('') + '</div>';
    }
    // Before the first pick of a run, leave out tools with nothing to work on. One you cannot afford yet
    // stays: it is something to save for. Each tool keeps its own key, shown or not.
    const first = !run.tick && !run.offerTaken;
    let later = 0;
    const tools = TOOLS.map((tl, i) => {
      const why = noUse(tl.id), no = why ? ' no idle' : run.commits < tl.cost ? ' no' : '';
      if (first && why) { later++; return ''; }
      return `<div class="tool${no}" data-tool="${tl.id}" data-i="${i}"><b>[${'4567890-='[i]}] ${esc(tl.name)}</b><i>${commits(tl.cost)}</i><span>${esc(why || tl.desc)}</span></div>`;
    }).join('');
    // one tip, only when it is actionable right now
    const key = (id) => '4567890-='[TOOLS.findIndex((tl) => tl.id === id)];
    const cost = (id) => TOOLS.find((tl) => tl.id === id).cost;
    let tip = '';
    if ((S.canDeploy(game) || run.freeze || run.ticksLeft <= 4) && !run.tools.rollback && run.commits >= cost('rollback')) tip = `Prod is close. A <b>Rollback Plan</b> [${key('rollback')}] is a heal you carry into the fight: press <kbd>R</kbd> when it gets bad.`;
    else if (UI.novice && G.packages(g).length && !run.offerTaken && !run.freeze && run.offers.length && run.commits >= cost('reroll')) tip = `None of these fit your build? <b>Refresh Registry</b> [${key('reroll')}] rerolls all three for ${cost('reroll')} commits.`;
    $('overlay').innerHTML = `<div class="ov"><span class="close" data-act="close"><kbd>E</kbd> close</span><h2>REGISTRY</h2>
      <div class="lede">${first ? 'Take one. You get its power now, and everything it needs becomes rooms. Clear them all to harden it.' : 'Take one package per restock. Vet every room it adds to harden it. Leave them and the pager finds them.'}</div>
      ${tip ? `<div class="tip">${tip}</div>` : ''}${body}<div class="toolhead"><b>TOOLS</b> You can buy the same one again.${later ? ` ${later} more appear after you take a package.` : ''}<span>You have <b>${commits(run.commits)}</b></span></div><div class="tools">${tools}</div><div class="toolhow" id="toolhow">${TOOL_HOW_DEFAULT}</div></div>`;
  }

  // ---- map
  function drawBigMap(t) {
    const cv = $('bigmap');
    if (!cv) return;
    const c = cv.getContext('2d');
    c.setTransform(2, 0, 0, 2, 0, 0);
    mapPos = Rn.drawGraph(c, game, 640, 570, { labels: true, sel: mapSel, t });
  }

  function mapActions() {
    const run = game.run, g = run.graph, n = g.nodes[mapSel];
    const idle = game.room.cleared && run.phase === 'run';
    const acts = [];
    if (!n) return acts;
    const travelWhy = !idle ? 'finish the fight first' : mapSel === run.cur ? 'you are here' : run.freeze && n.state === 'unvetted' ? 'change freeze: only outages can be fixed' : !G.enterable(g, mapSel) ? (run.freeze ? 'frozen rooms in the way: hotfix it instead' : 'vet a node that requires it first') : '';
    acts.push({ key: 'Enter', id: 'travel', label: n.state === 'vetted' || mapSel === 'app' ? 'Travel here' : n.state === 'down' ? 'Travel here and fix it (fight)' : n.kind === 'pkg' ? 'Travel here and integrate it (fight)' : 'Travel here and vet it (fight)', no: travelWhy });
    if (n.state === 'down') acts.push({ key: 'H', id: 'hotfix', label: `Hotfix from here (${commits(TUNE.hotfixCommits)}, +${TUNE.hotfixDebt} debt)`, no: !idle ? 'finish the fight first' : run.commits < TUNE.hotfixCommits ? 'not enough commits' : '' });
    if ((n.state === 'unvetted' || S.yankable(n)) && mapSel !== 'app') acts.push({ key: 'P', id: 'pin', label: `Pin version (${run.tools.pin} charge${run.tools.pin === 1 ? '' : 's'})`, no: n.pinned ? 'already pinned' : run.tools.pin < 1 ? 'buy Pin Version at the registry' : '' });
    if (n.kind !== 'pkg' && mapSel !== 'app') acts.push({ key: 'C', id: 'contain', label: `Containerize (${run.tools.container} charge${run.tools.container === 1 ? '' : 's'})`, no: n.contained ? 'already contained' : run.tools.container < 1 ? 'buy Container at the registry' : '' });
    if (n.kind === 'pkg') acts.push({ key: 'X', id: 'uninstall', label: confirmX === mapSel ? 'REALLY uninstall? press X again' : 'Uninstall package', no: run.cur !== 'app' ? 'only from app' : !idle ? 'finish the fight first' : '' });
    return acts;
  }

  function renderMapInfo() {
    const run = game.run, g = run.graph, n = g.nodes[mapSel], obs = game.stats.obs;
    if (!n) return;
    const known = obs >= 1 || n.visited || n.kind !== 'dep';
    const deps = [...G.dependents(g, mapSel)].filter((id) => g.nodes[id].kind === 'pkg').map((id) => g.nodes[id].name);
    let html = `<h3>${esc(n.name)}</h3><div class="st ${mapSel === 'app' ? 'vetted' : n.state}">${mapSel === 'app' ? 'HOME' : n.state.toUpperCase()}${n.pinned ? ' · PINNED' : S.yankable(n) ? ' · UNPUBLISHABLE: the pager can still take it; pin it' : ''}${n.contained ? ' · CONTAINED' : ''}${n.hotfixed ? ' · HOTFIXED' : ''}</div>`;
    html += `<p><i>${esc(n.blurb)}</i></p>`;
    if (n.state === 'down') html += `<p style="color:#ff4d5e">${esc(n.downWhy)}. Everything that requires it is offline until it is fixed.</p>`;
    if (mapSel !== 'app') html += `<p>Risk: ${known ? ['none', 'low', '▲ medium', '☠ high'][n.risk] + (n.flag ? ' — ' + flagText[n.flag] : '') : '? (observability 1 shows it)'}</p>`;
    if (n.kind === 'pkg') {
      const s = S.pkgStatus(game, mapSel);
      html += `<div class="k">POWER</div><p>${esc(PACKAGES[mapSel].power)}<br><span style="color:#5bff8a">★ hardened: ${esc(PACKAGES[mapSel].hard)}</span></p>`;
      html += `<p>Status: <b style="color:${{ ok: '#3ef0e0', hard: '#5bff8a', down: '#ff4d5e', conflict: '#ff5ad0' }[s]}">${{ ok: 'online', hard: 'HARDENED', down: 'OFFLINE — ' + (run.degraded[mapSel] ? g.nodes[run.degraded[mapSel]].name + ' is down' : ''), conflict: 'failed to load (version conflict)' }[s]}</b>${G.isIntegrated(g, mapSel) ? '' : ' · not integrated yet'}</p>`;
    } else if (deps.length) html += `<div class="k">REQUIRED BY</div><p>${esc(deps.join(', '))}${deps.length > 1 ? ' <span style="color:#7fb2ff">(shared: single point of failure)</span>' : ''}</p>`;
    if (n.lib) {
      const c = G.conflicts(g, run.shims).find((x) => x.lib === n.lib);
      if (c) html += `<p style="color:#ff5ad0">⚡ ${esc(c.a)} vs ${esc(c.b)}: ${c.resolved ? 'resolved (both vetted)' : c.shimmed ? 'shimmed (breaks under load)' : 'UNRESOLVED — vet both rooms, or buy a shim'}</p>`;
    }
    html += '<div class="acts">' + mapActions().map((a) => `<div class="act${a.no ? ' no' : ''}" data-act="${a.id}"><kbd>${a.key}</kbd> ${esc(a.label)}${a.no ? ` <small>— ${esc(a.no)}</small>` : ''}</div>`).join('') + '</div>';
    html += `<div class="legend"><b class="v">■</b> vetted <b class="u">□</b> unvetted <b class="d">■</b> down <b class="c">┄</b> conflict <b class="w">▢</b> hardened<br>Arrows / click: select · left → right is deeper into the tree</div>`;
    $('mapinfo').innerHTML = html;
  }

  function renderMap() {
    $('overlay').innerHTML = `<div class="ov"><span class="close" data-act="close"><kbd>Tab</kbd> close</span><h2>DEPENDENCY GRAPH</h2>
      <div class="lede">The graph is the dungeon. Every node is a room; every edge is a door. What you install grows it.</div>
      <div id="mapwrap"><canvas id="bigmap" width="1280" height="1140"></canvas><div id="mapinfo"></div></div></div>`;
    drawBigMap(performance.now() / 1000);
    renderMapInfo();
  }

  function mapAct(id) {
    let ok = false;
    if (id === 'travel') { if (S.travel(game, mapSel)) { UI.close(); return; } }
    else if (id === 'hotfix') ok = S.hotfix(game, mapSel);
    else if (id === 'pin') ok = S.pin(game, mapSel);
    else if (id === 'contain') ok = S.contain(game, mapSel);
    else if (id === 'uninstall') {
      if (confirmX !== mapSel) { confirmX = mapSel; ok = true; }
      else { ok = S.uninstall(game, mapSel); confirmX = null; if (ok) mapSel = 'app'; }
    }
    if (!ok) DH.Audio.sfx('denied');
    drawBigMap(performance.now() / 1000);
    renderMapInfo();
  }

  function mapMove(dx, dy) {
    if (!mapPos) return;
    const cur = mapPos[mapSel];
    if (!cur) return;
    let best = null, bs = 1e9;
    for (const id of Object.keys(mapPos)) {
      if (id === mapSel || id === 'prod') continue;
      const p = mapPos[id];
      const ax = (p.x - cur.x) * dx + (p.y - cur.y) * dy; // distance along the pressed direction
      if (ax <= 4) continue;
      const off = Math.abs((p.x - cur.x) * dy) + Math.abs((p.y - cur.y) * dx);
      const score = ax + off * 2.2;
      if (score < bs) { bs = score; best = id; }
    }
    if (best) { mapSel = best; confirmX = null; DH.Audio.sfx('ui'); renderMapInfo(); drawBigMap(performance.now() / 1000); }
  }

  // ---- deploy
  function renderClockOut() {
    const g = game.run.graph, ids = Object.keys(g.nodes).filter((id) => id !== 'app');
    const open = ids.filter((id) => g.nodes[id].state !== 'vetted').length;
    $('overlay').innerHTML = `<div class="ov"><div class="center"><h2>CLOCK OUT?</h2>
      <p>No release, no audit, nothing waiting behind this door. Leaving ends this run and shows you what you built.</p>
      <ul><li class="ok">${G.packages(g).length} package${G.packages(g).length === 1 ? '' : 's'} installed</li><li class="${open ? '' : 'ok'}">${open ? `${open} node${open === 1 ? '' : 's'} you have not vetted` : 'nothing left unvetted'}</li></ul>
      <div class="btns"><span class="btn" data-act="ship">ENTER — CLOCK OUT</span><span class="btn dim" data-act="close">E — keep exploring</span></div></div></div>`;
  }
  function renderDeploy() {
    if (game.run.explore) { renderClockOut(); return; }
    const run = game.run, plan = S.bossPlan(game), obs = game.stats.obs, feats = S.features(game);
    const can = S.canDeploy(game);
    const real = plan.strikes.filter((s) => s.why !== 'probe');
    let html = `<div class="ov"><div class="center"><h2>${can ? 'DEPLOY v1.0 TO PRODUCTION?' : 'NOT READY TO DEPLOY'}</h2>`;
    if (!can) html += `<p>The release needs <b style="color:#eaffff">${TUNE.featuresNeeded} shipped features</b>; you have ${feats}. Install a package at the registry, then clear its room (east doors) to integrate it.</p><p>Or wait: at T-0 the train leaves regardless.</p><div class="btns"><span class="btn dim" data-act="close">ESC — back to work</span></div>`;
    else {
      html += `<p>Production will audit your architecture. Every node you never vetted gets struck mid-fight, and whatever depends on it goes dark.</p><ul>`;
      html += `<li class="${feats >= TUNE.featuresNeeded ? 'ok' : 'bad'}">features shipped: ${feats}/${TUNE.featuresNeeded}${plan.missing ? ' — stakeholders will be enraged (boss is faster)' : ''}</li>`;
      html += `<li class="${real.length ? 'bad' : 'ok'}">weak points: ${real.length}${real.length && obs >= 2 ? ' (' + esc(real.map((s) => s.shim ? s.shim + ' shim' : run.graph.nodes[s.node].name).join(', ')) + ')' : real.length ? ' (observability 2 would name them)' : ' — nothing to strike'}</li>`;
      if (plan.down) html += `<li class="bad">${plan.down} node${plan.down > 1 ? 's' : ''} still DOWN: those packages stay offline</li>`;
      html += `<li>${obs >= 2 ? 'waiting for you: <b style="color:#eaffff">' + plan.name + '</b> — ' + esc(plan.why) : 'waiting for you: ??? (observability 2 would say)'}</li>`;
      if (!run.freeze && run.ticksLeft > 0) html += `<li class="ok">${run.ticksLeft} room${run.ticksLeft > 1 ? 's' : ''} left on the clock if you would rather keep vetting</li>`;
      html += `</ul><div class="btns"><span class="btn" data-act="ship">ENTER — SHIP IT</span><span class="btn dim" data-act="close">E — not yet</span></div>`;
    }
    $('overlay').innerHTML = html + '</div></div>';
  }

  // ---- pause: opens by itself when the window loses focus, so it stays this short. Rules belong in help.
  function renderPause() {
    $('overlay').innerHTML = `<div class="ov"><div class="center pause"><h2>PAUSED</h2>
      <div class="btns"><span class="btn" data-act="close">ENTER or click — resume</span><span class="btn dim" data-act="help">H — help</span></div></div></div>`;
  }

  // ---- help
  function renderHelp() {
    const ex = game.run.explore;
    $('overlay').innerHTML = `<div class="ov"><span class="close" data-act="close"><kbd>H</kbd> close</span><h2>${ex ? 'HOW TO EXPLORE' : 'HOW TO SHIP'}</h2>
      <div class="lede">${ex ? '20% time: no deadline and no release. Install things and see what they drag in.' : 'You are the last engineer awake. Ship v1.0 before the release train leaves.'}</div><div class="help">
      <div><h4>THE LOOP</h4>
      <p>1. At the <b>REGISTRY</b> (in <b>app</b>) install a package. You get its power immediately.</p>
      <p>2. Its dependency tree becomes new rooms. Clear the package's room to <b>integrate</b> it${ex ? '' : ': that ships a feature'}.</p>
      <p>3. ${ex ? 'Keep going as long as you like. The west door of app, <b>CLOCK OUT</b>, ends the run.' : `Ship ${TUNE.featuresNeeded} features, then walk into the <b>DEPLOY</b> door and beat production.`}</p>
      <h4>THE CLOCK</h4>
      <p>${ex ? 'There is no clock and no change freeze. Clearing rooms still restocks the registry, and the pager still goes off.' : `Every room you clear moves the train one step. At T-0: change freeze. No new installs or vetting, but outages can still be fixed. Then deploy with what you have.`}</p>
      <h4>THE GRAPH</h4>
      <p><span class="a">□ Unvetted</span> nodes are liabilities. Every few rooms the <b>pager</b> takes one <span class="r">■ down</span>, and every package that depends on it — directly or transitively — goes <span class="r">offline</span> until you clear its room (or hotfix it for debt).</p>
      <p><span class="g">■ Vetted</span> nodes are safe. Vet a package's <i>whole</i> tree and it becomes <span class="g">★ hardened</span>: a stronger power.</p>
      <p><span class="m">Version conflicts</span>: two packages needing different majors of one library. Each fight, one side fails to load — until you vet both versions or buy a shim.</p></div>
      <div><h4>PRODUCTION</h4>
      <p>${ex ? 'Not today. There is no boss.' : 'The boss strikes every unvetted node, breaks every shim, and force-upgrades every pin, mid-fight. Vetted nodes hold. What it <i>is</i> depends on what you built.'}</p>
      ${CLASSES[game.run.cls].cost ? `<h4>CLASS: ${CLASSES[game.run.cls].name.toUpperCase()}</h4><p>${esc(CLASSES[game.run.cls].power)} ${esc(CLASSES[game.run.cls].cost)}</p>` : ''}<h4>NUMBERS</h4>
      <p><b>Stability</b> is health. <b>Commits</b> buy tools at the registry. <b>Tech debt</b> makes rooms nastier and the pager faster. <b>Observability</b> shows risks, enemy health, and pager forecasts.</p>
      <h4>CONTROLS</h4>
      <p><kbd>${moveKeys()}</kbd> move · <kbd>Mouse</kbd> aim, hold to fire · <kbd>${aimKeys()}</kbd> fire without a mouse</p>
      <p><kbd>K</kbd> <span class="swap" data-act="swap">swap: move with ${aimKeys()}, aim with ${moveKeys()}</span></p>
      <p><kbd>Space</kbd> dash (brief invulnerability) · <kbd>E</kbd> use terminal</p>
      <p><kbd>Tab</kbd> map + fast travel · <kbd>Q</kbd> feature flag, from launch-dorkly · <kbd>R</kbd> rollback, if you bought one</p>
      <p><kbd>H</kbd> this screen, and pause · <kbd>N</kbd> sound</p>
      <p class="manual-line">Everything else is in the <a href="manual.html" target="_blank" rel="noopener">operator's manual</a>.</p></div></div></div>`;
  }

  // ---- title + report
  function pickProject(id) { UI.project = id; DH.Audio.sfx('ui'); renderTitle(); }
  // ---- how you look: the panel on the title screen, and the wardrobe
  const WARD = [
    { key: 'look', label: 'WHO', all: AVATARS },
    { key: 'tint', label: 'COLOR', all: TINTS },
    { key: 'hat', label: 'HEADGEAR', all: HATS },
    { key: 'outline', label: 'OUTLINE', all: OUTLINES },
  ];
  let wardRow = 0;
  function setMe(key, id) {
    hooks.setMe(key, id);
    DH.Audio.sfx('ui');
    if (UI.mode === 'wardrobe') renderWardrobe(); else renderTitle();
  }
  function stepMe(row, d) {
    const ids = Object.keys(row.all);
    setMe(row.key, ids[(ids.indexOf(Rn.me[row.key]) + d + ids.length) % ids.length]);
  }
  const pickLook = (id) => setMe('look', id), pickTint = (id) => setMe('tint', id), stepLook = (d) => stepMe(WARD[0], d);
  function wardAct(act) {
    if (act === 'done') { UI.open('title'); return; }
    // Math.random is fine here: looks never touch a run
    for (const row of WARD) { const ids = Object.keys(row.all); if (act === 'random' && row.key !== 'outline') hooks.setMe(row.key, ids[Math.floor(Math.random() * ids.length)]); else if (act === 'reset') hooks.setMe(row.key, ids[0]); }
    DH.Audio.sfx('ui');
    renderWardrobe();
  }
  // A small canvas of `me`, cropped to the body plus room for a hat, and scaled up by CSS. Drawn once,
  // when the screen is rendered.
  const PIC = { w: 16, h: 20, x: 1, y: 1 };
  const picture = (me, cls, frame, solid) => `<canvas class="${cls}" width="${PIC.w}" height="${PIC.h}" data-me='${JSON.stringify(me)}' data-frame="${frame || 0}" data-solid="${solid || ''}"></canvas>`;
  const drawPictures = () => $('full').querySelectorAll('canvas[data-me]').forEach((cv) =>
    cv.getContext('2d').drawImage(DH.Sprites.avatar(JSON.parse(cv.dataset.me), +cv.dataset.frame, cv.dataset.solid || null), -PIC.x, -PIC.y));
  function renderTitle() { $('full').innerHTML = titleHTML(); drawPictures(); }
  function whoHTML() {
    const me = Rn.me, a = AVATARS[me.look];
    return `<div class="who">${picture(me, 'big')}
      <div class="id"><div class="lbl">WHO ARE YOU?</div><h3>${esc(a.name)}</h3><p>${esc(a.blurb)}</p><div class="lbl"><kbd>▲</kbd> <kbd>▼</kbd> or click to choose</div>
        <span class="wb" data-act="wardrobe"><kbd>O</kbd> wardrobe: hats and more</span></div>
      <div class="thumbs">${Object.keys(AVATARS).map((id) => `<div class="th${id === me.look ? ' sel' : ''}" data-look="${id}" title="${esc(AVATARS[id].name)}">${picture(Object.assign({}, me, { look: id }), '')}</div>`).join('')}</div>
      <div class="tints"><span class="lbl"><kbd>C</kbd></span>${Object.keys(TINTS).map((id) => `<span class="sw${id === me.tint ? ' sel' : ''}" data-tint="${id}" title="${esc(TINTS[id].name)}" style="background:${TINTS[id].c}"></span>`).join('')}<b>${esc(TINTS[me.tint].name)}</b></div></div>`;
  }
  function renderWardrobe() {
    const me = Rn.me;
    const option = (row, i, id) => {
      const on = me[row.key] === id;
      const face = row.key === 'tint' ? `<span class="sw" style="background:${TINTS[id].c}"></span>` : picture(Object.assign({}, me, { [row.key]: id }), '');
      return `<div class="opt${on ? ' on' : ''}" data-row="${i}" data-set="${id}" title="${esc(row.all[id].name)}">${face}</div>`;
    };
    $('full').innerHTML = `<div class="ward"><h2>WARDROBE</h2><div class="lede">This only changes how you look, never how the game plays. It is saved as you choose.</div>
      <div class="cols"><div class="mirror">
        <div>${picture(me, 'pic')}<span>standing</span></div><div>${picture(me, 'pic', 1)}<span>walking</span></div><div>${picture(me, 'pic', 0, '#ff4d5e')}<span>hurt</span></div>
        <h3>${esc(AVATARS[me.look].name)}</h3><p>${esc(AVATARS[me.look].blurb)}</p></div>
      <div class="rows">${WARD.map((row, i) => `<div class="wr${i === wardRow ? ' sel' : ''}"><div class="wl">${row.label} <b>${esc(row.all[me[row.key]].name)}</b></div>
        <div class="opts">${Object.keys(row.all).map((id) => option(row, i, id)).join('')}</div></div>`).join('')}</div></div>
      <div class="btns"><span class="btn" data-act="done">ENTER — DONE</span><span class="btn dim" data-act="random">R — surprise me</span><span class="btn dim" data-act="reset">X — start over</span>
        <span class="lbl"><kbd>▲</kbd> <kbd>▼</kbd> row · <kbd>◀</kbd> <kbd>▶</kbd> change · or click</span></div></div>`;
    drawPictures();
  }
  UI.cheats = {};
  const cheatLine = () => [UI.cheats.iddqd && '<b>IDDQD</b> nothing can hurt you', UI.cheats.idkfa && '<b>IDKFA</b> no clock, no freeze, no boss']
    .filter(Boolean).concat(CLASSES[UI.cls()].preview ? [`<b>${CLASSES[UI.cls()].name}</b> class preview: ${esc(CLASSES[UI.cls()].short)}`] : [])
    .concat(UI.cheats.iddqd || UI.cheats.idkfa || CLASSES[UI.cls()].preview ? ['runs are not recorded'] : []).join(' · ');
  UI.cls = () => Object.keys(CLASSES)[0];
  function titleHTML() {
    const m = hooks.meta();
    return `${whoHTML()}<h1 id="title-logo">DEPENDENCY<br><span>HELL</span></h1>
      <div class="tagline">An action roguelite about surviving the software you installed.</div>
      <div class="pitch">Every package is a power. Every package is also a dungeon: its dependency tree becomes rooms you must clear before the pager finds them. ${UI.cheats.idkfa ? 'Nothing to ship and nobody waiting. Look around for as long as you like.' : 'Ship three features before the release train leaves. Production will audit whatever you built.'}</div>
      ${cheatLine() ? `<div class="cheats">${cheatLine()}</div>` : ''}
      <div class="projects">${Object.keys(PROJECTS).map((id, i) => {
        const pj = PROJECTS[id], rec = (m.proj || {})[id];
        return `<div class="proj${id === UI.project ? ' sel' : ''}" data-proj="${id}"><div class="lv"><kbd>${i + 1}</kbd> ${esc(pj.level)}</div><h3>${esc(pj.name)}</h3>
          <div class="tg">${esc(pj.tag)}</div><p>${esc(pj.brief)}</p>
          <div class="rec">${rec && rec.runs ? `shipped ${rec.wins}/${rec.runs}${rec.best ? ' · best ' + rec.best : ''}` : 'not attempted'}</div></div>`;
      }).join('')}</div>
      <div class="start">▶ ENTER — START: ${esc(PROJECTS[UI.project].name)} <span>◀ ▶ choose a project</span></div>
      <div class="controls"><span><b>${moveKeys()}</b> move</span><span><b>Mouse / ${aimKeys()}</b> aim + fire</span><span><b>Space</b> dash</span><span><b>E</b> use</span>
      <span><b>Tab</b> map</span><span><b>Q</b> flag (launch-dorkly)</span><span><b>H</b> help, in game</span><span><b>N</b> sound</span>
      <span class="swap" data-act="swap"><b>K</b> swap: move with ${aimKeys()}, aim with ${moveKeys()}</span></div>
      <a class="manual" href="manual.html" target="_blank" rel="noopener"><b>M</b> read the operator's manual</a>
      <div class="meta">${m.runs ? `runs ${m.runs} · shipped ${m.wins} · best grade ${m.best || '—'}<br>` : ''}it is funny because it is true</div>`;
  }

  function reportHTML() {
    const r = DH.Reports.build(game);
    const m = hooks.meta();
    const left = `<div><h2>${r.title}</h2><div class="sub">${esc(r.sub)}</div>` +
      (r.rubric ? `<div class="f gw"><b>Grade ${r.grade} · ${r.points}/7 points <i>(S 7 · A 6 · B 4–5 · C 2–3 · D 0–1)</i></b>${r.rubric.map((x) => esc(x).replace(/ /g, '&nbsp;')).join(' · ')}</div>` : '') +
      r.fields.map(([k, v]) => `<div class="f"><b>${esc(k)}</b>${esc(v)}</div>`).join('') +
      r.sections.map(([h, items]) => `<h4>${esc(h)}</h4><ul>${items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>`).join('') + '</div>';
    const right = `<div><h4>FINAL ARCHITECTURE</h4><canvas id="report-graph" width="920" height="420"></canvas>
      <div class="stats">${r.stats.map(([k, v]) => `<span>${esc(k)} <b>${esc(v)}</b></span>`).join('')}</div>
      <h4>TIMELINE</h4><div class="tl">${r.timeline.map((e) => `<div class="${e.bad ? 'bad' : e.good ? 'good' : ''}"><i>${e.t}</i> ${esc(e.text)}</div>`).join('')}</div></div>`;
    return `<div class="report${r.won ? ' won' : ''}">${left}${right}<div class="grade" style="color:${r.won ? '#5bff8a' : '#ff4d5e'}">${r.grade}</div>
      <div class="again">▶ ENTER — NEXT SPRINT <span data-act="projects">C — change project</span></div><div class="seed">${esc(PROJECTS[game.run.project].name.toLowerCase())} · ${r.cheats.length || UI.bot || r.preview ? (UI.bot ? ['autoplayer'] : []).concat(r.cheats, r.preview || []).join(' + ') + ' · not recorded' : 'run #' + m.runs} · seed ${r.seed} · ${esc(r.identity)}</div></div>`;
  }
  function drawReportGraph() {
    const cv = $('report-graph');
    const c = cv.getContext('2d');
    c.setTransform(2, 0, 0, 2, 0, 0);
    Rn.drawGraph(c, game, 460, 210, { pkgLabels: true, t: 0 });
    // who did this: the top left corner is always clear, because only app and prod are over there
    c.imageSmoothingEnabled = false;
    c.drawImage(DH.Sprites.avatar(Rn.me, 0), PIC.x, PIC.y, PIC.w, PIC.h, 8, 2, 32, 40);
    c.fillStyle = '#8fb8b2'; c.font = '10px ui-monospace, Menlo, monospace'; c.textAlign = 'left';
    AVATARS[Rn.me.look].name.split(' ').forEach((w, i) => c.fillText(w, 10, 52 + i * 10));
  }

  // ------------------------------------------------------------------ input
  function onOverlayClick(e) {
    // a click on the dimmed backdrop, outside the panel, closes it (nobody should need Esc)
    if (e.target === $('overlay') && UI.mode !== 'deploy') { UI.close(); return; }
    const el = e.target.closest('[data-card],[data-tool],[data-act]');
    if (UI.mode === 'map' && e.target.id === 'bigmap' && mapPos) {
      const r = e.target.getBoundingClientRect();
      const x = ((e.clientX - r.left) / r.width) * 640, y = ((e.clientY - r.top) / r.height) * 570;
      let best = null, bd = 30;
      for (const id of Object.keys(mapPos)) {
        if (id === 'prod') continue;
        const d = Math.hypot(mapPos[id].x - x, mapPos[id].y - y);
        if (d < bd) { bd = d; best = id; }
      }
      if (best) { if (best === mapSel) mapAct('travel'); else { mapSel = best; confirmX = null; DH.Audio.sfx('ui'); renderMapInfo(); drawBigMap(performance.now() / 1000); } }
      return;
    }
    if (UI.mode === 'pause') { if (el && el.dataset.act === 'help') UI.open('help'); else UI.close(); return; } // a click anywhere else resumes
    if (!el) return;
    if (el.dataset.card != null) {
      const i = +el.dataset.card;
      if (i === regSel) doInstall(); else { regSel = i; DH.Audio.sfx('ui'); renderRegistry(); }
    } else if (el.dataset.tool) { buy(el.dataset.tool); }
    else if (el.dataset.act) {
      if (el.dataset.act === 'close') UI.close();
      else if (UI.mode === 'map') mapAct(el.dataset.act);
      else if (el.dataset.act === 'swap') UI.toggleSwap();
      else if (el.dataset.act === 'ship') ship();
    }
  }
  function doInstall() { if (S.install(game, regSel)) UI.close(); else DH.Audio.sfx('denied'); }
  function buy(id) {
    const ok = S.buyTool(game, id);
    if (!ok) DH.Audio.sfx('denied');
    regSel = Math.min(regSel, Math.max(0, game.run.offers.length - 1)); // --force leaves fewer offers
    renderRegistry();
    // bought with a number key, nobody hovered: say how to use it right there
    const tl = TOOLS.find((t) => t.id === id);
    if (ok && tl) $('toolhow').innerHTML = `<b>Bought ${esc(tl.name)}.</b> ${esc(tl.how)}`;
  }
  function ship() { UI.close(); if (game.run.explore) S.clockOut(game); else S.deploy(game); }

  // Returns true if the key was consumed by an overlay.
  UI.key = function (code, e) {
    if (!UI.mode) return false;
    if (code === 'KeyK' && (UI.mode === 'title' || UI.mode === 'help')) { UI.toggleSwap(); return true; }
    if (UI.mode === 'title' || UI.mode === 'report') {
      // the report only takes Enter, and not instantly: a dash-masher should still get to read it
      if (UI.mode === 'title') {
        const ids = Object.keys(PROJECTS), i = ids.indexOf(UI.project);
        if (code === 'Enter' || code === 'Space') hooks.newRun(UI.project);
        else if (code === 'ArrowRight' || code === 'KeyD') pickProject(ids[(i + 1) % ids.length]);
        else if (code === 'ArrowLeft' || code === 'KeyA') pickProject(ids[(i + ids.length - 1) % ids.length]);
        else if (code === 'ArrowDown' || code === 'KeyS') stepLook(1);
        else if (code === 'ArrowUp' || code === 'KeyW') stepLook(-1);
        else if (code === 'KeyC') stepMe(WARD[1], 1);
        else if (code === 'KeyO') UI.open('wardrobe');
        else if (/^Digit[1-9]$/.test(code) && ids[+code.slice(5) - 1]) pickProject(ids[+code.slice(5) - 1]);
        else if (code === 'KeyM') window.open('manual.html', '_blank', 'noopener');
      } else if (performance.now() - UI.reportAt > 700) {
        if (code === 'Enter') hooks.newRun(UI.project);
        else if (code === 'Escape' || code === 'KeyC') UI.open('title');
      }
      return true;
    }
    if (UI.mode === 'wardrobe') {
      if (code === 'ArrowDown' || code === 'KeyS') { wardRow = (wardRow + 1) % WARD.length; renderWardrobe(); }
      else if (code === 'ArrowUp' || code === 'KeyW') { wardRow = (wardRow + WARD.length - 1) % WARD.length; renderWardrobe(); }
      else if (code === 'ArrowRight' || code === 'KeyD') stepMe(WARD[wardRow], 1);
      else if (code === 'ArrowLeft' || code === 'KeyA') stepMe(WARD[wardRow], -1);
      else if (code === 'KeyR') wardAct('random');
      else if (code === 'KeyX') wardAct('reset');
      else if (code === 'Enter' || code === 'KeyO' || code === 'Escape') wardAct('done');
      return true;
    }
    if (code === 'Escape') { UI.close(); return true; }
    if (UI.mode === 'registry') {
      const n = game.run.offers.length;
      const open = !game.run.offerTaken && !game.run.freeze && n;
      if (code === 'ArrowLeft' && open) { regSel = (regSel + n - 1) % n; DH.Audio.sfx('ui'); renderRegistry(); }
      else if (code === 'ArrowRight' && open) { regSel = (regSel + 1) % n; DH.Audio.sfx('ui'); renderRegistry(); }
      else if (/^Digit[1-3]$/.test(code) && open && +code[5] <= n) { regSel = +code[5] - 1; DH.Audio.sfx('ui'); renderRegistry(); }
      else if (code === 'Enter' && open) doInstall();
      else if (TOOL_KEYS.indexOf(code) >= 0 && !e.repeat) buy(TOOLS[TOOL_KEYS.indexOf(code)].id);
      else if (code === 'KeyE' && !e.repeat) UI.close(); // the key that opened it closes it: Esc also leaves browser full screen
      return true;
    }
    if (UI.mode === 'map') {
      if (code === 'Tab' || code === 'KeyM') UI.close();
      else if (code === 'ArrowLeft') mapMove(-1, 0);
      else if (code === 'ArrowRight') mapMove(1, 0);
      else if (code === 'ArrowUp') mapMove(0, -1);
      else if (code === 'ArrowDown') mapMove(0, 1);
      else if (code === 'Enter') mapAct('travel');
      else if (code === 'KeyH') mapAct('hotfix');
      else if (code === 'KeyP') mapAct('pin');
      else if (code === 'KeyC') mapAct('contain');
      else if (code === 'KeyX') mapAct('uninstall');
      return true;
    }
    if (UI.mode === 'deploy') { if (code === 'Enter' && (S.canDeploy(game) || S.canClockOut(game))) ship(); else if (code === 'KeyE' && !e.repeat) UI.close(); return true; }
    if (UI.mode === 'pause') { if (code === 'Enter') UI.close(); else if (code === 'KeyH') UI.open('help'); return true; }
    if (UI.mode === 'help') { if (code === 'KeyH' || code === 'Enter') UI.close(); return true; }
    return true;
  };

  DH.UI = UI;
})();
