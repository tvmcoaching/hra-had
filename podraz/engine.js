/* PODRAZ – jádro hry (fyzika, kolize, podrazy).
   Nepotřebuje prohlížeč: stejný kód spouští hra i test v Node.
   Souřadnice: 1 dlaždice = 16 px, fyzika běží 60× za vteřinu. */
var PodrazEngine = (function () {
  'use strict';

  var T = 16;            // velikost dlaždice v px
  var VIEW_W = 20;       // šířka záběru v dlaždicích (kamera jede za Frantou)
  var VIEW_H = 12.5;     // výška záběru v dlaždicích

  // Fyzika (px za krok, krok = 1/60 s)
  var C = {
    RUN: 1.6,       // max rychlost běhu
    ACC_G: 0.4,     // zrychlení na zemi
    ACC_A: 0.28,    // zrychlení ve vzduchu
    GRAV: 0.3,      // gravitace
    MAXFALL: 6,     // max rychlost pádu
    JUMP: 5.6,      // síla skoku (vysoký skok cca 3 dlaždice)
    CUT: 1.6,       // po puštění skoku se rychlost stoupání ořízne sem (nízký skok)
    COYOTE: 6,      // 0,1 s po sejití z hrany jde ještě skočit
    BUFFER: 6,      // stisk do 0,1 s před dopadem se počítá
    PW: 10, PH: 14  // velikost Franty
  };

  var TILE = { '#': 1, '^': 2, 'v': 3 };

  function copy(o) { return JSON.parse(JSON.stringify(o)); }
  function ov(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }
  function ev(w, type, data) {
    var e = { type: type };
    if (data) for (var k in data) e[k] = data[k];
    w.events.push(e);
  }

  /* ---------- vytvoření levelu z dat ---------- */

  function create(level) {
    var rows = level.map, H = rows.length, W = 0, x, y;
    for (y = 0; y < H; y++) W = Math.max(W, rows[y].length);
    var w = {
      level: level, W: W, H: H, tiles: new Array(W * H), t: 0,
      objs: [], byId: {}, trigs: [], trigById: {},
      flags: { rev: false, grav: 1 },
      events: [], state: 'play', cause: null, killer: null,
      shake: 0, popup: null, say: null
    };
    var s = { x: 1, y: H - 4 }, d = null;
    for (y = 0; y < H; y++) {
      for (x = 0; x < W; x++) {
        var ch = rows[y].charAt(x) || '.';
        w.tiles[y * W + x] = TILE[ch] || 0;
        if (ch === 'S') s = { x: x, y: y };
        else if (ch === 'D') d = { x: x, y: y };
      }
    }
    w.start = s;
    w.p = {
      x: s.x * T + (T - C.PW) / 2, y: (s.y + 1) * T - C.PH, w: C.PW, h: C.PH,
      vx: 0, vy: 0, ground: false, gobj: null, coyote: 0, buf: 0,
      jumping: false, prevJ: false, face: 1, standT: 0, landed: false, airT: 0
    };
    // Franta stojí na zemi hned od začátku (první krok se tak chová stejně jako každý další)
    w.p.ground = solidsAt(w, w.p.x, w.p.y + 1, w.p.w, w.p.h, null).length > 0;
    if (d) {
      var dd = { id: 'door', type: 'door', x: d.x, y: d.y };
      if (level.door) for (var dk in level.door) dd[dk] = level.door[dk];   // vzhled dveří (look, color…)
      addObj(w, dd);
    }
    var objs = level.objects || [];
    for (var i = 0; i < objs.length; i++) addObj(w, objs[i]);
    var tr = level.triggers || [];
    for (i = 0; i < tr.length; i++) {
      var t = copy(tr[i]);
      t.id = t.id || ('t' + i);
      t.armed = -1; t.done = false; t.count = 0;
      w.trigs.push(t); w.trigById[t.id] = t;
    }
    if (level.flags) for (var k in level.flags) w.flags[k] = level.flags[k];
    return w;
  }

  function addObj(w, d) {
    var o = copy(d);
    o.type = o.type || 'block';
    var ox = 0, oy = 0;
    if (o.type === 'door') { o.w = 14; o.h = 22; ox = 1; oy = T - 22; }
    else if (o.type === 'flag') { o.w = T; o.h = 2 * T; oy = -T; }
    else if (o.type === 'ball' || o.type === 'saw') { ox = T / 2; oy = T / 2; o.r = o.r || 6; }
    else { o.w = (o.w == null ? 1 : o.w) * T; o.h = (o.h == null ? 1 : o.h) * T; }
    o.ox = ox; o.oy = oy;
    o.tx0 = o.x || 0; o.ty0 = o.y || 0;
    o.x = (o.x || 0) * T + ox;
    o.y = (o.y || 0) * T + oy;
    if (o.visible == null) o.visible = !o.ghost;
    if (o.solid == null) o.solid = o.type === 'block' && (o.visible || !!o.ghost);
    if (o.active == null) o.active = true;
    o.vx = o.vx || 0; o.vy = o.vy || 0; o.rot = 0;
    if (o.type === 'spikes') o.dir = o.dir || 'up';
    w.objs.push(o);
    if (o.id) w.byId[o.id] = o;
    return o;
  }

  /* ---------- kolize ---------- */

  function solidsAt(w, x, y, ww, hh, ex) {
    var out = [];
    var x0 = Math.floor(x / T), x1 = Math.floor((x + ww) / T - 1e-7);
    var y0 = Math.floor(y / T), y1 = Math.floor((y + hh) / T - 1e-7);
    for (var ty = y0; ty <= y1; ty++) {
      if (ty < 0 || ty >= w.H) continue;
      for (var tx = x0; tx <= x1; tx++) {
        if (tx < 0 || tx >= w.W) continue;
        if (w.tiles[ty * w.W + tx] === 1) out.push({ x: tx * T, y: ty * T, w: T, h: T, o: null });
      }
    }
    for (var i = 0; i < w.objs.length; i++) {
      var o = w.objs[i];
      if (!o.solid || o === ex || o.gone) continue;
      if (x < o.x + o.w && x + ww > o.x && y < o.y + o.h && y + hh > o.y) {
        out.push({ x: o.x, y: o.y, w: o.w, h: o.h, o: o });
      }
    }
    return out;
  }

  function moveX(w, b, dx, ex) {
    if (!dx) return null;
    b.x += dx;
    var hs = solidsAt(w, b.x, b.y, b.w, b.h, ex);
    if (!hs.length) return null;
    var best = hs[0];
    for (var i = 1; i < hs.length; i++) {
      var h = hs[i];
      if (dx > 0 ? h.x < best.x : h.x + h.w > best.x + best.w) best = h;
    }
    b.x = dx > 0 ? best.x - b.w : best.x + best.w;
    return best;
  }

  function moveY(w, b, dy, ex) {
    if (!dy) return null;
    b.y += dy;
    var hs = solidsAt(w, b.x, b.y, b.w, b.h, ex);
    if (!hs.length) return null;
    var best = hs[0];
    for (var i = 1; i < hs.length; i++) {
      var h = hs[i];
      if (dy > 0 ? h.y < best.y : h.y + h.h > best.y + best.h) best = h;
    }
    b.y = dy > 0 ? best.y - b.h : best.y + best.h;
    return best;
  }

  /* ---------- smrt a výhra ---------- */

  function die(w, cause, killer) {
    if (w.state !== 'play') return;
    w.state = 'dead';
    w.cause = cause;
    w.killer = killer || null;
    ev(w, 'death', { cause: cause });
  }

  /* ---------- spouštěče podrazů ---------- */

  function cond(w, c) {
    var p = w.p;
    if (c.zone) {
      var z = c.zone;
      if (!ov(p, { x: z[0] * T, y: z[1] * T, w: z[2] * T, h: z[3] * T })) return false;
    }
    if (c.x) {
      var cx = p.x + p.w / 2;
      if (cx < c.x[0] * T || cx > c.x[1] * T) return false;
    }
    if (c.time != null && w.t < c.time) return false;
    if (c.after) {
      var a = w.trigById[c.after];
      if (!a || !a.count) return false;
    }
    if (c.ground != null && p.ground !== c.ground) return false;
    if (c.land && !p.landed) return false;
    if (c.stand) {
      if (!(p.ground && p.gobj && p.gobj.id === c.stand && p.standT >= (c.frames || 1))) return false;
    }
    if (c.flag && !w.flags[c.flag]) return false;
    return true;
  }

  function act(w, a) {
    var o = a.id ? w.byId[a.id] : null;
    if (a.id && !o) return;
    switch (a.do) {
      case 'move': {
        var tx, ty;
        if (a.to) { tx = a.to[0] * T + o.ox; ty = a.to[1] * T + o.oy; }
        else { tx = o.x + (a.by[0] || 0) * T; ty = o.y + (a.by[1] || 0) * T; }
        o.path = null; o.trapT = w.t;
        if (!a.speed) { o.mv = null; shift(w, o, tx - o.x, ty - o.y); }
        else o.mv = { x: tx, y: ty, sp: a.speed, down: ty > o.y + 0.5 };
        break;
      }
      case 'path': {
        var pts = [];
        for (var i = 0; i < a.points.length; i++) {
          pts.push([a.points[i][0] * T + o.ox, a.points[i][1] * T + o.oy]);
        }
        o.mv = null; o.trapT = w.t;
        o.path = { pts: pts, sp: a.speed, i: 0, loop: !!a.loop };
        break;
      }
      case 'drop': {
        // propadne se kus, na kterém Franta právě stojí (když stojí na mapě, nic se nestane)
        var g = w.p.gobj;
        if (g) { g.path = null; g.trapT = w.t; g.mv = { x: g.x, y: g.y + (a.by || 8) * T, sp: a.speed || 3 }; }
        break;
      }
      case 'stop': o.mv = null; o.path = null; o.vx = 0; o.vy = 0; break;
      case 'show': o.trapT = w.t; o.visible = true; o.ghost = false; if (o.type === 'block') o.solid = a.solid !== false; break;
      case 'hide': o.visible = false; o.solid = false; break;
      case 'on': o.active = true; o.t0 = w.t; break;
      case 'off': o.active = false; break;
      case 'set': o[a.prop] = a.value; break;
      case 'flag': w.flags[a.name] = a.value; break;
      case 'party': ev(w, 'party'); break;
      case 'fx': ev(w, 'fx', { name: a.name, from: a.from, to: a.to, top: a.top }); break;   // jen obrázek (nápověda), stav hry nemění                 // falešná oslava: konfety a fanfára
      case 'lose': die(w, 'stuck'); break;                 // odsud se vyhrát nedá -> hned znovu
      case 'popup': w.popup = { text: a.text, until: w.t + (a.frames || 120) }; ev(w, 'popup'); break;
      case 'say': w.say = { text: a.text, until: a.frames ? w.t + a.frames : -1 }; break;
      case 'shake': w.shake = a.n || 8; break;
      case 'spawn': addObj(w, a.obj); break;
    }
    if (a.sfx) ev(w, 'sfx', { name: a.sfx });
  }

  function updTrigs(w) {
    for (var i = 0; i < w.trigs.length; i++) {
      var t = w.trigs[i];
      if (t.done) continue;
      if (t.armed < 0) {
        if (cond(w, t.when || {})) t.armed = w.t + (t.delay || 0);
        else continue;
      }
      if (w.t >= t.armed) {
        t.count++;
        for (var j = 0; j < t.actions.length; j++) act(w, t.actions[j]);
        if (!t.silent) ev(w, 'trap');
        if (t.repeat && (t.max == null || t.count < t.max)) t.armed = -1;
        else t.done = true;
        if (w.state !== 'play') return;
      }
    }
  }

  /* ---------- pohyblivé předměty ---------- */

  // Posun pevného předmětu: veze hráče, který na něm stojí, a strká do hráče, kterého potká.
  function shift(w, o, dx, dy) {
    var p = w.p;
    var ride = o.solid && w.state === 'play' && p.gobj === o;
    o.x += dx; o.y += dy;
    if (!o.solid || w.state !== 'play') return;
    if (ride) {
      moveX(w, p, dx, o);
      moveY(w, p, dy, o);
      return;
    }
    if (ov(p, o)) {
      if (Math.abs(dy) >= Math.abs(dx)) {
        if (dy > 0) p.y = o.y + o.h;
        else {
          p.y = o.y - p.h;
          if (w.flags.grav === 1) { p.vy = 0; p.ground = true; p.gobj = o; }
        }
      } else {
        p.x = dx > 0 ? o.x + o.w : o.x - p.w;
      }
      if (solidsAt(w, p.x, p.y, p.w, p.h, null).length || p.x < 0 || p.x > w.W * T - p.w) {
        die(w, o.cause || 'crush', o);
      }
    }
  }

  function updMovers(w) {
    for (var i = 0; i < w.objs.length; i++) {
      var o = w.objs[i];
      if (o.gone) continue;
      var tx, ty, sp;
      if (o.mv) { tx = o.mv.x; ty = o.mv.y; sp = o.mv.sp; }
      else if (o.path) { var pt = o.path.pts[o.path.i]; tx = pt[0]; ty = pt[1]; sp = o.path.sp; }
      else if (o.chase && o.active) {
        tx = w.p.x + w.p.w / 2 - (o.type === 'saw' ? 0 : o.w / 2);
        ty = o.y; sp = o.chase;
      }
      else continue;
      var dx = tx - o.x, dy = ty - o.y, d = Math.sqrt(dx * dx + dy * dy);
      if (d <= sp) {
        if (o.mv) { if (o.mv.down) o.landT = w.t; o.mv = null; }
        else if (o.path) {
          o.path.i++;
          if (o.path.i >= o.path.pts.length) {
            if (o.path.loop) o.path.i = 0; else o.path = null;
          }
        }
      } else { dx = dx / d * sp; dy = dy / d * sp; }
      if (dx || dy) shift(w, o, dx, dy);
      if (w.state !== 'play') return;
    }
  }

  function updDynamic(w) {
    var n = w.objs.length;
    for (var i = 0; i < n; i++) {
      var o = w.objs[i];
      if (o.gone) continue;
      if (o.type === 'ball' && o.active) {
        o.vy += C.GRAV; if (o.vy > C.MAXFALL) o.vy = C.MAXFALL;
        // koule, která se zastaví (stopX), počká (wait) a rozjede se rychlostí back
        if (o.stopX != null && o.stopT == null && o.x <= o.stopX * T + T / 2 && o.onG) { o.stopT = w.t; o.vx = 0; ev(w, 'trap'); }
        // backPass: rozjede se, až ji Franta přeskočí (a uplyne wait)
        if (o.stopT != null && o.back != null && !o.backed && w.t - o.stopT >= (o.wait || 40) &&
            (!o.backPass || w.p.x + w.p.w / 2 > o.x)) {
          if (o.backPass && o.passT == null) o.passT = w.t;
          if (!o.backPass || w.t - o.passT >= 12) { o.vx = o.back; o.climb = true; o.backed = true; ev(w, 'sfx', { name: 'boing' }); }
        }
        if (o.backed && o.x + o.r >= w.W * T - 1) { o.gone = true; continue; }   // odjela zpátky pryč z levelu
        var b = { x: o.x - o.r, y: o.y - o.r, w: o.r * 2, h: o.r * 2 };
        if (moveX(w, b, o.vx, o)) {
          if (o.climb) { if (o.onG) o.vy = -4.6; }   // vyskočí na schod a jede dál
          else o.vx = -o.vx;
        }
        var vy = o.vy;
        o.onG = false;
        if (moveY(w, b, o.vy, o)) {
          if (vy > 0) o.onG = true;
          if (vy > 0 && o.bounce && o.stopT == null) { o.vy = -o.bounce; ev(w, 'bounce'); } else o.vy = 0;
        }
        o.x = b.x + o.r; o.y = b.y + o.r;
        o.rot += o.vx / o.r;
        if (o.y > w.H * T + 60 || o.x < -60 || o.x > w.W * T + 60) o.gone = true;
      } else if (o.type === 'saw') {
        o.rot += o.spin == null ? 0.25 : o.spin;
        if (o.orbit) {
          var b2 = o.orbit, ang = (b2.ph || 0) + w.t * b2.sp;
          o.x = b2.cx * T + Math.cos(ang) * b2.rad * T;
          o.y = b2.cy * T + Math.sin(ang) * b2.rad * T;
        }
      } else if (o.type === 'spawner' && o.active) {
        var k = w.t - (o.t0 || 0) - (o.delay || 0);
        if (k >= 0 && k % o.every === 0) {
          var cnt = o.count || 0;
          if (o.max == null || cnt < o.max) {
            var tm = copy(o.pattern[cnt % o.pattern.length]);
            tm.type = tm.type || 'ball';
            tm.x = o.tx0; tm.y = o.ty0;
            addObj(w, tm);
          }
          o.count = cnt + 1;
        }
      }
    }
    if (w.t % 60 === 0) {
      w.objs = w.objs.filter(function (o) { return !o.gone; });
    }
  }

  /* ---------- Franta ---------- */

  function updPlayer(w, inp) {
    var p = w.p, g = w.flags.grav;
    var L = !!inp.l, R = !!inp.r;
    if (w.flags.rev) { var tmp = L; L = R; R = tmp; }
    var dir = (R ? 1 : 0) - (L ? 1 : 0);
    var acc = p.ground ? C.ACC_G : C.ACC_A, tgt = dir * C.RUN;
    if (p.vx < tgt) p.vx = Math.min(tgt, p.vx + acc);
    else if (p.vx > tgt) p.vx = Math.max(tgt, p.vx - acc);
    if (dir) p.face = dir;

    var J = !!inp.j, pressed = J && !p.prevJ;
    p.prevJ = J;
    if (pressed) p.buf = C.BUFFER; else if (p.buf > 0) p.buf--;
    if (p.ground) p.coyote = C.COYOTE; else if (p.coyote > 0) p.coyote--;
    if (p.buf > 0 && p.coyote > 0) {
      p.vy = -g * C.JUMP; p.buf = 0; p.coyote = 0; p.jumping = true; p.ground = false;
      ev(w, 'jump');
    }
    if (p.jumping) {
      if (p.vy * g >= 0) p.jumping = false;
      else if (!J && p.vy * g < -C.CUT) p.vy = -g * C.CUT;
    }
    p.vy += g * C.GRAV;
    if (p.vy * g > C.MAXFALL) p.vy = g * C.MAXFALL;

    var hx = moveX(w, p, p.vx, null);
    if (hx) { p.vx = 0; reveal(w, hx); }

    var was = p.ground, prevObj = p.gobj, vy = p.vy;
    p.ground = false; p.gobj = null;
    var hy = moveY(w, p, p.vy, null);
    if (hy) {
      if ((vy > 0 ? 1 : -1) === g) { p.ground = true; p.gobj = hy.o; }
      else p.jumping = false;
      p.vy = 0;
      reveal(w, hy);
    }
    p.landed = p.ground && !was;
    if (p.ground && p.gobj) p.lastObj = p.gobj; else if (p.ground) p.lastObj = null;
    if (p.ground && p.gobj) p.standT = p.gobj === prevObj ? p.standT + 1 : 1;
    else p.standT = 0;
    p.airT = p.ground ? 0 : p.airT + 1;

    if (p.x < 0) { p.x = 0; p.vx = 0; }
    var maxX = w.W * T - p.w;
    if (p.x > maxX) { p.x = maxX; p.vx = 0; }
  }

  function reveal(w, h) {
    if (h.o && h.o.ghost) { h.o.ghost = false; h.o.visible = true; w.lastReveal = h.o; ev(w, 'reveal'); }
  }

  /* ---------- nebezpečí ---------- */

  function spikeBox(x, y, ww, hh, dir) {
    if (dir === 'up') return { x: x + 3, y: y + 7, w: ww - 6, h: hh - 7 };
    if (dir === 'down') return { x: x + 3, y: y, w: ww - 6, h: hh - 7 };
    if (dir === 'left') return { x: x + 7, y: y + 3, w: ww - 7, h: hh - 6 };
    return { x: x, y: y + 3, w: ww - 7, h: hh - 6 };
  }

  function circleHit(b, cx, cy, r) {
    var nx = Math.max(b.x, Math.min(cx, b.x + b.w));
    var ny = Math.max(b.y, Math.min(cy, b.y + b.h));
    var dx = cx - nx, dy = cy - ny;
    return dx * dx + dy * dy < r * r;
  }

  function hazards(w) {
    var p = w.p;
    var hb = { x: p.x + 1, y: p.y + 1, w: p.w - 2, h: p.h - 2 };
    // bodce v mapě
    var x0 = Math.floor(hb.x / T), x1 = Math.floor((hb.x + hb.w) / T);
    var y0 = Math.floor(hb.y / T), y1 = Math.floor((hb.y + hb.h) / T);
    for (var ty = y0; ty <= y1; ty++) {
      if (ty < 0 || ty >= w.H) continue;
      for (var tx = x0; tx <= x1; tx++) {
        if (tx < 0 || tx >= w.W) continue;
        var tl = w.tiles[ty * w.W + tx];
        if (tl === 2 || tl === 3) {
          if (ov(hb, spikeBox(tx * T, ty * T, T, T, tl === 2 ? 'up' : 'down'))) { die(w, 'spikes', { x: tx * T, y: ty * T, w: T, h: T }); return; }
        }
      }
    }
    for (var i = 0; i < w.objs.length; i++) {
      var o = w.objs[i];
      if (o.gone || !o.visible) continue;
      if (o.type === 'spikes') {
        if (ov(hb, spikeBox(o.x, o.y, o.w, o.h, o.dir))) { die(w, o.cause || 'spikes', o); return; }
      } else if (o.type === 'ball' || o.type === 'saw') {
        if (circleHit(hb, o.x, o.y, o.r - 1)) { die(w, o.cause || o.type, o); return; }
      } else if (o.deadly) {
        if (ov(hb, o)) { die(w, o.cause || 'block', o); return; }
      }
    }
    for (i = 0; i < w.objs.length; i++) {
      o = w.objs[i];
      if (o.type !== 'door' || !o.visible || o.gone || o.locked) continue;
      if (ov(hb, { x: o.x + 4, y: o.y + 4, w: o.w - 8, h: o.h - 4 })) {
        if (o.fake) { die(w, o.cause || 'fakedoor', o); return; }
        w.state = 'won'; w.door = o;
        ev(w, 'win');
        return;
      }
    }
    if (w.flags.grav === 1 ? p.y > w.H * T + 8 : p.y + p.h < -8) {
      // pád: viník je kus, který pod Frantou ujel, nebo neviditelný kvádr, do kterého narazil
      var k = p.lastObj && p.lastObj.trapT != null ? p.lastObj : null;
      if (!k && w.lastReveal && Math.abs(w.lastReveal.x - p.x) < 4 * T) k = w.lastReveal;
      if (!k) {   // nejbližší kus, který podraz posunul (původně stál u místa pádu)
        var best = 4 * T;
        for (var q = 0; q < w.objs.length; q++) {
          var c = w.objs[q];
          if (c.trapT == null || c.type !== 'block') continue;
          var dx = Math.abs(c.tx0 * T + c.w / 2 - (p.x + p.w / 2));
          if (dx < best) { best = dx; k = c; }
        }
      }
      die(w, 'fall', k);
    }
    if (w.state !== 'play') return;
    // kontrolní vlaječky: uloží se, když Franta stojí za nimi na zemi
    for (i = 0; i < w.objs.length; i++) {
      o = w.objs[i];
      if (o.type === 'flag' && !o.reached && p.ground && p.x + p.w / 2 > o.x + T / 2) {
        o.reached = true; w.cp = o.id || true; ev(w, 'checkpoint');
      }
    }
  }

  /* ---------- jeden krok hry ---------- */

  function step(w, inp) {
    w.events.length = 0;
    if (w.state !== 'play') return;
    w.t++;
    if (w.shake > 0) w.shake--;
    updTrigs(w);
    if (w.state !== 'play') return;
    updMovers(w);
    if (w.state !== 'play') return;
    updDynamic(w);
    updPlayer(w, inp || {});
    hazards(w);
  }

  /* ---------- záznam řešení: "30R 12RJ 6." ---------- */

  function decode(s) {
    var out = [], toks = String(s).trim().split(/\s+/);
    for (var i = 0; i < toks.length; i++) {
      if (!toks[i]) continue;
      var m = /^(\d+)([LRJ.]+)$/.exec(toks[i]);
      if (!m) throw new Error('Špatný kousek řešení: ' + toks[i]);
      var inp = { l: m[2].indexOf('L') >= 0, r: m[2].indexOf('R') >= 0, j: m[2].indexOf('J') >= 0 };
      for (var n = +m[1]; n > 0; n--) out.push(inp);
    }
    return out;
  }

  function key(inp) {
    var k = (inp.l ? 'L' : '') + (inp.r ? 'R' : '') + (inp.j ? 'J' : '');
    return k || '.';
  }

  function encode(frames) {
    var out = [], last = null, n = 0;
    for (var i = 0; i < frames.length; i++) {
      var k = key(frames[i]);
      if (k === last) n++;
      else { if (last) out.push(n + last); last = k; n = 1; }
    }
    if (last) out.push(n + last);
    return out.join(' ');
  }

  // Odehraje level podle záznamu. Po konci záznamu ještě chvíli stojí.
  function simulate(level, sol, maxFrames) {
    var w = create(level);
    var ins = typeof sol === 'string' ? decode(sol) : sol;
    var limit = maxFrames || ins.length + 120;
    var none = {};
    for (var i = 0; i < limit && w.state === 'play'; i++) step(w, ins[i] || none);
    return w;
  }

  /* ---------- uložení a obnovení stavu (kontrolní vlaječka) ---------- */
  var SKIP = { level: 1, tiles: 1, byId: 1, trigById: 1, events: 1, door: 1, killer: 1, lastReveal: 1 };
  function snapshot(w) {
    var p = w.p, idx = function (o) { return o ? w.objs.indexOf(o) : -1; };
    var refs = { g: idx(p.gobj), l: idx(p.lastObj) };
    var pg = p.gobj, pl = p.lastObj; p.gobj = null; p.lastObj = null;
    var s = JSON.stringify(w, function (k, v) { return SKIP[k] ? undefined : v; });
    p.gobj = pg; p.lastObj = pl;
    return { s: s, refs: refs };
  }
  function restore(level, snap) {
    var w = JSON.parse(snap.s), i;
    w.level = level; w.events = []; w.byId = {}; w.trigById = {};
    var base = create(level); w.tiles = base.tiles;
    for (i = 0; i < w.objs.length; i++) if (w.objs[i].id) w.byId[w.objs[i].id] = w.objs[i];
    for (i = 0; i < w.trigs.length; i++) w.trigById[w.trigs[i].id] = w.trigs[i];
    w.p.gobj = snap.refs.g >= 0 ? w.objs[snap.refs.g] : null;
    w.p.lastObj = snap.refs.l >= 0 ? w.objs[snap.refs.l] : null;
    w.state = 'play'; w.cause = null; w.killer = null; w.shake = 0;
    return w;
  }

  return {
    snapshot: snapshot, restore: restore,
    T: T, VIEW_W: VIEW_W, VIEW_H: VIEW_H, C: C,
    create: create, step: step, decode: decode, encode: encode, simulate: simulate
  };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = PodrazEngine;
