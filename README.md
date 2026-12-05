# 🐍 Had

Jednoduchá, ale zábavná hra Had v jednom souboru `index.html` – hraje se přímo v prohlížeči.

- Ovládání: šipky / WASD, na mobilu přejetí prstem
- Režim pro 1 nebo 2 hráče (hráč 2 hraje WASD)
- Bonusy (🍄 houba hada zmenší), myš, portály, ovocná horečka, šatník se vzhledy a doplňky
- V menu, na přihlášení a v logu je kreslený had ve vybraném vzhledu (pro 2 hráče dva hadi ⚔️). Přehled bonusů a tipů je pod tlačítkem „❓ Jak hrát“.
- Pod hrací plochou je pruh postupu: kolik ovoce zbývá do další úrovně, poklady 💎 a ikona dalšího světa. Aktivní bonusy mají v kartě skóre pod ikonou ubývající čárku.

Stačí otevřít `index.html` v prohlížeči.

## Úrovně a obtížnost
- Tři obtížnosti (😌 Lehká, 🙂 Normální, 😈 Těžká), každá má vlastní rekord. Online žebříček je jen pro Normální.
- Každá úroveň potřebuje víc ovoce (6, 7, 8 … max 16). S úrovní roste rychlost i body (×1, ×1, ×2, ×2, ×3 …).
- Ovoce stárne: čím déle leží, tím míň bodů (až na třetinu).
- Od úrovně 2 se okrajem mapy projede na druhou stranu (zdi nezabíjí; láva na sopce ano).
- Na každé úrovni (i na první) má hráč 3 životy ❤️❤️❤️ (v HUD): po nárazu se úroveň opakuje (skóre zůstává), při postupu do další úrovně se životy doplní na 3. Po třetím nárazu na jedné úrovni konec hry a skóre se uloží.
- Po prohře jde hrát znovu stejnou úroveň (hlavní tlačítko „▶ Znovu úroveň X“, 3 nové životy, skóre od nuly), nebo „↺ Hrát od začátku“. V menu je totéž jako „▶ Hrát od úrovně X“. Kdo skončil na 1. úrovni, má dál tlačítko „▶ Hrát od: …“ s nejdál dosaženým světem. První úroveň nového světa nezrychluje.
- Každé 2 úrovně nový svět. Všechny světy mají pevnou mapu (nic se neposouvá), 20×20, džungle 24×24:
  - 🌿 **Louka** (úr. 1–2): na 2. úrovni kameny
  - 🌴 **Džungle** (úr. 3–4): stromy a palmy na tmavé hlíně (jasně vidět, co je překážka), liány, řeka s lekníny zpomaluje (přes mosty ne), opice ze stromů hází kokosy (nikdy přímo před hlavu, 2,3 s varování, na zemi leží 5 s), z řeky vyskakují ryby 🐟 (+3, dají se sníst)
  - 🏜️ **Poušť** (úr. 5–6): kaktusy, skály, tekutý písek zpomalí, převalovníky, písečná bouře, divoký had
  - 🏙️ **Město** (úr. 7–8): domy, parky, silnice s jednosměrnými pruhy a auty (přejedou ovoce, na hada troubí)
  - ❄️ **Ledové království** (úr. 9–10): na ledu had klouže (zatáčí o krok později), ledové kry, sněhové koule
  - 🌋 **Sopka** (úr. 11+): lávové řeky, erupce kráterů (lávové bomby), od 12. úrovně se blíží láva od okrajů
- Bonus ⏪ **Přetočení času** (jen 1 hráč, stejně častý jako 👻 duch): po snědení má hráč 1 přetočení v zásobě (max 1, ikona ⏪ v HUD). Při nárazu místo smrti / ztráty života se hra vrátí asi o 2 vteřiny (had, jídlo, překážky, kokosy, skóre), po efektu přetáčení a odpočtu 3‑2‑1 se hraje dál a had je 1,5 s nezranitelný jako duch. Přetočení nikdy nevrátí hru před postup do další úrovně.
- Od džungle jsou v každém světě 3 poklady 💎 (+10 × násobek úrovně, za všechny tři bonus). Počítadlo je v pruhu pod plochou.
- Při přechodu do nového světa had vyleze z portálu (zbytek těla se vysouvá postupně).
- Had pluje vlněním, mlsá jazykem, když cítí jídlo, a při 25+ bodech svléká kůži.

## Přihlášení, historie a žebříček (Supabase)

Kdo otevře odkaz, přihlásí se jménem (stejné jméno = stejný hráč na všech zařízeních). Každá hra (1 hráč, skóre > 0) se uloží do historie.
V 🏆 Žebříčku všichni vidí TOP 10 (nejlepší výsledek každého hráče) pro každou obtížnost, seznam hráčů
a po klepnutí na hráče jeho historii her.
Po uložené hře se na konci hry ukáže pořadí hráče podle jeho rekordu, např. „🏅 Jsi 4. z 12 · na 3. místo chybí 12 bodů“
(funkce `had_rank` v `supabase/databaze.sql`; ve starší databázi bez ní zůstane jen „Uloženo do historie“).
Bez internetu se hry uloží později.

1. Vytvoř bezplatný projekt na [supabase.com](https://supabase.com).
2. V *SQL Editoru* spusť soubor `supabase/databaze.sql`.
3. Do `index.html` doplň `SUPABASE_URL` a **veřejný** klíč (*Publishable key*). Tajný klíč (*Secret key*) do hry nikdy nepatří.

## Mobil a aplikace
- Ovládání přejetím prstu kdekoli na obrazovce, volitelně šipky na obrazovce (⚙️ Nastavení).
- Hra pro dva na jednom telefonu: hráč 1 levá půlka, hráč 2 pravá.
- Přidej na plochu (iPhone: Sdílet → Přidat na plochu) – spustí se přes celou obrazovku a funguje i bez internetu.
- Na malém displeji (políčko pod 22 px, tedy na telefonu) se jídlo kreslí až o 40 % větší a had má o něco tlustší tělo. Had má ve hře tmavý obrys, aby na trávě nesplýval. Mapy ani pravidla se tím nemění.
- Při změně hry zvyš `VERSION` v `sw.js`, ať si telefony stáhnou novou verzi.

## Výsměch po prohře
Po nárazu se přehrají poslední 2 vteřiny zpomaleně s přiblížením, pak se had zarazí, vyprskne smíchy,
válí se, buší ocasem v rytmu smíchu a ukazuje na hráče. Smích je nahrávka CC0 (viz `CREDITS.md`).
