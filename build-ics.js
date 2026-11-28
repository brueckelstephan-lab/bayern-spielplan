// Von der GitHub Action stündlich aufgerufen: erzeugt site/kalender.ics mit aktuellen Spielen.
const S = require('./site/logic.js');
S.build().then((d) => { require('fs').writeFileSync(__dirname + '/site/kalender.ics', S.ics(d)); console.log('kalender.ics:', d.matches.filter((m) => m.kind === 'fix').length, 'Spiele'); })
  .catch((e) => { console.error(e); process.exit(1); });
