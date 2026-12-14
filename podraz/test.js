/* PODRAZ – test bez prohlížeče.  Spuštění:  node test.js
   1) Každý level se odehraje podle uloženého řešení a Franta musí dojít do dveří.
   2) Kdo jen drží „doprava“, nesmí projít aspoň 80 % levelů (z 25 aspoň 20).
   3) Kontrola dat levelů (rozměry mapy, start, dveře, odkazy na objekty).
   4) Řešení musí projít i s načasováním posunutým o ±4 snímky (žádné „na snímek přesně“).
   5) Návrat na kontrolní vlaječku obnoví hru tak, že se dá dohrát. */
'use strict';
var E = require('./engine.js');
var DATA = require('./levels.js');
var LV = DATA.levels;

var fails = 0;
function bad(msg) { fails++; console.log('  ✗ ' + msg); }
function sec(frames) { return (frames / 60).toFixed(1) + ' s'; }

console.log('PODRAZ test – levelů: ' + LV.length + '\n');

/* --- 3) data --- */
console.log('Kontrola dat:');
var ids = {};
LV.forEach(function (lv) {
  if (ids[lv.id]) bad(lv.id + ': id je dvakrát');
  ids[lv.id] = true;
  if (!lv.name) bad(lv.id + ': chybí název');
  if (!DATA.worlds[lv.world - 1]) bad(lv.id + ': neexistující svět ' + lv.world);
  var wdt = lv.map[0].length;
  lv.map.forEach(function (r, i) { if (r.length !== wdt) bad(lv.id + ': řádek ' + i + ' má jinou délku'); });
  if (lv.map.length < E.VIEW_H || wdt < E.VIEW_W) bad(lv.id + ': mapa je menší než záběr kamery');
  var all = lv.map.join('');
  if ((all.match(/S/g) || []).length !== 1) bad(lv.id + ': mapa musí mít právě jeden start S');
  if ((all.match(/D/g) || []).length !== 1) bad(lv.id + ': mapa musí mít právě jedny dveře D');
  var objIds = { door: true };
  (lv.objects || []).forEach(function (o) { if (o.id) objIds[o.id] = true; });
  var trigIds = {};
  (lv.triggers || []).forEach(function (t, i) { trigIds[t.id || ('t' + i)] = true; });
  (lv.triggers || []).forEach(function (t) {
    if (t.when && t.when.after && !trigIds[t.when.after]) bad(lv.id + ': spouštěč odkazuje na neznámé „' + t.when.after + '“');
    (t.actions || []).forEach(function (a) {
      if (a.id && !objIds[a.id]) bad(lv.id + ': akce odkazuje na neznámý objekt „' + a.id + '“');
    });
  });
});
if (!fails) console.log('  ✓ v pořádku');

/* --- 1) řešení --- */
console.log('\nŘešení (Franta musí dojít do dveří):');
LV.forEach(function (lv) {
  if (!lv.solution) { bad(lv.id + ' „' + lv.name + '“: chybí řešení'); return; }
  var w;
  try { w = E.simulate(lv, lv.solution); }
  catch (e) { bad(lv.id + ': ' + e.message); return; }
  if (w.state === 'won') {
    var t = w.t;
    var note = t < 10 * 60 ? '  (pro rychlíka, člověk s váháním ~10 s+)' : '';
    console.log('  ✓ ' + lv.id + ' „' + lv.name + '“ za ' + sec(t) + note);
  } else {
    bad(lv.id + ' „' + lv.name + '“: ' + (w.state === 'dead' ? 'Franta umřel (' + w.cause + ') v čase ' + sec(w.t) : 'nedošel do dveří'));
  }
});

/* --- 2) jen doprava --- */
console.log('\nKdo jen drží doprava:');
var passed = 0;
LV.forEach(function (lv) {
  var w = E.create(lv), inp = { r: true };
  for (var i = 0; i < 60 * 60 && w.state === 'play'; i++) E.step(w, inp);
  if (w.state === 'won') { passed++; console.log('  ! ' + lv.id + ' projde jen doprava'); }
  else console.log('  ✓ ' + lv.id + ' neprojde (' + (w.state === 'dead' ? w.cause : 'zasekne se') + ')');
});
var need = Math.ceil(LV.length * 0.8);
if (LV.length - passed < need) bad('jen doprava neprojde ' + (LV.length - passed) + ' z ' + LV.length + ', má aspoň ' + need);
else console.log('  ✓ neprojde ' + (LV.length - passed) + ' z ' + LV.length + ' (potřeba aspoň ' + need + ')');

/* --- 4) posun načasování o ±4 snímky --- */
console.log('\nŘešení s posunutým načasováním (−4 až +4 snímky):');
function shifted(sol, d) {
  var f = E.decode(sol);
  if (d > 0) { var pad = []; for (var i = 0; i < d; i++) pad.push({}); return pad.concat(f); }
  return f.slice(-d);
}
LV.forEach(function (lv) {
  if (!lv.solution) return;
  var badD = [];
  for (var d = -4; d <= 4; d++) {
    var w = E.simulate(lv, shifted(lv.solution, d));
    if (w.state !== 'won') badD.push((d > 0 ? '+' : '') + d + ' (' + (w.cause || 'nedošel') + ')');
  }
  if (badD.length) bad(lv.id + ': s posunem neprojde: ' + badD.join(', '));
  else console.log('  ✓ ' + lv.id);
});

/* --- 5) kontrolní vlaječky --- */
console.log('\nKontrolní vlaječky:');
LV.forEach(function (lv) {
  var flags = (lv.objects || []).filter(function (o) { return o.type === 'flag'; });
  if (!flags.length || !lv.solution) return;
  var ins = E.decode(lv.solution), w = E.create(lv), snap = null, at = 0;
  for (var i = 0; i < ins.length + 120 && w.state === 'play'; i++) {
    E.step(w, ins[i] || {});
    if (!snap && w.events.some(function (e) { return e.type === 'checkpoint'; })) { snap = E.snapshot(w); at = i + 1; }
  }
  if (!snap) { bad(lv.id + ': řešení nedošlo k vlaječce'); return; }
  var r = E.restore(lv, snap);
  for (i = at; i < ins.length + 120 && r.state === 'play'; i++) E.step(r, ins[i] || {});
  if (r.state !== 'won') bad(lv.id + ': od vlaječky se nedá dohrát (' + (r.cause || 'nedošel') + ')');
  else console.log('  ✓ ' + lv.id + ' (vlaječka v čase ' + sec(at) + ')');
});

/* --- 3) stejný vstup = stejný výsledek (žádná náhoda) --- */
console.log('\nPodrazy se chovají pokaždé stejně:');
var same = true;
LV.forEach(function (lv) {
  if (!lv.solution) return;
  var a = E.simulate(lv, lv.solution), b = E.simulate(lv, lv.solution);
  if (a.t !== b.t || a.p.x !== b.p.x || a.p.y !== b.p.y) { same = false; bad(lv.id + ': dvě stejné hry dopadly jinak'); }
});
if (same) console.log('  ✓ ano');

console.log('\n' + (fails ? '✗ TEST NEPROŠEL (chyb: ' + fails + ')' : '✓ VŠECHNO PROŠLO'));
process.exit(fails ? 1 : 0);
