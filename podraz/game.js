/* PODRAZ – kreslení, ovládání, menu a ukládání postupu. */
(function () {
  'use strict';
  var E = PodrazEngine, DATA = PODRAZ_DATA, TXT = PODRAZ_TEXTS, SND = PodrazAudio;
  var T = E.T, VW = E.VIEW_W * T, VH = E.VIEW_H * T;
  // Skutečný záběr kamery (v px světa). Na mobilu je menší = Franta je větší.
  var viewW = VW, viewH = VH, look = 0;
  var MIN_TILES = 10;      // na úzkém mobilu je vidět aspoň 10 dlaždic na šířku
  var TOUCH_ZOOM = 2.25;   // na dotyku aspoň 2,25 px obrazovky na 1 px hry (Franta ~32 px)
  var MAX_W = 24 * T, MAX_H = 15 * T;
  var LV = DATA.levels;
  var STEP = 1000 / 60;

  function $(id) { return document.getElementById(id); }
  var cv = $('cv'), ctx = cv.getContext('2d');
  var stage = $('stage');
  var params = new URLSearchParams(location.search);
  var REC = params.has('nahravat');           // ?nahravat  = po výhře ukáže záznam stisků
  var DEMO = params.get('ukazka');            // ?ukazka=1-3 = hra se sama zahraje podle řešení

  /* ---------- ukládání ---------- */
  var KEY = 'podraz-v1';
  var save = { unlocked: 0, done: {}, deaths: 0, lvlDeaths: {}, skipped: {}, sound: true, playMs: 0 };
  try {
    var raw = window.localStorage.getItem(KEY);
    if (raw) {
      var loaded = JSON.parse(raw);
      if (loaded && typeof loaded === 'object') {
        for (var k in save) if (loaded[k] != null && typeof loaded[k] === typeof save[k]) save[k] = loaded[k];
      }
    }
  } catch (e) { /* prohlížeč nepovolil ukládání – hraje se bez něj */ }
  function persist() {
    try { window.localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) {}
  }
  SND.setOn(save.sound);

  /* ---------- stav hry ---------- */
  var screen = 'menu';
  var idx = 0, w = null, mode = 'play';
  var deadAt = 0, deadTicks = 0, wonTicks = 0, particles = [], camX = 0, camY = 0;
  var cpSnap = null;                 // uložený stav u kontrolní vlaječky
  var fx = null;                     // duch a kulich po smrti
  var moles = [];                    // hrbolek v zemi: kudy utekly dveře (nápověda)
  var confetti = [];                 // falešná oslava
  var hint = null;                   // blikající obrys podrazu po 3 smrtech na stejném místě
  var deathLog = [];                 // kde Franta v tomhle levelu umíral
  var swapShown = false;             // obrácené ovládání už hra „přiznala“
  var RESTART_TICKS = 28;            // za jak dlouho po smrti se jede znovu (~0,47 s)
  var lastMsg = '', recFrames = [], demoFrames = null, tilePath = null, spikePath = null;
  var keys = { l: false, r: false, j: false }, touch = { l: false, r: false, j: false };
  var input = { l: false, r: false, j: false };
  var scale = 1, dpr = 1;

  function syncInput() {
    input.l = keys.l || touch.l; input.r = keys.r || touch.r; input.j = keys.j || touch.j;
  }

  /* ---------- obrazovky ---------- */
  function showScreen(name) {
    screen = name;
    ['menu', 'levels', 'pause', 'end'].forEach(function (s) {
      $(s).classList.toggle('show', s === name);
    });
    if (name === 'menu') setColors(0);
    if (name === 'levels') buildGrid();
    updSoundLabels();
  }

  function setColors(worldIdx) {
    var c = DATA.worlds[worldIdx] || DATA.worlds[0];
    var st = document.documentElement.style;
    st.setProperty('--bg', c.bg); st.setProperty('--fg', c.fg); st.setProperty('--door', c.door);
    var meta = document.querySelector('meta[name=theme-color]');
    if (meta) meta.setAttribute('content', c.fg);
  }

  function updSoundLabels() {
    var t = 'Zvuk: ' + (save.sound ? 'zap' : 'vyp');
    $('mSound').textContent = t; $('pSound').textContent = t;
  }
  function toggleSound() {
    save.sound = !save.sound; SND.setOn(save.sound); persist(); updSoundLabels();
    SND.play('click');
  }

  function buildGrid() {
    var g = $('grid'); g.innerHTML = '';
    for (var wi = 0; wi < DATA.worlds.length; wi++) {
      var row = document.createElement('div'); row.className = 'wrow';
      var nm = document.createElement('div'); nm.className = 'wname';
      nm.textContent = (wi + 1) + '. ' + DATA.worlds[wi].name;
      row.appendChild(nm);
      for (var n = 1; n <= 5; n++) {
        var id = (wi + 1) + '-' + n, li = indexOf(id);
        var b = document.createElement('button'); b.className = 'cell';
        b.textContent = li < 0 ? '·' : String(n);
        if (li < 0 || li > save.unlocked) { b.disabled = true; if (li >= 0) b.textContent = '🔒'; }
        else {
          if (save.done[id]) b.classList.add('done');
          b.setAttribute('data-i', li);
          b.addEventListener('click', function () { SND.unlock(); startLevel(+this.getAttribute('data-i'), true); });
        }
        row.appendChild(b);
      }
      g.appendChild(row);
    }
  }

  function indexOf(id) {
    for (var i = 0; i < LV.length; i++) if (LV[i].id === id) return i;
    return -1;
  }

  /* ---------- level ---------- */
  function startLevel(i, fresh) {
    if (fresh || i !== idx) { cpSnap = null; deathLog = []; hint = null; swapShown = false; }
    idx = i;
    if (cpSnap) w = E.restore(LV[i], cpSnap);
    else w = E.create(LV[i]);
    w.p.prevJ = input.j;              // držený skok z minula nevyskočí sám
    mode = 'play'; particles = []; recFrames = []; fx = null; confetti = []; moles = [];
    if (hint) hint.t = 0;
    demoFrames = DEMO && LV[i].solution ? E.decode(LV[i].solution) : null;
    $('popup').hidden = true; $('say').hidden = true;
    updSkip(); updSwap();
    setColors(LV[i].world - 1);
    buildTilePaths();
    updHud();
    snapCamera();
    if (fresh) {
      var b = $('banner');
      b.textContent = LV[i].id + ' · ' + LV[i].name;
      b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
    }
    if (screen !== 'play') showScreen('play');
  }

  function restart() { if (w) startLevel(idx, false); }
  function restartFromStart() { cpSnap = null; if (w) startLevel(idx, false); }

  function buildTilePaths() {
    tilePath = new Path2D(); spikePath = new Path2D();
    for (var y = 0; y < w.H; y++) {
      var run = -1;
      for (var x = 0; x <= w.W; x++) {
        var t = x < w.W ? w.tiles[y * w.W + x] : 0;
        if (t === 1 && run < 0) run = x;
        if (t !== 1 && run >= 0) { tilePath.rect(run * T, y * T, (x - run) * T, T); run = -1; }
        if (t === 2 || t === 3) addSpikes(spikePath, x * T, y * T, T, T, t === 2 ? 'up' : 'down');
      }
    }
  }

  function addSpikes(path, x, y, ww, hh, dir) {
    var n, i, s;
    if (dir === 'up' || dir === 'down') {
      n = Math.max(1, Math.round(ww / 8)); s = ww / n;
      for (i = 0; i < n; i++) {
        if (dir === 'up') { path.moveTo(x + i * s, y + hh); path.lineTo(x + i * s + s / 2, y + hh - 9); path.lineTo(x + (i + 1) * s, y + hh); }
        else { path.moveTo(x + i * s, y); path.lineTo(x + i * s + s / 2, y + 9); path.lineTo(x + (i + 1) * s, y); }
        path.closePath();
      }
    } else {
      n = Math.max(1, Math.round(hh / 8)); s = hh / n;
      for (i = 0; i < n; i++) {
        if (dir === 'left') { path.moveTo(x + ww, y + i * s); path.lineTo(x + ww - 9, y + i * s + s / 2); path.lineTo(x + ww, y + (i + 1) * s); }
        else { path.moveTo(x, y + i * s); path.lineTo(x + 9, y + i * s + s / 2); path.lineTo(x, y + (i + 1) * s); }
        path.closePath();
      }
    }
  }

  /* ---------- horní lišta ---------- */
  function updHud() {
    var lv = LV[idx], wn = lv.world, html = '';
    for (var n = 1; n <= 5; n++) {
      var id = wn + '-' + n, cls = '';
      if (save.done[id]) cls = 'done';
      if (id === lv.id) cls += ' cur';
      html += '<i class="' + cls + '"></i>';
    }
    $('prog').innerHTML = html;
    $('deaths').textContent = '☠ ' + save.deaths;
  }

  /* ---------- smrt, výhra ---------- */
  function updSkip() {
    var id = LV[idx].id;
    $('bSkip').hidden = !((save.lvlDeaths[id] || 0) >= 5 && idx + 1 < LV.length && screen === 'play');
  }
  // obrácené ovládání: po první smrti se šipky na tlačítkách prohodí (bez textu)
  function updSwap() {
    var rev = !!(LV[idx].flags && LV[idx].flags.rev) && swapShown;
    var bl = pad.querySelector('[data-k=l]'), br = pad.querySelector('[data-k=r]');
    bl.textContent = rev ? '▶' : '◀'; br.textContent = rev ? '◀' : '▶';
  }

  // obdélník podrazu, který Frantu zabil (pro blikající obrys)
  function killerRect() {
    var k = w.killer;
    if (!k) return null;
    if (k.type === 'ball' || k.type === 'saw') return { x: k.x - k.r, y: k.y - k.r, w: k.r * 2, h: k.r * 2 };
    if (w.cause === 'fall' && k.tx0 != null) return { x: k.tx0 * T, y: k.ty0 * T, w: k.w, h: k.h };
    return { x: k.x, y: k.y, w: k.w, h: k.h };
  }

  function onDeath() {
    if (w.cause === 'stuck') { restart(); return; }       // uvíznutí: hned znovu, nepočítá se
    mode = 'dead'; deadAt = performance.now(); deadTicks = 0;
    var id = LV[idx].id, p = w.p;
    save.deaths++; save.lvlDeaths[id] = (save.lvlDeaths[id] || 0) + 1;
    persist();
    burst();
    fx = { x: p.x + p.w / 2, y: p.y, t: 0, face: p.face, flip: w.flags.grav < 0 };
    SND.play('death');
    var ua = navigator.userActivation;
    if (navigator.vibrate && (!ua || ua.hasBeenActive)) { try { navigator.vibrate(40); } catch (e) {} }
    // 3 smrti na stejném místě -> po restartu blikne obrys toho, co zabíjí
    var cx = p.x + p.w / 2, cy = p.y + p.h / 2, r = killerRect();
    var last = deathLog[deathLog.length - 1];
    var same = last && Math.abs(last.x - cx) < 3 * T && Math.abs(last.y - cy) < 3 * T;
    deathLog.push({ x: cx, y: cy, n: same ? last.n + 1 : 1, rect: r || (same ? last.rect : null) });
    var cur = deathLog[deathLog.length - 1];
    hint = cur.n >= 3 && cur.rect ? { rect: cur.rect, t: 0 } : null;
    if (LV[idx].flags && LV[idx].flags.rev && !swapShown) { swapShown = true; flashSwap(); }
    updSkip();
    $('banner').classList.remove('show');
    $('popup').hidden = true; $('say').hidden = true;
    updHud();
  }

  function flashSwap() {
    var el = $('swap');
    el.hidden = false; el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
    setTimeout(function () { el.hidden = true; }, 1300);
    updSwap();
  }

  function onWin() {
    mode = 'won'; wonTicks = 0;
    var id = LV[idx].id;
    save.done[id] = true;
    save.unlocked = Math.max(save.unlocked, Math.min(idx + 1, LV.length - 1));
    persist();
    SND.play('win');
    updHud();
    if (REC) {
      var sol = E.encode(recFrames);
      try { console.log('Řešení ' + id + ':', sol); } catch (e) {}
      $('recText').value = "solution: '" + sol + "'";
      $('recBox').hidden = false;
      mode = 'rec';
    }
  }

  function nextLevel() {
    if (idx + 1 < LV.length) startLevel(idx + 1, true);
    else showEnd();
  }

  function skipLevel() {
    var id = LV[idx].id;
    save.skipped[id] = true;
    save.unlocked = Math.max(save.unlocked, Math.min(idx + 1, LV.length - 1));
    persist();
    nextLevel();
  }

  function fmtTime(ms) {
    var s = Math.floor(ms / 1000), m = Math.floor(s / 60);
    s = s % 60;
    return m + ' min ' + (s < 10 ? '0' : '') + s + ' s';
  }

  function titleFor(d) {
    for (var i = 0; i < TXT.titles.length; i++) if (d <= TXT.titles[i].max) return TXT.titles[i].title;
    return '';
  }

  function shareText() {
    return 'Dohrál jsem PODRAZ – hru, která tě nemá ráda. Smrtí: ' + save.deaths +
      ', čas: ' + fmtTime(save.playMs) + '. Titul: ' + titleFor(save.deaths) + '.';
  }

  // Diplom na konci hry
  function showEnd() {
    var skipped = 0;
    for (var k in save.skipped) if (save.skipped[k] && !save.done[k]) skipped++;
    $('endTitle').textContent = 'Diplom';
    $('endBody').innerHTML =
      '<div class="dipl-sub">Franta došel ke všem 25 dveřím.</div>' +
      '<div class="dipl-row"><span>Čas ve hře</span><b>' + fmtTime(save.playMs) + '</b></div>' +
      '<div class="dipl-row"><span>Smrtí celkem</span><b>' + save.deaths + '</b></div>' +
      (skipped ? '<div class="dipl-row"><span>Přeskočeno</span><b>' + skipped + ' (nikomu to neřeknu)</b></div>' : '') +
      '<div class="dipl-title">' + titleFor(save.deaths) + '</div>';
    $('shareMsg').textContent = '';
    showScreen('end');
  }

  function share() {
    var text = shareText();
    var url = /^https?:/.test(location.protocol) ? location.href.split('?')[0] : '';
    var done = function (m) { $('shareMsg').textContent = m; };
    if (navigator.share) {
      navigator.share({ title: 'PODRAZ', text: text, url: url || undefined }).catch(function () {});
      return;
    }
    var full = text + (url ? ' ' + url : '');
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(full).then(function () { done('Zkopírováno. Teď to vlož kamarádům.'); },
        function () { done(full); });
    } else done(full);
  }

  /* ---------- falešná oslava ---------- */
  var CONF = ['#ff4d6d', '#ffd23f', '#3bceac', '#4d96ff', '#ffffff', '#b15eff'];
  function party() {
    SND.play('fanfare');
    for (var i = 0; i < 70; i++) {
      confetti.push({ x: Math.random() * viewW, y: -10 - Math.random() * 60, vx: (Math.random() - 0.5) * 0.8,
        vy: 0.3 + Math.random() * 0.8, a: Math.random() * 6, va: (Math.random() - 0.5) * 0.4,
        c: CONF[i % CONF.length], life: 150 + Math.random() * 60 });
    }
  }

  /* ---------- kostičky po smrti ---------- */
  function burst() {
    var p = w.p, spr = spriteFor(p), flip = w.flags.grav < 0;
    particles = [];
    for (var y = 0; y < spr.length; y += 2) {
      for (var x = 0; x < 10; x += 2) {
        var ch = spr[y].charAt(p.face < 0 ? 9 - x - 1 : x);
        if (ch === '.' ) continue;
        var py = flip ? p.y + p.h - y - 2 : p.y + y;
        particles.push({ x: p.x + x, y: py, vx: (x - 4) * 0.35 + (Math.random() - 0.5) * 1.6,
          vy: -1.5 - Math.random() * 2.8, life: 40 + Math.random() * 25 });
      }
    }
  }
  function updParticles() {
    for (var i = particles.length - 1; i >= 0; i--) {
      var q = particles[i];
      q.vy += 0.22; q.x += q.vx; q.y += q.vy; q.life--;
      if (q.life <= 0) particles.splice(i, 1);
    }
  }

  /* ---------- hlavní smyčka ---------- */
  var acc = 0, last = 0;
  function frame(ts) {
    requestAnimationFrame(frame);
    var dt = last ? ts - last : STEP;
    last = ts;
    if (dt > 250) dt = 250;
    if (screen === 'play') {
      acc += dt;
      if (acc > STEP * 5) acc = STEP * 5;
      while (acc >= STEP) { acc -= STEP; tick(); }
      if (mode === 'play') save.playMs += dt;
      render();
    } else {
      acc = 0;
      if (screen === 'menu') drawMenuFranta(ts);
    }
  }

  function tick() {
    if (mode === 'play') {
      var inp = input;
      if (demoFrames) inp = demoFrames[w.t] || {};
      if (REC) recFrames.push({ l: inp.l, r: inp.r, j: inp.j });
      E.step(w, inp);
      for (var i = 0; i < w.events.length; i++) {
        var e = w.events[i];
        if (e.type === 'jump') SND.play('jump');
        else if (e.type === 'sfx') SND.play(e.name);
        else if (e.type === 'bounce') SND.play('boing');
        else if (e.type === 'party') party();
        else if (e.type === 'fx' && e.name === 'mole') {
          moles.push({ x: e.from[0] * E.T + E.T / 2, tx: e.to[0] * E.T + E.T / 2, top: e.top || 8, t: 0, end: 0 });
          SND.play('rumble');
        }
        else if (e.type === 'checkpoint') { cpSnap = E.snapshot(w); SND.play('flag'); }
        else if (e.type === 'reveal') SND.play('reveal');
        else if (e.type === 'popup') SND.play('popup');
      }
      if (w.popup && w.t < w.popup.until) { $('popText').textContent = w.popup.text; $('popup').hidden = false; }
      else if (!$('popup').hidden) $('popup').hidden = true;
      var sayOn = w.say && (w.say.until < 0 || w.t < w.say.until);
      if (sayOn) { if ($('say').textContent !== w.say.text) $('say').textContent = w.say.text; $('say').hidden = false; }
      else if (!$('say').hidden) $('say').hidden = true;
      // cupitání dveří na útěku
      if (w.t % 7 === 0) {
        for (var di = 0; di < w.objs.length; di++) {
          var dd = w.objs[di];
          if (dd.type === 'door' && (dd.mv || dd.path) && dd.visible) { SND.play('patter'); break; }
        }
      }
      for (var mi = moles.length - 1; mi >= 0; mi--) {
        var mo = moles[mi]; mo.t++;
        var dxm = mo.tx - mo.x;
        if (Math.abs(dxm) > 4) mo.x += dxm > 0 ? 4 : -4;
        else if (++mo.end > 40) moles.splice(mi, 1);
      }
      if (w.state === 'dead') { w.shake = 14; onDeath(); }
      else if (w.state === 'won') onWin();
    } else if (mode === 'dead') {
      deadTicks++;
      if (deadTicks >= RESTART_TICKS) restart();
    } else if (mode === 'won') {
      wonTicks++;
      if (wonTicks === 45) nextLevel();
    }
    if (w && w.shake > 0 && mode !== 'play') w.shake--;
    updParticles();
    if (fx) fx.t++;
    if (hint) { hint.t++; if (hint.t > 100) hint = null; }
    for (var ci = confetti.length - 1; ci >= 0; ci--) {
      var q = confetti[ci];
      q.vy = Math.min(q.vy + 0.05, 1.6); q.x += q.vx + Math.sin((q.life + ci) * 0.15) * 0.4; q.y += q.vy; q.a += q.va; q.life--;
      if (q.life <= 0) confetti.splice(ci, 1);
    }
    if (mode === 'play') followCamera();
  }

  // Kamera se dívá dopředu ve směru, kam Franta běží, ať jsou podrazy vidět včas.
  function lookAhead() {
    return w.p.face * viewW * 0.2;   // Franta je zhruba ve 30 % záběru, zbytek je výhled
  }
  function camTarget() {
    var p = w.p;
    var tx = p.x + p.w / 2 - viewW / 2 + look;
    var ty = p.y + p.h / 2 - viewH * (w.flags.grav < 0 ? 0.42 : 0.58);
    tx = Math.max(0, Math.min(tx, w.W * T - viewW));
    ty = Math.max(Math.min(0, w.H * T - viewH), Math.min(ty, w.H * T - viewH));
    return [tx, ty];
  }
  function snapCamera() { look = lookAhead(); var c = camTarget(); camX = c[0]; camY = c[1]; }
  function followCamera() {
    look += (lookAhead() - look) * 0.04;
    var c = camTarget();
    camX += (c[0] - camX) * 0.18; camY += (c[1] - camY) * 0.18;
    if (Math.abs(c[0] - camX) < 0.05) camX = c[0];
  }

  /* ---------- kreslení ---------- */
  // Franta: 10×14 px. # = černá, b = proužek kulicha, o = oko
  var HEAD = [
    '...##.....',
    '..######..',
    '.########.',
    '.bbbbbbbb.',
    '.########.',
    '.######o#.',
    '.########.',
    '..######..',
    '.########.',
    '.########.',
    '..######..'
  ];
  var LEGS = {
    stand: ['..##..##..', '..##..##..', '..##..##..'],
    run1: ['.##....##.', '##......##', '#........#'],
    run2: ['...####...', '...####...', '..##..##..'],
    jump: ['.##...##..', '##.....##.', '..........']
  };
  function spriteFor(p) {
    var legs;
    if (!p.ground) legs = LEGS.jump;
    else if (Math.abs(p.vx) > 0.3) legs = (Math.floor(p.x / 7) % 2) ? LEGS.run1 : LEGS.run2;
    else legs = LEGS.stand;
    return HEAD.concat(legs);
  }

  function drawSprite(c, spr, x, y, face, flipY, s, colors) {
    for (var r = 0; r < spr.length; r++) {
      var row = spr[r], ry = flipY ? (spr.length - 1 - r) : r;
      for (var col = 0; col < 10; col++) {
        var ch = row.charAt(face < 0 ? 9 - col : col);
        if (ch === '.') continue;
        c.fillStyle = ch === '#' ? colors.body : ch === 'b' ? colors.band : colors.eye;
        c.fillRect(x + col * s, y + ry * s, s, s);
      }
    }
  }

  function render() {
    if (!w) return;
    var wc = DATA.worlds[LV[idx].world - 1];
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = wc.bg;
    ctx.fillRect(0, 0, cv.width, cv.height);
    var sx = 0, sy = 0;
    if (w.shake > 0) { sx = (Math.random() - 0.5) * Math.min(6, w.shake * 0.5); sy = (Math.random() - 0.5) * Math.min(6, w.shake * 0.5); }
    ctx.setTransform(scale, 0, 0, scale, Math.round((-camX + sx) * scale), Math.round((-camY + sy) * scale));

    var objs = w.objs, i, o;
    // ozdoby a bodce (schovávají se za zemí)
    for (i = 0; i < objs.length; i++) {
      o = objs[i];
      if (!o.visible || o.gone) continue;
      if (o.type === 'deco') drawDeco(o, wc);
      else if (o.type === 'spikes') { var sp = new Path2D(); addSpikes(sp, o.x, o.y, o.w, o.h, o.dir); ctx.fillStyle = wc.fg; ctx.fill(sp); }
      else if (o.type === 'flag') drawFlag(o, wc);
    }
    // pevné kusy
    ctx.fillStyle = wc.fg;
    for (i = 0; i < objs.length; i++) {
      o = objs[i];
      if (o.type !== 'block' || !o.visible || o.gone) continue;
      var lt = o.landT != null ? w.t - o.landT : 999;
      if (lt < 36) {                    // po dopadu se kvádr škodolibě zahoupá
        var ang = Math.sin(lt * 0.55) * 0.07 * (1 - lt / 36);
        ctx.save(); ctx.translate(o.x + o.w / 2, o.y + o.h); ctx.rotate(ang);
        ctx.fillRect(-o.w / 2, -o.h, o.w, o.h); ctx.restore();
      } else ctx.fillRect(o.x, o.y, o.w, o.h);
      // kus, který se hýbe nebo už podrazil, má světlý obrys, ať je na telefonu vidět
      if (o.mv || o.path || o.trapT != null || o.chase) {
        ctx.save(); ctx.strokeStyle = wc.door; ctx.lineWidth = 1.5;
        if (lt < 36) { ctx.translate(o.x + o.w / 2, o.y + o.h); ctx.rotate(Math.sin(lt * 0.55) * 0.07 * (1 - lt / 36)); ctx.strokeRect(-o.w / 2 + 0.75, -o.h + 0.75, o.w - 1.5, o.h - 1.5); }
        else ctx.strokeRect(o.x + 0.75, o.y + 0.75, o.w - 1.5, o.h - 1.5);
        ctx.restore(); ctx.fillStyle = wc.fg;
      }
    }
    // dveře se kreslí za zemí, aby mohly zalézt do země a vylézt z ní
    for (i = 0; i < objs.length; i++) {
      o = objs[i];
      if (o.type === 'door' && o.visible && !o.gone) drawDoor(o, wc);
    }
    // zem z mapy
    ctx.fillStyle = wc.fg;
    ctx.fill(tilePath); ctx.fill(spikePath);
    drawGhostDust(objs, wc);
    for (i = 0; i < moles.length; i++) drawMole(moles[i], wc);
    // koule, pily, mrkající bodce
    for (i = 0; i < objs.length; i++) {
      o = objs[i];
      if (!o.visible || o.gone) continue;
      if (o.type === 'spikes' && o.trapT != null && w.t - o.trapT < 60) drawWink(o, w.t - o.trapT);
      else if (o.type === 'ball') drawBall(o, wc);
      else if (o.type === 'saw') drawSaw(o, wc);
    }
    // Franta
    if (mode === 'play' || mode === 'won' || mode === 'rec') {
      var p = w.p;
      if (mode !== 'play') ctx.globalAlpha = Math.max(0, 1 - wonTicks / 30);
      drawSprite(ctx, spriteFor(p), Math.round(p.x), Math.round(p.y), p.face, w.flags.grav < 0, 1,
        { body: '#111', band: wc.bg, eye: '#fff' });
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = '#111';
    for (i = 0; i < particles.length; i++) ctx.fillRect(particles[i].x, particles[i].y, 2, 2);
    if (fx) drawGhost(wc);
    if (hint && mode === 'play' && Math.floor(hint.t / 10) % 2 === 0) {
      var r = hint.rect;
      ctx.save(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.setLineDash([3, 2]);
      ctx.strokeRect(r.x - 1.5, r.y - 1.5, r.w + 3, r.h + 3); ctx.restore();
    }
    // konfety jsou přes obrazovku, ne ve světě
    if (confetti.length) {
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      for (i = 0; i < confetti.length; i++) {
        var q = confetti[i];
        ctx.fillStyle = q.c;
        ctx.fillRect(q.x, q.y, 3, 2 + Math.abs(Math.sin(q.a)) * 2);
      }
    }
  }

  // Duch, který se tváří uraženě, a odlétající kulich
  function drawGhost(wc) {
    var t = fx.t;
    // kulich
    var hx = fx.x + fx.face * -t * 0.9;
    var hy = fx.flip ? fx.y + 14 + (t * 2.2 - t * t * 0.045) : fx.y - (t * 2.2 - t * t * 0.045);
    ctx.save(); ctx.translate(hx, hy); ctx.rotate(-fx.face * t * 0.25);
    ctx.fillStyle = '#111'; ctx.fillRect(-4, -3, 8, 4); ctx.fillRect(-2, -5, 4, 2);
    ctx.fillStyle = wc.bg; ctx.fillRect(-4, 0, 8, 1);
    ctx.restore();
    // duch
    var a = Math.max(0, 1 - t / RESTART_TICKS);
    var gy = fx.flip ? fx.y + 14 + t * 0.9 : fx.y - t * 0.9, gx = fx.x + Math.sin(t * 0.3) * 1.5;
    ctx.save(); ctx.globalAlpha = 0.9 * a; ctx.translate(gx, gy);
    if (fx.flip) ctx.scale(1, -1);
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(0, -3, 5, Math.PI, 0); ctx.lineTo(5, 5);
    ctx.lineTo(3, 3); ctx.lineTo(1, 5); ctx.lineTo(-1, 3); ctx.lineTo(-3, 5); ctx.lineTo(-5, 3); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#111';
    ctx.fillRect(-3, -3, 2, 1); ctx.fillRect(1, -3, 2, 1);            // přimhouřené oči
    ctx.fillRect(-3, -5, 2, 1); ctx.fillRect(2, -5, 2, 1);            // naštvané obočí
    ctx.fillRect(-1, 1, 3, 1);                                         // ohrnutá pusa
    ctx.restore();
  }

  // Bodce, které se vysunuly, na Frantu mrknou
  function drawWink(o, t) {
    var cx = o.x + o.w / 2, cy = o.dir === 'down' ? o.y + o.h + 5 : o.y - 4;
    ctx.fillStyle = '#fff';
    if (t > 22 && t < 32) { ctx.fillRect(cx - 3, cy, 6, 1); return; }   // mrk
    ctx.beginPath(); ctx.arc(cx, cy, 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#111';
    var px = Math.max(-1.5, Math.min(1.5, (w.p.x + 5 - cx) / 20));
    ctx.fillRect(cx - 1 + px, cy - 1, 2, 2);
  }

  function drawFlag(o, wc) {
    ctx.fillStyle = wc.fg;
    ctx.fillRect(o.x + 3, o.y, 2, o.h);
    ctx.fillStyle = o.reached ? '#3bceac' : wc.door;
    var wave = Math.sin(w.t * 0.15) * 1.5;
    ctx.beginPath(); ctx.moveTo(o.x + 5, o.y + 1); ctx.lineTo(o.x + 15, o.y + 4 + wave); ctx.lineTo(o.x + 5, o.y + 9); ctx.closePath(); ctx.fill();
  }

  function drawDoor(o, wc) {
    var running = !!(o.mv || o.path);
    if (running) {                       // dveře na útěku cupitají na nožičkách
      var ph = Math.floor(w.t / 4) % 2, sgn = o.flip ? -1 : 1;
      var by = o.flip ? o.y : o.y + o.h - 3;
      ctx.fillStyle = '#111';
      ctx.fillRect(o.x + 2 + ph * 2, by, 2, 3);
      ctx.fillRect(o.x + o.w - 4 - ph * 2, by, 2, 3);
      ctx.save(); ctx.translate(0, -3 * sgn);
    }
    // nápověda: po několika smrtech se schované dveře krátce zavrtí
    var wig = o.hint && !running && (save.lvlDeaths[LV[idx].id] || 0) >= o.hint && w.t % 100 < 22;
    if (wig) { ctx.save(); ctx.translate(Math.round(Math.sin(w.t * 1.3) * 2), 0); }
    drawDoorBody(o, wc);
    drawEyes(o);
    if (wig) ctx.restore();
    if (running) ctx.restore();
  }

  // výška povrchu země pod daným místem (hledá se od řádku top dolů)
  function surfaceY(px, top) {
    var tx = Math.floor(px / E.T);
    if (tx < 0 || tx >= w.W) return null;
    for (var ty = top; ty < w.H; ty++) if (w.tiles[ty * w.W + tx] === 1) return ty * E.T;
    for (var i = 0; i < w.objs.length; i++) {
      var o = w.objs[i];
      if (o.type === 'block' && o.visible && !o.gone && px >= o.x && px < o.x + o.w) return o.y;
    }
    return null;
  }

  // hrbolek, který se pod zemí žene tam, kam utekly dveře
  function drawMole(m, wc) {
    var sy = surfaceY(m.x, m.top);
    if (sy == null) return;
    var fade = m.end ? Math.max(0, 1 - m.end / 40) : 1;
    ctx.globalAlpha = fade;
    ctx.fillStyle = wc.fg;
    ctx.beginPath(); ctx.ellipse(m.x, sy, 7, 5, 0, Math.PI, 0); ctx.fill();
    for (var k = 0; k < 3; k++) {          // odletující hlína
      var ph = (m.t * 0.25 + k * 2.1) % 3;
      ctx.fillRect(m.x + (k - 1) * 5 - Math.sign(m.tx - m.x) * ph * 3, sy - 4 - Math.sin(ph) * 6, 2, 2);
    }
    ctx.globalAlpha = 1;
  }

  // neviditelné bloky občas sypou drobky prachu (nápověda, kde jsou)
  function drawGhostDust(objs, wc) {
    ctx.fillStyle = wc.fg;
    for (var i = 0; i < objs.length; i++) {
      var o = objs[i];
      if (!o.ghost || o.visible || o.gone) continue;
      var ph = (w.t + Math.floor(o.tx0 * 23)) % 90;
      if (ph > 34) continue;
      ctx.globalAlpha = 0.75 * (1 - ph / 34);
      var n = Math.max(2, Math.round(o.w / E.T) + 1);
      for (var k = 0; k < n; k++) {
        var dx = o.x + (k + 0.5) * o.w / n + Math.sin(ph * 0.3 + k) * 1.5;
        ctx.fillRect(dx, o.y + o.h + ph * 0.55 + (k % 2) * 3, 1.5, 1.5);
      }
    }
    ctx.globalAlpha = 1;
  }

  // oči dveří: koukají na Frantu a občas mrknou
  function drawEyes(o) {
    var p = w.p, ex = o.x + o.w / 2, ey = o.flip ? o.y + o.h - 7 : o.y + 6;
    var seed = Math.floor(o.tx0 * 37) % 90;
    var blink = (w.t + seed) % 170 < 7;
    var dx = p.x + p.w / 2 - ex, dy = p.y + p.h / 2 - ey, d = Math.sqrt(dx * dx + dy * dy) || 1;
    var px = Math.round(dx / d * 1.2), py = Math.round(dy / d * 1.2);
    var big = o.look === 'ugly' ? 1 : 0;
    if (o.fake) {                        // falešné dveře: zlé oči, mžourají, mračí se
      var sq = (w.t + seed) % 60 < 30 ? 2 : 1;
      for (var q = -1; q <= 1; q += 2) {
        var qx = ex + q * 3 - 1;
        ctx.fillStyle = '#111'; ctx.fillRect(qx - 1.5, ey + 0.5, 5, sq + 1);
        ctx.fillStyle = '#fff'; ctx.fillRect(qx - 1, ey + 1, 4, sq);
        ctx.fillStyle = '#c0162b'; ctx.fillRect(qx + 0.5 + px * 0.5, ey + 1, 1.5, sq);
        ctx.strokeStyle = '#111'; ctx.lineWidth = 1.4;      // zamračené obočí šikmo ke středu
        ctx.beginPath();
        if (q < 0) { ctx.moveTo(qx - 2, ey - 2.5); ctx.lineTo(qx + 4, ey - 0.2); }
        else { ctx.moveTo(qx - 1, ey - 0.2); ctx.lineTo(qx + 5, ey - 2.5); }
        ctx.stroke();
      }
      return;
    }
    for (var k = -1; k <= 1; k += 2) {
      var cx = ex + k * 3 - 1;
      if (blink) { ctx.fillStyle = '#111'; ctx.fillRect(cx - 1, ey + 1, 4 + (k > 0 ? big : 0), 1); continue; }
      var es = 4 + (k > 0 ? big : 0);
      ctx.fillStyle = '#111'; ctx.fillRect(cx - 1.5, ey - 1.5, es + 1, es + 1);   // obrys oka
      ctx.fillStyle = '#fff'; ctx.fillRect(cx - 1, ey - 1, es, es);
      ctx.fillStyle = '#111'; ctx.fillRect(cx + px, ey + py, 2, 2);
    }
  }

  function drawDoorBody(o, wc) {
    var x = o.x, y = o.y, dw = o.w, dh = o.h;
    if (o.look === 'fancy') {           // krásné zlaté dveře s obloukem
      ctx.fillStyle = wc.fg;
      ctx.fillRect(x - 2, y - 2, dw + 4, dh + 2);
      ctx.beginPath(); ctx.arc(x + dw / 2, y - 1, dw / 2 + 2, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#f2c14e';
      ctx.fillRect(x, y, dw, dh);
      ctx.beginPath(); ctx.arc(x + dw / 2, y, dw / 2, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#fff3b0';
      ctx.fillRect(x + 3, y + 3, 3, 6); ctx.fillRect(x + dw - 6, y + 3, 3, 6);
      ctx.fillRect(x + 3, y + 12, 3, 7); ctx.fillRect(x + dw - 6, y + 12, 3, 7);
      ctx.fillStyle = '#8a5a00';
      ctx.fillRect(x + dw - 4, y + 10, 2, 2);
      return;
    }
    if (o.look === 'ugly') {            // ošklivé, křivé, zalepené dveře
      ctx.fillStyle = wc.fg;
      ctx.beginPath();
      ctx.moveTo(x - 1, y + dh); ctx.lineTo(x, y + 1); ctx.lineTo(x + dw + 2, y - 1); ctx.lineTo(x + dw + 1, y + dh);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#7d7448';
      ctx.beginPath();
      ctx.moveTo(x + 1, y + dh); ctx.lineTo(x + 2, y + 3); ctx.lineTo(x + dw, y + 1); ctx.lineTo(x + dw - 1, y + dh);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#5b5332';
      ctx.fillRect(x + 2, y + 8, dw - 3, 1); ctx.fillRect(x + 2, y + 15, dw - 3, 1);
      ctx.fillStyle = '#b07a6a';
      ctx.fillRect(x + 6, y + 10, 5, 4);           // záplata
      ctx.fillStyle = '#d9d2b0';
      ctx.fillRect(x + 3, y + 4, 6, 1); ctx.fillRect(x + 5, y + 2, 1, 5);   // páska křížem
      return;
    }
    ctx.fillStyle = wc.fg;
    if (o.flip) ctx.fillRect(x - 1, y, dw + 2, dh + 1);
    else ctx.fillRect(x - 1, y - 1, dw + 2, dh + 1);
    ctx.fillStyle = o.color || wc.door;
    ctx.fillRect(x + 1, o.flip ? y : y + 1, dw - 2, dh - 1);
    ctx.fillStyle = wc.fg;
    ctx.fillRect(x + dw - 5, o.flip ? y + dh - 13 : y + 11, 2, 2);
  }

  // koule: světlý obrys, ať je vidět i z dálky a proti zemi
  function drawBall(o, wc) {
    ctx.fillStyle = '#111';
    ctx.beginPath(); ctx.arc(o.x, o.y, o.r + 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = wc.door;
    ctx.beginPath(); ctx.arc(o.x, o.y, o.r + 1.8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = wc.fg;
    ctx.beginPath(); ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.35)';
    ctx.beginPath(); ctx.arc(o.x - o.r * 0.35, o.y - o.r * 0.35, o.r * 0.28, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = wc.door; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(o.x + Math.cos(o.rot) * o.r * 0.7, o.y + Math.sin(o.rot) * o.r * 0.7);
    ctx.lineTo(o.x - Math.cos(o.rot) * o.r * 0.7, o.y - Math.sin(o.rot) * o.r * 0.7);
    ctx.stroke();
  }

  function drawSaw(o, wc) {
    ctx.fillStyle = wc.door;                        // světlá záře za zuby
    ctx.beginPath(); ctx.arc(o.x, o.y, o.r + 2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#111'; ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = wc.fg;
    ctx.beginPath();
    var n = Math.max(8, Math.round(o.r * 1.2));
    for (var i = 0; i < n * 2; i++) {
      var a = o.rot + i * Math.PI / n, rr = i % 2 ? o.r * 0.78 : o.r;
      if (i === 0) ctx.moveTo(o.x + Math.cos(a) * rr, o.y + Math.sin(a) * rr);
      else ctx.lineTo(o.x + Math.cos(a) * rr, o.y + Math.sin(a) * rr);
    }
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = wc.bg;
    ctx.beginPath(); ctx.arc(o.x, o.y, Math.max(1.5, o.r * 0.2), 0, Math.PI * 2); ctx.fill();
  }

  function drawDeco(o, wc) {
    ctx.fillStyle = wc.fg;
    if (o.shape === 'palm') {
      var cx = o.x + o.w / 2;
      ctx.fillRect(cx - 2, o.y + 10, 4, o.h - 10);
      ctx.beginPath();
      ctx.moveTo(cx, o.y + 10); ctx.lineTo(cx - 16, o.y + 18); ctx.lineTo(cx - 6, o.y + 8); ctx.closePath();
      ctx.moveTo(cx, o.y + 10); ctx.lineTo(cx + 16, o.y + 18); ctx.lineTo(cx + 6, o.y + 8); ctx.closePath();
      ctx.moveTo(cx, o.y + 10); ctx.lineTo(cx - 12, o.y + 2); ctx.lineTo(cx, o.y + 4); ctx.closePath();
      ctx.moveTo(cx, o.y + 10); ctx.lineTo(cx + 12, o.y + 2); ctx.lineTo(cx, o.y + 4); ctx.closePath();
      ctx.fill();
    } else if (o.shape === 'bird') {     // ptáček stojí na něčem, co není vidět
      var p = w.p;
      if (o.flyT == null && Math.abs(p.x + p.w / 2 - (o.x + 6)) < E.T * 3.5) { o.flyT = w.t; SND.play('flag'); }
      var ft = o.flyT == null ? 0 : w.t - o.flyT;
      if (ft > 120) return;
      var bx = o.x + 6 - ft * 1.4, by = o.y + o.h - ft * 1.8 - ft * ft * 0.01;
      var hop = o.flyT == null && (w.t % 120) < 10 ? -2 : 0;
      by += hop;
      ctx.fillStyle = '#111';
      ctx.beginPath(); ctx.ellipse(bx, by - 4, 4.5, 3.2, 0, 0, Math.PI * 2); ctx.fill();   // tělo
      ctx.beginPath(); ctx.arc(bx + 4, by - 7, 2.4, 0, Math.PI * 2); ctx.fill();         // hlava
      ctx.fillStyle = '#f2a33a'; ctx.fillRect(bx + 6, by - 7.5, 2.5, 1.5);               // zobák
      ctx.fillStyle = '#fff'; ctx.fillRect(bx + 4.2, by - 8, 1, 1);                       // oko
      ctx.fillStyle = '#111';
      if (o.flyT == null) { ctx.fillRect(bx - 1.5, by - 1, 1, 1.5); ctx.fillRect(bx + 1, by - 1, 1, 1.5); }
      else { var wf = Math.floor(ft / 3) % 2 ? -5 : 2; ctx.fillRect(bx - 4, by - 5 + wf, 6, 1.5); }   // mávání křídly
    } else {
      ctx.fillRect(o.x, o.y, o.w, o.h);
    }
  }

  // Franta v menu běží na místě
  var mctx = $('menuFranta').getContext('2d');
  function drawMenuFranta(ts) {
    var c = DATA.worlds[0];
    mctx.clearRect(0, 0, 120, 150);
    var f = Math.floor(ts / 140) % 2, spr = HEAD.concat(f ? LEGS.run1 : LEGS.run2);
    var bob = f ? 0 : 3;
    drawSprite(mctx, spr, 10, 8 + bob, 1, false, 10, { body: '#111', band: c.bg, eye: '#fff' });
  }

  /* ---------- velikost plátna ---------- */
  function resize() {
    var r = stage.getBoundingClientRect();
    if (!r.width || !r.height) return;
    var s = Math.min(r.width / VW, r.height / VH);
    if (document.body.classList.contains('touch')) {
      s = Math.max(s, Math.min(TOUCH_ZOOM, r.width / (MIN_TILES * T)));
    }
    viewW = Math.min(MAX_W, r.width / s);
    viewH = Math.min(MAX_H, r.height / s);
    var cw = Math.floor(viewW * s), ch = Math.floor(viewH * s);
    cv.style.width = cw + 'px'; cv.style.height = ch + 'px';
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr);
    scale = cv.width / viewW;
    if (w) snapCamera();
    ctx.imageSmoothingEnabled = false;
    if (screen === 'play') render();
  }
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', function () { setTimeout(resize, 200); });
  if (window.ResizeObserver) new ResizeObserver(resize).observe(stage);

  /* ---------- ovládání ---------- */
  function onPress(k) {
    SND.unlock();
    if (screen === 'play' && mode === 'dead' && performance.now() - deadAt > 150) restart();
  }

  var KMAP = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', Space: 'j', ArrowUp: 'j', KeyW: 'j' };
  window.addEventListener('keydown', function (e) {
    SND.unlock();
    var k = KMAP[e.code];
    if (k) {
      if (screen === 'play') e.preventDefault();
      if (!keys[k] && !e.repeat) onPress(k);
      keys[k] = true; syncInput(); return;
    }
    if (screen !== 'play') return;
    if (e.code === 'KeyR') restartFromStart();
    else if (e.code === 'KeyP' || e.code === 'Escape') pause();
    else if (e.code === 'Enter' && mode === 'dead') restart();
  });
  window.addEventListener('keyup', function (e) {
    var k = KMAP[e.code];
    if (k) { keys[k] = false; syncInput(); }
  });
  window.addEventListener('blur', function () {
    keys.l = keys.r = keys.j = false; touch.l = touch.r = touch.j = false; syncInput(); padVisual();
  });

  var pad = $('pad'), padBtns = pad.querySelectorAll('[data-k]');
  function padTouches(e) {
    e.preventDefault();
    SND.unlock();
    var st = { l: false, r: false, j: false };
    for (var i = 0; i < e.touches.length; i++) {
      var t = e.touches[i];
      var el = document.elementFromPoint(t.clientX, t.clientY);
      var b = el && el.closest ? el.closest('[data-k]') : null;
      if (b) st[b.getAttribute('data-k')] = true;
    }
    ['l', 'r', 'j'].forEach(function (k) { if (st[k] && !touch[k]) onPress(k); });
    touch = st; syncInput(); padVisual();
  }
  ['touchstart', 'touchmove', 'touchend', 'touchcancel'].forEach(function (n) {
    pad.addEventListener(n, padTouches, { passive: false });
  });
  // myš na tlačítkách (počítač s dotykovým displejem apod.)
  for (var bi = 0; bi < padBtns.length; bi++) {
    padBtns[bi].addEventListener('mousedown', function (e) {
      e.preventDefault();
      var k = this.getAttribute('data-k');
      if (!touch[k]) onPress(k);
      touch[k] = true; syncInput(); padVisual();
    });
  }
  window.addEventListener('mouseup', function () {
    if (touch.l || touch.r || touch.j) { touch = { l: false, r: false, j: false }; syncInput(); padVisual(); }
  });
  function padVisual() {
    for (var i = 0; i < padBtns.length; i++) {
      padBtns[i].classList.toggle('on', !!touch[padBtns[i].getAttribute('data-k')]);
    }
  }

  // ťuknutí do hry po smrti = znovu
  stage.addEventListener('touchstart', function (e) {
    if (e.target.closest && e.target.closest('button')) return;
    e.preventDefault();
    SND.unlock();
    if (screen === 'play' && mode === 'dead' && performance.now() - deadAt > 150) restart();
  }, { passive: false });
  stage.addEventListener('mousedown', function (e) {
    if (e.target.closest && e.target.closest('button')) return;
    SND.unlock();
    if (screen === 'play' && mode === 'dead' && performance.now() - deadAt > 150) restart();
  });

  // žádný zoom, žádné menu po dlouhém stisku
  ['gesturestart', 'gesturechange', 'dblclick', 'contextmenu'].forEach(function (n) {
    document.addEventListener(n, function (e) { e.preventDefault(); }, { passive: false });
  });
  document.addEventListener('touchmove', function (e) {
    if (screen === 'play' || e.touches.length > 1) e.preventDefault();
  }, { passive: false });

  // dotykové zařízení = ukázat tlačítka
  function markTouch() { if (!document.body.classList.contains('touch')) { document.body.classList.add('touch'); resize(); } }
  if (('ontouchstart' in window) || (window.matchMedia && window.matchMedia('(pointer: coarse)').matches)) markTouch();
  window.addEventListener('touchstart', markTouch, { passive: true });

  /* ---------- pauza ---------- */
  function pause() {
    if (screen !== 'play') return;
    showScreen('pause');
  }
  function resume() { showScreen('play'); last = 0; }
  document.addEventListener('visibilitychange', function () {
    if (document.hidden && screen === 'play' && mode === 'play') pause();
  });

  /* ---------- tlačítka ---------- */
  function on(id, fn) {
    $(id).addEventListener('click', function (e) { SND.unlock(); SND.play('click'); fn(e); });
  }
  on('mPlay', function () {
    var i = 0;
    while (i < LV.length - 1 && i < save.unlocked && (save.done[LV[i].id] || save.skipped[LV[i].id])) i++;
    startLevel(i, true);
  });
  on('mLevels', function () { showScreen('levels'); });
  on('mSound', toggleSound);
  on('lBack', function () { showScreen('menu'); });
  on('pResume', resume);
  on('pRestart', function () { resume(); restartFromStart(); });
  on('pLevels', function () { showScreen('levels'); });
  on('pSound', toggleSound);
  on('pMenu', function () { showScreen('menu'); });
  on('eMenu', function () { showScreen('menu'); });
  on('eShare', share);
  $('bPause').addEventListener('click', function () { SND.unlock(); pause(); });
  $('bRestart').addEventListener('click', function () { SND.unlock(); restartFromStart(); });
  $('bSkip').addEventListener('click', function (e) { e.stopPropagation(); SND.unlock(); skipLevel(); });
  $('bSkip').addEventListener('touchstart', function (e) { e.stopPropagation(); }, { passive: true });
  $('recOk').addEventListener('click', function () { $('recBox').hidden = true; nextLevel(); });

  /* ---------- celá obrazovka ---------- */
  var docEl = document.documentElement;
  var canFull = !!(docEl.requestFullscreen || docEl.webkitRequestFullscreen);
  function isFull() { return !!(document.fullscreenElement || document.webkitFullscreenElement); }
  function standalone() {
    return (window.matchMedia && (window.matchMedia('(display-mode: fullscreen)').matches ||
      window.matchMedia('(display-mode: standalone)').matches)) || navigator.standalone === true;
  }
  function updFull() {
    var show = canFull && !standalone();
    ['mFull', 'pFull'].forEach(function (id) {
      $(id).hidden = !show;
      $(id).textContent = isFull() ? 'Ukončit celou obrazovku' : 'Celá obrazovka';
    });
  }
  function toggleFull() {
    try {
      if (isFull()) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      else {
        var r = (docEl.requestFullscreen || docEl.webkitRequestFullscreen).call(docEl, { navigationUI: 'hide' });
        if (r && r.catch) r.catch(function () {});
      }
    } catch (e) {}
  }
  document.addEventListener('fullscreenchange', function () { updFull(); setTimeout(resize, 100); });
  document.addEventListener('webkitfullscreenchange', function () { updFull(); setTimeout(resize, 100); });
  on('mFull', toggleFull);
  on('pFull', toggleFull);
  updFull();

  // offline a přidání na plochu (jen přes https nebo localhost)
  if ('serviceWorker' in navigator && window.isSecureContext && /^https?:/.test(location.protocol)) {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
  }

  /* ---------- start ---------- */
  showScreen('menu');
  resize();
  var direct = DEMO || params.get('level');
  if (direct && indexOf(direct) >= 0) {
    startLevel(indexOf(direct), true);
  }
  requestAnimationFrame(frame);
})();
