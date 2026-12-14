/* PODRAZ – všechny světy a levely jako data.
   Jak přidat level: viz README.md (sekce „Jak přidat level“).

   Mapa: 24 znaků × 15 řádků (může být i širší, kamera pak jede za Frantou).
     .  prázdno        #  zem / zeď
     ^  bodce nahoru   v  bodce dolů
     S  start Franty   D  dveře (stojí na zemi pod sebou)
   Souřadnice v objektech a spouštěčích jsou v dlaždicích (x zleva, y shora).

   Objekty (objects):
     block   pevný kus (x, y, w, h); ghost:true = neviditelný, ukáže se po nárazu
     spikes  bodce (x, y, w, h, dir: up/down/left/right)
     door    další dveře (fake:true = zabijí)
     ball    koule (r = poloměr v px, vx = rychlost, bounce = síla odskoku)
     spawner vypouští koule (every = po kolika krocích, delay, pattern = seznam koulí)
     saw     pila (r, orbit: {cx, cy, rad, sp, ph}, chase = rychlost honění)
     deco    jen ozdoba (shape: palm …)
     flag    kontrolní vlaječka: po smrti se začíná od ní (x, y = dlaždice nad zemí)
     u dveří jde nastavit vzhled: look: 'fancy' (zlaté) | 'ugly' (ošklivé);
     hlavní dveře z mapy se nastaví na úrovni levelu:  door: { look: 'ugly' }

   Nastavení levelu: flags: { rev: true } = obrácené ovládání

   Spouštěče (triggers): když platí podmínka „when“, provede se seznam „actions“.
     when: x:[od, do] (střed Franty mezi), zone:[x, y, w, h], time: krok,
           after: id jiného spouštěče, ground:true/false, land:true,
           stand: id objektu + frames
     delay: počkat N kroků (60 = 1 s)    repeat:true = může se opakovat
     actions: {do:'move', id, to:[x,y] | by:[dx,dy], speed}  (speed 0 = hned)
              {do:'path', id, points:[[x,y],…], speed, loop}
              {do:'show'|'hide'|'on'|'off'|'stop', id}
              {do:'set', id, prop, value}   {do:'flag', name, value}
              {do:'popup', text, frames}    {do:'shake', n}
              {do:'say', text, frames}  velký nápis přes obrazovku
              {do:'drop', speed}  propadne se kus, na kterém Franta stojí
              {do:'party'}  falešná oslava (konfety a fanfára) těsně před podrazem
              {do:'lose'}   odsud se už vyhrát nedá -> hned znovu od vlaječky
              {do:'flag', name:'grav', value:-1}  otočí gravitaci
              {do:'flag', name:'rev', value:true} obrátí ovládání
              k akci jde přidat sfx:'door' | 'trap' | 'rumble' | 'win' | 'fart'

   solution: záznam stisků, který level projde („30R“ = 30 kroků doprava,
             „12RJ“ = doprava se skokem, „6.“ = nic, L = doleva). */
var PODRAZ_DATA = {
  worlds: [
    { name: 'Zahřívačka',             bg: '#e9a55b', fg: '#5c2a12', door: '#fff6e0' },
    { name: 'Stěny mají nohy',        bg: '#7fb5a3', fg: '#183a33', door: '#f2fff8' },
    { name: 'Nahoře bez',             bg: '#8db6e3', fg: '#1f2f63', door: '#f4f8ff' },
    { name: 'Pily a bodce',           bg: '#b2a491', fg: '#33261f', door: '#fffaf0' },
    { name: 'Hra, která tě nemá ráda', bg: '#d6789a', fg: '#3b0d25', door: '#fff0f6' }
  ],

  levels: [
    /* ================= SVĚT 1 – ZAHŘÍVAČKA ================= */
    {
      id: '1-1', world: 1, name: 'Dveře mají trému',
      map: [
        '....................................................',
        '....................................................',
        '....................................................',
        '....................................................',
        '....................................................',
        '....................................................',
        '....................................................',
        '....................................................',
        '....................................................',
        '....................................................',
        '......................##............................',
        '.S......#...........####........D...................',
        '##########################..########################',
        '##########################..########################',
        '##########################..########################'
      ],
      objects: [
        // kus podlahy, který se propadne až cestou zpátky
        { id: 'propadlo', x: 26, y: 12, w: 2, h: 3 }
      ],
      triggers: [
        { when: { x: [27, 28.5] }, actions: [{ do: 'party' }] },
        { id: 'utek1', when: { x: [29.5, 31.5] }, actions: [{ do: 'move', id: 'door', to: [38, 11], speed: 3, sfx: 'door' }] },
        { id: 'utek2', when: { x: [35.5, 37.5], after: 'utek1' }, actions: [{ do: 'move', id: 'door', to: [45, 11], speed: 3, sfx: 'door' }] },
        // potřetí dveře zalezou do země…
        { id: 'utek3', when: { x: [42.5, 44.5], after: 'utek2' }, actions: [{ do: 'move', id: 'door', by: [0, 1.6], speed: 2, sfx: 'door' }] },
        { id: 'pryc', when: { after: 'utek3' }, delay: 14, silent: true, actions: [{ do: 'hide', id: 'door' }, { do: 'move', id: 'door', to: [2, 12.6], speed: 0 }, { do: 'fx', name: 'mole', from: [45, 12], to: [2, 12], top: 8 }] },
        // nápověda: pod zemí se ke startu žene hrbolek (kudy dveře utekly)
        // …a vylezou na startu
        { when: { after: 'pryc' }, delay: 30, actions: [{ do: 'show', id: 'door' }, { do: 'move', id: 'door', to: [2, 11], speed: 2, sfx: 'door' }] },
        // cestou zpátky se propadne podlaha krok před Frantou
        { when: { after: 'utek3', x: [28, 29.6] }, actions: [{ do: 'move', id: 'propadlo', by: [0, 8], speed: 6, sfx: 'fart' }] }
      ],
      solution: '4. 12R 1RJ 17R 1RJ 11R 3RJ 9R 7RJ 5R 9RJ 3R 12RJ 6R 3RJ 15R 1RJ 17R 1RJ 11R 3RJ 9R 6RJ 6R 6RJ 6R 3RJ 15R 7RJ 11R 9RJ 9R 6RJ 6R 15RJ 3R 12RJ 12R 1RJ 11R 3RJ 15R 1RJ 11R 3RJ 9R 6RJ 6R 6RJ 6R 1RJ 11R 3RJ 9R 6RJ 6R 6RJ 6R 6L 1LJ 11L 6LJ 18L 7LJ 17L 6LJ 6L 6LJ 6L 1LJ 17L 1LJ 17L 1LJ 17L 6LJ 18L 1LJ 11L 7LJ 5L 1LJ 11L 6LJ 18L 7LJ 17L 6LJ 18L 1LJ 11L 7LJ 11L 6LJ 6L 1LJ 11L 7LJ 11L 7LJ 17L 6LJ 18L 1LJ 5L 6R'
    },
    {
      id: '1-2', world: 1, name: 'Kuličky z kopce',
      map: [
        '........................................',
        '........................................',
        '........................................',
        '.....................................D..',
        '.............................###########',
        '..........................##############',
        '.......................#################',
        '....................####################',
        '.................#######################',
        '..............##########################',
        '...........#############################',
        '.S......################################',
        '########################################',
        '########################################',
        '########################################'
      ],
      objects: [
        // tři koule; poslední se nahoře zastaví, počká, až ji Franta přeskočí, a rozjede se zpátky za ním
        { id: 'koule', type: 'spawner', x: 39, y: 2, every: 70, delay: 0, max: 3, pattern: [{ r: 14, vx: -1.2 }, { r: 14, vx: -1.2 }, { r: 18, vx: -1.2, stopX: 31, wait: 10, back: 1.3, backPass: true }] },
        // bodce schované ve schodu v půlce kopce
        { id: 'bodce', type: 'spikes', x: 18, y: 8, w: 1, h: 1 }
      ],
      triggers: [
        { when: { x: [14.8, 16.2] }, actions: [{ do: 'move', id: 'bodce', by: [0, -1], speed: 3, sfx: 'trap' }] }
      ],
      solution: '4. 7RJ 17R 12RJ 18R 12RJ 18R 7RJ 11R 18RJ 18R 9RJ 15R 18RJ 12R 18RJ 18R 15RJ 21R 6J 6RJ 18R 15RJ 21R 7RJ 17R 3RJ 9R'
    },
    {
      id: '1-3', world: 1, name: 'Krok vedle',
      door: { hint: 2 },
      map: [
        '..............................................',
        '..............................................',
        '..............................................',
        '..............................................',
        '.................................D............',
        '..............................................',
        '..............................########........',
        '..............................###.####........',
        '..............................................',
        '..............................................',
        '..............................................',
        '.S............................................',
        '############..#############..#################',
        '############..#############..#################',
        '############..#############..#################'
      ],
      objects: [
        { id: 'propadlo', x: 12, y: 12, w: 2, h: 3 },
        // falešné dveře (vypadají úplně stejně)
        { id: 'falesne', type: 'door', x: 33, y: 11, fake: true }
      ],
      triggers: [
        { when: { x: [10.6, 12] }, actions: [{ do: 'move', id: 'propadlo', by: [0, 8], speed: 6, sfx: 'fart' }] },
        // úsek 20–21 vypadá stejně, ale nic se nestane
        // pravé dveře čekají schované ve stropě, škvírou kouká jejich roh (po 2 smrtech se zavrtí)
        { when: { time: 1 }, silent: true, actions: [{ do: 'move', id: 'door', to: [33.35, 6.5], speed: 0 }] },
        { id: 'zmiz', when: { x: [29.4, 31], ground: true }, delay: 35, actions: [{ do: 'move', id: 'falesne', by: [0, 1.6], speed: 3, sfx: 'door' }] },
        { id: 'pryc', when: { after: 'zmiz' }, delay: 10, silent: true, actions: [{ do: 'hide', id: 'falesne' }] },
        { when: { after: 'pryc' }, delay: 10, actions: [{ do: 'move', id: 'door', to: [33, 11], speed: 4, sfx: 'door' }, { do: 'shake', n: 6 }] }
      ],
      solution: '4. 7RJ 17R 12RJ 18R 18RJ 18R 24RJ 18R 6RJ 18R 9RJ 15R 13RJ 17R 18RJ 18R 13RJ 23R 12RJ 18R 6J 6RJ 6J 6RJ 6R'
    },
    {
      id: '1-4', world: 1, name: 'Pyramidy, palma, problém',
      map: [
        '................................................',
        '................................................',
        '................................................',
        '................................................',
        '................................................',
        '................................................',
        '................................................',
        '................................................',
        '................................................',
        '................................................',
        '................................................',
        '.S..........................................D...',
        '################################################',
        '################################################',
        '################################################'
      ],
      objects: [
        { id: 'p1a', x: 6, y: 11, w: 5, h: 1 },
        { id: 'p1b', x: 7, y: 10, w: 3, h: 1 },
        { id: 'p1c', x: 8, y: 9, w: 1, h: 1 },
        { id: 'p2a', x: 12, y: 11, w: 5, h: 1 },
        { id: 'p2b', x: 13, y: 10, w: 3, h: 1 },
        { id: 'p2c', x: 14, y: 9, w: 1, h: 1 },
        // neviditelný blok nad pyramidou – hlavou do něj
        { id: 'hlava', x: 7, y: 6, w: 3, h: 1, ghost: true },
        { id: 'palma', type: 'deco', shape: 'palm', x: 22, y: 8, w: 2, h: 4 },
        { id: 'bodce', type: 'spikes', x: 22, y: 12, w: 2, h: 1 },
        // druhá palma je jen palma
        { id: 'palma2', type: 'deco', shape: 'palm', x: 33, y: 8, w: 2, h: 4 }
      ],
      triggers: [
        { id: 'vylezl', when: { zone: [6, 0, 5, 10.95] }, actions: [{ do: 'move', id: 'p1a', by: [0, 3], speed: 0.8, sfx: 'rumble' }, { do: 'move', id: 'p1b', by: [0, 3], speed: 0.8 }, { do: 'move', id: 'p1c', by: [0, 3], speed: 0.8 }, { do: 'move', id: 'p2a', by: [0, 3], speed: 0.8 }, { do: 'move', id: 'p2b', by: [0, 3], speed: 0.8 }, { do: 'move', id: 'p2c', by: [0, 3], speed: 0.8 }, { do: 'shake', n: 40 }] },
        { when: { x: [20.2, 21.8] }, actions: [{ do: 'move', id: 'palma', by: [0, 5], speed: 3 }, { do: 'move', id: 'bodce', by: [0, -1], speed: 3, sfx: 'trap' }] }
      ],
      solution: '4. 6R 1RJ 11R 3RJ 9R 7RJ 11R 3RJ 9R 7RJ 5R 3RJ 15R 1RJ 11R 1RJ 5R 3RJ 3R 6RJ 12R 3RJ 3R 3RJ 9R 3RJ 3R 3RJ 9R 1RJ 5R 3RJ 3R 3RJ 9R 1RJ 5R 7RJ 5R 6L 3RJ 3R 6L 7J 17. 1J 5. 6L 1RJ 11R 9RJ 15R 12RJ 12R 1RJ 5R 1RJ 5R 3RJ 3R 3RJ 3R 6RJ 6R 3RJ 3R 7RJ 5R 7RJ 5R 1RJ 5R 6RJ 6R 1RJ 5R 3RJ 3R 7RJ 5R 3RJ 9R 3RJ 3R 1RJ 5R 7RJ 17R 1RJ 11R 3RJ 9R'
    },
    {
      id: '1-5', world: 1, name: 'Strop to myslí vážně',
      map: [
        '........................................',
        '........................................',
        '........................................',
        '........................................',
        '........................................',
        '........................................',
        '........................................',
        '........................................',
        '........................................',
        '........................................',
        '........................................',
        '.S.....#......#.....##............D.....',
        '###########################..###########',
        '###########################..###########',
        '###########################..###########'
      ],
      objects: [
        { id: 'strop', x: 0, y: -12, w: 40, h: 13, cause: 'ceiling' },
        // schod schovaný v podlaze
        { id: 'schod', x: 11, y: 12, w: 1, h: 1 }
      ],
      triggers: [
        { when: { time: 1 }, silent: true, actions: [{ do: 'move', id: 'strop', by: [0, 13], speed: 0.2 }] },
        { when: { x: [29, 30.5] }, actions: [{ do: 'party' }] },
        { id: 'start', when: { x: [31.5, 33.5] }, actions: [{ do: 'move', id: 'door', to: [1, 11], speed: 0, sfx: 'door' }, { do: 'shake', n: 10 }, { do: 'fx', name: 'mole', from: [34, 12], to: [1, 12], top: 8 }] },
        { when: { after: 'start', x: [12.6, 13.8] }, actions: [{ do: 'move', id: 'schod', by: [0, -1], speed: 3, sfx: 'trap' }] }
      ],
      solution: '4. 18R 1RJ 11R 3RJ 15R 6RJ 12R 9RJ 9R 6RJ 6R 3RJ 9R 7RJ 11R 1RJ 5R 6RJ 6R 1RJ 5R 6RJ 12R 6RJ 12R 7RJ 5R 6RJ 6R 1RJ 5R 6RJ 6R 1RJ 11R 3RJ 15R 7RJ 11R 6RJ 6R 1RJ 11R 12L 1LJ 17L 7LJ 17L 7LJ 17L 7LJ 11L 6LJ 12L 7LJ 5L 6LJ 6L 6LJ 12L 7LJ 11L 18LJ 12L 7LJ 17L 7LJ 5L 7LJ 17L 7LJ 11L 7LJ 5L 1LJ 5L 6R'
    },

    /* ================= SVĚT 2 – STĚNY MAJÍ NOHY ================= */
    {
      id: '2-1', world: 2, name: 'Chodba se svírá',
      map: [
        '........##################################......',
        '........##################################......',
        '........##################################......',
        '........##################################......',
        '........##################################......',
        '........##################################......',
        '........##################################......',
        '........##################################......',
        '................................................',
        '................................................',
        '...........................##...................',
        '.....S........#............##....^^........D....',
        '####################..################..########',
        '####################..################..########',
        '####################..################..########'
      ],
      objects: [
        // zeď, která jede zezadu (jede i skrz zem, je stejné barvy)
        { id: 'zedL', x: 0, y: 0, w: 3, h: 12, cause: 'crush' },
        // zeď zprava, jen straší: zastaví se za dveřmi
        { id: 'zedP', x: 48, y: 0, w: 3, h: 12, cause: 'crush' },
        // nový podraz: propadlo těsně před koncem chodby
        { id: 'propadlo', x: 38, y: 12, w: 2, h: 3 }
      ],
      triggers: [
        { id: 'honi', when: { x: [9.5, 11] }, actions: [{ do: 'move', id: 'zedL', to: [44, 0], speed: 1.35, sfx: 'rumble' }, { do: 'shake', n: 12 }] },
        { when: { after: 'honi' }, delay: 30, silent: true, actions: [{ do: 'move', id: 'zedP', to: [45, 0], speed: 0.5 }] },
        { when: { x: [36.4, 37.8] }, actions: [{ do: 'move', id: 'propadlo', by: [0, 8], speed: 6, sfx: 'fart' }] }
      ],
      solution: '4. 18R 1RJ 11R 3RJ 15R 1RJ 11R 3RJ 15R 6RJ 12R 9RJ 9R 12RJ 6R 1RJ 17R 1RJ 17R 1RJ 17R 1RJ 11R 9RJ 21R 1RJ 5R 6RJ 6R 9RJ 3R 6RJ 6R 15RJ 21R 3RJ 9R 9RJ 15R 6RJ 6R 6RJ 6R 1RJ 11R'
    },
    {
      id: '2-2', world: 2, name: 'Cik-cak',
      map: [
        '##########################################',
        '##########################################',
        '##########################################',
        '##########################################',
        '##########################################',
        '##########################################',
        '########......######......######..........',
        '########......######......######..........',
        '..........................................',
        '......................................D...',
        '........######......######......##########',
        '.S......######......######......##########',
        '##########################################',
        '##########################################',
        '##########################################'
      ],
      objects: [
        // zeď zprava, která chodbu zavírá (stejná barva jako zem)
        { id: 'zed', x: 42, y: 0, w: 4, h: 15, cause: 'crush' },
        { type: 'flag', x: 31, y: 9 },
        // nový podraz: cestou zpátky vyjede z podlahy kvádr
        { id: 'kvadr', x: 16, y: 12 }
      ],
      triggers: [
        { when: { x: [32.6, 34] }, actions: [{ do: 'party' }] },
        { id: 'skok', when: { x: [34.5, 36] }, actions: [{ do: 'move', id: 'door', to: [2, 11], speed: 0, sfx: 'door' }, { do: 'shake', n: 10 }, { do: 'fx', name: 'mole', from: [38, 10], to: [2, 12], top: 8 }] },
        { when: { after: 'skok' }, delay: 20, silent: true, actions: [{ do: 'move', id: 'zed', to: [3, 0], speed: 1.2, sfx: 'rumble' }] },
        { when: { after: 'skok', x: [17.6, 19] }, actions: [{ do: 'move', id: 'kvadr', by: [0, -1], speed: 3, sfx: 'trap' }] }
      ],
      solution: '4. 12R 13RJ 23R 13RJ 11R 7RJ 11R 6RJ 12R 6RJ 24R 13RJ 23R 9RJ 9R 6RJ 12R 6RJ 12R 7RJ 23R 7RJ 17R 13RJ 11R 7RJ 5R 12RJ 24L 1LJ 5L 6LJ 6L 1LJ 11L 6LJ 6L 6LJ 6L 7LJ 5L 6LJ 12L 1LJ 11L 1LJ 5L 1LJ 11L 1LJ 11L 1LJ 17L 7LJ 17L 12LJ 6L 1LJ 5L 1LJ 11L 1LJ 11L 1LJ 5L 1LJ 11L 1LJ 11L 1LJ 17L 6LJ 18L 1LJ 11L'
    },
    {
      id: '2-3', world: 2, name: 'Mezi trámy',
      map: [
        '......########################################',
        '......########################################',
        '......########################################',
        '......########################################',
        '......########################################',
        '......########################################',
        '......########################################',
        '..............................................',
        '..............................................',
        '..............................................',
        '..............................................',
        '.S.......................^..........^.....D...',
        '##############################################',
        '##############################################',
        '##############################################'
      ],
      objects: [
        // kvádry schované v podlaze
        { id: 'k1', x: 11, y: 12 },
        { id: 'k2', x: 16, y: 12, w: 1, h: 2 },
        { id: 'k3', x: 30, y: 12 },
        // nový podraz: vysoký kvádr těsně před dveřmi
        { id: 'k4', x: 39, y: 12, w: 1, h: 2 },
        // trámy ve stropě nad bodci
        { id: 'tram1', x: 24, y: 6, w: 3, h: 1, solid: false, deadly: true, cause: 'block' },
        { id: 'tram2', x: 35, y: 6, w: 3, h: 1, solid: false, deadly: true, cause: 'block' }
      ],
      triggers: [
        { when: { x: [8.5, 10] }, actions: [{ do: 'move', id: 'k1', by: [0, -1], speed: 3, sfx: 'trap' }] },
        { when: { x: [13.5, 15] }, actions: [{ do: 'move', id: 'k2', by: [0, -2], speed: 3, sfx: 'trap' }] },
        { when: { x: [20.5, 22.5] }, actions: [{ do: 'move', id: 'tram1', by: [0, 2.75], speed: 5, sfx: 'trap' }, { do: 'shake', n: 6 }] },
        { when: { x: [27.5, 29] }, actions: [{ do: 'move', id: 'k3', by: [0, -1], speed: 3, sfx: 'trap' }] },
        { when: { x: [36.6, 38] }, actions: [{ do: 'move', id: 'k4', by: [0, -2], speed: 3, sfx: 'trap' }] },
        { when: { x: [32, 33.5] }, actions: [{ do: 'move', id: 'tram2', by: [0, 2.75], speed: 5, sfx: 'trap' }, { do: 'shake', n: 6 }] }
      ],
      solution: '4. 6R 1RJ 11R 3RJ 9R 6RJ 6R 6RJ 6R 1RJ 11R 3RJ 9R 7RJ 5R 6RJ 18R 1RJ 5R 13RJ 41R 1RJ 11R 3RJ 15R 1RJ 11R 3RJ 9R 7RJ 11R 7RJ 11R 1RJ 11R 7RJ 11R 7RJ 17R 6RJ 6R 6RJ 6R 3RJ 21R 12RJ 6R 6RJ 6R 6RJ 12R'
    },
    {
      id: '2-4', world: 2, name: 'Schody a sloupy',
      map: [
        '..................................................',
        '..................................................',
        '..................................................',
        '..................................................',
        '..................................................',
        '..................................................',
        '..................................................',
        '..................................................',
        '..................................................',
        '..........#####...................................',
        '........#########...........................######',
        '.S....#############...................D.....######',
        '##################################################',
        '##################################################',
        '##################################################'
      ],
      objects: [
        // sloup, který jezdí tam a zpátky
        { id: 'sloup', x: 20, y: 10, w: 1, h: 2, cause: 'crush' },
        // nový podraz: kvádr spadne z nebe na vršek schodů
        { id: 'shora', x: 12, y: -3, w: 2, h: 2, cause: 'block' }
      ],
      triggers: [
        { when: { time: 1 }, silent: true, actions: [{ do: 'path', id: 'sloup', points: [[42, 10], [20, 10]], speed: 1.1, loop: true }] },
        { when: { x: [8.5, 10] }, actions: [{ do: 'move', id: 'shora', by: [0, 10], speed: 5, sfx: 'trap' }] },
        { id: 'uhyb1', when: { x: [34, 36] }, actions: [{ do: 'move', id: 'door', to: [47, 9], speed: 3, sfx: 'door' }] },
        { when: { x: [43.6, 45.5], after: 'uhyb1' }, actions: [{ do: 'path', id: 'door', points: [[45, 5], [40, 11]], speed: 4, sfx: 'door' }] }
      ],
      solution: '4. 6R 1RJ 11R 3RJ 9R 7RJ 17R 3RJ 15R 3RJ 21R 7RJ 17R 1RJ 23R 7RJ 17R 7RJ 5R 6RJ 6R 3RJ 9R 6RJ 6R 6RJ 6R 1RJ 11R 3RJ 9R 6RJ 6R 6RJ 6R 1RJ 11R 3RJ 15R 1LJ 5L 6R 3RJ 9R 9RJ 15R 13RJ 11R 7RJ 23R 13RJ 11R 18RJ 6R'
    },
    {
      id: '2-5', world: 2, name: 'Všechno dohromady',
      map: [
        '........################################################........',
        '........################################################........',
        '........################################################........',
        '........################################################........',
        '........################################################........',
        '........################################################........',
        '........################################################........',
        '................................................................',
        '................................................................',
        '................................................................',
        '..............................................##................',
        '.....S.........#............^.................##............D...',
        '##################################..##############..############',
        '##################################..##############..############',
        '##################################..##############..############'
      ],
      objects: [
        { id: 'zedL', x: 0, y: 0, w: 3, h: 12, cause: 'crush' },
        { id: 'k1', x: 21, y: 12 },
        { id: 'tram', x: 27, y: 6, w: 3, h: 1, solid: false, deadly: true, cause: 'block' },
        { id: 'sloup', x: 38, y: 10, w: 1, h: 2, cause: 'crush' },
        { type: 'flag', x: 37, y: 11 },
        // nový podraz: propadlo za vyšším kvádrem
        { id: 'propadlo', x: 50, y: 12, w: 2, h: 3 }
      ],
      triggers: [
        { id: 'honi', when: { x: [9.5, 11] }, actions: [{ do: 'move', id: 'zedL', to: [57, 0], speed: 1.05, sfx: 'rumble' }, { do: 'shake', n: 12 }] },
        { when: { time: 1 }, silent: true, actions: [{ do: 'path', id: 'sloup', points: [[44, 10], [37, 10]], speed: 1, loop: true }] },
        { when: { x: [18.5, 20] }, actions: [{ do: 'move', id: 'k1', by: [0, -1], speed: 3, sfx: 'trap' }] },
        { when: { x: [23.5, 25.5] }, actions: [{ do: 'move', id: 'tram', by: [0, 2.75], speed: 5, sfx: 'trap' }] },
        { when: { x: [48.6, 50] }, actions: [{ do: 'move', id: 'propadlo', by: [0, 8], speed: 6, sfx: 'fart' }] },
        { when: { x: [52.5, 54] }, actions: [{ do: 'party' }] },
        { when: { x: [55, 57] }, actions: [{ do: 'move', id: 'door', to: [62, 11], speed: 3, sfx: 'door' }] }
      ],
      solution: '4. 18R 1RJ 11R 3RJ 15R 1RJ 11R 3RJ 9R 9RJ 9R 7RJ 5R 6RJ 6R 1RJ 11R 1RJ 11R 12RJ 6R 6RJ 6R 3RJ 3R 6RJ 6R 6RJ 18R 1RJ 11R 6RJ 24R 1RJ 17R 1RJ 11R 7RJ 23R 1RJ 11R 3RJ 9R 12RJ 6R 1RJ 11R 1RJ 17R 1RJ 5R 7RJ 5R 1RJ 17R 1RJ 11R 3RJ 9R 6RJ 12R 12RJ 6R 1RJ 5R 1RJ 5R 3RJ 9R 6RJ 6R 7RJ 5R 3RJ 9R 3RJ 3R 7RJ 5R 1RJ 11R 3RJ 15R 1RJ 11R 3RJ 15R 1RJ 11R 3RJ 9R'
    },

    /* ================= SVĚT 3 – NAHOŘE BEZ ================= */
    {
      id: '3-1', world: 3, name: 'Plošinka nevydrží',
      map: [
        '..............................................',
        '..............................................',
        '..............................................',
        '..............................................',
        '..............................................',
        '..............................................',
        '..............................................',
        '..............................................',
        '..............................................',
        '..............................................',
        '..........................................D...',
        '.S......................................######',
        '######..................................######',
        '######..................................######',
        '######..................................######'
      ],
      objects: [
        // plošinky nad propastí
        { id: 'p1', x: 8, y: 10, w: 3, h: 1 },
        { id: 'p2', x: 14, y: 9, w: 3, h: 1 },
        { id: 'p3', x: 20, y: 10, w: 3, h: 1 },
        { id: 'p4', x: 26, y: 8, w: 3, h: 1 },
        { id: 'p5', x: 32, y: 10, w: 3, h: 1 },
        // nový podraz: okraj cílové plošiny se po dopadu utrhne
        { id: 'okraj', x: 38, y: 11, w: 2, h: 4 }
      ],
      triggers: [
        { id: 'odjela1', when: { stand: 'p1', frames: 60 }, actions: [{ do: 'move', id: 'p1', by: [0, 6], speed: 2.5, sfx: 'trap' }] },
        { id: 'odjela2', when: { stand: 'p2', frames: 60 }, actions: [{ do: 'move', id: 'p2', by: [0, 6], speed: 2.5, sfx: 'trap' }] },
        { id: 'odjela3', when: { stand: 'p3', frames: 60 }, actions: [{ do: 'move', id: 'p3', by: [0, 6], speed: 2.5, sfx: 'trap' }] },
        // čtvrtá plošinka je hodná a nikam nejede
        { id: 'odjela5', when: { stand: 'p5', frames: 60 }, actions: [{ do: 'move', id: 'p5', by: [0, 6], speed: 2.5, sfx: 'trap' }] },
        // když plošinka odjela a Franta zůstal před ní, vyhrát se nedá -> hned znovu
        { when: { after: 'odjela1', ground: true, x: [0, 7.6] }, silent: true, actions: [{ do: 'lose' }] },
        { when: { after: 'odjela2', ground: true, x: [0, 13.6] }, silent: true, actions: [{ do: 'lose' }] },
        { when: { after: 'odjela3', ground: true, x: [0, 19.6] }, silent: true, actions: [{ do: 'lose' }] },
        { when: { after: 'odjela5', ground: true, x: [0, 31.6] }, silent: true, actions: [{ do: 'lose' }] },
        { when: { stand: 'okraj', frames: 12 }, actions: [{ do: 'move', id: 'okraj', by: [0, 8], speed: 4, sfx: 'fart' }] }
      ],
      solution: '4. 18R 7RJ 5R 6RJ 12R 7RJ 35R 6L 6R 6L 6R 6L 6R 12RJ 42R 7RJ 53R 1LJ 5L 6R 6L 12. 6R 12RJ 42R 3RJ 3R 6RJ 54R 3RJ 15R 6. 12R 6RJ 12R 6RJ 12R'
    },
    {
      id: '3-2', world: 3, name: 'Ostrá hrana',
      map: [
        '............................................',
        '............................................',
        '............................................',
        '............................................',
        '............................................',
        '............................................',
        '............................................',
        '............................................',
        '............................................',
        '............................................',
        '........................................D...',
        '.S............................##############',
        '######........................##############',
        '######........................##############',
        '######........................##############'
      ],
      objects: [
        { id: 'p1', x: 8, y: 11, w: 3, h: 1 },
        { id: 'p2', x: 14, y: 10, w: 3, h: 1 },
        { id: 'p3', x: 20, y: 9, w: 2, h: 1 },
        { id: 'p4', x: 25, y: 10, w: 3, h: 1 },
        // bodce na kraji poslední plošiny (zatím schované v zemi)
        { id: 'hrana', type: 'spikes', x: 30, y: 11, w: 1, h: 1 }
      ],
      triggers: [
        // nový podraz: druhá plošinka po chvilce stání spadne
        { id: 'p2pryc', when: { stand: 'p2', frames: 30 }, actions: [{ do: 'move', id: 'p2', by: [0, 6], speed: 3, sfx: 'trap' }] },
        { when: { after: 'p2pryc', ground: true, x: [0, 13.6] }, silent: true, actions: [{ do: 'lose' }] },
        { when: { x: [26, 29.6], ground: false }, actions: [{ do: 'move', id: 'hrana', by: [0, -1], speed: 4, sfx: 'trap' }] }
      ],
      solution: '4. 18R 7RJ 5R 6RJ 12R 7RJ 11R 9RJ 15R 15RJ 3R 6RJ 48R 12RJ 12R 3RJ 9R 12RJ 6R 6RJ 12R 1RJ 5R 6RJ 24R 7RJ 11R 6RJ 6R 1RJ 5R 7RJ 17R 1RJ 11R 3RJ 9R 6RJ 18R 1RJ 11R'
    },
    {
      id: '3-3', world: 3, name: 'Rozpůlená',
      map: [
        '................................................',
        '................................................',
        '................................................',
        '................................................',
        '................................................',
        '................................................',
        '................................................',
        '................................................',
        '................................................',
        '................................................',
        '............................................D...',
        '..S.....................................########',
        '#######.................................########',
        '#######.................................########',
        '#######.................................########'
      ],
      objects: [
        { id: 'a1', x: 9, y: 11, w: 3, h: 1 },
        { id: 'b1', x: 12, y: 11, w: 3, h: 1 },
        { id: 'a2', x: 18, y: 10, w: 3, h: 1 },
        { id: 'b2', x: 21, y: 10, w: 3, h: 1 },
        // třetí vypadá stejně, ale drží
        { id: 'c', x: 27, y: 10, w: 6, h: 1 },
        // nový podraz: neviditelný blok nad skokem z dlouhé plošiny
        { id: 'hlava', x: 32, y: 7, w: 3, h: 1, ghost: true },
        { id: 'a4', x: 35, y: 11, w: 2, h: 1 },
        { id: 'b4', x: 37, y: 11, w: 2, h: 1 }
      ],
      triggers: [
        { id: 'pul1', when: { x: [11.2, 12.8], ground: true }, actions: [{ do: 'move', id: 'a1', by: [-2, 0], speed: 4, sfx: 'trap' }, { do: 'move', id: 'b1', by: [2, 0], speed: 4 }] },
        { id: 'pul2', when: { x: [20.2, 21.8], ground: true }, actions: [{ do: 'move', id: 'a2', by: [-2, 0], speed: 4, sfx: 'trap' }, { do: 'move', id: 'b2', by: [2, 0], speed: 4 }] },
        { id: 'pul4', when: { x: [36.2, 37.8], ground: true }, actions: [{ do: 'move', id: 'a4', by: [-2, 0], speed: 4, sfx: 'trap' }, { do: 'move', id: 'b4', by: [2, 0], speed: 4 }] },
        // když je mezera po rozpůlení moc velká a Franta je před ní -> hned znovu
        { when: { after: 'pul1', ground: true, x: [0, 11] }, silent: true, actions: [{ do: 'lose' }] },
        { when: { after: 'pul2', ground: true, x: [0, 20] }, silent: true, actions: [{ do: 'lose' }] },
        { when: { after: 'pul4', ground: true, x: [0, 36] }, silent: true, actions: [{ do: 'lose' }] }
      ],
      solution: '4. 18R 9RJ 9R 6RJ 6R 9RJ 15R 12RJ 6R 6RJ 6R 6. 6R 1RJ 17R 3RJ 27R 1RJ 23R 1RJ 11R 1RJ 77R 3RJ 15R 7RJ 23R 1RJ 11R 3RJ 15R 1RJ 11R'
    },
    {
      id: '3-4', world: 3, name: 'Máš 1 novou zprávu',
      map: [
        '..........#...#...#.........................',
        '..........#...#...#.........................',
        '..........#...#...#.........................',
        '..........#...#...#.........................',
        '..........#...#...#.........................',
        '..........v...v...v.........................',
        '............................................',
        '............................................',
        '............................................',
        '........................................D...',
        '.............................###############',
        '.S...........................###############',
        '######.......................###############',
        '######.......................###############',
        '######.......................###############'
      ],
      objects: [
        { id: 'vytah', x: 6, y: 9, w: 3, h: 1 },
        // nový podraz: ostrůvek se po dopadu potopí
        { id: 'ostruvek', x: 23, y: 10, w: 3, h: 1 }
      ],
      triggers: [
        { id: 'jede', when: { stand: 'vytah', frames: 10 }, silent: true, actions: [{ do: 'move', id: 'vytah', to: [30, 9], speed: 1 }] },
        { id: 'otoc', when: { x: [19.5, 21], stand: 'vytah' }, actions: [{ do: 'popup', text: 'Máš 1 novou zprávu', frames: 150 }, { do: 'path', id: 'vytah', points: [[14, 9], [10, 17]], speed: 1.2 }] },
        // plošinka je pryč a Franta zůstal na startu -> hned znovu
        { when: { after: 'otoc', ground: true, x: [0, 6.5] }, silent: true, actions: [{ do: 'lose' }] },
        { when: { stand: 'ostruvek', frames: 45 }, actions: [{ do: 'move', id: 'ostruvek', by: [0, 7], speed: 1.5, sfx: 'trap' }] }
      ],
      solution: '4. 7RJ 17R 18RJ 36R 1LJ 5L 6. 3RJ 3R 6. 1RJ 5R 6RJ 6LJ 6RJ 6L 6R 1LJ 5L 6. 3RJ 3R 6. 1J 5. 6R 6L 6R 6L 6R 6L 6R 1LJ 5L 12R 6RJ 24R 1RJ 11R 3RJ 9R 15RJ 3R 6RJ 18R 1RJ 11R 3RJ 9R 6RJ 18R 1RJ 11R 3RJ 9R 6RJ 18R 1RJ 11R'
    },
    {
      id: '3-5', world: 3, name: 'Co není vidět',
      map: [
        '..................................................',
        '..................................................',
        '..................................................',
        '..................................................',
        '..................................................',
        '..................................................',
        '..................................................',
        '..................................................',
        '..................................................',
        '..................................................',
        '..................................................',
        '.S............................................D...',
        '#########..######..####..####.........############',
        '#########..######..####..####.........############',
        '#########..######..####..####.........############'
      ],
      objects: [
        // neviditelné kvádry nad dírami (ukážou se, až do nich narazíš)
        { id: 'n1', x: 9, y: 9, w: 2, h: 1, ghost: true },
        { id: 'n2', x: 17, y: 9, w: 2, h: 1, ghost: true },
        { id: 'n3', x: 23, y: 9, w: 2, h: 1, ghost: true },
        // nový podraz: přes třetí díru vede podlaha, která zmizí, jakmile na ni šlápneš
        { id: 'falesna', x: 23, y: 12, w: 2, h: 1 },
        // neviditelná plošinka uprostřed velké díry – ta zachrání
        { id: 'zachrana', x: 32, y: 11, w: 3, h: 1, ghost: true },
        // nápověda: na neviditelné plošince stojí ptáček (uletí, když se Franta přiblíží)
        { id: 'ptacek', type: 'deco', shape: 'bird', x: 33, y: 10, w: 1, h: 1 }
      ],
      triggers: [
        { when: { stand: 'falesna', frames: 1 }, actions: [{ do: 'hide', id: 'falesna', sfx: 'fart' }] }
      ],
      solution: '4. 12R 1RJ 17R 1RJ 11R 3RJ 9R 6RJ 6R 6RJ 6R 3RJ 15R 1RJ 11R 3RJ 9R 6RJ 6R 6RJ 6R 1RJ 17R 6RJ 6R 1RJ 17R 1RJ 11R 3RJ 9R 7RJ 5R 6RJ 6R 1RJ 11R 3RJ 9R 1RJ 11R 12RJ 54R 3RJ 15R 9RJ 3R 6RJ 12R 1RJ 17R 1RJ 17R 1RJ 11R 3RJ 9R'
    },

    /* ================= SVĚT 4 – PILY A BODCE ================= */
    {
      id: '4-1', world: 4, name: 'Kruh pil',
      map: [
        '..............##################################',
        '..............##################################',
        '..............##################################',
        '..............##################################',
        '................................................',
        '................................................',
        '.S..............................................',
        '########........................................',
        '########........................................',
        '##########......................................',
        '##########......................................',
        '############.................................D..',
        '################################################',
        '################################################',
        '################################################'
      ],
      objects: [
        // první kruh: 4 pily kolem jednoho středu
        { type: 'saw', r: 10, orbit: { cx: 24, cy: 8.5, rad: 2.6, sp: 0.03, ph: 0 } },
        { type: 'saw', r: 10, orbit: { cx: 24, cy: 8.5, rad: 2.6, sp: 0.03, ph: 1.5707963267948966 } },
        { type: 'saw', r: 10, orbit: { cx: 24, cy: 8.5, rad: 2.6, sp: 0.03, ph: 3.141592653589793 } },
        { type: 'saw', r: 10, orbit: { cx: 24, cy: 8.5, rad: 2.6, sp: 0.03, ph: 4.71238898038469 } },
        // druhý kruh se točí obráceně
        { type: 'saw', r: 10, orbit: { cx: 36, cy: 8.5, rad: 2.6, sp: -0.035, ph: 0 } },
        { type: 'saw', r: 10, orbit: { cx: 36, cy: 8.5, rad: 2.6, sp: -0.035, ph: 2.094 } },
        { type: 'saw', r: 10, orbit: { cx: 36, cy: 8.5, rad: 2.6, sp: -0.035, ph: 4.189 } },
        // nový podraz: před dveřmi vyjede ze země pila
        { id: 'zeme', type: 'saw', r: 10, x: 42.5, y: 13.6 }
      ],
      triggers: [
        { when: { x: [39.6, 41] }, actions: [{ do: 'move', id: 'zeme', to: [42.5, 11.6], speed: 2, sfx: 'trap' }] }
      ],
      solution: '4. 12R 7RJ 17R 9RJ 3R 6RJ 6R 7RJ 5R 6RJ 12R 7RJ 5R 6RJ 6R 3RJ 15R 1RJ 11R 3RJ 9R 9RJ 3R 6RJ 12R 1RJ 11R 12RJ 18R 6J 7RJ 17R 9RJ 3R 6RJ 6R 15RJ 3R 12RJ 12R 1RJ 17R 1RJ 11R 3RJ 9R 6RJ 6R 6RJ 6R 1RJ 11R 9RJ 3R 6RJ 12R 1RJ 11R'
    },
    {
      id: '4-2', world: 4, name: 'Kam dopadneš',
      map: [
        '............................................',
        '............................................',
        '............................................',
        '............................................',
        '............................................',
        '............................................',
        '............................................',
        '............................................',
        '............................................',
        '............................................',
        '..............#.............................',
        '..S...........#.........................D...',
        '########......#.....................########',
        '########......#.....................########',
        '########......#.....................########'
      ],
      objects: [
        // podlaha z dílků nad propastí
        { id: 'd8', x: 8, y: 12, w: 2, h: 3 },
        { id: 'd10', x: 10, y: 12, w: 2, h: 3 },
        { id: 'd12', x: 12, y: 12, w: 2, h: 3 },
        { id: 'd15', x: 15, y: 12, w: 1, h: 3 },
        { id: 'd16', x: 16, y: 12, w: 2, h: 3 },
        { id: 'd18', x: 18, y: 12, w: 2, h: 3 },
        { id: 'd20', x: 20, y: 12, w: 2, h: 3 },
        { id: 'd22', x: 22, y: 12, w: 2, h: 3 },
        { id: 'd24', x: 24, y: 12, w: 2, h: 3 },
        { id: 'd26', x: 26, y: 12, w: 2, h: 3 },
        { id: 'd28', x: 28, y: 12, w: 2, h: 3 },
        { id: 'd30', x: 30, y: 12, w: 2, h: 3 },
        { id: 'd32', x: 32, y: 12, w: 2, h: 3 },
        { id: 'd34', x: 34, y: 12, w: 2, h: 3 },
        // nový podraz: na cílové plošině vyjedou bodce
        { id: 'bodce', type: 'spikes', x: 38, y: 12, w: 1, h: 1 }
      ],
      triggers: [
        { when: { x: [35.6, 37] }, actions: [{ do: 'move', id: 'bodce', by: [0, -1], speed: 3, sfx: 'trap' }] },
        // kde poprvé dopadneš na dílek, tam se propadne (dopad na sloup z mapy je bezpečný)
        { when: { land: true }, actions: [{ do: 'drop', speed: 2.2, sfx: 'fart' }, { do: 'shake', n: 6 }] }
      ],
      solution: '4. 6R 1RJ 11R 3RJ 9R 9RJ 21R 1RJ 11R 3RJ 15R 1RJ 11R 13RJ 5R 6RJ 12R 1RJ 17R 1RJ 11R 1RJ 11R 1RJ 11R 3RJ 9R 6RJ 6R 6RJ 6R 1RJ 11R 3RJ 9R 6RJ 6R 6RJ 6R 1RJ 11R 3RJ 9R 6RJ 6R 6RJ 6R 1RJ 11R 3RJ 9R 7RJ 11R 6RJ 6R'
    },
    {
      id: '4-3', world: 4, name: 'Bodce o schod dál',
      map: [
        '....................................',
        '....................................',
        '....................................',
        '....................................',
        '................................D...',
        '.......................#############',
        '....................################',
        '.................###################',
        '..............######################',
        '...........#########################',
        '........############################',
        '.S...###############################',
        '####################################',
        '####################################',
        '####################################'
      ],
      objects: [
        { id: 'b1', type: 'spikes', x: 11, y: 8, w: 3, h: 1 },
        { id: 'b2', type: 'spikes', x: 17, y: 6, w: 3, h: 1 },
        // nový podraz: z nebe spadne kvádr na cestu ke dveřím
        { id: 'shora', x: 28, y: -3, w: 1, h: 2, cause: 'block' }
      ],
      triggers: [
        { when: { x: [8.6, 11], ground: false }, actions: [{ do: 'move', id: 'b1', by: [3, -1], speed: 5, sfx: 'trap' }] },
        { when: { x: [14.6, 17], ground: false }, actions: [{ do: 'move', id: 'b2', by: [3, -1], speed: 5, sfx: 'trap' }] },
        { when: { x: [25.4, 26.8] }, actions: [{ do: 'move', id: 'shora', by: [0, 6], speed: 5, sfx: 'trap' }, { do: 'shake', n: 6 }] }
      ],
      solution: '4. 7RJ 17R 7RJ 11R 12RJ 18R 18RJ 18R 7RJ 5R 6. 24RJ 12R 15RJ 9R 6. 15RJ 15R 9RJ 15R 15RJ 3R 6RJ 12R 1RJ 5R 6RJ 6R 7RJ 5R 6RJ 6R'
    },
    {
      id: '4-4', world: 4, name: 'Dlouhá cesta',
      map: [
        '....................................................................................',
        '....................................................................................',
        '....................................................................................',
        '....................................................................................',
        '....................................................................................',
        '....................................................................................',
        '....................................................................................',
        '....................................................................................',
        '....................................................................................',
        '............................................................................########',
        '..............................................................##............########',
        '.S....................................##................D...####............########',
        '##############..########...#####################....####################..##########',
        '##############..########...#####################....####################..##########',
        '##############..########...#####################....####################..##########'
      ],
      objects: [
        // pila nad první dírou jezdí nahoru a dolů
        { id: 'pila1', type: 'saw', r: 11, x: 14.5, y: 6 },
        // pila nad širokou dírou krouží
        { type: 'saw', r: 10, orbit: { cx: 25, cy: 9, rad: 2, sp: 0.045 } },
        // pila jezdí po zemi tam a zpátky
        { id: 'pila2', type: 'saw', r: 11, x: 30, y: 11.5 },
        { id: 'pila3', type: 'saw', r: 11, x: 49.5, y: 6 },
        { type: 'flag', x: 41, y: 11 },
        // nový podraz: propadlo na cestě za utíkajícími dveřmi
        { id: 'propadlo', x: 72, y: 12, w: 2, h: 3 }
      ],
      triggers: [
        { when: { time: 1 }, silent: true, actions: [{ do: 'path', id: 'pila1', points: [[14.5, 11], [14.5, 6]], speed: 1.4, loop: true }, { do: 'path', id: 'pila2', points: [[36, 11.5], [30, 11.5]], speed: 1.2, loop: true }, { do: 'path', id: 'pila3', points: [[49.5, 10], [49.5, 6]], speed: 1.1, loop: true }] },
        { when: { x: [50.8, 52.2] }, actions: [{ do: 'party' }] },
        { id: 'utek1', when: { x: [53, 55] }, actions: [{ do: 'move', id: 'door', to: [67, 11], speed: 3.5, sfx: 'door' }] },
        { when: { x: [70.4, 71.8] }, actions: [{ do: 'move', id: 'propadlo', by: [0, 8], speed: 6, sfx: 'fart' }] },
        { when: { x: [64.5, 66], after: 'utek1' }, actions: [{ do: 'path', id: 'door', points: [[70, 6], [80, 8]], speed: 4, sfx: 'door' }] }
      ],
      solution: '4. 18R 1RJ 11R 3RJ 9R 6RJ 6R 6RJ 6R 1RJ 11R 3RJ 9R 6RJ 6R 6RJ 6R 1RJ 17R 3RJ 15R 1RJ 5R 7RJ 17R 1RJ 11R 3RJ 9R 6RJ 6R 6RJ 6R 6RJ 18R 3RJ 15R 1RJ 11R 12RJ 6R 6RJ 6R 6RJ 6R 6RJ 6R 1RJ 11R 12RJ 6R 6RJ 6R 3RJ 15R 6RJ 6R 6RJ 6R 1RJ 11R 3RJ 9R 6RJ 6R 6RJ 12R 9RJ 21R 1RJ 5R 6. 3RJ 3R 6RJ 6R 1RJ 11R 3RJ 9R 6RJ 18R 7RJ 11R 9RJ 9R 6RJ 6. 6R 18RJ 24R 18RJ 18R 7RJ 11R 18RJ 12R 1RJ 11R 3RJ 15R 1RJ 11R'
    },
    {
      id: '4-5', world: 4, name: 'Honička',
      map: [
        '................................................................................',
        '................................................................................',
        '................................................................................',
        '................................................................................',
        '................................................................................',
        '................................................................................',
        '................................................................................',
        '................................................................................',
        '................................................................................',
        '................................................................................',
        '................................................................................',
        '..S........................................................................D....',
        '##############..####################..######################..##################',
        '##############..####################..######################..##################',
        '##############..####################..######################..##################'
      ],
      objects: [
        // obří pila, která jede za Frantou
        { id: 'honic', type: 'saw', r: 22, x: -3, y: 10.6, chase: 1.1, active: false, spin: 0.35 },
        // propadlo jako ve světě 1
        { id: 'propadlo', x: 14, y: 12, w: 2, h: 3 },
        // kvádr z podlahy jako ve světě 2
        { id: 'kvadr', x: 24, y: 12 },
        // palma a bodce
        { id: 'palma', type: 'deco', shape: 'palm', x: 44, y: 8, w: 2, h: 4 },
        { id: 'bodce', type: 'spikes', x: 44, y: 12, w: 2, h: 1 },
        // plošinka, která odjede
        { id: 'most', x: 60, y: 11, w: 2, h: 1 },
        // nový podraz: neviditelný blok nad druhou dírou
        { id: 'hlava', x: 35, y: 8, w: 4, h: 1, ghost: true },
        { type: 'flag', x: 39, y: 11 }
      ],
      triggers: [
        { id: 'start', when: { x: [4, 6] }, actions: [{ do: 'on', id: 'honic', sfx: 'rumble' }, { do: 'shake', n: 10 }] },
        { when: { x: [12.6, 14] }, actions: [{ do: 'move', id: 'propadlo', by: [0, 8], speed: 6, sfx: 'fart' }] },
        { when: { x: [21.5, 23] }, actions: [{ do: 'move', id: 'kvadr', by: [0, -1], speed: 3, sfx: 'trap' }] },
        { when: { x: [42.2, 43.8] }, actions: [{ do: 'move', id: 'palma', by: [0, 5], speed: 3 }, { do: 'move', id: 'bodce', by: [0, -1], speed: 3, sfx: 'trap' }] },
        { when: { stand: 'most', frames: 20 }, actions: [{ do: 'move', id: 'most', by: [0, 6], speed: 3, sfx: 'trap' }] },
        { when: { x: [67.5, 69] }, actions: [{ do: 'party' }] },
        { when: { x: [70, 72] }, actions: [{ do: 'move', id: 'door', to: [78, 11], speed: 3, sfx: 'door' }] }
      ],
      solution: '4. 18R 1RJ 11R 3RJ 15R 1RJ 11R 3RJ 9R 6RJ 6R 6RJ 6R 1RJ 11R 7RJ 5R 6RJ 6R 3RJ 9R 6RJ 18R 1RJ 11R 3RJ 9R 9RJ 9R 1RJ 11R 1RJ 11R 6RJ 6R 1RJ 11R 3RJ 9R 6RJ 6R 6RJ 6R 1RJ 11R 3RJ 15R 1RJ 11R 12RJ 6R 6RJ 6R 1RJ 11R 3RJ 9R 6RJ 6R 6RJ 6R 12RJ 18R 6RJ 12R 3RJ 15R 1RJ 11R 3RJ 9R 6RJ 18R 1RJ 17R 1RJ 11R 6RJ 6R 18RJ 18R 1RJ 17R 1RJ 11R 3RJ 9R 6RJ 6R 6RJ 6R 1RJ 11R 3RJ 9R 6RJ 6R 6RJ 6R 1RJ 11R 3RJ 15R 1RJ 11R'
    },

    /* ================= SVĚT 5 – HRA, KTERÁ TĚ NEMÁ RÁDA ================= */
    {
      id: '5-1', world: 5, name: 'Něco je jinak',
      flags: { rev: true },
      // po první smrti se na tlačítkách prohodí šipky (hra to přizná obrazem)
      map: [
        '..............................................',
        '..............................................',
        '..............................................',
        '..............................................',
        '..............................................',
        '..............................................',
        '..............................................',
        '..............................................',
        '..............................................',
        '..............................................',
        '.....................................##.......',
        '.S......#..........##....^^..........##...D...',
        '#############..################...######..####',
        '#############..################...######..####',
        '#############..################...######..####'
      ],
      objects: [
        // nový podraz: podlaha před dveřmi se propadne
        { id: 'propadlo', x: 40, y: 12, w: 2, h: 3 }
      ],
      triggers: [
        { when: { x: [38.6, 39.6] }, actions: [{ do: 'move', id: 'propadlo', by: [0, 8], speed: 6, sfx: 'fart' }] }
      ],
      solution: '4. 24L 1LJ 17L 7LJ 11L 1LJ 11L 6LJ 24L 1LJ 11L 12LJ 18L 6LJ 12L 6LJ 6L 1LJ 11L 1LJ 5L 1LJ 17L 6LJ 12L 13LJ 17L 7LJ 11L 6LJ 12L 13LJ 17L 1LJ 17L 7LJ 17L 1LJ 5L 6LJ 6L 7LJ 17L'
    },
    {
      id: '5-2', world: 5, name: 'Nahoru nohama',
      map: [
        '##############################..########..##########',
        '##############################..########..##########',
        '##############################..########..##########',
        '...................................v........v.......',
        '....................................................',
        '....................................................',
        '....................................................',
        '....................................................',
        '....................................................',
        '....................................................',
        '....................................................',
        '.S......#.....^^......D.............................',
        '##########################..........................',
        '##########################..........................',
        '##########################..........................'
      ],
      objects: [
        // nový podraz: neviditelný blok pod stropem (po otočení hlavou dolů)
        { id: 'hlava', x: 36, y: 6, w: 3, h: 1, ghost: true }
      ],
      triggers: [
        // dveře nejdřív stojí kousek za startem, pak „spadnou“ ke stropu na konec levelu
        { id: 'flip', when: { x: [18, 19.5] }, actions: [{ do: 'flag', name: 'grav', value: -1, sfx: 'rumble' }, { do: 'path', id: 'door', points: [[22, 3.375], [48, 3.375]], speed: 4 }, { do: 'set', id: 'door', prop: 'flip', value: true }, { do: 'shake', n: 16 }] }
      ],
      solution: '4. 18R 1RJ 11R 3RJ 9R 9RJ 9R 1RJ 11R 9RJ 9R 6RJ 6R 3RJ 9R 15RJ 3R 6RJ 12R 9RJ 3R 6RJ 126R 1RJ 11R 7RJ 5R 6RJ 6R 7RJ 17R 1RJ 5R 9RJ 15R 7RJ 17R 1RJ 5R 9RJ 45R'
    },
    {
      id: '5-3', world: 5, name: 'Troje dveře',
      door: { look: 'ugly' },
      map: [
        '............................................',
        '............................................',
        '............................................',
        '............................................',
        '............................................',
        '............................................',
        '............................................',
        '............................................',
        '............................................',
        '............................................',
        '................#####.......................',
        '.S..............#####...........^^......D...',
        '##########################..################',
        '##########################..################',
        '##########################..################'
      ],
      objects: [
        // krásné zlaté dveře – zabijí
        { type: 'door', x: 10, y: 11, fake: true, look: 'fancy' },
        // normální dveře na podstavci – taky zabijí
        { type: 'door', x: 18, y: 9, fake: true },
        // nový podraz: bodce těsně před ošklivými dveřmi
        { id: 'bodce', type: 'spikes', x: 38, y: 12, w: 1, h: 1 }
      ],
      triggers: [
        { when: { x: [35.6, 37] }, actions: [{ do: 'move', id: 'bodce', by: [0, -1], speed: 3, sfx: 'trap' }] }
      ],
      solution: '4. 6R 1RJ 11R 3RJ 9R 6RJ 6R 6RJ 6R 1RJ 11R 3RJ 9R 9RJ 15R 6RJ 18R 9RJ 9R 1RJ 11R 7RJ 47R 15RJ 9R 6RJ 12R 6RJ 18R 1RJ 5R 6RJ 12R 18RJ 12R 6RJ 6R 1RJ 11R 7RJ 5R 6RJ 6R 3RJ 9R'
    },
    {
      id: '5-4', world: 5, name: 'Konec?',
      map: [
        '....................................................',
        '....................................................',
        '....................................................',
        '....................................................',
        '....................................................',
        '....................................................',
        '....................................................',
        '....................................................',
        '....................................................',
        '....................................................',
        '....................................................',
        '.S.............................................D....',
        '######################################..############',
        '######################################..############',
        '######################################..############'
      ],
      objects: [
        // písmena K O N E C visí na obloze (každý dílek = půl dlaždice)
        { id: 'k0_00', x: 17, y: 2, w: 0.5, h: 0.5, cause: 'block' },
        { id: 'k0_02', x: 18, y: 2, w: 0.5, h: 0.5, cause: 'block' },
        { id: 'k0_10', x: 17, y: 2.5, w: 0.5, h: 0.5, cause: 'block' },
        { id: 'k0_12', x: 18, y: 2.5, w: 0.5, h: 0.5, cause: 'block' },
        { id: 'k0_20', x: 17, y: 3, w: 1, h: 0.5, cause: 'block' },
        { id: 'k0_30', x: 17, y: 3.5, w: 0.5, h: 0.5, cause: 'block' },
        { id: 'k0_32', x: 18, y: 3.5, w: 0.5, h: 0.5, cause: 'block' },
        { id: 'k0_40', x: 17, y: 4, w: 0.5, h: 0.5, cause: 'block' },
        { id: 'k0_42', x: 18, y: 4, w: 0.5, h: 0.5, cause: 'block' },
        { id: 'o1_00', x: 21, y: 2, w: 1.5, h: 0.5, cause: 'block' },
        { id: 'o1_10', x: 21, y: 2.5, w: 0.5, h: 0.5, cause: 'block' },
        { id: 'o1_12', x: 22, y: 2.5, w: 0.5, h: 0.5, cause: 'block' },
        { id: 'o1_20', x: 21, y: 3, w: 0.5, h: 0.5, cause: 'block' },
        { id: 'o1_22', x: 22, y: 3, w: 0.5, h: 0.5, cause: 'block' },
        { id: 'o1_30', x: 21, y: 3.5, w: 0.5, h: 0.5, cause: 'block' },
        { id: 'o1_32', x: 22, y: 3.5, w: 0.5, h: 0.5, cause: 'block' },
        { id: 'o1_40', x: 21, y: 4, w: 1.5, h: 0.5, cause: 'block' },
        { id: 'n2_00', x: 25, y: 2, w: 1, h: 0.5, cause: 'block' },
        { id: 'n2_10', x: 25, y: 2.5, w: 0.5, h: 0.5, cause: 'block' },
        { id: 'n2_12', x: 26, y: 2.5, w: 0.5, h: 0.5, cause: 'block' },
        { id: 'n2_20', x: 25, y: 3, w: 0.5, h: 0.5, cause: 'block' },
        { id: 'n2_22', x: 26, y: 3, w: 0.5, h: 0.5, cause: 'block' },
        { id: 'n2_30', x: 25, y: 3.5, w: 0.5, h: 0.5, cause: 'block' },
        { id: 'n2_32', x: 26, y: 3.5, w: 0.5, h: 0.5, cause: 'block' },
        { id: 'n2_40', x: 25, y: 4, w: 0.5, h: 0.5, cause: 'block' },
        { id: 'n2_42', x: 26, y: 4, w: 0.5, h: 0.5, cause: 'block' },
        { id: 'e3_00', x: 29, y: 2, w: 1.5, h: 0.5, cause: 'block' },
        { id: 'e3_10', x: 29, y: 2.5, w: 0.5, h: 0.5, cause: 'block' },
        { id: 'e3_20', x: 29, y: 3, w: 1, h: 0.5, cause: 'block' },
        { id: 'e3_30', x: 29, y: 3.5, w: 0.5, h: 0.5, cause: 'block' },
        { id: 'e3_40', x: 29, y: 4, w: 1.5, h: 0.5, cause: 'block' },
        { id: 'c4_00', x: 33, y: 2, w: 1.5, h: 0.5, cause: 'block' },
        { id: 'c4_10', x: 33, y: 2.5, w: 0.5, h: 0.5, cause: 'block' },
        { id: 'c4_20', x: 33, y: 3, w: 0.5, h: 0.5, cause: 'block' },
        { id: 'c4_30', x: 33, y: 3.5, w: 0.5, h: 0.5, cause: 'block' },
        { id: 'c4_40', x: 33, y: 4, w: 1.5, h: 0.5, cause: 'block' }
      ],
      triggers: [
        { id: 'konec', when: { x: [9, 11] }, actions: [{ do: 'say', text: 'GRATULUJU, DOHRÁL JSI!', frames: 110 }, { do: 'party' }] },
        { when: { after: 'konec' }, delay: 100, silent: true, actions: [{ do: 'move', id: 'k0_00', by: [0, 7.5], speed: 6, sfx: 'rumble' }, { do: 'move', id: 'k0_02', by: [0, 7.5], speed: 6 }, { do: 'move', id: 'k0_10', by: [0, 7.5], speed: 6 }, { do: 'move', id: 'k0_12', by: [0, 7.5], speed: 6 }, { do: 'move', id: 'k0_20', by: [0, 7.5], speed: 6 }, { do: 'move', id: 'k0_30', by: [0, 7.5], speed: 6 }, { do: 'move', id: 'k0_32', by: [0, 7.5], speed: 6 }, { do: 'move', id: 'k0_40', by: [0, 7.5], speed: 6 }, { do: 'move', id: 'k0_42', by: [0, 7.5], speed: 6 }, { do: 'shake', n: 8 }] },
        { when: { after: 'konec' }, delay: 118, silent: true, actions: [{ do: 'move', id: 'o1_00', by: [0, 7.5], speed: 6, sfx: 'rumble' }, { do: 'move', id: 'o1_10', by: [0, 7.5], speed: 6 }, { do: 'move', id: 'o1_12', by: [0, 7.5], speed: 6 }, { do: 'move', id: 'o1_20', by: [0, 7.5], speed: 6 }, { do: 'move', id: 'o1_22', by: [0, 7.5], speed: 6 }, { do: 'move', id: 'o1_30', by: [0, 7.5], speed: 6 }, { do: 'move', id: 'o1_32', by: [0, 7.5], speed: 6 }, { do: 'move', id: 'o1_40', by: [0, 7.5], speed: 6 }, { do: 'shake', n: 8 }] },
        { when: { after: 'konec' }, delay: 136, silent: true, actions: [{ do: 'move', id: 'n2_00', by: [0, 7.5], speed: 6, sfx: 'rumble' }, { do: 'move', id: 'n2_10', by: [0, 7.5], speed: 6 }, { do: 'move', id: 'n2_12', by: [0, 7.5], speed: 6 }, { do: 'move', id: 'n2_20', by: [0, 7.5], speed: 6 }, { do: 'move', id: 'n2_22', by: [0, 7.5], speed: 6 }, { do: 'move', id: 'n2_30', by: [0, 7.5], speed: 6 }, { do: 'move', id: 'n2_32', by: [0, 7.5], speed: 6 }, { do: 'move', id: 'n2_40', by: [0, 7.5], speed: 6 }, { do: 'move', id: 'n2_42', by: [0, 7.5], speed: 6 }, { do: 'shake', n: 8 }] },
        { when: { x: [24.5, 26] }, actions: [{ do: 'move', id: 'e3_00', by: [0, 7.5], speed: 6, sfx: 'rumble' }, { do: 'move', id: 'e3_10', by: [0, 7.5], speed: 6 }, { do: 'move', id: 'e3_20', by: [0, 7.5], speed: 6 }, { do: 'move', id: 'e3_30', by: [0, 7.5], speed: 6 }, { do: 'move', id: 'e3_40', by: [0, 7.5], speed: 6 }, { do: 'shake', n: 8 }] },
        { when: { x: [29.5, 31] }, actions: [{ do: 'move', id: 'c4_00', by: [0, 7.5], speed: 6, sfx: 'rumble' }, { do: 'move', id: 'c4_10', by: [0, 7.5], speed: 6 }, { do: 'move', id: 'c4_20', by: [0, 7.5], speed: 6 }, { do: 'move', id: 'c4_30', by: [0, 7.5], speed: 6 }, { do: 'move', id: 'c4_40', by: [0, 7.5], speed: 6 }, { do: 'shake', n: 8 }] },
        // nový podraz: dveře na konci kousek utečou
        { when: { x: [43.5, 45] }, actions: [{ do: 'move', id: 'door', to: [50, 11], speed: 3, sfx: 'door' }] }
      ],
      solution: '4. 6R 1RJ 11R 3RJ 9R 7RJ 11R 7RJ 11R 7RJ 11R 9RJ 15R 15RJ 21R 6L 1RJ 11R 9RJ 15R 1LJ 5L 6R 6RJ 6J 3RJ 9R 1RJ 11R 7RJ 17R 1RJ 11R 13RJ 17R 18RJ 18R 1RJ 11R 6RJ 24R 15RJ 21R 3RJ 9R 7RJ 11R 9RJ 15R 15RJ 26R'
    },
    {
      id: '5-5', world: 5, name: 'Finále',
      map: [
        '........................................................................................................',
        '........................................................................................................',
        '........................................................................................................',
        '........................................................................................................',
        '........................................................................................................',
        '........................................................................................................',
        '........................................................................................................',
        '........................................................................................................',
        '........................................................................................................',
        '........................................................................................................',
        '........................................................................................................',
        '.S..........D......................................########..................................^..........',
        '################..##############...................#############################..##############..######',
        '################..##############...................#############################..##############..######',
        '################..##############...................#############################..##############..######'
      ],
      objects: [
        { id: 'propadlo', x: 16, y: 12, w: 2, h: 3 },
        { id: 'p1', x: 34, y: 10, w: 3, h: 1 },
        { id: 'p2', x: 40, y: 9, w: 3, h: 1 },
        { id: 'p3', x: 46, y: 10, w: 3, h: 1 },
        { type: 'flag', x: 55, y: 10 },
        // kruh pil (svět 4)
        { type: 'saw', r: 10, orbit: { cx: 67, cy: 8.5, rad: 2.6, sp: 0.032, ph: 0 } },
        { type: 'saw', r: 10, orbit: { cx: 67, cy: 8.5, rad: 2.6, sp: 0.032, ph: 1.571 } },
        { type: 'saw', r: 10, orbit: { cx: 67, cy: 8.5, rad: 2.6, sp: 0.032, ph: 3.142 } },
        { type: 'saw', r: 10, orbit: { cx: 67, cy: 8.5, rad: 2.6, sp: 0.032, ph: 4.712 } },
        { id: 'tram', x: 92, y: -2, w: 3, h: 1, solid: false, deadly: true, cause: 'block' },
        { id: 'propadlo2', x: 96, y: 12, w: 2, h: 3 }
      ],
      triggers: [
        { id: 'utek1', when: { x: [9.5, 11] }, actions: [{ do: 'move', id: 'door', to: [30, 11], speed: 3.5, sfx: 'door' }] },
        { when: { x: [14.6, 16] }, actions: [{ do: 'move', id: 'propadlo', by: [0, 8], speed: 6, sfx: 'fart' }] },
        { when: { x: [25, 26.5] }, actions: [{ do: 'party' }] },
        { id: 'utek2', when: { x: [27.5, 29], after: 'utek1' }, actions: [{ do: 'path', id: 'door', points: [[40, 5], [56, 10]], speed: 4, sfx: 'door' }] },
        { id: 'p1pryc', when: { stand: 'p1', frames: 50 }, actions: [{ do: 'move', id: 'p1', by: [0, 6], speed: 2.5, sfx: 'trap' }] },
        { id: 'p3pryc', when: { stand: 'p3', frames: 50 }, actions: [{ do: 'move', id: 'p3', by: [0, 6], speed: 2.5, sfx: 'trap' }] },
        { when: { after: 'p1pryc', ground: true, x: [0, 33.6] }, silent: true, actions: [{ do: 'lose' }] },
        { when: { after: 'p3pryc', ground: true, x: [0, 45.6] }, silent: true, actions: [{ do: 'lose' }] },
        { when: { x: [57.5, 59] }, actions: [{ do: 'party' }] },
        { id: 'utek3', when: { x: [53, 55], after: 'utek2' }, actions: [{ do: 'path', id: 'door', points: [[70, 3], [100, 11]], speed: 4.5, sfx: 'door' }] },
        // úsek s obráceným ovládáním (75–87)
        { when: { x: [76, 77] }, actions: [{ do: 'say', text: '◀ ⇄ ▶', frames: 70 }] },
        { when: { x: [76, 87] }, repeat: true, silent: true, actions: [{ do: 'flag', name: 'rev', value: true }] },
        { when: { x: [0, 75.8] }, repeat: true, silent: true, actions: [{ do: 'flag', name: 'rev', value: false }] },
        { when: { x: [87.2, 104] }, repeat: true, silent: true, actions: [{ do: 'flag', name: 'rev', value: false }] },
        { when: { x: [89, 90.5] }, actions: [{ do: 'move', id: 'tram', by: [0, 11], speed: 6, sfx: 'trap' }] },
        { when: { x: [94.6, 95.6] }, actions: [{ do: 'move', id: 'propadlo2', by: [0, 8], speed: 6, sfx: 'fart' }] },
        // počtvrté už dveře neutečou
      ],
      solution: '4. 12R 1RJ 17R 1RJ 11R 3RJ 9R 6RJ 6R 6RJ 6R 1LJ 5L 6R 3RJ 9R 7RJ 5R 6RJ 6R 1RJ 11R 3RJ 9R 7RJ 11R 6RJ 12R 1RJ 5R 13RJ 17R 7RJ 5R 6RJ 6R 1RJ 11R 3RJ 3R 6. 6J 3RJ 21R 1RJ 17R 12RJ 12R 7RJ 17R 6L 1RJ 17R 1LJ 11L 6. 6R 7RJ 11R 6RJ 12R 1RJ 5R 1RJ 11R 6RJ 48R 6L 6R 6L 12R 1RJ 11R 3RJ 9R 6. 1J 5. 6R 13RJ 5R 6RJ 12R 3RJ 15R 6RJ 18R 18RJ 18R 1RJ 17R 6RJ 30R 1RJ 17R 1RJ 17R 1RJ 11R 3RJ 9R 6RJ 18L 1LJ 11L 12LJ 6L 6LJ 6L 6LJ 12L 6LJ 6L 6LJ 6L 1LJ 11L 6R 1RJ 17R 1RJ 11R 3RJ 9R 7RJ 11R 7RJ 17R 1RJ 11R 3RJ 15R 1RJ 11R'
    }
  ]
};

if (typeof module !== 'undefined' && module.exports) module.exports = PODRAZ_DATA;
