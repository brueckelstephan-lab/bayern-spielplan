// Spielplan-Logik ohne Server: läuft im Browser (window.Spielplan) und in Node (GitHub Action für kalender.ics).
// Quelle: OpenLigaDB (erlaubt Abrufe direkt aus dem Browser).
(function (root) {
'use strict';
const SEASON = 2026;
const BAYERN = 40;
const API = 'https://api.openligadb.de';

// Offizielle Rahmentermine (DFB, UEFA) für Runden, die noch nicht ausgelost sind.
const DFB_ROUNDS = [
  { order: 4, name: 'Viertelfinale', start: '2027-02-02T19:45:00Z', window: '2./3. oder 9./10. Februar 2027', draw: 'Auslosung 6. Dezember 2026' },
  { order: 5, name: 'Halbfinale', start: '2027-04-20T18:45:00Z', window: '20./21. April 2027', draw: 'Auslosung 14. Februar 2027' },
  { order: 6, name: 'Finale', start: '2027-05-29T18:00:00Z', window: 'Samstag, 29. Mai 2027, 20:00 Uhr', draw: 'Olympiastadion Berlin', venue: 'Olympiastadion Berlin' },
];
const UCL_ROUNDS = [
  { key: 'po', orders: [9], name: 'Play-offs', legs: [['Hinspiel', '2027-02-16T20:00:00Z', '16./17. Februar 2027'], ['Rückspiel', '2027-02-23T20:00:00Z', '23./24. Februar 2027']], draw: 'Auslosung 29. Januar 2027' },
  { key: 'af', orders: [10, 11], name: 'Achtelfinale', legs: [['Hinspiel', '2027-03-09T20:00:00Z', '9./10. März 2027'], ['Rückspiel', '2027-03-16T20:00:00Z', '16./17. März 2027']], draw: 'Auslosung 26. Februar 2027' },
  { key: 'vf', orders: [12, 13], name: 'Viertelfinale', legs: [['Hinspiel', '2027-04-06T19:00:00Z', '6./7. April 2027'], ['Rückspiel', '2027-04-13T19:00:00Z', '13./14. April 2027']], draw: 'Turnierbaum ab 26. Februar 2027' },
  { key: 'hf', orders: [14, 15], name: 'Halbfinale', legs: [['Hinspiel', '2027-04-27T19:00:00Z', '27./28. April 2027'], ['Rückspiel', '2027-05-04T19:00:00Z', '4./5. Mai 2027']], draw: 'Turnierbaum ab 26. Februar 2027' },
  { key: 'fi', orders: [16], name: 'Finale', legs: [['Finale', '2027-06-05T16:00:00Z', 'Samstag, 5. Juni 2027']], draw: 'Estadio Metropolitano, Madrid', venue: 'Estadio Metropolitano, Madrid' },
];

function finalScore(m) {
  if (!m.matchResults || !m.matchResults.length) return null;
  const end = [...m.matchResults].sort((a, b) => a.resultOrderID - b.resultOrderID).pop();
  return { h: end.pointsTeam1, a: end.pointsTeam2, kind: end.resultName };
}

function team(t) {
  return { id: t.teamId, name: t.teamName, short: t.shortName || t.teamName, icon: t.teamIconUrl || null };
}

function toMatch(m, comp) {
  const home = m.team1.teamId === BAYERN;
  const s = m.matchIsFinished ? finalScore(m) : null;
  let outcome = null;
  if (s) {
    const us = home ? s.h : s.a, them = home ? s.a : s.h;
    outcome = us > them ? 'S' : us < them ? 'N' : 'U';
  }
  return {
    id: m.matchID, comp, kind: 'fix',
    round: m.group.groupName.replace(/(\d)\.(\S)/, '$1. $2'), order: m.group.groupOrderID,
    utc: m.matchDateTimeUTC, home,
    team1: team(m.team1), team2: team(m.team2),
    finished: !!m.matchIsFinished, score: s, outcome,
    live: !m.matchIsFinished && m.matchResults && m.matchResults.length > 0 ? finalScore(m) : null,
  };
}

const isBayern = (m) => m.team1.teamId === BAYERN || m.team2.teamId === BAYERN;

function rankOf(table) {
  const i = table.findIndex((t) => t.teamInfoId === BAYERN || t.teamId === BAYERN);
  return i < 0 ? null : { pos: i + 1, ...pick(table[i]), of: table.length };
}
function pick(t) {
  return { points: t.points, matches: t.matches, won: t.won, draw: t.draw, lost: t.lost, goals: t.goals, against: t.opponentGoals, diff: t.goalDiff };
}

// Hat Bayern ein K.-o.-Duell verloren? (Hin- und Rückspiel oder einzelnes Spiel)
function tieLost(ms) {
  if (!ms.length || ms.some((m) => !m.finished)) return null;
  let us = 0, them = 0;
  for (const m of ms) { us += m.home ? m.score.h : m.score.a; them += m.home ? m.score.a : m.score.h; }
  if (us !== them) return us < them;
  return null; // Gleichstand (n. V./Elfmeter) -> erst über die nächste Runde entscheidbar
}

async function build() {
  const get = async (p) => {
    const r = await fetch(API + p, { headers: { accept: 'application/json' }, cache: 'no-store', signal: typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(45000) : undefined });
    if (!r.ok) throw new Error(`${p}: HTTP ${r.status}`);
    return r.json();
  };
  const [bl, dfb, ucl, blTable, uclTable] = await Promise.all([
    get(`/getmatchdata/bl1/${SEASON}`), get(`/getmatchdata/dfb/${SEASON}`), get(`/getmatchdata/ucl/${SEASON}`),
    get(`/getbltable/bl1/${SEASON}`), get(`/getbltable/ucl/${SEASON}`).catch(() => []),
  ]);
  const now = Date.now();
  const matches = [];

  // Bundesliga
  const blM = bl.filter(isBayern).map((m) => toMatch(m, 'bl'));
  matches.push(...blM);
  const blRank = rankOf(blTable);
  const status = {
    bl: { state: 'aktiv', label: blRank ? `Platz ${blRank.pos}` : 'Bundesliga', rank: blRank, played: blM.filter((m) => m.finished).length, total: blM.length },
  };

  // DFB-Pokal
  const dfbM = dfb.filter(isBayern).map((m) => toMatch(m, 'dfb'));
  matches.push(...dfbM);
  const dfbOrders = [...new Set(dfb.map((m) => m.group.groupOrderID))];
  let dfbOut = null;
  for (const m of dfbM.sort((a, b) => a.order - b.order)) {
    if (m.finished && m.outcome === 'N') dfbOut = m.round;
    // Unentschieden nach 90 Min. -> letztes Ergebnis (n. V./i. E.) ist schon in score
  }
  const maxDfb = Math.max(0, ...dfbM.map((m) => m.order));
  // Nächste Runde schon ausgelost, Bayern aber nicht dabei -> raus
  if (!dfbOut && dfbOrders.some((o) => o > maxDfb) && dfbM.length) dfbOut = dfbM.find((m) => m.order === maxDfb).round;
  if (!dfbOut) {
    for (const r of DFB_ROUNDS) {
      if (r.order <= maxDfb) continue;
      const prev = r.order === maxDfb + 1 ? (dfbM.find((m) => m.order === maxDfb) || {}).round : DFB_ROUNDS.find((x) => x.order === r.order - 1).name;
      matches.push({ id: `dfb-${r.order}`, comp: 'dfb', kind: 'maybe', round: r.name, order: r.order, utc: r.start, window: r.window, draw: r.draw, venue: r.venue || null, condition: `Nur bei Sieg im ${prev}` });
    }
  }
  const dfbNext = dfbM.find((m) => !m.finished);
  status.dfb = dfbOut
    ? { state: 'raus', label: `Ausgeschieden (${dfbOut})` }
    : { state: 'aktiv', label: dfbNext ? `Im ${dfbNext.round}` : `Weiter nach ${(dfbM[dfbM.length - 1] || {}).round || '–'}` };

  // Champions League
  const uclM = ucl.filter(isBayern).map((m) => toMatch(m, 'ucl'));
  matches.push(...uclM);
  const league = uclM.filter((m) => m.order <= 8);
  const leagueDone = league.length >= 8 && league.every((m) => m.finished);
  const allLeagueDone = ucl.filter((m) => m.group.groupOrderID <= 8).every((m) => m.matchIsFinished);
  const uRank = rankOf(uclTable);
  let uclState = 'aktiv', uclLabel = uRank ? `Ligaphase: Platz ${uRank.pos}` : 'Ligaphase', path = 'offen';
  if (allLeagueDone && leagueDone && uRank) {
    if (uRank.pos <= 8) path = 'direkt';
    else if (uRank.pos <= 24) path = 'playoffs';
    else { path = 'raus'; uclState = 'raus'; uclLabel = `Ausgeschieden (Ligaphase, Platz ${uRank.pos})`; }
  }
  let out = path === 'raus';
  const orders = new Set(ucl.map((m) => m.group.groupOrderID));
  let prevName = 'Ligaphase';
  for (const r of UCL_ROUNDS) {
    if (out) break;
    if (r.key === 'po' && path === 'direkt') continue;
    const mine = uclM.filter((m) => r.orders.includes(m.order));
    const drawn = r.orders.some((o) => orders.has(o));
    if (mine.length) {
      const lost = tieLost(mine.filter((m) => m.order > 8));
      if (lost === true) { out = true; uclState = 'raus'; uclLabel = `Ausgeschieden (${r.name})`; }
      prevName = r.name;
      continue;
    }
    if (drawn && r.key !== 'po') { out = true; uclState = 'raus'; uclLabel = `Ausgeschieden (${prevName})`; break; }
    if (drawn && r.key === 'po' && path === 'playoffs') { /* Spiele fehlen noch in den Daten */ }
    let condition;
    if (r.key === 'po') condition = path === 'playoffs' ? 'Bayern spielt die Play-offs (Platz 9–24)' : 'Nur bei Platz 9–24 in der Ligaphase';
    else if (r.key === 'af') condition = path === 'direkt' ? 'Direkt qualifiziert (Top 8)' : path === 'playoffs' ? 'Nur bei Sieg in den Play-offs' : 'Bei Top 8 direkt, sonst über die Play-offs';
    else condition = `Nur bei Weiterkommen im ${prevName}`;
    r.legs.forEach(([leg, start, window], i) => {
      matches.push({ id: `ucl-${r.key}-${i}`, comp: 'ucl', kind: 'maybe', round: r.legs.length > 1 ? `${r.name} · ${leg}` : r.name, order: r.orders[0] + i, utc: start, window, draw: r.draw, venue: r.venue || null, condition, sure: path === 'direkt' && r.key === 'af' });
    });
    prevName = r.name;
  }
  if (uclState !== 'raus' && path === 'direkt') uclLabel = `Achtelfinale sicher (Platz ${uRank.pos})`;
  if (uclState !== 'raus' && path === 'playoffs') uclLabel = `Play-offs (Platz ${uRank.pos})`;
  status.ucl = { state: uclState, label: uclLabel, rank: uRank, path, leaguePlayed: league.filter((m) => m.finished).length };

  matches.sort((a, b) => new Date(a.utc) - new Date(b.utc));
  const next = matches.find((m) => m.kind === 'fix' && !m.finished && new Date(m.utc).getTime() + 3 * 3600e3 > now) || null;
  const tab = (t) => t.map((x, i) => ({ pos: i + 1, id: x.teamInfoId || x.teamId, name: x.teamName, short: x.shortName || x.teamName, icon: x.teamIconUrl || null, ...pick(x) }));
  return { updated: new Date().toISOString(), season: '2026/27', status, next: next && next.id, matches, tables: { bl: tab(blTable), ucl: tab(uclTable) } };
}

const COMP = { bl: 'Bundesliga', dfb: 'DFB-Pokal', ucl: 'Champions League' };
function ics(d) {
  const t = (iso) => new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const e = (s) => String(s).replace(/[\\;,]/g, (c) => '\\' + c);
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//bayern-spielplan//DE', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:FC Bayern Spielplan', 'REFRESH-INTERVAL;VALUE=DURATION:PT6H'];
  for (const m of d.matches.filter((x) => x.kind === 'fix')) {
    const end = new Date(new Date(m.utc).getTime() + 2 * 3600e3).toISOString();
    const res = m.finished && m.score ? ` (${m.score.h}:${m.score.a})` : '';
    lines.push('BEGIN:VEVENT', `UID:${m.id}@bayern-spielplan`, `DTSTAMP:${t(d.updated)}`, `DTSTART:${t(m.utc)}`, `DTEND:${t(end)}`,
      `SUMMARY:${e(`${m.team1.short} – ${m.team2.short}${res}`)}`, `DESCRIPTION:${e(`${COMP[m.comp]} · ${m.round}`)}`, 'END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}


const api = { build, ics };
if (typeof module === 'object' && module.exports) module.exports = api; else root.Spielplan = api;
})(typeof self !== 'undefined' ? self : this);
