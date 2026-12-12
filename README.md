# Let kaňonom — verzia 5 pre Windows
Zdrojová kópia verzie 5 s piatimi trasami, ovládaním myšou, detailným lietadlom a procedurálnym terénom. Three.js aj jeho licencia sú pribalené, nič netreba inštalovať cez npm.

## Zahraj si lokálne
1. Rozbaľ **celý ZIP** (nie iba `index.html`). Otvor rozbalený priečinok `Let-kanonom`.
2. Spusti `Spusti-hru.cmd`, alebo vo Windows PowerShelli v tomto priečinku zadaj `node .\serve-local.mjs`.
3. Kým okno beží, otvor **http://127.0.0.1:4173/** v Edge alebo Chrome. Hra sa nespúšťa dvojklikom na `index.html`; používa moduly JavaScriptu a potrebuje lokálny server.
4. Po zmenách obnov stránku (Ctrl+F5). Server ukončíš cez Ctrl+C. Ak je port obsadený, použi vo Windows PowerShelli `$env:GAME_PORT=4174; node .\serve-local.mjs` a otvor adresu s portom 4174.

## Pokračuj s lokálnym Qwen4 v Hermese
V Prieskumníkovi otvor rozbalený priečinok `Let-kanonom`, do adresného riadka napíš `powershell` a stlač Enter. V tom okne spusti:

```powershell
hermes -p qwen4local chat
```

Ak príkaz otvorí Desktop namiesto terminálu, použi `hermes -p qwen4local chat --cli` v tom istom priečinku. Ak Qwen4 neodpovedá, over dostupnosť tunela príkazom `curl.exe http://127.0.0.1:8091/health`. SSH tunel na Ubuntu a Strata sú potrebné na prácu Qwenu, nie na hranie hry. Nezapínaj zbytočne inú službu, ktorá zaberá VRAM.

Skús zadať tento malý test:
> Uprav iba dist/index.html. Zmeň text tlačidla „VZLIETNUŤ“ na „ŠTART“. Ulož zmenu priamo do súboru a ukáž mi presný riadok, ktorý si zmenil. Nič iné neupravuj.

Po uložení obnov hru v prehliadači. Text **ŠTART** na tlačidle potvrdí, že Hermes naozaj zapísal súbor a nezostal iba pri odpovedi v chate.

## Kde čo nájdeš
- `dist/game.js` – let, päť trás, brány a kolízie.
- `dist/terrain.js`, `dist/rock-surface.js` – kaňon, rieka a textúra skál.
- `dist/aircraft.js`, `dist/airmesh.js` – model lietadla.
- `dist/mouse.js`, `dist/style.css`, `dist/index.html` – myš, vzhľad a texty.
- `node qa-sim.mjs` otestuje prejdenie všetkých trás a ovládanie; `node qa-terrain.mjs` overí terén a textúry.

Zmeny v tejto kópii sú len na tvojom Windows PC. Nezmenia súkromnú webovú verziu.
