# FC Bayern Spielplan 2026/27

Bundesliga, DFB-Pokal und Champions League – inklusive möglicher K.-o.-Runden bei Weiterkommen.
Läuft komplett im Browser; die Daten kommen bei jedem Öffnen live von [OpenLigaDB](https://www.openligadb.de).

- Seite: `site/` (GitHub Pages), Logik in `site/logic.js`
- `kalender.ics` wird von der GitHub Action stündlich neu erzeugt (`build-ics.js`)
- iPhone: Seite in Safari öffnen → Teilen → „Zum Home-Bildschirm“

Neue Saison: `SEASON` und die Rahmentermine (`DFB_ROUNDS`, `UCL_ROUNDS`) in `site/logic.js` anpassen.
