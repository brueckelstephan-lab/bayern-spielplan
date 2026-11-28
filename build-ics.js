// Von der GitHub Action stündlich aufgerufen: erzeugt site/kalender.ics und site/daten.json
// (daten.json = Sicherung, falls OpenLigaDB im Browser gerade nicht antwortet).
const fs = require('fs');
const S = require('./site/logic.js');
S.build().then((d) => {
  fs.writeFileSync(__dirname + '/site/kalender.ics', S.ics(d));
  fs.writeFileSync(__dirname + '/site/daten.json', JSON.stringify(d));
  console.log('kalender.ics + daten.json:', d.matches.filter((m) => m.kind === 'fix').length, 'Spiele');
}).catch((e) => { console.error('OpenLigaDB nicht erreichbar:', e.message); process.exit(1); });
