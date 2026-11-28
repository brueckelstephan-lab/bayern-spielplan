# FC Bayern Spielplan 2026/27

Bundesliga, DFB-Pokal und Champions League – inklusive möglicher K.-o.-Runden bei Weiterkommen.
Vier Reiter (Übersicht · Spielplan · Ergebnisse · Tabellen), Hell/Dunkel-Schalter, als App auf dem Home-Bildschirm nutzbar.

- Läuft komplett im Browser; Daten bei jedem Öffnen live von [OpenLigaDB](https://www.openligadb.de)
- Fällt OpenLigaDB aus: letzter Stand vom Gerät bzw. `daten.json` (stündlich von der GitHub Action)
- `kalender.ics` wird stündlich neu erzeugt (`build-ics.js`)
- Logik nur in `site/logic.js` – auch der Heimserver (Port 8124) nutzt sie
- iPhone: Seite in Safari öffnen → Teilen → „Zum Home-Bildschirm“

Neue Saison: `SEASON` und die Rahmentermine (`DFB_ROUNDS`, `UCL_ROUNDS`) in `site/logic.js` anpassen.
