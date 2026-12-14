# PODRAZ – hra, která tě nemá ráda

Krátká 2D skákačka. Dovedeš Frantu (malý černý panáček s kulichem) ke dveřím.
Level tě po cestě podrazí: podlaha se propadne, dveře utečou, strop spadne.
Umřeš, Frantovi uletí kulich, vyletí z něj uražený duch a do půl vteřiny jedeš znovu.
Hra vtipkuje obrazem, ne textem: dveře mají oči a utíkají na nožičkách, před podrazem
přijde falešná oslava s konfetami, spadlý kvádr se škodolibě zahoupá, bodce mrknou.

Čisté HTML, CSS a JavaScript. Žádné knihovny, nic se neinstaluje.

## Co ve hře je

5 světů po 5 levelech:

Každý level má víc podrazů za sebou (ve světě 1 dva až tři, dál přibývají).

1. **Zahřívačka** – dveře s trémou (zalezou do země a vylezou na startu), koule, která počká
   a vrátí se, falešné dveře, neviditelný blok nad pyramidou, strop a schod, co vyjede z podlahy.
2. **Stěny mají nohy** – zdi, které tě honí, kvádry z podlahy, trám nad bodci (jen nízký skok projde).
3. **Nahoře bez** – plošinky, co odjedou, vystrčí bodce, rozpůlí se; falešná „nová zpráva“; neviditelné kvádry.
4. **Pily a bodce** – kruhy pil, podlaha se propadne, kam dopadneš, bodce o schod dál, pila, co tě honí.
5. **Hra, která tě nemá ráda** – obrácené ovládání, otočená gravitace, troje dveře, falešný konec, finále.

Na konci čeká diplom s časem, počtem smrtí, titulem a tlačítkem Sdílet výsledek.

Aby se nikdo nezasekl:
- skryté podrazy mají nápovědu obrazem: falešné dveře mají zlé mžourající oči, pravé dveře
  koukají škvírou ze stropu (a po 2 smrtech se zavrtí), kudy utekly dveře, ukáže hrbolek
  v zemi, neviditelné bloky sypou drobky prachu a na neviditelné plošince stojí ptáček,
- po 3 smrtech na stejném místě blikne obrys podrazu, který zabíjí,
- po 5 smrtech v levelu jde level přeskočit,
- delší levely (2-2, 2-5, 4-4, 4-5, 5-5) mají v polovině vlaječku, po smrti se jede od ní,
- když se už vyhrát nedá (plošinka odjela a Franta zůstal na špatné straně), hra hned začne znovu.

## Jak hru spustit na Macu

Stačí otevřít `index.html` v prohlížeči (dvojklik nebo přetáhnout do okna prohlížeče).
Z Terminálu:

```bash
open index.html
```

Ovládání na počítači: šipky nebo A/D = chůze, mezerník / W / šipka nahoru = skok
(krátký stisk = nízký skok, dlouhý = vysoký), R = znovu, P = pauza.

## Jak hru zkusit na mobilu

Mac a mobil musí být na stejné Wi-Fi.

1. V Terminálu přejdi do složky s hrou a spusť malý server:
   ```bash
   python3 -m http.server 8000
   ```
2. Zjisti adresu Macu:
   ```bash
   ipconfig getifaddr en0
   ```
   Vypíše něco jako `192.168.1.23`.
3. V mobilu otevři prohlížeč a napiš `http://192.168.1.23:8000` (s adresou z kroku 2).
4. Server vypneš v Terminálu klávesami Ctrl+C.

**Celá obrazovka:** v menu (i v pauze) je tlačítko „Celá obrazovka“, schová lištu prohlížeče.

**Přidat na plochu:** hra má manifest a ikonu. V Chromu na Androidu: menu ⋮ → „Přidat na plochu“.
Spouštění bez lišty prohlížeče a hraní bez internetu funguje jen, když je hra na https
(třeba GitHub Pages). Přes adresu `http://192.168…` z Macu se na plochu přidá jen obyčejný
odkaz, který se otevře v prohlížeči. Tam použij tlačítko „Celá obrazovka“.

Na mobilu na výšku je nahoře hra a dole velká tlačítka ◀ ▶ a SKOK. Kamera je na mobilu
přiblížená (Franta je větší) a dívá se dopředu, kam Franta běží.
Na šířku jde hra přes celou obrazovku a tlačítka jsou poloprůhledná.

## Test

```bash
node test.js
```

Test bez prohlížeče odehraje všech 25 levelů podle uloženého řešení a ověří, že Franta
dojde do dveří. Každé řešení musí projít i s načasováním posunutým o ±4 snímky
(tedy žádné „přesně na snímek“) a od každé vlaječky se musí dát level dohrát. Dál ověří, že kdo jen drží „doprava“, většinu levelů neprojde,
a že se podrazy chovají pokaždé stejně.

## Soubory

| Soubor | Co v něm je |
|---|---|
| `index.html` | stránka hry |
| `style.css` | vzhled (mobil na výšku, na šířku, počítač) |
| `engine.js` | jádro: fyzika, kolize, podrazy (běží i v testu bez prohlížeče) |
| `levels.js` | světy a levely jako data |
| `texts.js` | tituly na diplom |
| `audio.js` | zvuky vyrobené v prohlížeči |
| `game.js` | kreslení, ovládání, menu, ukládání postupu |
| `test.js` | test všech levelů |
| `manifest.webmanifest`, `icons/` | přidání na plochu telefonu |
| `sw.js` | hra jde spustit i bez internetu (jen přes https) |

## Jak přidat level

Všechny levely jsou v `levels.js` v seznamu `levels`. Nový level je jen další
položka. Do jádra hry se sahat nemusí.

1. **Mapa** je 15 řádků textu. Každý znak je jedna dlaždice 16×16 px:
   `.` prázdno, `#` zem, `^` bodce, `v` bodce dolů, `S` start, `D` dveře.
   Mapa může být širší než obrazovka, kamera pak jede za Frantou.
2. **Objekty** (`objects`) jsou věci, které se umí hýbat: kusy země (`block`),
   bodce (`spikes`), koule (`ball`), zdroj koulí (`spawner`), pily (`saw`),
   ozdoby (`deco`). Každý dostane `id`, aby na něj šel namířit podraz.
3. **Podrazy** (`triggers`) fungují jako „když hráč vstoupí do zóny, stane se akce“:
   ```js
   { when: { x: [10, 12] },    // když je Franta mezi 10. a 12. dlaždicí
     actions: [ { do: 'move', id: 'door', to: [16, 11], speed: 3, sfx: 'door' } ] }
   ```
   Všechny možnosti jsou popsané v komentáři na začátku `levels.js`.
4. **Řešení:** otevři hru s `?nahravat` na konci adresy a level dohraj, třeba
   `index.html?nahravat&level=1-3`. Po projití dveří hra ukáže řádek
   `solution: '…'`. Zkopíruj ho do levelu.
   Řešení musí začínat krátkým čekáním (`4.`), aby šel test s posunem o ±4 snímky.
5. Spusť `node test.js` a zkontroluj, že prošlo. Když neprojde posun načasování,
   level je moc přísný: zpomal podraz nebo zmenši mezeru.

Další užitečné adresy:
- `index.html?level=1-4` spustí rovnou daný level,
- `index.html?ukazka=1-4` ukáže, jak se level hraje podle uloženého řešení.

## Postup a ukládání

Postup, počet smrtí a nastavení zvuku se ukládají do prohlížeče (localStorage).
Když prohlížeč ukládání nedovolí (anonymní okno), hra jde hrát dál, jen si nic nepamatuje.
