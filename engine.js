/* GREENCUT – moteur de jeu commun (desktop + mobile). Aucune mise en page ici : règles, cartes, combinaisons, scores, bonus, showdown, adversaires, conseils, sons, conversion fees/points. */
(function () {
const MIN_P = 4, MAX_P = 6; // une table compte de 4 à 6 joueurs (décision du 24/11/2026)
let NP = 6;
const Z = (v) => Array.from({ length: NP }, () => v);
const COURSE_DATA = Object.assign({}, window.SB_COURSES);
Object.keys(COURSE_DATA).forEach((k) => { const c = COURSE_DATA[k]; if (c.m && !c.yards) { c.yards = c.m.slice(); } });
// V95 (décision de Cédric du 31/12/2026) : distances en mètres partout. Les données d'origine (yards) sont gardées ; la conversion se fait à l'affichage.
const METRES = (c) => c.m || c.yards.map((y) => Math.round(y * 0.9144));
const PHRASE_M = (x) => String(x || '').replace(/(\d+) yds/g, (m, y) => Math.round(Number(y) * 0.9144) + ' m');
const COURSE_SOON = [];
class GreencutEngineBase {
sfxCheck(p, n) {
try { this.tourHook(p, n); } catch (x) { /* tournoi facultatif */ }
try { this.gameSave(n); } catch (x) { /* sauvegarde facultative */ }
if (n && !this.navCommune() && ['av', 'club', 'ball', 'golf', 'league'].some((k) => k in n)) { profileSave(Object.assign({}, this.state, n)); }
if (!p || !n || !p.h || !n.h) { return; }
if (n.h.hole !== p.h.hole) { this.sfx('deal'); return; }
if (p.h.phase !== 'done' && n.h.phase === 'done') {
const par = n.h.par; const st = n.strokes && n.strokes[0] ? n.strokes[0][n.h.hole - 1] : undefined;
if (st === undefined) { return; }
const rel = st - par; let r = 'bogey';
if (st === 1) { r = 'holeinone'; } else if (rel <= -3) { r = 'albatross'; } else if (rel === -2) { r = 'eagle'; } else if (rel === -1) { r = 'birdie'; } else if (rel === 0) { r = 'par'; }
this.sfx('chip'); this.sfx(r, 0.45); if (n.h.boom) { this.sfx('boom', 0.2); } if (n.h.loser) { this.sfx('loser', 0.9); } return;
}
if (n.h.round > p.h.round && n.h.phase !== 'done') { this.sfx(n.h.round === 1 ? 'flop' : 'card'); return; }
if (!p.h.folded[0] && n.h.folded[0]) { this.sfx('fold'); return; }
if (n.h.allin.some((a, i) => a && !p.h.allin[i])) { this.sfx('allin'); return; }
if (n.h.pot > p.h.pot) { this.sfx('chip'); }
if (n.screen !== p.screen || n.showHole !== p.showHole) { this.sfx('click'); }
}
sfx(name, delay) {
const s = this.state;
if (s && s.soundOn === false) { return; }
const AC = typeof window !== 'undefined' ? (window.AudioContext || window.webkitAudioContext) : null; if (!AC) { return; }
if (!this._ac) { this._ac = new AC(); this._mg = this._ac.createGain(); this._mg.connect(this._ac.destination); }
const ac = this._ac; if (ac.state === 'suspended') { ac.resume(); }
this._mg.gain.value = ((s && s.sndVol !== undefined ? s.sndVol : 60) / 100) * 0.5;
const t0 = ac.currentTime + 0.02 + (delay || 0);
const tone = (f, st, d, type, g, f2) => { const o = ac.createOscillator(); const gg = ac.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(f, t0 + st); if (f2) { o.frequency.exponentialRampToValueAtTime(f2, t0 + st + d); } gg.gain.setValueAtTime(0.0001, t0 + st); gg.gain.exponentialRampToValueAtTime(g || 0.3, t0 + st + 0.01); gg.gain.exponentialRampToValueAtTime(0.0001, t0 + st + d); o.connect(gg); gg.connect(this._mg); o.start(t0 + st); o.stop(t0 + st + d + 0.05); };
const noise = (st, d, fq, g, q) => { const len = Math.max(1, Math.floor(ac.sampleRate * d)); const buf = ac.createBuffer(1, len, ac.sampleRate); const dt = buf.getChannelData(0); for (let i = 0; i < len; i++) { dt[i] = (Math.random() * 2 - 1) * (1 - i / len); } const src = ac.createBufferSource(); src.buffer = buf; const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = fq; bp.Q.value = q || 1; const gg = ac.createGain(); gg.gain.value = g || 0.4; src.connect(bp); bp.connect(gg); gg.connect(this._mg); src.start(t0 + st); };
const run = (fs, step, type, g, d) => { fs.forEach((f, i) => { tone(f, i * step, d || 0.35, type || 'triangle', g || 0.28); }); };
const chord = (fs, st, d, g) => { fs.forEach((f) => { tone(f, st, d, 'sawtooth', g || 0.07); }); };
const chip = (st, f) => { tone(f || 2600, st, 0.05, 'triangle', 0.16); tone((f || 2600) * 0.72, st + 0.045, 0.06, 'triangle', 0.13); noise(st, 0.03, 6000, 0.25, 2); };
const sweep = (st, d, f1, f2, g, q) => { const len = Math.max(1, Math.floor(ac.sampleRate * d)); const buf = ac.createBuffer(1, len, ac.sampleRate); const dt = buf.getChannelData(0); for (let i = 0; i < len; i++) { dt[i] = (Math.random() * 2 - 1); } const src = ac.createBufferSource(); src.buffer = buf; const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = q || 1.2; bp.frequency.setValueAtTime(f1, t0 + st); bp.frequency.exponentialRampToValueAtTime(f2, t0 + st + d); const gg = ac.createGain(); gg.gain.setValueAtTime(0.0001, t0 + st); gg.gain.exponentialRampToValueAtTime(g, t0 + st + d * 0.9); gg.gain.exponentialRampToValueAtTime(0.0001, t0 + st + d); src.connect(bp); bp.connect(gg); gg.connect(this._mg); src.start(t0 + st); };
const driver = (st, k) => { sweep(st, 0.26 * k, 500, 4200, 0.55, 1.5); noise(st + 0.26 * k, 0.04, 3000, 1.0, 0.4); noise(st + 0.26 * k, 0.1, 1000, 0.6, 0.6); tone(180, st + 0.26 * k, 0.12, 'sine', 0.5, 80); tone(3400, st + 0.26 * k, 0.28, 'sine', 0.22, 3050); tone(1250, st + 0.26 * k, 0.2, 'triangle', 0.16); tone(5200, st + 0.26 * k, 0.12, 'sine', 0.08); sweep(st + 0.32 * k, 0.6 * k + 0.2, 3200, 900, 0.09, 2); };
switch (name) {
case 'click': tone(1400, 0, 0.04, 'square', 0.06); break;
case 'card': driver(0, 0.6); break;
case 'flop': driver(0, 0.8); break;
case 'deal': driver(0, 1); break;
case 'boom': noise(0, 0.5, 220, 1.0, 0.5); tone(90, 0, 0.45, 'sine', 0.6, 40); noise(0.05, 0.9, 1500, 0.35, 0.5); [0.35, 0.5, 0.65, 0.8, 0.95].forEach((t, i) => { chip(t, 2200 + i * 260); }); run([392, 494, 587, 784, 988], 0.1, 'triangle', 0.26, 0.5); break;
case 'loser': tone(247, 0, 0.32, 'sawtooth', 0.1, 233); tone(220, 0.34, 0.32, 'sawtooth', 0.1, 208); tone(196, 0.68, 0.34, 'sawtooth', 0.1, 185); tone(174, 1.04, 0.9, 'sawtooth', 0.11, 98); try { if (typeof window !== 'undefined' && window.speechSynthesis && typeof SpeechSynthesisUtterance !== 'undefined') { const vol = (s && s.sndVol !== undefined ? s.sndVol : 60) / 100; setTimeout(() => { try { const u = new SpeechSynthesisUtterance('Loser'); u.lang = 'en-US'; u.pitch = 0; u.rate = 0.55; u.volume = Math.min(1, vol * 1.3); const vs = window.speechSynthesis.getVoices().filter((v) => /^en/i.test(v.lang) && !/female|zira|samantha|susan|hazel|victoria|karen|moira|tessa|fiona/i.test(v.name)); const man = vs.find((v) => /david|daniel|alex|fred|mark|george|male|guy|james|ryan/i.test(v.name)) || vs[0]; if (man) { u.voice = man; } window.speechSynthesis.cancel(); window.speechSynthesis.speak(u); } catch (x) { /* voix facultative */ } }, 1100 + (delay || 0) * 1000); } } catch (x) { /* voix facultative */ } break;
case 'chip': chip(0); break;
case 'allin': [0, 0.06, 0.12, 0.18, 0.24, 0.3, 0.36].forEach((t, i) => { chip(t, 2800 - i * 120); }); break;
case 'fold': noise(0, 0.25, 700, 0.35, 0.7); break;
case 'holeinone': noise(0, 0.05, 1800, 0.5, 1); run([523, 659, 784, 1047, 1319], 0.12, 'triangle', 0.3, 0.4); chord([523, 659, 784, 1047], 0.65, 1.1, 0.07); [2093, 2637, 3136, 3951].forEach((f, i) => { tone(f, 0.7 + i * 0.1, 0.3, 'sine', 0.09); }); break;
case 'albatross': noise(0, 0.05, 1800, 0.5, 1); run([392, 494, 587, 784], 0.12, 'triangle', 0.3, 0.4); chord([392, 494, 587, 784], 0.5, 0.9, 0.07); break;
case 'eagle': noise(0, 0.05, 1800, 0.5, 1); run([440, 554, 659, 880], 0.11, 'triangle', 0.28, 0.35); break;
case 'birdie': noise(0, 0.05, 1800, 0.5, 1); run([659, 784, 988], 0.13, 'triangle', 0.26, 0.35); break;
case 'par': noise(0, 0.05, 1800, 0.45, 1); tone(220, 0, 0.08, 'sine', 0.3, 110); tone(660, 0.1, 0.3, 'sine', 0.22); break;
case 'bogey': noise(0, 0.05, 1200, 0.4, 1); tone(220, 0.05, 0.3, 'sawtooth', 0.1, 196); tone(175, 0.25, 0.5, 'sawtooth', 0.1, 147); break;
default: break;
}
}
toggleSnd() { const on = this.state.soundOn === false; this.setState({ soundOn: on }); this.saveSnd(on, this.state.sndVol); if (on) { this.sfx('chip'); } }
setVol(v) { this.setState({ sndVol: v }); this.saveSnd(this.state.soundOn !== false, v); this.sfx('chip'); }
saveSnd(on, vol) { try { localStorage.setItem('greencut.sound', JSON.stringify({ on, vol })); } catch (x) { /* ignore */ } }
cards() {
return [null,
['Hole in one', 'Hole', 'In one', 'ho'], ['Big drive', 'Big', 'Drive', 'jk'], ['Drive fairway', 'Drive', 'Fairway', 'fw'], ['Drive water', 'Drive', 'Water', 'wa'],
['Wood green', 'Wood', 'Green', 'gr'], ['Wood fairway', 'Wood', 'Fairway', 'fw'], ['Wood water', 'Wood', 'Water', 'wa'], ['Iron green', 'Iron', 'Green', 'gr'],
['Iron fairway', 'Iron', 'Fairway', 'fw'], ['Iron bunker', 'Iron', 'Bunker', 'bu'], ['Iron water', 'Iron', 'Water', 'wa'], ['Approach in hole', 'Approach', 'In hole', 'ho'],
['Approach green', 'Approach', 'Green', 'gr'], ['Bunker in hole', 'Bunker', 'In hole', 'ho'], ['Bunker green', 'Bunker', 'Green', 'gr'],
['One putt', 'Putt', 'One putt', 'pu'], ['Two putt', 'Putt', 'Two putt', 'pu'], ['Three putt', 'Putt', 'Three putt', 'pu']];
}
cardHelp(r) {
const H = {
1: ['Trou en 1', 'Par 3 uniquement', 'Balle dans le trou'],
2: ['Départ surpuissant', 'Par 4 et 5', 'Green, fairway ou bunker'],
3: ['Coup de départ', 'Par 4 et 5', 'Sur le fairway'],
4: ['Départ dans l’eau', 'Par 4 et 5', 'Pénalité : +1 coup'],
5: ['Départ par 3', 'Intermédiaire par 4 et 5', 'Green : il faut un Putt'],
6: ['Départ par 3, 4 et 5', 'Intermédiaire par 4 et 5', 'Sur le fairway'],
7: ['Départ par 3, 4 et 5', 'Intermédiaire par 4 et 5', 'Dans l’eau : +1 coup'],
8: ['Départ par 3', 'Intermédiaire par 4 et 5', 'Green : il faut un Putt'],
9: ['Départ par 3', 'Intermédiaire par 4 et 5', 'Sur le fairway'],
10: ['Départ par 3', 'Intermédiaire par 4 et 5', 'Bunker de green'],
11: ['Départ par 3', 'Intermédiaire par 4 et 5', 'Dans l’eau : +1 coup'],
12: ['Coup d’approche', 'Par 3, 4 et 5', 'Dans le trou'],
13: ['Coup d’approche', 'Par 3, 4 et 5', 'Green : il faut un Putt'],
14: ['Sortie de bunker', 'Par 3, 4 et 5', 'Dans le trou'],
15: ['Sortie de bunker', 'Par 3, 4 et 5', 'Green : il faut un Putt'],
16: ['Coup final', 'Par 3, 4 et 5', '1 coup pour rentrer'],
17: ['Coup final', 'Par 3, 4 et 5', '2 coups pour rentrer'],
18: ['Coup final', 'Par 3, 4 et 5', '3 coups pour rentrer']
};
const x = H[r] || ['', '', '']; return { a: x[0], b: x[1], c: x[2] };
}
crs() { const id = this._crs || (this.state && this.state.course); return COURSE_DATA[id] || COURSE_DATA[SB.parcoursDefaut()]; }
pars() { return this.crs().pars; }
yards() { return this.crs().yards; }
metres() { return METRES(this.crs()); }
hnames() { return this.crs().names; }
indexes() { return this.crs().idx; }
courseCatalog() {
const sum = (a) => a.reduce((x, y) => x + y, 0);
const ok = Object.keys(COURSE_DATA).filter((k) => !COURSE_DATA[k].tourOnly && !COURSE_DATA[k].leagueOnly).map((k) => { const c = COURSE_DATA[k]; const n3 = c.pars.filter((p) => p === 3).length; const n5 = c.pars.filter((p) => p === 5).length; return { id: c.id, name: c.name, short: c.short, place: c.place, country: c.country, par: sum(c.pars), len: sum(METRES(c)), tee: c.tee, plays: c.plays, status: 'ok', n3, n4: 18 - n3 - n5, n5, tip: c.tip, source: c.source || '' }; });
ok.sort((a, b) => b.plays - a.plays);
const soon = COURSE_SOON.map((c) => Object.assign({ len: 0, tee: '', plays: 0, status: 'soon', n3: 0, n4: 0, n5: 0, tip: '', source: '' }, c));
return ok.concat(soon);
}
courseSearch(q) {
const norm = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const n = norm(q).trim(); const all = this.courseCatalog();
if (!n) { return all; }
return all.filter((c) => (norm(c.name) + ' ' + norm(c.place) + ' ' + norm(c.country) + ' ' + norm(c.short)).indexOf(n) >= 0);
}
scVals() {
const P = this.pars(), Y = this.metres(), I = this.indexes(), N = this.hnames(); const o = {}; const sum = (a, f, t) => a.slice(f, t).reduce((x, y) => x + y, 0);
for (let k = 1; k <= 18; k++) { o['hn' + k] = N[k - 1]; }
const put = (pre, arr, fmt, tot) => { let n = 0; for (let k = 1; k <= 21; k++) { let v = ''; if (k <= 9) { v = fmt(arr[k - 1]); } else if (k === 10) { v = tot ? fmt(sum(arr, 0, 9)) : ''; } else if (k <= 19) { v = fmt(arr[k - 2]); } else if (k === 20) { v = tot ? fmt(sum(arr, 9, 18)) : ''; } else { v = tot ? fmt(sum(arr, 0, 18)) : ''; } o[pre + k] = v; n++; } };
put('sp', P, (x) => String(x), true); put('sy', Y, (x) => this.fmt(x), true); put('si', I, (x) => String(x), false);
return o;
}
scPartVals() {
const s = this.state; const played = s.strokes && s.strokes[0] ? s.strokes[0].length : 0; const part = s.scPart || (played > 9 ? 'in' : 'out');
const set = (k) => () => this.setState({ scPart: k });
return { scTblCls: 'sc-' + part, scOutCls: part === 'out' ? 'gc-chip--on' : '', scInCls: part === 'in' ? 'gc-chip--on' : '', scTotCls: part === 'tot' ? 'gc-chip--on' : '', scOutTap: set('out'), scInTap: set('in'), scTotTap: set('tot') };
}
courseVals() {
const c = this.crs(); const tp = this.pars().reduce((a, b) => a + b, 0); const ty = this.metres().reduce((a, b) => a + b, 0);
return { courseName: c.name, courseShort: c.short, courseId: c.id, courseSub: c.place + ' · Par ' + tp + (SB.distances(c.id) ? ' · ' + this.fmt(ty) + ' m (' + c.tee + ')' : ''), courseNameLbl: 'Nom du trou' };
}
chooseCourse(id) { if (!COURSE_DATA[id]) { return false; } try { localStorage.setItem('greencut.course', id); } catch (x) { } this.setState({ course: id }); return true; }
combos() { return {"3": [[1, 1], [2, 6, 12], [3, 6, 13, 16], [4, 6, 13, 17], [5, 6, 13, 18], [3, 7, 12], [4, 7, 13, 16], [5, 7, 13, 17], [6, 7, 13, 18], [2, 5, 16], [3, 5, 17], [4, 5, 18], [2, 9, 12], [3, 9, 13, 16], [4, 9, 13, 17], [5, 9, 13, 18], [2, 10, 14], [3, 10, 15, 16], [4, 10, 15, 17], [5, 10, 15, 18], [2, 8, 16], [3, 8, 17], [4, 8, 18], [3, 11, 12], [4, 11, 13, 16], [5, 11, 13, 17], [6, 11, 13, 18]], "4": [[2, 2, 16], [3, 2, 17], [4, 2, 18], [2, 2, 12], [3, 2, 13, 16], [4, 2, 13, 17], [5, 2, 13, 18], [2, 2, 14], [3, 2, 15, 16], [4, 2, 15, 17], [5, 2, 15, 18], [3, 2, 8, 16], [4, 2, 8, 17], [5, 2, 8, 18], [3, 2, 5, 16], [4, 2, 5, 17], [5, 2, 5, 18], [2, 3, 12], [3, 3, 13, 16], [4, 3, 13, 17], [5, 3, 13, 18], [3, 3, 8, 16], [4, 3, 8, 17], [5, 3, 8, 18], [3, 3, 10, 14], [4, 3, 10, 15, 16], [5, 3, 10, 15, 17], [6, 3, 10, 15, 18], [5, 3, 11, 13, 16], [6, 3, 11, 13, 17], [7, 3, 11, 13, 18], [4, 3, 9, 13, 16], [5, 3, 9, 13, 17], [6, 3, 9, 13, 18], [3, 3, 9, 12], [4, 3, 11, 12], [3, 3, 5, 16], [4, 3, 5, 17], [5, 3, 5, 18], [3, 4, 12], [4, 4, 13, 16], [5, 4, 13, 17], [6, 4, 13, 18], [4, 4, 8, 16], [5, 4, 8, 17], [6, 4, 8, 18], [4, 4, 10, 14], [5, 4, 10, 15, 16], [6, 4, 10, 15, 17], [7, 4, 10, 15, 18], [6, 4, 11, 13, 16], [7, 4, 11, 13, 17], [8, 4, 11, 13, 18], [5, 4, 9, 13, 16], [6, 4, 9, 13, 17], [7, 4, 9, 13, 18], [4, 4, 9, 12], [5, 4, 11, 12], [3, 3, 6, 12], [4, 3, 6, 13, 16], [5, 3, 6, 13, 17], [6, 3, 6, 13, 18], [4, 3, 7, 12], [5, 3, 7, 13, 16], [6, 3, 7, 13, 17], [7, 3, 7, 13, 18], [4, 4, 6, 12], [5, 4, 6, 13, 16], [6, 4, 6, 13, 17], [7, 4, 6, 13, 18], [5, 4, 7, 12], [6, 4, 7, 13, 16], [7, 4, 7, 13, 17], [8, 4, 7, 13, 18], [4, 4, 5, 16], [5, 4, 5, 17], [6, 4, 5, 18], [3, 6, 5, 16], [4, 6, 5, 17], [5, 6, 5, 18], [3, 6, 6, 12], [4, 6, 6, 13, 16], [5, 6, 6, 13, 17], [6, 6, 6, 13, 18], [4, 6, 7, 12], [5, 6, 7, 13, 16], [6, 6, 7, 13, 17], [7, 6, 7, 13, 18], [3, 6, 8, 16], [4, 6, 8, 17], [5, 6, 8, 18], [3, 6, 9, 12], [4, 6, 9, 13, 16], [5, 6, 9, 13, 17], [6, 6, 9, 13, 18], [3, 6, 10, 14], [4, 6, 10, 15, 16], [5, 6, 10, 15, 17], [6, 6, 10, 15, 18], [4, 6, 11, 12], [5, 6, 11, 13, 16], [6, 6, 11, 13, 17], [7, 6, 11, 13, 18], [4, 7, 5, 16], [5, 7, 5, 17], [6, 7, 5, 18], [4, 7, 6, 12], [5, 7, 13, 16], [6, 7, 6, 13, 17], [7, 7, 6, 13, 18], [5, 7, 7, 12], [6, 7, 7, 13, 16], [7, 7, 7, 13, 17], [8, 7, 7, 13, 18], [4, 7, 8, 16], [5, 7, 8, 17], [6, 7, 8, 18], [4, 7, 9, 12], [5, 7, 9, 13, 16], [6, 7, 9, 13, 17], [7, 7, 9, 13, 18], [4, 7, 10, 14], [5, 7, 10, 15, 16], [6, 7, 15, 17], [7, 7, 10, 15, 18], [5, 7, 11, 12], [6, 7, 11, 13, 16], [7, 7, 11, 13, 17], [8, 7, 11, 13, 18]], "5": [[2, 2, 12], [3, 2, 13, 16], [4, 2, 13, 17], [5, 2, 13, 18], [2, 2, 14], [3, 2, 15, 16], [4, 2, 15, 17], [5, 2, 15, 18], [3, 2, 8, 16], [4, 2, 8, 17], [5, 2, 8, 18], [3, 2, 5, 16], [4, 2, 5, 17], [5, 2, 5, 18], [3, 3, 6, 12], [4, 3, 6, 13, 16], [5, 3, 6, 13, 17], [6, 3, 6, 13, 18], [4, 3, 6, 10, 14], [5, 3, 6, 10, 15, 16], [6, 3, 6, 10, 15, 17], [7, 3, 6, 10, 15, 18], [4, 3, 6, 8, 16], [5, 3, 6, 8, 17], [6, 3, 6, 8, 18], [4, 3, 6, 5, 16], [5, 3, 6, 5, 17], [6, 3, 6, 5, 18], [4, 3, 7, 12], [5, 3, 7, 13, 16], [6, 3, 7, 13, 17], [7, 3, 7, 13, 18], [5, 3, 7, 10, 14], [6, 3, 7, 10, 15, 16], [7, 3, 7, 10, 15, 17], [8, 3, 7, 10, 15, 18], [5, 3, 7, 8, 16], [6, 3, 7, 8, 17], [7, 3, 7, 8, 18], [5, 3, 7, 5, 16], [6, 3, 7, 5, 17], [7, 3, 7, 5, 18], [4, 3, 9, 8, 16], [5, 3, 9, 8, 17], [6, 3, 9, 8, 18], [4, 3, 9, 5, 16], [5, 3, 9, 5, 17], [6, 3, 9, 5, 18], [4, 3, 9, 9, 12], [5, 3, 9, 9, 13, 16], [6, 3, 9, 9, 13, 17], [7, 3, 9, 9, 13, 18], [5, 3, 9, 11, 12], [6, 3, 11, 11, 12], [6, 3, 9, 11, 13, 16], [7, 3, 9, 11, 13, 17], [8, 3, 9, 11, 13, 18], [7, 3, 11, 11, 13, 16], [8, 3, 11, 11, 13, 17], [9, 3, 11, 11, 13, 18], [4, 3, 9, 10, 14], [5, 3, 11, 10, 14], [5, 3, 9, 10, 15, 16], [6, 3, 9, 10, 15, 17], [7, 3, 9, 10, 15, 18], [6, 3, 11, 10, 15, 16], [7, 3, 11, 10, 15, 17], [8, 3, 11, 10, 15, 18], [5, 3, 11, 8, 16], [6, 3, 11, 8, 17], [7, 3, 11, 8, 18], [5, 3, 11, 5, 16], [6, 3, 11, 5, 17], [7, 3, 11, 5, 18], [5, 3, 11, 9, 12], [6, 3, 11, 9, 13, 16], [7, 3, 11, 9, 13, 17], [8, 3, 11, 9, 13, 18], [4, 4, 6, 12], [5, 4, 6, 13, 16], [6, 4, 6, 13, 17], [7, 4, 6, 13, 18], [5, 4, 6, 10, 14], [6, 4, 6, 10, 15, 16], [7, 4, 6, 10, 15, 17], [8, 4, 6, 10, 15, 18], [5, 4, 6, 8, 16], [6, 4, 6, 8, 17], [7, 4, 6, 8, 18], [5, 4, 6, 5, 16], [6, 4, 6, 5, 17], [7, 4, 6, 5, 18], [5, 4, 7, 12], [6, 4, 7, 13, 16], [7, 4, 7, 13, 17], [8, 4, 7, 13, 18], [6, 4, 7, 10, 14], [7, 4, 7, 10, 15, 16], [8, 4, 7, 10, 15, 17], [9, 4, 7, 10, 15, 18], [6, 4, 7, 8, 16], [7, 4, 7, 8, 17], [8, 4, 7, 8, 18], [6, 4, 7, 5, 16], [7, 4, 7, 5, 17], [8, 4, 7, 5, 18], [5, 4, 9, 8, 16], [6, 4, 9, 8, 17], [7, 4, 9, 8, 18], [5, 4, 9, 5, 16], [6, 4, 9, 5, 17], [7, 4, 9, 5, 18], [5, 4, 9, 9, 12], [6, 4, 9, 9, 13, 16], [7, 4, 9, 9, 13, 17], [8, 4, 9, 9, 13, 18], [6, 4, 9, 11, 12], [7, 4, 11, 11, 12], [7, 4, 9, 11, 13, 16], [8, 4, 9, 11, 13, 17], [9, 4, 9, 11, 13, 18], [8, 4, 11, 11, 13, 16], [9, 4, 11, 11, 13, 17], [5, 4, 9, 10, 14], [6, 4, 11, 10, 14], [6, 4, 9, 10, 15, 16], [7, 4, 9, 10, 15, 17], [8, 4, 9, 10, 15, 18], [7, 4, 11, 10, 15, 16], [8, 4, 11, 10, 15, 17], [9, 4, 11, 10, 15, 18], [6, 4, 11, 8, 16], [7, 4, 11, 8, 17], [8, 4, 11, 8, 18], [6, 4, 11, 5, 16], [7, 4, 11, 5, 17], [8, 4, 11, 5, 18], [6, 4, 11, 9, 12], [7, 4, 11, 9, 13, 16], [8, 4, 11, 9, 13, 17], [9, 4, 11, 9, 13, 18], [3, 6, 6, 12], [4, 6, 6, 13, 16], [5, 6, 6, 13, 17], [6, 6, 6, 13, 18], [4, 6, 6, 10, 14], [5, 6, 6, 10, 15, 16], [6, 6, 6, 10, 15, 17], [7, 6, 6, 10, 15, 18], [4, 6, 6, 8, 16], [5, 6, 6, 8, 17], [6, 6, 6, 8, 18], [4, 6, 6, 5, 16], [5, 6, 6, 5, 17], [6, 6, 6, 5, 18], [4, 6, 7, 12], [5, 6, 7, 13, 16], [6, 6, 7, 13, 17], [7, 6, 7, 13, 18], [5, 6, 7, 10, 14], [6, 6, 7, 10, 15, 16], [7, 6, 7, 10, 15, 17], [8, 6, 7, 10, 15, 18], [5, 6, 7, 8, 16], [6, 6, 7, 8, 17], [7, 6, 7, 8, 18], [5, 6, 7, 5, 16], [6, 6, 7, 5, 17], [7, 6, 7, 5, 18], [4, 6, 9, 5, 16], [5, 6, 9, 5, 17], [6, 6, 9, 5, 18], [4, 6, 9, 8, 16], [5, 6, 9, 8, 17], [6, 6, 9, 8, 18], [5, 6, 11, 5, 16], [6, 6, 11, 5, 17], [7, 6, 11, 5, 18], [5, 6, 11, 8, 16], [6, 6, 11, 8, 17], [7, 6, 11, 8, 18], [4, 7, 6, 12], [5, 7, 6, 13, 16], [6, 7, 6, 13, 17], [7, 7, 6, 13, 18], [5, 7, 6, 10, 14], [6, 7, 6, 10, 15, 16], [7, 7, 6, 10, 15, 17], [8, 7, 6, 10, 15, 18], [5, 7, 6, 8, 16], [6, 7, 6, 8, 17], [7, 7, 6, 8, 18], [5, 7, 6, 5, 16], [6, 7, 6, 5, 17], [7, 7, 6, 5, 18], [5, 7, 7, 12], [6, 7, 7, 13, 16], [7, 7, 7, 13, 17], [8, 7, 7, 13, 18], [6, 7, 7, 10, 14], [7, 7, 7, 10, 15, 16], [8, 7, 7, 10, 15, 17], [9, 7, 7, 10, 15, 18], [6, 7, 7, 8, 16], [7, 7, 7, 8, 17], [8, 7, 7, 8, 18], [6, 7, 7, 5, 16], [7, 7, 7, 5, 17], [8, 7, 7, 5, 18], [5, 7, 9, 5, 16], [6, 7, 9, 5, 17], [7, 7, 9, 5, 18], [5, 7, 9, 8, 16], [6, 7, 9, 8, 17], [7, 7, 9, 8, 18], [6, 7, 11, 5, 16], [7, 7, 11, 5, 17], [8, 7, 11, 5, 18], [6, 7, 11, 8, 16], [7, 7, 11, 8, 17], [8, 7, 11, 8, 18]]}; }
families() { return [[2, 3, 4], [3, 6, 9], [16, 17, 18], [5, 6, 7], [1, 12, 14], [10, 14, 15], [4, 7, 11], [5, 8, 13, 15], [8, 9, 10, 11]]; }
oppNames() { return this._opp || ['Fairway_Fox', 'BirdieBandit', 'Dune_Queen', 'Sunset_Sam', 'Caddy_Kid', 'Links_Lou', 'Mulligan_Max']; }
isHuman(i) { return i === 0 || !!(this._humans && this._humans[i]); }
nP() { return NP; }
minP() { return MIN_P; }
maxP() { return MAX_P; }
oppBrands() { const B = this.oppBrands0(); return this._mpProf ? B.map((x, k) => { const p = this._mpProf[k + 1]; return p ? this.marqueRecue(p.ball) : x; }) : B; }
oppBrands0() { return ['CALLAWAY', 'TAYLORMADE', 'SRIXON', 'TITLEIST', 'BRIDGESTONE', 'CALLAWAY', 'TAYLORMADE']; }
// V94 : golf et balle d'un vrai joueur, reçus avec sa place (_mpProf, tourné dans mon repère) ; information absente : rien
marqueRecue(b) { return b; }
golfDe(i) { const p = this._mpProf && this._mpProf[i]; return p ? texteCourt(p.golf) : 'Joueur simulé'; }
fmt(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); }
signed(n) { return n === 0 ? 'E' : (n > 0 ? '+' + n : '−' + Math.abs(n)); }
term(rel, par) {
const c = par + rel;
if (c <= 1) return 'Trou en 1';
return ['Albatross', 'Eagle', 'Birdie', 'Par', 'Bogey', 'Double bogey', 'Triple bogey', 'Quadruple bogey'][rel + 3] || 'Quadruple bogey';
}
// EVO 19 (V84) : le score de golf bien visible à la table. Une seule correspondance score → terme, couleur, symbole,
// utilisée par la table (classique, Somabay World Cup 2027 Tour, League ; ordinateur et mobile) et par la carte de score.
// rel : écart au par de la combinaison (null = aucune combinaison, le trou vaudrait par + 4). o.folded : couché (+ 1, au plus par + 4).
// V85 : bouton de mise sur mobile en deux lignes fixes : le mot en haut, le montant en petit dessous
btnTwo(label) { const m = /^(Suivre|Relancer|Miser|Checker|Tapis)\s*(.*)$/.exec(String(label || '')); return m ? [m[1], m[2] || ''] : [String(label || ''), '']; }

scoreLook(rel, par, o) {
const opt = o || {}; const P = { condor: ['#a78bfa', 'oo'], albatros: ['#a78bfa', 'oo'], eagle: ['#ffd166', 'oo'], birdie: ['#5eead4', 'o'], par: ['#e5e5e5', ''], bogey: ['#fb923c', 's'], double: ['#ef4444', 'ss'], none: ['#8f84ad', ''] };
const none = rel === null || rel === undefined; const base = none ? par + 4 : par + rel; const pen = !!opt.folded && !none;
const strokes = pen ? Math.min(par + 4, base + 1) : base; const r = strokes - par;
const keyOf = (x) => (x <= -4 ? 'condor' : x === -3 ? 'albatros' : x === -2 ? 'eagle' : x === -1 ? 'birdie' : x === 0 ? 'par' : x === 1 ? 'bogey' : 'double');
const key = none ? 'none' : keyOf(r); const cs = (n) => n + ' coup' + (n > 1 ? 's' : '');
const term = none ? 'Aucune combinaison pour l’instant' : this.term(r, par);
const sub = none ? 'Sans combinaison : +4 sur ce Par ' + par + ' · ' + cs(strokes) : (r === 0 ? 'Égal au par sur ce Par ' + par + ' · ' + cs(strokes) : (r < 0 ? '−' + Math.abs(r) : '+' + r) + ' sur ce Par ' + par + ' · ' + cs(strokes));
const penTxt = pen ? this.term(base - par, par) + ' + 1 pénalité (couché) = ' + this.term(r, par) : (opt.folded && none ? '+ 1 pénalité (couché) : le trou vaut au plus par + 4' : '');
return { key, term, color: P[key][0], sym: P[key][1], strokes, rel: none ? null : r, base, sub, pen, penTxt, none };
}
// Contenu du bloc « score » de la table (EVO 19) : objectif avant le flop, terme, symbole, enchaînement golf en pastilles, ligne poker.
scoreView(hand, vis, par, o) {
const opt = o || {}; const CD = this.cards(); const pre = !opt.done && vis.length === 0;
const ev = this.evalPlayer(hand, vis, par); const bdg = this.badges(hand, vis, ev);
const used = { hand: hand.map((r, k) => !!(bdg.g.hand[k] || bdg.p.hand[k])), comm: vis.map((r, k) => !!(bdg.g.comm[k] || bdg.p.comm[k])) };
const has = !pre && ev.type !== null;
const pkRel = ev.pkName ? (ev.pkName === 'Carré' ? null : { 'Paire': 1, 'Double paire': 0, 'Série de 3': 0, 'Brelan': -1, 'Série de 4': -2, 'Full': -2 }[ev.pkName]) : null;
const pkR = ev.pkName === 'Carré' ? (ev.type === 'poker' ? ev.rel : null) : pkRel;
const pkLine = ev.pkName && (ev.type === 'poker' || ev.type === 'golf') ? ev.pkName + (pkR === null || pkR === undefined ? '' : ' · ' + (pkR === 0 ? 'par' : (pkR > 0 ? '+' : '−') + Math.abs(pkR) + ' coup' + (Math.abs(pkR) > 1 ? 's' : ''))) : '';
const chain = ev.chain ? ev.chain.map((r, n) => ({ n: String(n + 1), name: CD[r][0], last: n === ev.chain.length - 1 })) : [];
const ph = this.parHint(hand, par);
let L;
if (pre) { L = { key: 'goal', term: 'Par ' + par + ' · visez le Birdie', color: '#e5e5e5', sym: '', strokes: par - 1, sub: ph.short, penTxt: '', none: false, pen: false }; }
else { L = this.scoreLook(ev.rel, par, { folded: !!opt.folded }); if (L.none && opt.done) { L.term = 'Aucune combinaison'; } }
const sig = L.key + '|' + L.term; if (this._sbSig !== sig) { this._sbFlip = !this._sbFlip; this._sbSig = sig; }
return { pre, has, key: L.key, term: L.term, color: L.color, sym: L.sym, symN: L.sym ? String(L.strokes) : '', sub: L.sub, penTxt: L.penTxt, chain, hasChain: chain.length > 0, pkLine, hasPk: !!pkLine, used, dim: has, anim: this._sbFlip ? 'sba' : 'sbb', ev, bdg };
}
initial(keep) {
if (this._pace === undefined) { this._pace = typeof document !== 'undefined' && !(typeof window !== 'undefined' && (window.GREENCUT_NOPACE || (window.location && /[?&]nopace/.test(window.location.search || '')))); }
if (keep && keep.nP) { NP = Math.max(MIN_P, Math.min(MAX_P, Math.round(keep.nP) || 6)); }
let ps = 'MaxFairway'; try { const q = localStorage.getItem('greencut.pseudo'); if (q) { ps = q; } } catch (x) { ps = 'MaxFairway'; }
let snd = { on: true, vol: 60 }; try { const q = JSON.parse(localStorage.getItem('greencut.sound') || 'null'); if (q) { snd = { on: q.on !== false, vol: typeof q.vol === 'number' ? q.vol : 60 }; } } catch (x) { snd = { on: true, vol: 60 }; }
const prf = profileGet();
let lvl = 'deb'; try { const d = JSON.parse(localStorage.getItem('greencut.parcours') || '{}'); if (d.expert || d['3a']) { lvl = 'exp'; } } catch (x) { lvl = 'deb'; }
let crsId = (keep && keep.course) || SB.parcoursDefaut(); if (!(keep && keep.course)) { try { const q = localStorage.getItem('greencut.course'); if (q && COURSE_DATA[q]) { crsId = q; } } catch (x) { crsId = SB.parcoursDefaut(); } }
const s = {
course: crsId, screen: 'table', gateHide: false, nP: NP, sortBy: 'net', soundOn: snd.on, sndVol: snd.vol, av: prf.av, pseudo: ps, pseudoDraft: ps, pseudoMsg: '', why: '', club: prf.club, ball: prf.ball, golf: prf.golf, league: prf.league,
games: 1, gate: false, regle: false, finJetons: 0, finAvant: 0, reload: false, fees: 1250, pts: 8400, dir: 'f2p', amt: this.navCommune() ? 100 : 300, expired: false, feesMsg: '',
hist: [ { a: 'Partie 1 : mise de départ', t: 'À l’instant', d: '−10 000 pts', e: '', cls: 'hf' }, { a: 'Points du jeu → fees', t: 'Aujourd’hui · 19:12', d: '−12 000 pts', e: '+120 fees', cls: 'hp' }, { a: 'Fees → points du jeu', t: '12 nov. · 21:40', d: '−200 fees', e: '+20 000 pts', cls: 'hf' } ],
quit: false, askQuit: false, tuto: false, moreOpt: false, aidDetail: false, stacks: Z(10000), strokes: Array.from({ length: NP }, () => []), hole: 1, prevPos: null, trend: {}, help: lvl === 'deb', level: lvl
};
s.tour = false; s.lg = ''; s.tourDone = false; s.fresh = false;
if (!keep && typeof document !== 'undefined') { const sv = this.gameLoad(); if (sv) { NP = Math.max(MIN_P, Math.min(MAX_P, sv.stacks.length)); return sv; } }
if (!keep && typeof document !== 'undefined') { const tk = this.tourStart(); if (tk) { Object.assign(s, tk); } else if (WALLET.saved()) { const w = WALLET.get(); Object.assign(s, { pts: w.pts, fees: w.fees, gate: true, fresh: true, hist: HIST.get() }); } }
if (!keep && typeof window !== 'undefined' && window.location) { const g = /[?&]go=(profil|fees|card|board)\b/.exec(window.location.search || ''); if (g && (g[1] !== 'fees' || this.navCommune())) { s.screen = g[1]; if (!s.gate && !s.tour) { const w = WALLET.get(); Object.assign(s, { pts: w.pts, fees: w.fees, gate: true, fresh: true, hist: HIST.get() }); } } } // V63 : profil, carte ou classement ouverts depuis le menu sans partie en cours : aucune main lancée en arrière-plan (sinon tout lien demandait « Quitter la table ? »)
if (keep) { Object.assign(s, keep); }
this._crs = s.course; try { Object.assign(s, this.deal(s.stacks, 1, s.strokes, Z(0)), { raiseTo: 200 }); } finally { this._crs = null; }
if (typeof window !== 'undefined' && window.GreencutMP && window.location && /[?&]mp=/.test(window.location.search || '') && !this._mpTried) { this._mpTried = true; setTimeout(() => { window.GreencutMP.autoAttach(this); }, 0); }
return s;
}
parHint(hand, par) {
const CB = this.combos()[par]; const CD = this.cards();
const useful = (r) => CB.some((c) => c.slice(1).indexOf(r) >= 0);
const uniq = hand.filter((r, i) => hand.indexOf(r) === i); const n = hand.filter(useful).length;
const short = n === 2 ? '✓ 2 cartes utiles' : (n === 1 ? '✓ 1 carte utile' : '✗ aucune carte utile au golf');
const long = 'Sur ce Par ' + par + ' : ' + uniq.map((r) => CD[r][0] + (useful(r) ? ' sert' : ' ne sert à aucune combinaison golf')).join(', ') + '.';
return { n, short, long };
}
// ---------- moteur de jeu ----------
evalPlayer(hand, comm, par) {
const all = hand.concat(comm); const cnt = {};
all.forEach((r) => { cnt[r] = (cnt[r] || 0) + 1; });
const CB = this.combos()[par]; const CD = this.cards();
let golf = null; let chain = null; let altChain = null; let hiH = -1;
for (let n = 0; n < CB.length; n++) {
const c = CB[n]; const need = {}; let ok = true; let inHand = false;
for (let k = 1; k < c.length; k++) { need[c[k]] = (need[c[k]] || 0) + 1; }
let hh = -1;
for (const r in need) { if ((cnt[r] || 0) < need[r]) { ok = false; break; } if (hand.indexOf(Number(r)) >= 0) { inHand = true; hh = Math.max(hh, Number(r)); } }
if (ok && inHand) {
if (golf === null || c[0] < golf) { golf = c[0]; chain = c.slice(1); altChain = null; hiH = hh; }
else if (c[0] === golf && chain.join() !== c.slice(1).join()) { /* REG-01 : même score, on garde la combinaison qui utilise la carte la plus haute de la main ; même carte : « ou aussi » */
if (hh > hiH) { chain = c.slice(1); altChain = null; hiH = hh; } else if (hh === hiH && altChain === null) { altChain = c.slice(1); } }
}
}
let pk = null; let pn = '';
const HI = { 'Paire': 1, 'Double paire': 2, 'Série de 3': 3, 'Brelan': 4, 'Série de 4': 5, 'Full': 6, 'Carré': 7 }; let pkH = 0; let pkName = ''; let pkSet = {};
const upd = (rel, name, set) => { if (HI[name] > pkH) { pkH = HI[name]; pkName = name; pkSet = set || {}; } if (pk === null || rel < pk) { pk = rel; pn = name; } };
const inH = (r) => hand.indexOf(r) >= 0;
const ranks = Object.keys(cnt).map(Number);
const pairs = ranks.filter((r) => cnt[r] >= 2); const trips = ranks.filter((r) => cnt[r] >= 3); const quads = ranks.filter((r) => cnt[r] >= 4);
quads.forEach((r) => { if (inH(r)) { upd(r === 1 && par === 5 ? 1 - par : (par === 5 ? -3 : 1 - par), 'Carré', { [r]: 4 }); } });
trips.forEach((t) => { pairs.forEach((p) => { if (p !== t && (inH(t) || inH(p))) { upd(-2, 'Full', { [t]: 3, [p]: 2 }); } }); if (inH(t)) { upd(-1, 'Brelan', { [t]: 3 }); } });
if (pairs.length >= 2 && pairs.some(inH)) { const ds = {}; pairs.forEach((r) => { ds[r] = 2; }); upd(0, 'Double paire', ds); }
if (pairs.some(inH)) { upd(1, 'Paire', { [pairs.filter(inH)[0]]: 2 }); }
this.families().forEach((f) => { if (f.every((r) => cnt[r]) && f.some(inH)) { const fs = {}; f.forEach((r) => { fs[r] = 1; }); upd(f.length === 4 ? -2 : 0, 'Série de ' + f.length, fs); } });
const golfRel = golf === null ? null : Math.min(golf - par, 4);
let type = null; let rel = null; let label = 'Aucune combinaison pour l’instant';
if (golfRel !== null && (pk === null || golfRel <= pk)) { type = 'golf'; rel = golfRel; label = chain.map((r) => CD[r][0]).join(' → '); }
else if (pk !== null) { type = 'poker'; rel = pk; label = pn + ' (poker)'; }
const PR = { 'Paire': 1, 'Double paire': 0, 'Série de 3': 0, 'Brelan': -1, 'Série de 4': -2, 'Full': -2 }; const pkRel = pkName === 'Carré' ? pk : (pkName ? PR[pkName] : null);
const pkTxt = pkName ? pkName + ' = ' + this.term(pkRel, par) + ' (' + (par + pkRel) + ' coups)' : '';
return { rel, type, label, pkH, pkName, pkTxt, chain: type === 'golf' ? chain : null, altLabel: type === 'golf' && altChain ? altChain.map((r) => CD[r][0]).join(' → ') : '', pkSet };
}
// ---------- multijoueur (test) : vues par joueur ----------
mpRot(arr, k) { return arr.map((x, i) => arr[(i + k) % arr.length]); }
mpViewFor(k, worldNames) {
const s = this.state; const n = NP; const ri = (x) => (x - k + n) % n; const R = (a) => this.mpRot(a, k);
const names = []; for (let i = 1; i < n; i++) { names.push(worldNames[(i + k) % n]); }
const keep = this._opp; const keepOn = this._mpOn; this._opp = names; this._mpOn = false;
try {
const mk = (h) => { const g = JSON.parse(JSON.stringify(h)); ['out', 'hands', 'rb', 'tot', 'folded', 'allin', 'acted', 'status', 'tag', 'rec', 'reveal', 'gains', 'ab', 'bf', 'eh'].forEach((f) => { if (Array.isArray(g[f])) { g[f] = R(g[f]); } }); g.dealer = ri(g.dealer); g.turn = ri(g.turn); return g; };
if (s.h.phase === 'done' && s.pre) {
const p = s.pre; const out = this.showdown(mk(p.h), R(p.st), [], R(p.strokes));
return { h: out.h, stacks: out.stacks, strokes: out.strokes, tableMsg: out.tableMsg, why: out.why, log: [], hole: s.hole, nP: n, names, turnSeat: -1 };
}
const h2 = mk(s.h); const mine = s.turnSeat === k; const st2 = R(s.stacks);
if (mine) { h2.status[0] = 'À VOUS'; } else if (h2.status[0] === 'À JOUER') { h2.status[0] = 'EN JEU'; }
const minTo = h2.cur === 0 ? 200 : h2.cur + h2.minRaise;
return { h: h2, stacks: st2, strokes: R(s.strokes), tableMsg: mine ? this.startMsg(h2) : (s.turnSeat >= 0 ? 'Tour de ' + worldNames[s.turnSeat] + '…' : ''), raiseTo: Math.min(minTo, h2.rb[0] + st2[0]), why: s.why || '', log: [], hole: s.hole, nP: n, names, turnSeat: mine ? 0 : (s.turnSeat >= 0 ? ri(s.turnSeat) : -1) };
} finally { this._opp = keep; this._mpOn = keepOn; }
}
mpApplyView(v) {
const s = this.state; const upd = { aiPending: false, h: v.h, stacks: v.stacks, strokes: v.strokes, tableMsg: v.tableMsg, why: v.why || '', log: v.log || [], hole: v.hole, turnSeat: v.turnSeat };
if (typeof v.raiseTo === 'number') { upd.raiseTo = v.raiseTo; }
this._opp = v.names;
if (s.h && v.hole !== s.hole && s.h.phase === 'done') {
const mkPos = (md) => { const m = {}; this.board(md).rows.forEach((r, k) => { m[r.i] = k + 1; }); return m; }; const cur = { net: mkPos('net'), brut: mkPos('brut') }; const trend = { net: {}, brut: {} };
if (s.prevPos) { ['net', 'brut'].forEach((md) => { Object.keys(cur[md]).forEach((kk) => { trend[md][kk] = s.prevPos[md][kk] - cur[md][kk]; }); }); }
upd.prevPos = cur; upd.trend = trend;
}
this.setState(upd);
}
badges(hand, vis, ev) {
const g = { hand: [0, 0], comm: [0, 0, 0, 0, 0] }; const p = { hand: [false, false], comm: [false, false, false, false, false] };
const used = { hand: [false, false], comm: [false, false, false, false, false] };
const take = (r, flag) => { for (let k = 0; k < 2; k++) { if (hand[k] === r && !used.hand[k]) { used.hand[k] = true; return ['hand', k]; } } for (let k = 0; k < vis.length; k++) { if (vis[k] === r && !used.comm[k]) { used.comm[k] = true; return ['comm', k]; } } return null; };
if (ev.chain) { ev.chain.forEach((r, n) => { const t = take(r); if (t) { g[t[0]][t[1]] = n + 1; } }); }
const usedP = { hand: [false, false], comm: [false, false, false, false, false] };
const needP = Object.assign({}, ev.pkSet || {});
if (ev.pkName && (ev.type === 'poker' || ev.type === 'golf')) {
Object.keys(needP).forEach((rk) => { const r = Number(rk); let n = needP[rk]; for (let k = 0; k < 2 && n > 0; k++) { if (hand[k] === r && !usedP.hand[k]) { usedP.hand[k] = true; p.hand[k] = true; n--; } } for (let k = 0; k < vis.length && n > 0; k++) { if (vis[k] === r && !usedP.comm[k]) { usedP.comm[k] = true; p.comm[k] = true; n--; } } });
}
return { g, p };
}
parts() { const cols = ['#ffd166', '#ff4fa3', '#5eead4', '#ffffff', '#ff7a3d', '#9b5de5']; const out = []; for (let i = 0; i < 48; i++) { const a = (i / 48) * Math.PI * 2 + (i % 3) * 0.13; const d = 160 + ((i * 53) % 260); out.push({ dx: Math.round(Math.cos(a) * d), dy: Math.round(Math.sin(a) * d * 0.8), c: cols[i % NP], dl: ((i * 37) % 30) / 100, sz: 6 + ((i * 7) % 9) }); } return out; }
roundName(r) { return ['Pré-flop', 'Flop', 'Turn', 'River'][r]; } // V94 : sans le mot « Tour » (réservé au tour d'un tournoi)
// V94 : rang en toutes lettres : « 1er », « 6e », « 2e ex æquo » (T2)
rankTxt(pos) { const m = /^(T?)(\d+)$/.exec(String(pos)); return m ? m[2] + (m[2] === '1' ? 'er' : 'e') + (m[1] ? ' ex æquo' : '') : String(pos); }
shownCount(r) { return [0, 3, 4, 5][r]; }
round50(x) { return Math.max(0, Math.round(x / 50) * 50); }
strength(hand, comm, par, round) {
if (round === 0) { const avg = (hand[0] + hand[1]) / 2; return (avg - 9) / 3 - (hand[0] === hand[1] ? 1.5 : 0) + (Math.random() * 1.2 - 0.6); }
const e = this.evalPlayer(hand, comm, par);
return (e.rel === null ? 5 : e.rel) + (Math.random() * 1.6 - 0.8);
}
put(h, st, i, amount) { const a = Math.max(0, Math.min(amount, st[i])); st[i] -= a; h.rb[i] += a; h.tot[i] += a; h.pot += a; if (st[i] === 0) { h.allin[i] = true; } return a; }
nm(i) { return i === 0 ? 'Vous' : this.oppNames()[i - 1]; }
nextActor(h) {
for (let k = 0; k < NP; k++) { const i = (h.turn + k) % NP; if (h.folded[i] || h.allin[i]) { continue; } if (!h.acted[i] || h.rb[i] < h.cur) { return i; } }
return -1;
}
apply(h, st, log, i, kind, to) {
const nm = this.nm(i);
if (kind === 'fold') { h.folded[i] = true; h.status[i] = 'COUCHÉ'; log.push({ a: nm + (i ? ' se couche' : ' vous couchez'), b: '' }); }
else if (kind === 'check') { h.acted[i] = true; h.status[i] = 'CHECK'; log.push({ a: nm + (i ? ' checke' : ' checkez'), b: '' }); }
else if (kind === 'call') { const a = this.put(h, st, i, h.cur - h.rb[i]); h.acted[i] = true; h.status[i] = h.allin[i] ? 'TAPIS ' + this.fmt(h.rb[i]) : 'SUIVI ' + this.fmt(h.rb[i]); log.push({ a: nm + (i ? ' suit' : ' suivez') + (h.allin[i] ? ' (tapis)' : ''), b: this.fmt(a) }); }
else {
const max = h.rb[i] + st[i]; const target = Math.min(to, max);
if (target <= h.cur) { this.apply(h, st, log, i, 'call'); return; }
const was = h.cur; const size = target - was; const a = this.put(h, st, i, target - h.rb[i]);
if (size >= h.minRaise) { h.minRaise = size; for (let j = 0; j < NP; j++) { if (j !== i) { h.acted[j] = false; } } }
h.cur = target; h.acted[i] = true; if (was > 0) { h.raises += 1; }
h.status[i] = h.allin[i] ? 'TAPIS ' + this.fmt(target) : (was > 0 ? 'RELANCE ' : 'MISE ') + this.fmt(target);
log.push({ a: nm + (h.allin[i] ? (i ? ' fait tapis' : ' faites tapis') : (was > 0 ? (i ? ' relance à ' : ' relancez à ') : (i ? ' mise ' : ' misez ')) + this.fmt(target)), b: this.fmt(a) });
}
h.turn = (i + 1) % NP;
}
aiAct(h, st, log, i) {
const vis = h.comm.slice(0, this.shownCount(h.round)); const str = this.strength(h.hands[i], vis, h.par, h.round);
const toCall = h.cur - h.rb[i]; const stack = st[i]; const rnd = Math.random(); const minTo = h.cur === 0 ? 200 : h.cur + h.minRaise;
if (toCall <= 0) {
if ((str <= -0.75 && rnd < 0.6) || rnd < 0.03) { const cap = str <= -2 ? stack : this.round50(Math.max(minTo, stack * 0.3)); const to = Math.min(Math.max(minTo, this.round50(h.pot * (0.3 + Math.random() * 0.35))), h.rb[i] + cap); this.apply(h, st, log, i, 'raise', to >= h.rb[i] + stack * 0.9 ? h.rb[i] + stack : to); }
else { this.apply(h, st, log, i, 'check'); }
return;
}
const odds = toCall / (h.pot + toCall); const heavy = toCall > stack * 0.4; const limit = (h.round === 0 ? 1.15 : [0, 2.7, 2 , 1.5][h.round]) - odds * 3.8 - (heavy ? 1 : 0);
const strong = (str <= -1.75 && rnd < 0.5) || rnd < 0.02;
if (str <= limit || (rnd > 0.97 && !heavy)) {
if (strong && h.raises < 2 && stack > toCall) { const to = Math.min(h.cur + Math.max(h.minRaise, this.round50(h.pot * (0.4 + Math.random() * 0.4))), h.rb[i] + this.round50(Math.max(stack * 0.4, h.cur - h.rb[i] + h.minRaise))); this.apply(h, st, log, i, 'raise', to >= h.rb[i] + stack * 0.9 ? h.rb[i] + stack : to); }
else { this.apply(h, st, log, i, 'call'); }
} else { this.apply(h, st, log, i, 'fold'); }
}
startMsg(h) {
const toCall = Math.max(0, h.cur - h.rb[0]);
return this.roundName(h.round) + ' · pot ' + this.fmt(h.pot) + ' · ' + (toCall > 0 ? 'à suivre : ' + this.fmt(toCall) + '. Suivre, relancer, tapis ou vous coucher ?' : 'personne n’a misé. Checker, miser, tapis ou vous coucher ?');
}
run(h, st, log, strokes) {
for (let guard = 0; guard < 400; guard++) {
const alive = []; for (let i = 0; i < NP; i++) { if (!h.folded[i]) { alive.push(i); } }
if (alive.length === 1) { return this.showdown(h, st, log, strokes); }
const able = alive.filter((i) => !h.allin[i]);
let who = this.nextActor(h);
if (able.length <= 1 && (able.length === 0 || h.rb[able[0]] >= h.cur)) { who = -1; }
if (who === -1) {
if (h.round === 3 || able.length <= 1) { if (h.round < 3) { log.push({ a: 'Les cartes restantes sont posées', b: '' }); } return this.showdown(h, st, log, strokes); }
h.round += 1; h.cur = 0; h.minRaise = 200; h.raises = 0; h.rb = Z(0); h.acted = Z(false); h.turn = (h.dealer + 1) % NP;
const CD = this.cards(); const from = this.shownCount(h.round - 1); const to = this.shownCount(h.round);
log.push({ a: this.roundName(h.round) + ' : ' + h.comm.slice(from, to).map((r) => CD[r][0]).join(', '), b: '' });
for (let i = 0; i < NP; i++) { if (!h.folded[i] && !h.allin[i]) { h.status[i] = i === 0 ? 'À VOUS' : 'EN JEU'; } }
continue;
}
if (this.isHuman(who)) { const minTo = h.cur === 0 ? 200 : h.cur + h.minRaise; if (who === 0) { h.status[0] = 'À VOUS'; } else { h.status[who] = 'À JOUER'; } return { h, stacks: st, log, strokes, tableMsg: who === 0 ? this.startMsg(h) : 'Tour de ' + this.nm(who) + '…', raiseTo: Math.min(minTo, h.rb[who] + st[who]), turnSeat: who, aiPending: false }; }
if (this._pace) { const tok = (this._tok = (this._tok || 0) + 1); h.tok = tok; setTimeout(() => { this.aiStep(tok); }, this._paceMs || 750); return { h, stacks: st, log, strokes, tableMsg: 'Tour de ' + this.nm(who) + '…', turnSeat: who, aiPending: true }; }
this.aiAct(h, st, log, who);
}
}
deal(stacks, hole, strokes, recIn, prev) {
const rc = (recIn || Z(0)).slice(); const st = stacks.slice(); const par = this.pars()[hole - 1]; const dealer = (hole - 1) % NP;
const log = [ { a: 'Trou ' + hole + ' · par ' + par, b: SB.metres(this.crs().id, this.metres()[hole - 1]) } ];
const outP = st.map((v) => v <= 0);
const noBet = outP.filter((x) => !x).length < 2;
const deck = [];
for (let r = 1; r <= 18; r++) { for (let k = 0; k < 4; k++) { deck.push(r); } }
for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = deck[i]; deck[i] = deck[j]; deck[j] = t; }
const hands = []; for (let i = 0; i < NP; i++) { hands.push([deck.pop(), deck.pop()]); }
const comm = [deck.pop(), deck.pop(), deck.pop(), deck.pop(), deck.pop()];
const z = () => Z(0); const f = () => Z(false);
const h = { rec: rc, out: outP, hole, par, hands, comm, dealer, rb: z(), tot: z(), folded: f(), allin: f(), acted: f(), pot: 0, cur: 0, minRaise: 200, raises: 0, round: 0, status: ['', '', '', '', '', ''], tag: ['', '', '', '', '', ''], phase: 'bet', turn: 0 };
const nextA = (from) => { let k = from; for (let n = 0; n < NP; n++) { k = (k + 1) % NP; if (!outP[k]) { return k; } } return from; };
// V89 (décision de Cédric du 22/12/2026) : un joueur qui quitte une table à plusieurs abandonne ; sa place reste vide (ABANDON), il ne joue plus aucun trou
const abS = this._abdSeats || []; h.ab = Z(0); for (let i = 0; i < NP; i++) { if (abS[i]) { h.ab[i] = abS[i]; } }
// V94 : bf = bonus de jetons fixé au départ du joueur (null : pas fixé) ; eh = trou où il a perdu ses derniers jetons (« Éliminé au trou N ») ; gardés de trou en trou
h.bf = prev && Array.isArray(prev.bf) ? prev.bf.slice() : Z(null); h.eh = prev && Array.isArray(prev.eh) ? prev.eh.slice() : Z(0);
for (let i = 0; i < NP; i++) { if (outP[i]) { h.folded[i] = true; h.status[i] = h.ab[i] ? 'ABANDON' : 'ÉLIMINÉ'; } }
if (noBet) { h.noBet = true; h.round = 3; log.push({ a: 'Plus d’adversaire avec des jetons : trou joué sans mise', b: '' }); return this.showdown(h, st, log, strokes); }
const sb = nextA(dealer); const bb = nextA(sb);
h.tag[dealer] = 'D'; h.tag[sb] = h.tag[sb] ? 'D · SB' : 'SB'; h.tag[bb] = 'BB';
this.put(h, st, sb, 100); this.put(h, st, bb, 200); h.cur = 200;
h.status[sb] = 'SB 100'; h.status[bb] = 'BB 200';
log.push({ a: 'Blinds : ' + this.nm(sb) + ' 100 · ' + this.nm(bb) + ' 200', b: '' });
h.turn = nextA(bb);
return this.run(h, st, log, strokes);
}
aiStep(tok) {
const s = this.state; if (!s || !s.aiPending || !s.h || s.h.tok !== tok || s.h.phase !== 'bet') { return; }
const h = JSON.parse(JSON.stringify(s.h)); const st = s.stacks.slice(); const log = s.log.concat([]); const who = this.nextActor(h);
if (who < 0 || this.isHuman(who)) { this.setState(this.run(h, st, log, s.strokes)); return; }
this.aiAct(h, st, log, who); this.setState(this.run(h, st, log, s.strokes));
}
turnInfo() {
const s = this.state; const h = s.h; if (!h || h.phase !== 'bet') { return { seat: -1 }; }
const sq = s.turnSeat !== undefined ? s.turnSeat : (h.status[0] === 'À VOUS' ? 0 : -1); const seat = sq === 0 && h.allin && h.allin[0] ? -1 : sq; /* V95 : un joueur à tapis n'a plus rien à jouer */ return { seat, mine: seat === 0, name: seat === 0 ? 'Vous' : (seat > 0 ? this.nm(seat) : '') };
}
heroAct(kind, toArg, seat) {
const s = this.state; if (s.h.phase !== 'bet' || s.aiPending) { return; }
if (!this._autoAct && seat === undefined && s.idle) { s.idle = 0; }
if (this._mpSend && seat === undefined) { this._mpSend({ kind, to: toArg || s.raiseTo || 0 }); return; }
const i = seat || 0; if (seat !== undefined && s.turnSeat !== seat) { return; }
const st = s.stacks.slice(); const h = JSON.parse(JSON.stringify(s.h)); const log = s.log.concat([]);
const toCall = h.cur - h.rb[i]; const minTo = h.cur === 0 ? 200 : h.cur + h.minRaise; const maxTo = h.rb[i] + st[i];
if (kind === 'fold') { this.apply(h, st, log, i, 'fold'); }
else if (kind === 'call') { this.apply(h, st, log, i, toCall > 0 ? 'call' : 'check'); }
else if (kind === 'allin') { this.apply(h, st, log, i, 'raise', maxTo); }
else { if (maxTo <= h.cur) { return; } const to = Math.max(Math.min(toArg || s.raiseTo || minTo, maxTo), Math.min(minTo, maxTo)); this.apply(h, st, log, i, 'raise', to); }
this.setState(this.run(h, st, log, s.strokes));
}
showdown(h, st, log, strokesIn) {
const pre = this._mpOn ? { h: JSON.parse(JSON.stringify(h)), st: st.slice(), log: log.slice(), strokes: strokesIn.map((a) => a.slice()) } : null;
const par = h.par;
h.phase = 'done'; h.round = 3;
const ev = h.hands.map((hand) => this.evalPlayer(hand, h.comm, par));
const alive = []; for (let i = 0; i < NP; i++) { if (!h.folded[i]) { alive.push(i); } }
const key = (i) => { const hs = h.hands[i].slice().sort((a, b) => a - b); return [ev[i].rel === null ? 9 : ev[i].rel, ev[i].type === 'poker' ? 1 : 0, -ev[i].pkH, hs[0], hs[1]]; };
const cmp = (a, b) => { for (let k = 0; k < 5; k++) { if (a[k] !== b[k]) { return a[k] - b[k]; } } return 0; };
const best = (list) => { let w = [list[0]]; for (let n = 1; n < list.length; n++) { const c = cmp(key(list[n]), key(w[0])); if (c < 0) { w = [list[n]]; } else if (c === 0) { w.push(list[n]); } } return w; };
const levels = Array.from(new Set(h.tot.filter((x) => x > 0))).sort((a, b) => a - b);
let prev = 0; const pots = [];
levels.forEach((l) => {
let amt = 0; const cc = Z(0); for (let i = 0; i < NP; i++) { cc[i] = Math.max(0, Math.min(h.tot[i], l) - Math.min(h.tot[i], prev)); amt += cc[i]; }
let el = alive.filter((i) => h.tot[i] >= l);
if (!el.length) { el = [alive.slice().sort((a, b) => h.tot[b] - h.tot[a])[0]]; }
const last = pots[pots.length - 1];
if (last && last.el.join() === el.join()) { last.amt += amt; cc.forEach((v, i) => { last.c[i] += v; }); } else { pots.push({ amt, el, c: cc }); }
prev = l;
});
const gains = Z(0); const potLog = []; let mainWinners = null; const sideOwn = Z(true);
pots.forEach((p, n) => {
const w = best(p.el); const share = Math.floor(p.amt / w.length);
w.forEach((x, k) => { const g = share + (k === 0 ? p.amt - share * w.length : 0); st[x] += g; gains[x] += g; if (n > 0 && !(w.length === 1 && p.c[x] === p.amt)) { sideOwn[x] = false; } });
if (n === 0) { mainWinners = w; }
potLog.push({ a: (n === 0 ? 'Pot principal' : 'Pot annexe ' + n) + ' : ' + w.map((x) => this.nm(x)).join(' / '), b: '+' + this.fmt(p.amt) });
});
if (!mainWinners) { mainWinners = []; }
// V74 : nature du gain de chaque joueur : pot principal (GAGNANT), pot annexe (POT ANNEXE) ou sa propre mise que personne n'a pu suivre (MISE RENDUE)
h.wk = Z(''); for (let i = 0; i < NP; i++) { if (gains[i] > 0) { h.wk[i] = mainWinners.includes(i) ? 'main' : (sideOwn[i] ? 'refund' : 'side'); } }
h.reveal = Z(null); if (alive.length > 1) { alive.forEach((i) => { if (i !== 0) { h.reveal[i] = h.hands[i].slice().sort((a, b) => a - b); } }); }
h.boom = !!(h.allin[0] && gains[0] > 0 && mainWinners.includes(0)); h.loser = !!(!h.noBet && !h.folded[0] && !(h.out && h.out[0]) && ev[0].rel === null && !(gains[0] > 0 && h.wk[0] !== 'refund')); h.gains = gains.slice(); h.doneAt = Date.now();
const rel = []; const how = [];
for (let i = 0; i < NP; i++) {
const base = ev[i].rel === null ? 4 : ev[i].rel;
if (h.ab && h.ab[i]) { rel[i] = UNPLAYED; how[i] = 'abandon'; }
else if (h.out && h.out[i]) { rel[i] = UNPLAYED; how[i] = 'éliminé'; }
else if (h.folded[i]) { rel[i] = Math.min(4, base + 1); how[i] = 'couché'; }
else { rel[i] = base; how[i] = ev[i].type === null ? 'bluff raté' : ev[i].type; }
}
mainWinners.forEach((w) => { if (ev[w].rel === null) { rel[w] = h.allin[w] ? 1 - par : 0; how[w] = h.allin[w] ? 'tapis bluff' : 'bluff'; } });
const strokes = strokesIn.map((a) => a.slice());
for (let i = 0; i < NP; i++) { strokes[i][h.hole - 1] = par + rel[i]; }
if (!Array.isArray(h.eh)) { h.eh = Z(0); } for (let i = 0; i < NP; i++) { if (st[i] <= 0 && !h.eh[i] && !(h.ab && h.ab[i])) { h.eh[i] = h.hole; } }
log.push({ a: '— Showdown —', b: '' });
for (let i = 0; i < NP; i++) {
h.status[i] = how[i] === 'abandon' ? 'ABANDON' : this.term(rel[i], par).toUpperCase() + (how[i] === 'golf' ? '' : ' · ' + how[i].toUpperCase());
log.push({ a: this.nm(i) + ' : ' + this.term(rel[i], par) + ' (' + how[i] + ')', b: this.signed(rel[i]) });
}
potLog.forEach((l) => { log.push(l); });
const msg = h.noBet ? (h.out && h.out[0] ? 'Vous n’avez plus de jetons : par + 2 sur ce trou (' + (par + 2) + ' coups).' : 'Les adversaires n’ont plus de jetons : trou joué sans mise. Votre score : ' + this.term(rel[0], par) + ' (' + (par + rel[0]) + ' coups).') : ((gains[0] > 0 ? (h.wk[0] === 'refund' ? 'Votre mise non suivie vous est rendue : ' + this.fmt(gains[0]) + ' jetons (ce n’est pas un gain). ' : (h.wk[0] === 'side' ? 'Vous remportez le pot annexe : ' + this.fmt(gains[0]) + ' jetons. ' : 'Vous remportez ' + this.fmt(gains[0]) + ' jetons. ')) : 'Vous ne remportez pas de pot. ') + 'Votre score sur le trou : ' + this.term(rel[0], par) + ' (' + (par + rel[0]) + ' coups).') + (h.folded[0] && !(h.out && h.out[0]) && ev[0].rel !== null && !h.noBet ? ' Vous vous êtes couché : ' + this.term(ev[0].rel, par) + ' + 1 point de pénalité.' : '');
const rl = (i) => (ev[i].rel === null ? 'aucune combinaison' : ev[i].label + (ev[i].altLabel ? ' (ou aussi ' + ev[i].altLabel + ')' : '')) + ' = ' + this.term(rel[i], par) + ' (' + (par + rel[i]) + ' coups)';
const who = (i) => (i === 0 ? 'Vous' : this.nm(i));
const w0 = mainWinners[0]; const wl = [];
if (h.noBet) {
alive.forEach((i) => { wl.push({ n: who(i), role: 'SEUL AVEC DES JETONS', cls: 'w', res: rl(i), hand: '', why: 'Les adversaires n’ont plus de jetons : le trou se joue sans mise, sans bluff possible (sans combinaison : par + 4).' }); });
} else if (alive.length === 1) {
wl.push({ n: who(w0), role: 'Gagne le pot', cls: 'w', res: ev[w0].rel === null ? 'bluff gagnant' : rl(w0), hand: '', why: ev[w0].rel === null ? 'Tous les autres se sont couchés. Sans combinaison, un bluff gagnant vaut ' + (h.allin[w0] ? '1 coup (tapis)' : 'le par (' + par + ' coups)') + ' au lieu de par + 4.' : 'Tous les autres se sont couchés : le pot est gagné sans montrer les cartes.' });
} else {
const CDn = this.cards(); const hand = (i) => { const hs = h.hands[i].slice().sort((x, y) => x - y); return hs.map((r) => CDn[r][0] + ' (rang ' + r + ')').join(' + '); };
wl.push({ n: mainWinners.map(who).join(' + '), role: 'Gagne le pot', cls: 'w', res: rl(w0), hand: 'Main : ' + hand(w0), pk: ev[w0].type === 'golf' && ev[w0].pkName ? '2e combinaison (poker) : ' + ev[w0].pkTxt : '', why: mainWinners.length > 1 ? 'Égalité parfaite : le pot est partagé.' : '' });
alive.filter((i) => !mainWinners.includes(i)).slice(0, 4).forEach((i) => {
let why = 'Moins bon score : ' + (par + rel[i]) + ' coups contre ' + (par + rel[w0]) + '. Le rang des cartes ne compte qu’à égalité de score.';
if (ev[i].rel === null && ev[w0].rel === null) { why = 'Bluff : la meilleure carte en main l’emporte.'; }
else if (ev[i].rel === ev[w0].rel) {
if (ev[i].type !== ev[w0].type) { why = 'Égalité de score : le golf passe avant le poker.'; }
else if (ev[i].pkH !== ev[w0].pkH) { why = 'Égalité de score, départagé par la combinaison poker : ' + (ev[w0].pkName || 'aucune') + ' bat ' + (ev[i].pkName || 'aucune combinaison poker') + '.'; }
else { const hw = h.hands[w0].slice().sort((x, y) => x - y); const hi = h.hands[i].slice().sort((x, y) => x - y); const k = hw[0] !== hi[0] ? 0 : 1; why = 'Égalité de score, départagé par le rang des cartes en main : ' + CDn[hw[k]][0] + ' (rang ' + hw[k] + ') bat ' + CDn[hi[k]][0] + ' (rang ' + hi[k] + ')' + (k === 1 ? ' à la 2e carte' : '') + '.'; }
}
wl.push({ n: who(i), role: 'PERD', cls: 'l', res: rl(i), hand: 'Main : ' + hand(i), pk: ev[i].type === 'golf' && ev[i].pkName ? '2e combinaison (poker) : ' + ev[i].pkTxt : '', why });
});
}
// V74 : pot annexe ou mise rendue (un joueur à tapis ne gagne à chaque adversaire que ce qu'il a misé)
if (!h.noBet) { const shortW = mainWinners.filter((x) => h.allin[x]); const sh = shortW.length ? (shortW.includes(0) ? 'Vous étiez à tapis avec moins de jetons : vous ne gagnez à chaque adversaire que ce que vous avez misé ; le reste forme un pot annexe joué sans vous.' : this.nm(shortW[0]) + ' était à tapis avec moins de jetons : on ne gagne à chaque adversaire que ce qu’on a misé ; le reste forme un pot annexe joué sans lui.') : 'Un joueur était à tapis avec moins de jetons : le reste des mises forme un pot annexe.';
  for (let i = 0; i < NP; i++) { if (h.wk[i] === 'side') { wl.push({ n: who(i), role: 'POT ANNEXE', cls: 's', res: 'Pot annexe : +' + this.fmt(gains[i]) + ' jetons', hand: '', pk: '', why: sh }); }
    else if (h.wk[i] === 'refund') { wl.push({ n: who(i), role: 'MISE RENDUE', cls: 's', res: 'Mise rendue : +' + this.fmt(gains[i]) + ' jetons', hand: '', pk: '', why: 'Personne ne pouvait suivre cette part de la mise (au-delà du tapis le plus court) : elle revient à son propriétaire. Ce n’est pas un gain.' }); } }
}
const fl = []; const el = []; const ab = []; for (let i = 0; i < NP; i++) { if (h.ab && h.ab[i]) { ab.push(who(i)); } else if (h.out && h.out[i]) { el.push(who(i)); } else if (h.folded[i]) { fl.push(who(i)); } }
if (ab.length) { wl.push({ n: ab.join(', '), role: 'ABANDON', cls: 'f', res: 'a quitté la partie : ne joue plus', hand: '', why: '' }); }
if (el.length) { wl.push({ n: el.join(', '), role: 'ÉLIMINÉS', cls: 'f', res: 'plus de jetons : par + 2', hand: '', why: '' }); }
if (fl.length) { wl.push({ n: fl.join(', '), role: 'COUCHÉS', cls: 'f', res: '+ 1 coup', hand: '', why: '' }); }
const whyTxt = wl;
return pre ? { h, stacks: st, strokes, log, tableMsg: msg, why: whyTxt, aiPending: false, pre } : { h, stacks: st, strokes, log, tableMsg: msg, why: whyTxt, aiPending: false };
}
outs(hand, vis, par, cur) {
const cnt = {}; hand.concat(vis).forEach((r) => { cnt[r] = (cnt[r] || 0) + 1; });
const CD = this.cards(); const CB = this.combos()[par]; const targets = {}; let best = null;
for (let n = 0; n < CB.length; n++) {
const c = CB[n]; if (c[0] - par > 0 || (cur !== null && c[0] >= cur)) { continue; }
const need = {}; for (let k = 1; k < c.length; k++) { need[c[k]] = (need[c[k]] || 0) + 1; }
const miss = []; let inHand = false;
for (const r in need) { const have = cnt[r] || 0; if (have < need[r]) { for (let m = 0; m < need[r] - have; m++) { miss.push(Number(r)); } } if (hand.indexOf(Number(r)) >= 0) { inHand = true; } }
if (miss.length !== 1 || !inHand) { continue; }
const r = miss[0]; const left = 4 - (cnt[r] || 0); if (left <= 0) { continue; }
targets[r] = left;
if (best === null || c[0] < best.coups) { best = { coups: c[0], chain: c.slice(1).map((x) => CD[x][0]).join(' → '), card: CD[r][0] }; }
}
let outs = 0; for (const r in targets) { outs += targets[r]; }
const shown = vis.length; const unseen = 72 - 2 - shown; const k = 5 - shown;
let p = 0; if (outs > 0 && k > 0) { let q = 1; for (let j = 0; j < k; j++) { q *= (unseen - outs - j) / (unseen - j); } p = 1 - q; }
return { outs, p, best };
}
advice(h, st) {
const CD = this.cards(); const shown = this.shownCount(h.round); const vis = h.comm.slice(0, shown); const hand = h.hands[0]; const par = h.par;
const ev = this.evalPlayer(hand, vis, par); const toCall = Math.max(0, h.cur - h.rb[0]); const stack = st[0];
const o = shown >= 3 && shown < 5 ? this.outs(hand, vis, par, ev.type === 'golf' ? par + ev.rel : null) : { outs: 0, p: 0, best: null };
let level; let eq; let sLabel; let sDetail;
if (shown === 0) {
const avg = (hand[0] + hand[1]) / 2;
if (hand[0] === hand[1]) { level = 'FORTE'; eq = 0.6; sLabel = 'Paire en main'; sDetail = 'Deux cartes identiques : un bon départ pour faire un brelan ou un carré.'; }
else if (avg <= 7) { level = 'MOYENNE'; eq = 0.35; sLabel = 'Cartes hautes'; sDetail = 'Des cartes de départ ou de green fortes : elles débloquent de bonnes combinaisons.'; }
else if (avg <= 11) { level = 'MOYENNE'; eq = 0.2; sLabel = 'Cartes moyennes'; sDetail = 'Rien d’exceptionnel : attendez de voir le flop avant de miser gros.'; }
else { level = 'FAIBLE'; eq = 0.12; sLabel = 'Cartes basses'; sDetail = 'Des putts surtout : il faudra du flop pour construire un trou.'; }
const ph = this.parHint(hand, par); sDetail += ' ' + ph.long;
if (ph.n === 0 && hand[0] !== hand[1]) { level = 'FAIBLE'; eq = Math.min(eq, 0.12); sLabel = 'Cartes peu utiles sur ce Par'; sDetail += ' Elles restent jouables en poker (paire, série…) avec les cartes du flop.'; }
} else if (ev.rel === null) { level = 'FAIBLE'; eq = 0.12; sLabel = 'Aucune combinaison'; sDetail = 'Sans combinaison, le trou vaut par + 4. Il reste ' + (5 - shown) + ' carte(s) commune(s) à poser.'; }
else if (ev.rel <= -1) { level = 'FORTE'; eq = ev.rel <= -3 ? 0.92 : (ev.rel === -2 ? 0.84 : 0.7); sLabel = this.term(ev.rel, par) + ' en vue'; sDetail = ev.label; }
else { level = 'MOYENNE'; eq = 0.4; sLabel = this.term(ev.rel, par) + ' possible'; sDetail = ev.label; }
eq = Math.min(0.85, eq + o.p * 0.5);
const pct = level === 'FORTE' ? 88 : level === 'MOYENNE' ? 55 : 22;
const odds = toCall > 0 ? toCall / (h.pot + toCall) : 0;
const minTo = h.cur === 0 ? 200 : h.cur + h.minRaise; let maxTo = h.rb[0] + stack;
let oppCap = 0; for (let j = 1; j < st.length; j++) { if (!h.folded[j] && !h.allin[j] && !(h.out && h.out[j])) { oppCap = Math.max(oppCap, h.rb[j] + st[j]); } }
const canRaise = oppCap > h.cur; if (canRaise) { maxTo = Math.min(maxTo, oppCap); }
const size = Math.max(Math.min(minTo, maxTo), Math.min(maxTo, h.cur + Math.max(h.minRaise, this.round50(h.pot * 0.6))));
let title; let why; let apply = false;
if (toCall <= 0) {
if (eq >= 0.55 && maxTo > h.cur && canRaise) { title = 'Miser ' + this.fmt(size); apply = true; why = 'Main forte : misez pour faire payer les autres et grossir le pot.'; }
else { title = 'Checker'; why = o.outs > 0 ? 'Rien à payer : checkez et voyez la carte suivante, il vous manque une carte utile.' : 'Rien à payer : checkez et voyez la suite gratuitement.'; }
} else if (eq >= 0.6 && stack > toCall && canRaise) { title = 'Relancer à ' + this.fmt(size); apply = true; why = 'Main forte : relancez pour grossir le pot.'; }
else if (eq >= odds + 0.08) { title = 'Suivre ' + this.fmt(Math.min(toCall, stack)); why = 'La cote du pot est bonne : vous payez ' + this.fmt(toCall) + ' pour tenter de gagner ' + this.fmt(h.pot) + '.'; }
else if (eq >= odds - 0.04) { title = 'Suivre (limite)'; why = 'Décision serrée : le prix est juste à la hauteur de vos chances. Gardez un œil sur votre pile.'; }
else { title = 'Se coucher'; why = 'La mise est trop chère pour vos chances (' + Math.round(odds * 100) + ' % requis, environ ' + Math.round(eq * 100) + ' % estimés). Se coucher coûte + 1 coup au golf, mais vous gardez vos jetons.'; }
if (title === 'Se coucher' && ev.rel !== null && ev.rel <= -2) { title = 'Suivre (limite)'; why = 'Vous avez une combinaison très forte (' + this.term(ev.rel, par) + ') : même face à une grosse mise, elle gagne très souvent. Surveillez seulement votre pile.'; }
let alt = null; if (apply && stack > size - h.rb[0]) { alt = { title: 'Tapis ' + this.fmt(stack), size: h.rb[0] + stack }; why += ' Vous pouvez aussi faire tapis (' + this.fmt(stack) + ').'; }
const tips = ['Au pré-flop, vous ne voyez que vos 2 cartes : soyez prudent.', 'Utilisez au moins une carte de votre main : le flop seul ne vaut rien.', 'À score égal, la combinaison golf bat la combinaison poker.', 'Dernier tour de mises : les cartes ne changeront plus. Si tout le monde se couche, un bluff gagnant vaut le par.'];
let outsTxt = 'Pas de combinaison à compléter pour l’instant.';
if (shown >= 5) { outsTxt = 'Toutes les cartes sont posées : plus de carte à venir.'; }
else if (shown >= 3 && o.outs > 0) { outsTxt = 'Il vous manque une carte : ' + o.outs + ' cartes utiles sur ' + (72 - 2 - shown) + ' restantes (environ ' + Math.round(o.p * 100) + ' %)' + (o.best ? ' · objectif : ' + o.best.chain + ' (' + this.term(o.best.coups - par, par) + ')' : '') + '.'; }
else if (shown === 0) { outsTxt = 'Les cartes utiles se compteront dès le flop.'; }
return { level, pct, sLabel, sDetail, eq: Math.round(eq * 100) + ' %', odds: toCall > 0 ? Math.round(odds * 100) + ' %' : '–', title, why, apply, size, alt, tip: tips[h.round], outsTxt };
}
net(s) { return s.stacks.map((v, i) => v - 10000 - 10000 * (s.h && s.h.rec ? s.h.rec[i] : 0)); }
advance(reloadHero) {
const s = this.state; const h = s.h; const st = s.stacks.slice(); const rec = h.rec.slice(); let fees = s.fees; let hist = s.hist;
const mkPos = (md) => { const m = {}; this.board(md).rows.forEach((r, n) => { m[r.i] = n + 1; }); return m; }; const curPos = { net: mkPos('net'), brut: mkPos('brut') }; const trend = { net: {}, brut: {} }; if (s.prevPos) { ['net', 'brut'].forEach((md) => { Object.keys(curPos[md]).forEach((k) => { trend[md][k] = s.prevPos[md][k] - curPos[md][k]; }); }); }
const d = this.deal(st, h.hole + 1, s.strokes, rec, h);
this.setState(Object.assign({}, d, { hole: h.hole + 1, reload: false, fees, hist, prevPos: curPos, trend }));
}
finishNow() {
const pace0 = this._pace; this._pace = false; try { return this.finishNow2(); } finally { this._pace = pace0; this._tok = (this._tok || 0) + 1; }
}
finishNow2() {
const s = this.state; const h = s.h; if (!h || s.stacks[0] > 0) { return false; }
if (this._mpOn || this._mpSend) { this.partir(''); return false; } // V94 : à plusieurs, le joueur quitte vraiment la table
const dejaOut = h.phase === 'done' || !this.mainEnJeu(s); let fixe = dejaOut ? this.bonusDepart(s, 0) : null;
let st = s.stacks.slice(); let strokes = s.strokes; let hole = h.hole; let d = null;
let cur = null;
if (h.phase !== 'done') {
const pace = this._pace; this._pace = false;
try { const hh = JSON.parse(JSON.stringify(h)); let out = this.run(hh, st.slice(), [], strokes.map((a) => a.slice())); if (!out.h || out.h.phase !== 'done') { const h3 = JSON.parse(JSON.stringify(h)); h3.round = 3; out = this.showdown(h3, st.slice(), [], strokes.map((a) => a.slice())); } cur = out; } finally { this._pace = pace; }
if (cur.stacks[0] > 0) { this.setState(cur); return false; }
if (fixe === null) { fixe = this.bonusDepart(Object.assign({}, s, { h: cur.h, stacks: cur.stacks }), 0); }
st = cur.stacks.slice(); strokes = cur.strokes;
}
for (let i = 0; i < NP; i++) { for (let k = 0; k < hole; k++) { if (typeof strokes[i][k] !== 'number' || isNaN(strokes[i][k])) { strokes[i][k] = this.pars()[k] + UNPLAYED; } } }
let prev = cur && cur.h ? cur.h : h; while (hole < 18) { d = this.deal(st, hole + 1, strokes, h.rec, prev); prev = d.h; hole += 1; st = d.stacks; strokes = d.strokes; }
{ const f = d || cur; if (f) { this.fixeBonus(f.h, 0, fixe); } }
if (!d) { if (cur) { this.setState(Object.assign({}, cur, { reload: false, finishedEarly: true })); return true; } return false; }
this.setState(Object.assign({}, d, { hole, reload: false, prevPos: null, trend: { net: {}, brut: {} }, finishedEarly: true, watch: false }));
return true;
}
// ---------- Mode tournoi à la table (Somabay World Cup 2027 Tour, version solo de test) ----------
// ---------- Partie en cours : sauvegarde, reprise, sortie protégée, couché pour la partie, spectateur (V47) ----------
isLive(s) { return !!(s && s.h && !s.gate && !s.quit && !s.finishedEarly && !(s.h.hole >= 18 && s.h.phase === 'done')); }
// V96 : navigation commune, deux parties gardées (une classique et une carte de tournoi), profil enregistré par son bouton. Somabay garde son fonctionnement.
navCommune() { return false; }
gameSave(n) {
if (typeof localStorage === 'undefined' || typeof document === 'undefined' || this._hors || this._mpOn || this._mpSend || !n || (typeof window !== 'undefined' && window.location && /[?&]mp=/.test(window.location.search || ''))) { return; }
const ss = (typeof sessionStorage !== 'undefined') ? sessionStorage : null; const deux = this.navCommune();
if (this.isLive(n)) {
  if (n.tour) { if (ss) { ss.setItem(GAME_KEY, JSON.stringify({ v: 1, t: Date.now(), s: n })); } if (!deux) { localStorage.removeItem(GAME_KEY); } localStorage.setItem(ABD_KEY, JSON.stringify({ chips: Math.max(0, n.stacks[0] || 0), tour: true, lg: n.lg || '', games: n.games || 1, at: Date.now() })); }
  else { localStorage.setItem(GAME_KEY, JSON.stringify({ v: 1, t: Date.now(), s: n })); if (ss && !deux) { ss.removeItem(GAME_KEY); } }
}
else if (n.h && (n.gate || n.quit || n.finishedEarly || (n.h.hole >= 18 && n.h.phase === 'done'))) { this.gameClear(n); }
}
// La partie terminée ou quittée est effacée ; l'autre partie en pause reste.
gameClear(n) { const s = n || this.state; const deux = this.navCommune(); try { if (!deux || !s.tour) { localStorage.removeItem(GAME_KEY); } if (!deux || s.tour) { localStorage.removeItem(ABD_KEY); if (typeof sessionStorage !== 'undefined') { sessionStorage.removeItem(GAME_KEY); } } } catch (x) { /* rien */ } }
gameLoad() {
if (typeof window === 'undefined' || !window.location || /[?&]mp=/.test(window.location.search || '')) { return null; }
const q = window.location.search || ''; const deux = this.navCommune(); const ss = typeof sessionStorage !== 'undefined' ? sessionStorage : null;
if (deux && /[?&]go=(profil|fees)\b/.test(q)) { this._hors = true; return null; } // Mon profil ouvert depuis le menu : la partie en pause n'est ni reprise ni effacée
let tourgo = false; try { tourgo = localStorage.getItem('greencut.tourgo') === '1' || /[?&]tour=1/.test(q); } catch (x) { tourgo = false; }
let lggo = ''; try { lggo = localStorage.getItem('greencut.leaguego') || (deux && (/[?&]league=([\w-]+)/.exec(q) || [])[1]) || ''; } catch (x) { lggo = ''; }
const clgo = deux && /[?&]classic=1/.test(q) && !tourgo && !lggo;
const lu = (st) => { let r = null; try { r = JSON.parse((st && st.getItem(GAME_KEY)) || 'null'); } catch (x) { r = null; }
  if (r && (r.v !== 1 || !r.s || !r.s.h || !Array.isArray(r.s.stacks) || Date.now() - (r.t || 0) > 12 * 3600 * 1000)) { try { st.removeItem(GAME_KEY); } catch (x) { /* rien */ } r = null; } return r; };
let raw = clgo ? null : lu(ss); if (!raw && !(ss && ss.getItem(GAME_KEY))) { try { const ab = settleAbandoned(); if (ab) { this._abdMsg = ab; } } catch (x) { /* rien */ } }
if (!raw && !(deux && (tourgo || lggo))) { raw = lu(localStorage); }
if (!raw) { return null; }
if ((tourgo && (!raw.s.tour || raw.s.lg)) || (lggo && raw.s.lg !== lggo)) {
  if (!deux) { try { localStorage.removeItem(GAME_KEY); if (ss) { ss.removeItem(GAME_KEY); } } catch (x) { /* rien */ } return null; }
  this._deja = raw.s.lg ? 'Vous aviez déjà une carte de league en cours : la voici. Terminez-la ou quittez-la avant d’en commencer une autre.' : 'Vous aviez déjà une carte du Tour en cours : la voici. Terminez-la ou quittez-la avant d’en commencer une autre.'; }
if (lggo) { try { localStorage.removeItem('greencut.leaguego'); } catch (x) { /* rien */ } }
if (tourgo) { try { localStorage.removeItem('greencut.tourgo'); } catch (x) { /* rien */ } }
const s = raw.s; if (WALLET.saved()) { const w = WALLET.get(); s.pts = w.pts; s.fees = w.fees; }
Object.assign(s, { aiPending: false, sheet: '', askQuit: false, tuto: false, moreOpt: false, leaveTo: '', resumed: true });
if (['fees', 'profil', 'card', 'board', 'table'].indexOf(s.screen) < 0) { s.screen = 'table'; }
if (deux) { let ps = ''; try { ps = localStorage.getItem('greencut.pseudo') || ''; } catch (x) { ps = ''; } const pr = profileGet(); Object.assign(s, { hist: HIST.get(), av: pr.av, club: pr.club, ball: pr.ball, golf: pr.golf, menu: false, pfAsk: false, nvWhy: false }); if (ps) { s.pseudo = ps; } s.pseudoDraft = s.pseudo; if (/[?&]quitter=1/.test(q)) { s.askQuit = true; s.screen = 'table'; } }
if (this._deja) { s.tableMsg = this._deja; } this._resumeKick = true; return s;
}
leaveGuard() {
if (typeof document === 'undefined' || typeof window === 'undefined' || !document.addEventListener) { return; } window.__gcTable = this; if (window.__gcLeave) { return; } window.__gcLeave = true;
document.addEventListener('click', (e) => {
const c = window.__gcTable; if (!c) { return; }
const a = e.target && e.target.closest ? e.target.closest('a[href]') : null; if (!a || a.target === '_blank') { return; }
const href = a.getAttribute('href') || ''; if (!href || href.charAt(0) === '#') { return; }
if (!a.closest('[data-ici]') && window.__gcSortie && window.__gcSortie(href)) { e.preventDefault(); e.stopPropagation(); return; } // V96 : Mon profil modifié
if (!c.isLive(c.state)) { return; }
if (/(TableMobile|TableMobilePaysage|Prototype)(\.dc)?\.html/.test(href) && !/[?&]go=/.test(href)) { return; } // bascule vertical / horizontal : la partie est reprise
e.preventDefault(); e.stopPropagation(); c.setState({ leaveTo: href, askQuit: true, sheet: 'quit', screen: 'table' });
}, true);
}
// ---------- V95 : bouton Retour et touche Échap ----------
// Hors partie : « Retour » referme la fenêtre du profil modifié, ou la demande ; du compte fees, il ramène à l'écran d'avant. Sinon on sort de la page.
retourHors() { const s = this.state; if (!this.navCommune()) { return false; } if (s.pfAsk) { this.setState({ pfAsk: false, pfTo: '' }); return true; }
if (s.screen === 'fees' && s.feesDe) { this.setState({ screen: s.feesDe, feesDe: '' }); return true; }
if (s.screen === 'profil' && this.profilChange()) { this._pfFn = null; this.setState({ pfAsk: true, pfTo: 'sortir' }); return true; } return false; }
// Ils ferment la fenêtre ouverte, ou ramènent à la table. À la table, sans fenêtre, Retour demande la confirmation habituelle : jamais de partie perdue sans accord.
fermeFenetre() {
const s = this.state;
if (s.askQuit || s.sheet || s.tuto || s.showHole) { const o = s.askQuit || s.sheet ? { askQuit: false, sheet: '', leaveTo: '' } : (s.tuto ? { tuto: false } : { showHole: false }); this.setState(o); return true; }
if (this.isLive(s) && s.screen !== 'table') { this.setState({ screen: 'table' }); return true; }
return false;
}
retour() { if (typeof window.__gcFerme === 'function') { window.__gcFerme(); return; } if (this.fermeFenetre() || this._njVu) { return; } this.setState({ askQuit: true, leaveTo: '' }); }
// Quand le joueur touche l'écran pendant une partie, RETOUR_PAS étapes sont ajoutées à l'historique (sans changer d'adresse).
// V96 : chaque Retour ramène à la dernière de ces étapes, qui existe déjà. Rien n'est ajouté pendant un Retour : Chrome ignorerait une étape
// ajoutée sans que l'écran ait été touché, et plusieurs Retours de suite faisaient quitter la page.
retourPose() {
const s = this.state; if (!this.isLive(s) && !(this.navCommune() && (s.screen === 'profil' || s.screen === 'fees'))) { return; } let e = null; try { e = window.history.state; } catch (x) { return; }
if (e && e.gcPas === undefined && Object.keys(e).length) { return; } // étape d'une autre fenêtre (classement de Somabay)
let n = (e && e.gcPas) || 0; try { while (n < RETOUR_PAS) { n += 1; window.history.pushState({ gcPas: n }, ''); } } catch (x) { /* sans historique */ } window.__gcPas = n;
}
retourGuard() {
if (typeof window === 'undefined' || !window.addEventListener || !window.history || window.__gcRetour) { return; } window.__gcRetour = true;
const pas = (e) => (e && e.gcPas) || 0; try { window.__gcPas = pas(window.history.state); } catch (x) { window.__gcPas = 0; }
document.addEventListener('click', () => { setTimeout(() => { const c = window.__gcTable; if (c) { c.retourPose(); } }, 0); }, true);
let sorti = false; const remonte = () => { if (sorti) { return; } clearTimeout(window.__gcRemT); window.__gcRemT = setTimeout(() => { let e = null; try { e = window.history.state; } catch (x) { return; }
  if (sorti || (e && e.gcPas === undefined && Object.keys(e).length)) { return; } const m = RETOUR_PAS - pas(e); if (m > 0) { window.history.go(m); } }, 0); };
window.addEventListener('pageshow', () => { sorti = false; });
window.addEventListener('popstate', (ev) => { const c = window.__gcTable; const n = pas(ev.state); const avant = window.__gcPas || 0; if (ev.state && ev.state.gcPas === undefined && Object.keys(ev.state).length) { return; }
  window.__gcPas = n; if (!c || n >= avant || window.__gcQuitte) { return; }
  if (!c.isLive(c.state) && !c.retourHors()) { sorti = true; window.history.go(-(n + 1)); return; }
  if (c.isLive(c.state)) { c.retour(); } remonte(); });
window.addEventListener('keydown', (ev) => { const c = window.__gcTable; if (ev.key !== 'Escape' || ev.defaultPrevented || !c || typeof window.__gcFerme === 'function') { return; } const s = c.state;
  if (c.fermeFenetre()) { ev.preventDefault(); return; } if (s.gate && !s.gateHide && s.screen === 'table' && c._gateClose) { ev.preventDefault(); c._gateClose(); } });
}
// ---------- V96 : Mon profil (un seul « Enregistrer », rien de perdu sans prévenir) ----------
profilChange() { const s = this.state; const p = profileGet(); return (s.pseudoDraft || '').trim() !== s.pseudo || ['av', 'club', 'ball', 'golf'].some((k) => s[k] !== p[k]); }
profilNouveau() { try { return !localStorage.getItem(PROFILE_KEY) && !localStorage.getItem('greencut.pseudo'); } catch (x) { return false; } }
// Vrai si tout est enregistré. Pseudo refusé : rien n'est enregistré, le joueur reste sur la page et lit pourquoi.
profilSauve() { const k = this.state; const d = (k.pseudoDraft || '').trim(); const non = d.length < 2 ? '2 caractères minimum' : (d !== k.pseudo && PSEUDO.reserve(d) ? PSEUDO.msg : '');
if (non) { this.setState({ pseudoMsg: non, pfOk: '', pfAsk: false, pfTo: '', ptab: 'main', screen: 'profil' }); setTimeout(() => { const e = typeof document !== 'undefined' && document.querySelector('.pfp input[aria-label="Pseudo"]'); if (e) { e.scrollIntoView({ block: 'center' }); e.focus({ preventScroll: true }); } }, 40); return false; }
try { localStorage.setItem('greencut.pseudo', d); } catch (x) { /* stockage */ } profileSave(k); this.setState({ pseudo: d, pseudoDraft: d, pseudoMsg: '', pfOk: 'Profil enregistré.' }); return true; }
profilPatch(v) {
v.nvPas = true; v.nvPage = false; if (!this.navCommune()) { return v; } const s = this.state; const live = this.isLive(s); const pf = s.screen === 'profil'; const change = pf && this.profilChange(); const fav = !!v.pTabFav;
if (s.pfOk && change) { setTimeout(() => { if (this.state.pfOk && this.profilChange()) { this.setState({ pfOk: '' }); } }, 0); }
const vr = NAV.version(); v.mnVers = !live && vr.vmOn; v.vmLbl = vr.vmLbl; v.vmGo = vr.vmGo; v.nvPage = !live && (pf || s.screen === 'fees'); v.nvPas = !v.nvPage; if (v.navDisp !== undefined && v.nvPage) { v.navDisp = 'none'; }
if (v.nvPage) { const ps = v.pseudo; Object.assign(v, this.navMenu(s.menu, () => this.setState({ menu: !this.state.menu }), pf ? (fav ? 'favoris' : 'profil') : 'fees', pf ? { favoris: () => v.goPTabFav(), profil: () => v.goPTabMain() } : {})); v.pseudo = ps; NAV.clavier(); }
v.pfTitre = fav ? 'Mes favoris' : (this.profilNouveau() ? 'Créer mon joueur' : 'Mon profil'); v.pfSave = () => this.profilSauve(); v.pfNote = change ? 'Changements non enregistrés' : (s.pfOk || ''); v.pfNoteCls = change ? 'pfn chg' : 'pfn'; v.pfSaveOn = pf && !fav; v.pfErr = pf ? (s.pseudoMsg || (PSEUDO.reserve(s.pseudoDraft) ? ((s.pseudoDraft || '').trim() === s.pseudo ? PSEUDO.avisTxt : PSEUDO.msg) : '')) : ''; v.pfErrOn = !!v.pfErr;
v.pfGolf = GOLF_NAMES[s.golf] || ''; v.pfClub = s.club; v.pfBalle = v.ballAsk ? 'à choisir' : s.ball; v.pfLg = (v.leagues || []).map((x) => x.name).join(', ') || 'aucune'; v.pfPts = this.fmt(s.pts) + ' pts'; v.pfFees = this.fmt(s.fees) + ' fees';
v.pfAskOn = !!s.pfAsk && pf; v.pfAskX = () => this.setState({ pfAsk: false, pfTo: '' });
const suite = () => { const f = this._pfFn; const to = s.pfTo; this._pfFn = null; this.setState({ pfAsk: false, pfTo: '' }); if (f) { f(); return; }
  if (to === 'sortir') { window.__gcQuitte = true; window.history.go(-((window.__gcPas || 0) + 1)); return; }
  if (to) { if (this.isLive(this.state)) { this.setState({ askQuit: true, leaveTo: to, screen: 'table' }); } else { window.location.href = to; } } else { this.setState({ screen: 'table' }); } };
v.pfOui = () => { if (this.profilSauve()) { suite(); } }; v.pfNon = () => { const p = profileGet(); this.setState({ av: p.av, club: p.club, ball: p.ball, golf: p.golf, pseudoDraft: s.pseudo, pseudoMsg: '' }); suite(); };
if (typeof window !== 'undefined') { window.__gcSortie = (u) => { const c = window.__gcTable; if (!c || c.state.screen !== 'profil' || !c.profilChange()) { return false; } c._pfFn = null; c.setState({ pfAsk: true, pfTo: u, menu: false }); return true; }; }
if (pf) { ['goTable', 'goFees', 'goCard', 'goBoard', 'mnTable', 'mnCard', 'mnBoard', 'mnRegles', 'saveClose'].forEach((k) => { const f = v[k]; if (typeof f === 'function') { v[k] = (e) => { if (this.profilChange()) { this._pfFn = () => f(e); this.setState({ pfAsk: true, pfTo: '', sheet: '', menu: false }); return; } f(e); }; } }); }
// compte fees : avant → après, et simulation de la carte dans le bloc de test
v.fAv = this.fmt(s.fees); v.pAv = this.fmt(s.pts); Object.assign(v, NAV.test(this), NAV.plis(this, ['clubs', 'balle', 'golf', 'lg', 'aide', 'pourquoi']));
return v;
}
testOuvert() { const s = this.state; return s.testOpen === undefined ? !!(typeof window !== 'undefined' && window.GREENCUT_TESTOUVERT) : !!s.testOpen; }
// ---------- V95 : en-tête, menu ☰, fenêtre de mise, fin de partie (textes et chiffres ; les règles et les mises ne changent pas) ----------
tablePatch(v) {
const s = this.state; if (!v || !s || !s.h) { return v; } const h = s.h; const live = this.isLive(s); const f = (n) => this.fmt(n) + ' pts'; const set = (o) => () => this.setState(o); const mp = this.aPlusieurs(); const tr = !!s.tour;
const go = (u) => { this._leaving = true; if (typeof window !== 'undefined' && window.location) { window.location.href = u; } };
if (v.mOpenTuto && typeof v.modeBadge === 'string') { v.modeBadge = v.modeBadge.split(' · ')[0]; } // téléphone : badge court, sous le logo et jamais sous « Aide »
this._njVu = !!v.njOn; this._gateClose = v.gateClose;
v.dist = this.metres()[h.hole - 1] + ' m'; const mo = String(h.phase === 'done' ? 'Showdown' : this.roundName(h.round)); v.moment = mo.charAt(0).toUpperCase() + mo.slice(1).toLowerCase(); v.momentMin = v.moment.toLowerCase();
v.sonTxt = s.soundOn === false ? 'Son coupé' : 'Son activé'; v.aideTxt = s.help ? 'Aide : active' : 'Aide : inactive'; v.ndCard = s.screen === 'card' ? 'on' : ''; v.ndBoard = s.screen === 'board' ? 'on' : '';
// joueur à tapis : rien à décider avant la fin du trou
v.tapisOn = !!(live && h.phase === 'bet' && h.allin && h.allin[0] && !h.folded[0]); v.actOn = !v.tapisOn; v.tapisTxt = 'Votre tapis se joue : attendez la fin du trou.'; v.helpIdleTxt = v.tapisOn ? v.tapisTxt : 'Trou terminé ou main couchée : aide au prochain trou.';
if (v.tapisOn && Array.isArray(v.seats) && v.seats[0] && /À VOUS/.test(v.seats[0].stat)) { v.seats[0].stat = 'TAPIS'; }
// « Retour à la table » pendant une partie ; « Retour » depuis le compte fees ouvert par une fenêtre ; sinon « Mode de jeu »
const de = s.screen === 'fees' && !live ? s.feesDe : ''; v.rtTable = !!(live && s.screen !== 'table'); v.rtFees = !!de; v.rtMode = !live && !de && s.screen !== 'table'; v.rtFeesGo = set({ screen: de || 'table', feesDe: '' });
// menu ☰ : la même liste sur téléphone et sur ordinateur
v.mnOn = s.sheet === 'menu'; v.shMenu = false; if (v.sheetOpen !== undefined && v.mnOn) { v.sheetOpen = false; }
v.mnOpen = () => { this.setState({ sheet: 'menu', showHole: false, moreOpt: false }); setTimeout(() => { const x = typeof document !== 'undefined' && document.querySelector('.tmn-x'); if (x) { x.focus({ preventScroll: true }); } }, 30); };
v.mnX = () => { this.setState({ sheet: '' }); setTimeout(() => { const x = typeof document !== 'undefined' && [].filter.call(document.querySelectorAll('.tmn-b'), (b) => b.getClientRects().length)[0]; if (x) { x.focus({ preventScroll: true }); } }, 30); };
v.mnLive = live; v.mnFini = this.partieFinie(s); v.mnTable = set({ sheet: '', screen: 'table' }); v.mnCard = set({ sheet: '', screen: 'card' }); v.mnBoard = set({ sheet: '', screen: 'board' }); v.mnProfil = set({ sheet: '', screen: 'profil' });
v.mnRegles = v.mOpenTuto ? set({ sheet: 'tuto' }) : set({ sheet: '', tuto: true, screen: 'table' }); v.mnAideTxt = s.help ? 'toucher pour couper' : 'toucher pour activer'; v.mnMode = live ? 'une confirmation est demandée' : ''; v.mnFold = set({ sheet: 'fold', screen: 'table' }); v.mnQuit = set({ sheet: '', askQuit: true, screen: 'table' }); v.sheetX = set({ sheet: '', leaveTo: '' });
if (!this.finDirecte()) { return v; }
// fenêtre de mise : la même dans les 3 modes ; rien n'est prélevé avant « Je confirme »
if (v.gateOver !== undefined) { v.gateOver = v.gateOver && s.screen === 'table'; }
const ferme = v.startLabel === 'Tour fermé'; const bas = s.pts < 10000; const peut = !bas || (!s.expired && s.fees >= 100); const c = this.crs(); const par = this.pars().reduce((a, b) => a + b, 0);
v.miTitre = ferme ? v.gateTitle : 'Nouvelle partie classique'; v.miSous = c.name; v.miTxt = 'Vos jetons restants sont recrédités à la fin.';
if (tr && !ferme) { const ft = s.lg ? LEAGUE.findTour(s.lg) : null; const T = s.lg ? null : TOUR.load(); const r = ft ? Math.max(1, Math.min(LEAGUE.tst(LEAGUE.load(), s.lg).phase, ft.t.rounds)) : (T ? T.phase : 1);
  v.miTitre = (ft ? ft.l.name : 'tournoi') + ' · carte du tour ' + r + (ft && ft.t.rounds > 1 ? ' sur ' + ft.t.rounds : ''); v.miSous = (ft ? c.name + (ft.l.holes === 9 ? ' (9 trous joués deux fois)' : '') + ' · Par ' + LEAGUE.parOf(ft.l) + ' · ' + LEAGUE.dayTxt(ft.t.start, r - 1) : 'Parcours ' + COURSE_DATA[TOUR_CFG.course].short + ' · Par ' + par + ' · ' + TOUR_CFG.days[r - 1]);
  v.miTxt = 'Votre meilleure carte du ' + (ft ? 'tour' : 'jour') + ' compte. Vos jetons restants sont recrédités à la fin.'; }
v.miAbd = this._abdMsg || ''; v.miChiffres = !ferme; v.miFerme = ferme; v.miPeut = !ferme && peut; v.miConv = !ferme && bas && peut; v.miImp = !ferme && !peut; v.miWhy = ferme ? v.gateIntro : '';
v.miAvant = f(s.pts); v.miApres = f(bas ? s.pts : s.pts - 10000); v.miFeesAv = this.fmt(s.fees) + ' fees'; v.miFeesAp = this.fmt(s.fees - 100) + ' fees'; v.miConvTxt = 'Il vous reste ' + f(s.pts) + '. 100 fees deviennent 10 000 pts, puis la mise est prise.';
v.miImpTxt = 'Il vous reste ' + f(s.pts) + '. ' + (s.expired ? 'Votre carte est expirée : la conversion de fees est impossible.' : 'Il vous faut au moins 100 fees pour jouer : gagnez des fees avec votre carte LeClub Golf.');
// fin de partie : un seul écran (résultat, jetons recrédités, solde, suite)
v.finOn = this.partieFinie(s);
if (v.finOn) { const me = this.board('net').rows.find((x) => x.i === 0); const abd = !!(me && me.abd); const k = s.tourCard; const sg = (n) => this.signed(n); const cp = tr ? (s.lg ? LEAGUE.canPlay(LEAGUE.load(), s.lg) : TOUR.canPlay(TOUR.load())) : { ok: true };
  v.finTitre = abd ? 'Partie terminée' : 'Vous terminez ' + this.rankTxt(me.pos); v.finAbd = abd; v.finClasse = !abd; v.finAbdTxt = abd ? v.finalTxt : ''; v.finNet = me ? sg(me.net) : ''; v.finBrut = me ? sg(me.sum) : ''; v.finBonus = me ? sg(me.bonus) : '';
  v.finCarteOn = !!(tr && s.tourDone && k); v.finCarte = v.finCarteOn ? 'Carte déposée : net ' + sg(k.net) + (k.kept ? ', retenue.' : '. Votre meilleure carte du ' + (s.lg ? 'tour' : 'jour') + ' reste à ' + sg(k.best) + '.') : '';
  v.finSolde = !!s.regle && !abd; v.finJetOn = v.finSolde && s.finJetons > 0; v.finJet0 = v.finSolde && !s.finJetons; v.finJet = '+ ' + f(s.finJetons); v.finAv = f(s.finAvant); v.finAp = f(s.finAvant + s.finJetons);
  v.finPeut = !!cp.ok; v.finNon = !cp.ok; v.finWhy = cp.ok ? '' : cp.why; v.finGoLbl = tr ? 'Rejouer une carte' : 'Rejouer une partie'; v.finGo = () => { if (mp) { go(this.tourLink('classic')); return; } this.settle(); this.setState({ screen: 'table', gateHide: false, sheet: '' }); };
  v.replay = v.finGo; v.finOutLbl = tr ? 'Retour au tournoi' : 'Choisir un autre mode'; v.finOut = () => go(tr ? v.tourHref : this.tourLink('mode'));
  if (v.openRank) { v.openRank = set({ screen: 'board', sheet: '' }); } }
return v;
}
leaveLabel(href) { return /LeagueTour/.test(href) ? 'la league' : /GreencutTour/.test(href) ? 'le tournoi' : (/ModeJeu/.test(href) ? 'le choix du mode de jeu' : (/ChoixParcours/.test(href) ? 'le choix du parcours' : 'une autre page')); }
autoWatch() {
const s = this.state; if (!s || !s.watch || !s.h || s.gate || s.quit || s.h.phase !== 'done' || this._watchT || typeof setTimeout === 'undefined') { return; }
this._watchT = setTimeout(() => { this._watchT = null; const k = this.state; if (!k || !k.watch || k.gate || k.quit || !k.h || k.h.phase !== 'done') { return; } if (k.h.hole >= 18) { this.setState({ screen: 'board', watch: false }); return; } this.advance(false); }, this._pace === false ? 30 : 3000);
}
foldRest() {
const s = this.state; const h = s.h; if (!this.isLive(s) || s.stacks[0] <= 0 || this._mpOn || this._mpSend) { return false; }
const pace0 = this._pace; this._pace = false;
try {
let st = s.stacks.slice(); let strokes = s.strokes.map((a) => a.slice()); let cur = null; const trou = h.phase === 'done' ? Math.min(18, h.hole + 1) : h.hole;
if (h.phase !== 'done') { const hh = JSON.parse(JSON.stringify(h)); hh.folded[0] = true; let out = this.run(hh, st.slice(), [], strokes.map((a) => a.slice())); if (!out.h || out.h.phase !== 'done') { const h3 = JSON.parse(JSON.stringify(hh)); h3.round = 3; out = this.showdown(h3, st.slice(), [], strokes.map((a) => a.slice())); } cur = out; st = cur.stacks.slice(); strokes = cur.strokes; }
const fixe = this.bonusDepart(cur ? Object.assign({}, s, { h: cur.h, stacks: cur.stacks }) : s, 0); // V94 : bonus fixé au départ (fin du trou en cours)
const bank = st[0]; st[0] = 0; let hole = cur && cur.h ? cur.h.hole : h.hole; let d = null;
for (let i = 0; i < NP; i++) { for (let k = 0; k < hole; k++) { if (typeof strokes[i][k] !== 'number' || isNaN(strokes[i][k])) { strokes[i][k] = this.pars()[k] + UNPLAYED; } } }
let prev = cur && cur.h ? cur.h : h; while (hole < 18) { d = this.deal(st, hole + 1, strokes, h.rec, prev); prev = d.h; hole += 1; st = d.stacks; strokes = d.strokes; }
const fin = d || cur || {}; if (fin.h) { this.fixeBonus(fin.h, 0, fixe); if (fin.h.eh) { fin.h.eh[0] = 0; } } const stacks = (fin.stacks || st).slice(); stacks[0] = bank;
this.setState(Object.assign({}, fin, { stacks, strokes: fin.strokes || strokes, hole, reload: false, prevPos: null, trend: { net: {}, brut: {} }, finishedEarly: true, foldedRest: trou, watch: false, askQuit: false, sheet: '', screen: 'board' }));
} finally { this._pace = pace0; this._tok = (this._tok || 0) + 1; }
this.finPartie();
return true;
}
idleTimeout(key) {
const s = this.state; if (!s || !s.tour || !this.isLive(s) || !s.h || s.h.phase !== 'bet' || s.turnSeat !== 0 || [s.h.hole, s.h.round, s.h.pot, s.h.cur].join('|') !== key) { return; }
const n = (s.idle || 0) + 1; const toCall = s.h.cur - s.h.rb[0];
this._autoAct = true; try { this.heroAct(toCall > 0 ? 'fold' : 'call'); } finally { this._autoAct = false; }
this._idleKey = '';
if (n < 3) { this.setState({ idle: n, tableMsg: 'Temps écoulé : ' + (toCall > 0 ? 'couché' : 'check') + ' automatique.' }); return; }
this.abandonner('Carte abandonnée après 3 tours sans action.');
}
// ---------- V94 (décisions de Cédric des 29 et 30/12/2026) : départ d'un joueur, bonus de jetons fixé ----------
// main encore en jeu sur ce trou (tapis compris) : le joueur peut encore gagner
mainEnJeu(s) { const h = s && s.h; return !!(h && h.phase !== 'done' && !(h.folded && h.folded[0]) && !(h.out && h.out[0])); }
// bonus selon les jetons à la fin du dernier trou terminé (pendant un trou, les jetons au pot comptent encore à ceux qui les ont misés)
bonusDepart(s, i) { const h = s.h; const st = h.phase === 'done' ? s.stacks : s.stacks.map((x, k) => x + ((h.tot && h.tot[k]) || 0)); const b = h.bf && h.bf[i]; return typeof b === 'number' ? b : this.bonus(this.net(Object.assign({}, s, { stacks: st })))[i]; }
fixeBonus(h, i, b) { if (!Array.isArray(h.bf)) { h.bf = Z(null); } h.bf[i] = b; }
// bonus de chaque joueur : le seul calcul utilisé partout (table, carte de score, leaderboard, cartes déposées, fin de partie)
bonusAll(s) { s = s || this.state; const b = this.bonus(this.net(s)); const f = s.h && s.h.bf; return Array.isArray(f) ? b.map((x, i) => (typeof f[i] === 'number' ? f[i] : x)) : b; }
// score d'un joueur qui part : trous joués, trous restants à par + 2, bonus fixé
bilanDepart(s, i) { i = i || 0; const P = this.pars(); const L = s.strokes[i] || []; let sum = 0; for (let k = 0; k < L.length; k++) { sum += (typeof L[k] === 'number' && isFinite(L[k]) ? L[k] : P[k] + UNPLAYED) - P[k]; }
const left = Math.max(0, 18 - L.length); const bonus = this.bonusDepart(s, i); return { joues: L.length, sum, left, reste: left * UNPLAYED, bonus, net: sum + left * UNPLAYED + bonus, trou: (s.h.eh && s.h.eh[i]) || s.h.hole }; }
aPlusieurs() { return !!(this._mpOn || this._mpSend); }
// historique : une seule ligne de résultat par partie (trou, score net, rang quand il est connu)
histFin(s, fin) { const n = this.aPlusieurs() || this._mpWallet ? 'Partie à plusieurs' : 'Partie ' + (s.games || 1); const r = this.board('net').rows.find((x) => x.i === 0); const cours = s.h && !(s.h.hole >= 18 && s.h.phase === 'done');
const quoi = s.foldedRest ? 'couché à partir du trou ' + s.foldedRest : (s.h && s.h.eh && s.h.eh[0] ? 'éliminé au trou ' + s.h.eh[0] : 'terminée'); const net = cours ? this.bilanDepart(s).net : (r ? r.net : 0);
return { a: n + ' : ' + quoi + ' · net ' + this.signed(net) + (cours || !r || r.abd ? '' : ' · ' + this.rankTxt(r.pos)), t: 'À l’instant', d: fin > 0 ? '+' + this.fmt(fin) + ' pts' : 'Score gardé', e: '', cls: 'hp' }; }
// écran montré après un abandon (Somabay garde le sien)
apresAbandon() { return { screen: 'abandon', gate: false }; }
// « Quitter » avec des jetons : la partie (ou la carte) ne compte pas, les jetons restants reviennent sur le solde
abandonner(raison) {
const s = this.state; if (!this.isLive(s) || s.quit) { return false; } const c = Math.max(0, s.stacks[0] || 0); const to = s.leaveTo; const mp = this.aPlusieurs();
const hist = [ { a: (s.tour ? 'Carte' : (mp ? 'Partie à plusieurs' : 'Partie ' + (s.games || 1))) + ' abandonnée au trou ' + s.h.hole + (raison ? ' (3 tours sans action)' : ''), t: 'À l’instant', d: c ? '+' + this.fmt(c) + ' pts recrédités' : '0 pt rendu', e: '', cls: c ? 'hp' : 'hf' } ].concat(s.hist);
if (this._mpQuit) { try { this._mpQuit(c); } catch (x) { /* multijoueur */ } }
this.setState(Object.assign({ idle: 0, quit: true, refunded: true, refundAmt: c, abdMp: mp, abdReason: raison || '', pts: s.pts + c, askQuit: false, sheet: '', leaveTo: '', depart: false, hist }, this.apresAbandon()));
this.gameClear(); if (to && typeof window !== 'undefined' && window.location) { window.location.href = to; } return true;
}
// « Quitter » sans jetons : pas un abandon, le score est gardé. Tapis en cours : on attend la fin du trou (demande annulable)
partir(to) {
const s = this.state; if (!this.isLive(s) || s.stacks[0] > 0) { return false; } to = to || s.leaveTo || '';
if (this.mainEnJeu(s)) { this.setState({ depart: true, departTo: to, askQuit: false, sheet: '', leaveTo: '', screen: 'table' }); return true; }
this.setState({ askQuit: false, sheet: '', leaveTo: '', depart: false, departTo: '' }); this.partirFin(to); return true;
}
partirFin(to) {
const s = this.state; const go = (u) => { if (u && typeof window !== 'undefined' && window.location) { window.location.href = u; } };
if (!this.aPlusieurs()) { if (this.finishNow()) { this.setState({ screen: 'board', watch: false }); this.gameClear(); go(to); } return; }
if (this._parti) { return; } this._parti = true; const b = this.bilanDepart(s);
try { sessionStorage.setItem('greencut.parti', JSON.stringify({ net: this.signed(b.net), t: Date.now() })); } catch (x) { /* stockage */ }
this.setState({ hist: [this.histFin(s, 0)].concat(s.hist), parti: true }); try { if (this._mpQuit) { this._mpQuit(0); } } catch (x) { /* réseau */ }
setTimeout(() => go(to || this.tourLink('mode')), 500); // le temps de prévenir la table
}
// départ demandé pendant un tapis : trou perdu, on part ; trou gagné, la demande est annulée
departAttendu(n) {
if (!n.depart || !n.h || this.mainEnJeu(n) || this._depT) { return; }
if (n.stacks[0] > 0) { this._depT = setTimeout(() => { this._depT = null; if (this.state.depart) { this.setState({ depart: false, departTo: '', departGagne: n.h.hole }); } }, 0); return; }
this._depT = setTimeout(() => { this._depT = null; const k = this.state; if (k.depart && k.stacks[0] <= 0) { this.setState({ depart: false }); this.partirFin(k.departTo); } }, this._pace === false ? 30 : 2500);
}
// fenêtres de départ : une seule à la fois. qt = avec des jetons ; nj = sans jetons ; tp = tapis en cours ; ab = écran après l'abandon
departPatch(v) {
const s = this.state; const live = this.isLive(s); const mp = this.aPlusieurs(); const f = (n) => this.fmt(n) + ' pts'; const c = Math.max(0, (s.stacks && s.stacks[0]) || 0); const elim = c <= 0; const jeu = this.mainEnJeu(s);
const regarde = !!(s.mpAbd || s.mpStop || s.mpAtt || s.mpParti); const ask = !!(s.askQuit || s.sheet === 'quit') && !s.parti; const tr = !!s.tour;
v.tpOn = !!(live && ask && elim && jeu && !regarde); const auto = !!(live && elim && s.h.phase === 'done' && s.h.hole < 18 && !s.watch && !s.reload && s.screen === 'table');
v.njOn = !!(live && elim && !jeu && !regarde && !s.depart && !s.parti && (ask || auto)); v.qtOn = !!(ask && !v.tpOn && !v.njOn); v.quitAsk = v.qtOn; v.shQuit = v.qtOn; if (v.sheetOpen !== undefined) { v.sheetOpen = !!s.sheet && !(s.sheet === 'quit' && !v.qtOn); }
v.elimOver = false; v.elimOverM = false;
const close = () => this.setState({ askQuit: false, sheet: '', leaveTo: '' }); v.qtStay = close;
// sans jetons
const b = live && elim && !jeu ? this.bilanDepart(s) : { joues: 0, sum: 0, left: 0, reste: 0, bonus: 0, net: 0 }; const pl = (n) => (n > 1 ? 's' : ''); const sg = (n) => this.signed(n);
v.njTitle = 'Vous n’avez plus de jetons'; v.njLead = mp ? 'Quitter n’est pas un abandon.' : 'Terminer n’est pas un abandon.'; v.njTxt = mp ? 'La partie continue sans vous.' : 'La partie s’arrête tout de suite.';
v.njRows = [ { l: b.joues > 1 ? 'Vos ' + b.joues + ' trous joués' : 'Votre trou joué', v: sg(b.sum) } ].concat(b.left ? [ { l: b.left + ' trou' + pl(b.left) + ' restant' + pl(b.left) + ', par + 2', v: sg(b.reste) } ] : []).concat([ { l: 'Bonus de jetons', v: sg(b.bonus) } ]);
v.njNet = sg(b.net); v.njNote = 'Votre bonus de jetons est fixé maintenant. Aucun point en plus n’est perdu : la mise était déjà payée.'; v.njWarn = ''; v.njGoLbl = mp ? 'Quitter : mon score est gardé' : 'Terminer maintenant'; v.njWatchLbl = 'Regarder la fin de la partie';
v.njGo = () => { this.partir(''); }; v.njWatch = () => this.setState({ watch: true, askQuit: false, sheet: '', leaveTo: '' }); v.finishAct = v.njGo; v.watchAct = v.njWatch;
// tapis en cours
v.tpTitle = 'Votre tapis se joue encore'; v.tpTxt = 'Attendez la fin du trou : vous pouvez encore gagner.'; v.tpWin = 'votre partie continue.'; v.tpLose = mp ? 'vous quittez la table et votre score est gardé.' : 'la partie s’arrête et votre score est gardé.'; v.tpGoLbl = 'Quitter à la fin du trou si je perds';
v.tpGo = () => { this.partir(''); }; v.dpOn = !!(live && s.depart && jeu && !regarde); v.dpTxt = ' : à la fin du trou, si vous perdez.'; v.dpCancel = () => this.setState({ depart: false, departTo: '' });
if (s.departGagne && s.h && s.departGagne === s.h.hole && s.h.phase === 'done' && typeof v.tableMsg === 'string' && v.tableMsg.indexOf('Trou gagné') !== 0) { v.tableMsg = 'Trou gagné : votre partie continue. ' + v.tableMsg; }
// avec des jetons
const perte = Math.max(0, 10000 - c); v.qtMoney = !regarde && live; v.quitTitle = tr ? 'Abandonner cette carte ?' : 'Quitter la table ?'; v.quitLead = tr ? 'Cette carte ne comptera pas pour le tournoi.' : 'La partie ne comptera pas.';
v.qtRows = [ { l: 'Mise payée au départ', v: f(10000), cls: '' }, { l: 'Jetons recrédités', v: '+ ' + f(c), cls: 'tl' } ]; v.qtPerd = perte > 0; v.qtPas = perte === 0; v.qtPerte = f(perte); v.qtPasTxt = 'Vous ne perdez aucun point, mais ' + (tr ? 'la carte' : 'la partie') + ' ne compte pas.';
v.qtAvant = f(s.pts); v.qtApres = f(s.pts + c); v.qtPot = !!(s.h && s.h.phase === 'bet'); v.qtPotTxt = 'Les jetons déjà misés sur ce trou restent dans le pot.'; v.foldLbl = 'Me coucher jusqu’à la fin'; v.foldSub = (tr ? 'Votre carte est déposée' : 'Votre score compte') + ' · par + 2 par trou restant · jetons recrédités';
v.quitBtnLbl = (tr ? 'Abandonner la carte' : 'Abandonner') + (perte > 0 ? ' et perdre ' + f(perte) : (tr ? '' : ' la partie')); v.quitTour = false; v.quitTourTxt = ''; v.quitNoElim = false; v.quitElim = false;
v.quitNow = () => { this.abandonner(''); }; v.quitGame = v.quitNow;
if (regarde) { v.quitTitle = 'Quitter la table ?'; v.quitLead = s.mpElim ? 'Vous êtes éliminé : votre score est gardé.' : (s.mpAbd || s.mpParti ? 'Vous avez abandonné : la partie ne compte pas pour vous.' : (s.mpStop ? 'La partie est interrompue.' : 'Votre tapis se joue encore : le résultat sera connu à la fin du trou.')); v.quitBtnLbl = 'Quitter la table';
  v.quitNow = () => { const u = s.leaveTo || this.tourLink('mode'); this.setState({ askQuit: false, sheet: '', leaveTo: '', parti: true }); if (typeof window !== 'undefined' && window.location) { window.location.href = u; } }; v.quitGame = v.quitNow; }
// après un abandon : ce qui revient, ce qui est perdu, le solde ; la mise n'est demandée que si le joueur rejoue
v.abOn = s.screen === 'abandon' && !!s.quit; const a = Math.max(0, s.refundAmt || 0); v.abTitle = tr ? 'Carte abandonnée' : 'Partie abandonnée'; v.abTxt = (s.abdReason ? s.abdReason + ' ' : '') + (tr ? 'Elle ne compte pas pour le tournoi. Vous pouvez en rejouer une.' : 'Elle ne compte pas.');
v.abRows = [ { l: 'Jetons recrédités', v: '+ ' + f(a), cls: 'tl' } ]; v.abPerte = f(Math.max(0, 10000 - a)); v.abSolde = f(s.pts); v.abGoLbl = tr ? 'Rejouer une carte' : 'Nouvelle partie'; v.abOutLbl = tr ? 'Retour au tournoi' : 'Choisir un autre mode';
const nav = (u) => { this._leaving = true; if (typeof window !== 'undefined' && window.location) { window.location.href = u; } };
v.abGo = () => { if (s.abdMp) { nav(this.tourLink('classic')); return; } this.setState({ screen: 'table', gate: true, gateHide: false }); }; v.abOut = () => nav(tr ? (v.tourHref || this.tourLink(s.lg ? 'league' : 'tour')) : this.tourLink('mode'));
if (v.abOn) { v.goTable = v.abGo; }
return v;
}
gamePatch(v) {
const s = this.state; if (!v || !s) { return v; }
if (typeof document !== 'undefined') { this.leaveGuard(); this.retourGuard(); }
if (this._resumeKick && typeof setTimeout !== 'undefined') { this._resumeKick = false; setTimeout(() => { const k = this.state; if (k && k.h && k.h.phase === 'bet' && !k.gate && !k.quit) { const tok = (this._tok = (this._tok || 0) + 1); const h2 = JSON.parse(JSON.stringify(k.h)); h2.tok = tok; this.setState({ h: h2, aiPending: true }); setTimeout(() => { this.aiStep(tok); }, this._pace === false ? 0 : 400); } }, 30); }
this.autoWatch();
const live = this.isLive(s); if (this._abdMsg && live) { this._abdMsg = ''; } const elim = !!(s.stacks && s.stacks[0] <= 0); const left = s.h ? 18 - s.h.hole + (s.h.phase === 'done' ? 0 : 1) : 0;
v.gameLive = live; v.canFoldRest = live && !elim && !this._mpOn && !this._mpSend;
v.foldRestTxt = 'Vous vous couchez pour ' + (left > 1 ? 'les ' + left + ' trous restants' : 'le dernier trou') + ' : ' + (s.h && s.h.phase !== 'done' ? 'le trou en cours compte comme un coup couché (score de votre combinaison + 1, sinon par + 4), les suivants par + 2. ' : 'chacun compte par + 2. ') + 'Votre score compte. Votre bonus de jetons est fixé ' + (s.h && s.h.phase !== 'done' ? 'à la fin de ce trou' : 'maintenant') + ' et vos ' + this.fmt(s.stacks ? s.stacks[0] : 0) + ' pts de jetons sont recrédités. Ce n’est pas un abandon.' + (s.tour ? ' Votre carte est déposée avec ce score.' : '');
v.hasLeave = !!s.leaveTo; v.leaveNote = s.leaveTo ? 'Vous allez quitter la table pour ' + this.leaveLabel(s.leaveTo) + ' : la partie en cours ne pourra pas être reprise.' : '';
const to = s.leaveTo; const go = () => { if (to && typeof window !== 'undefined') { window.location.href = to; } };
v.foldRestAct = () => { if (this.foldRest()) { go(); } };
v.mFoldRest = () => this.setState({ sheet: 'fold' });
// Profil : « Enregistrer et fermer » (V51) : enregistre le pseudo puis revient là d'où l'on vient (Tour, Mode de jeu, ou la partie)
v.saveClose = () => { const k = this.state; const d = (k.pseudoDraft || '').trim();
  if (d && d !== k.pseudo) { if (d.length < 2) { this.setState({ pseudoMsg: '2 caractères minimum' }); return; } if (PSEUDO.reserve(d)) { this.setState({ pseudoMsg: PSEUDO.msg }); return; } try { localStorage.setItem('greencut.pseudo', d); } catch (x) { /* stockage */ } this.setState({ pseudo: d, pseudoDraft: d }); }
  profileSave(this.state);
  const m = typeof window !== 'undefined' && window.location ? /[?&]from=(tour|mode|league)\b/.exec(window.location.search || '') : null;
  if (m && !this.isLive(this.state)) { window.location.href = this.tourLink(m[1]); return; }
  const q = this.state; this.setState(q.quit ? { screen: 'table', gate: true, sheet: '' } : { screen: 'table', sheet: '' }); }; v.shFold = s.sheet === 'fold';
this.departPatch(v); // V94 : quitter la table, joueur sans jetons, écran après un abandon
// Tournoi : 60 s pour jouer ; au bout de 3 tours d'affilée sans action, la carte est abandonnée (règle du 25/11/2026)
const myTurn = !!(s.tour && live && s.h.phase === 'bet' && !s.aiPending && s.turnSeat === 0 && !(s.h.folded && s.h.folded[0]) && s.stacks[0] > 0);
if (myTurn && typeof setTimeout !== 'undefined') { const key = [s.h.hole, s.h.round, s.h.pot, s.h.cur].join('|'); if (this._idleKey !== key) { clearTimeout(this._idleT); clearTimeout(this._cdT); clearInterval(this._cdI); this._idleKey = key; const ms = (typeof window !== 'undefined' && window.GREENCUT_IDLE_MS) || IDLE_MS; this._idleEnd = Date.now() + ms; this._idleT = setTimeout(() => { clearInterval(this._cdI); this.idleTimeout(key); }, ms);
  // compte à rebours affiché seulement pendant les 15 dernières secondes (V51)
  this._cdT = setTimeout(() => { if (this._idleKey !== key) { return; } this.setState({ cdTick: Date.now() }); this._cdI = setInterval(() => { if (this._idleKey !== key) { clearInterval(this._cdI); return; } this.setState({ cdTick: Date.now() }); }, 1000); }, Math.max(0, ms - 15000)); } }
else if (this._idleKey) { clearTimeout(this._idleT); clearTimeout(this._cdT); clearInterval(this._cdI); this._idleKey = ''; }
// bandeau de tour (V51) : « C’est à vous de jouer », temps restant seulement sous 15 s, aucun compteur d’inactivité
if (myTurn && typeof v.turnTxt === 'string') { const base = v.turnTxt.split(' · ')[0]; const rem = this._idleEnd ? Math.ceil((this._idleEnd - Date.now()) / 1000) : 99; v.turnTxt = base + (rem <= 15 ? ' · ' + Math.max(0, rem) + ' s' : ''); }
// multijoueur (V53) : bouton de fin de trou avec le décompte partagé (« Trou suivant dans 10 s », « Prêt ✓ · encore 7 s », « Décompte en pause ») ; libellés courts pour tenir dans le bouton en horizontal
{ const nxi = this._mpNext; if (nxi && s.h && s.h.phase === 'done' && s.h.hole < 18 && nxi.hole === s.hole && typeof v.nextLabel === 'string') {
  const me = this._mpCtl ? this._mpCtl.seat : 0;
  const wait = nxi.wait || []; const iAmReady = (nxi.ready || []).indexOf(me) >= 0;
  const sec = Math.max(0, Math.ceil(((nxi.end || Date.now()) - Date.now()) / 1000)); v.nextLabel = nxi.paused ? 'Décompte en pause' : (iAmReady && wait.length ? 'Prêt ✓ · encore ' + sec + ' s' : 'Trou suivant dans ' + sec + ' s');
  if (v.doneCols !== undefined) { v.doneCols = '1fr'; } v.nextFs = '15px'; } }
// multijoueur (V88) : passage de relais : le bandeau du tour montre « Reprise de la table… » pendant la pause (boutons de mise coupés),
// puis 8 secondes « Reprise de la table… <pseudo> a quitté la partie (abandon) » (V89) (même si c'est à moi de jouer : les boutons restent actifs) ; « Partie interrompue » et « joueur parti » restent affichés
{ const rb = this._mpRelay; if (rb && rb.txt && (!rb.until || Date.now() < rb.until)) {
  if (typeof v.turnTxt === 'string') { v.turnTxt = rb.txt; if (typeof v.turnCls === 'string') { v.turnCls = 'rl'; } }
  if (!rb.pause && s.h && s.h.phase === 'done' && typeof v.tableMsg === 'string' && v.tableMsg.indexOf(rb.txt) < 0) { v.tableMsg = rb.txt + ' · ' + v.tableMsg; }
  if (rb.pause) { if (typeof v.actCls === 'string') { v.actCls = 'off'; } if (typeof v.raiseCls === 'string') { v.raiseCls = 'off'; } if (s.h && s.h.phase === 'done' && typeof v.nextLabel === 'string') { v.nextLabel = rb.txt; v.nextWs = 'normal'; v.nextLh = '1.1'; if (typeof v.nextFs === 'string') { v.nextFs = '14px'; } } } } }
// un seul avertissement, après 2 tours d’affilée sans action (V51)
// fenêtre de mise / fin de partie (V58) : on peut la fermer (✕) ; un bouton la rouvre
// V68 (retour de Cédric du 29/11) : fermer la fenêtre « Nouvelle partie classique » (ou « Mode tournoi / league · carte du tour n »)
// confirme qu'on ne rejoint pas la table : retour à l'écran Mode de jeu (partie classique), à la page Somabay World Cup 2027 Tour ou à la league.
// Aucune mise n'est engagée tant que la fenêtre est ouverte (jetons déjà rendus en fin de partie ou après un abandon).
// Partie à plusieurs : inchangé (la fenêtre se ferme et un bouton la rouvre).
v.gateClose = () => { const k = this.state; if (this._mpOn || this._mpSend || !k.gate || typeof window === 'undefined') { this.setState({ gateHide: true }); return; }
  const to = k.tour ? (v.tourHref || this.tourLink(k.lg ? 'league' : 'tour')) : this.tourLink('mode');
  try { if (typeof k.pts === 'number') { WALLET.set({ pts: k.pts, fees: k.fees }); } } catch (x) { /* stockage */ }
  this._leaving = true; window.location.href = to; };
v.gateCloseLbl = (this._mpOn || this._mpSend || !s.gate) ? 'Fermer cette fenêtre' : (s.tour ? (s.lg ? 'Fermer : retour à la league' : 'Fermer : retour au tournoi') : 'Fermer : retour au choix du mode de jeu');
v.gateReopen = () => this.setState({ gateHide: false });
v.gateReopenLbl = s.tour ? 'Jouer une carte ▶\uFE0E' : 'Nouvelle partie ▶\uFE0E'; // V65 : triangle suivi du sélecteur texte U+FE0E (sinon emoji sur iPhone)
v.gateHidden = !!(s.gateHide && (v.gate || v.gateOver || v.gateHidden));
// V65 (BUG-14) : fenêtre de mise fermée (✕) : aucune action de jeu tant que la mise de départ n'est pas confirmée
// (avant : « Suivre » jouait la main sans que les 10 000 pts soient prélevés). Un bouton de mise rouvre la fenêtre.
if (s.gate && !this._mpOn && !this._mpSend) { const reopen = () => this.setState({ gateHide: false });
  ['doFold', 'doCall', 'doRaise', 'doAllin', 'raiseGo', 'allinGo', 'applyGo', 'applyAlt', 'applyAdv', 'openRaise', 'foldRestAct', 'mFoldRest'].forEach((k) => { if (typeof v[k] === 'function') { v[k] = reopen; } });
  if (typeof v.actCls === 'string') { v.actCls = 'off'; } if (typeof v.raiseCls === 'string') { v.raiseCls = 'off'; }
  if (typeof v.turnTxt === 'string' && v.turnTxt) { v.turnTxt = 'Partie en attente : touchez « Jouer avec 10 000 jetons offerts »'; v.turnCls = ''; }
  if (v.showAdvice !== undefined) { v.showAdvice = false; } }
if (s.gateHide) { if (v.gate !== undefined) { v.gate = false; } if (v.gateOver !== undefined) { v.gateOver = false; } }
// desktop (V57) : pas de ligne de conseil courte -> l'avertissement unique s'ajoute au message de la table
if (s.tour && live && s.idle >= 2 && v.advLine === undefined && typeof v.tableMsg === 'string' && v.tableMsg.indexOf('Encore un tour sans jouer') < 0) { v.tableMsg = (v.tableMsg ? v.tableMsg + ' ' : '') + 'Encore un tour sans jouer et la carte sera abandonnée.'; }
if (s.tour && live && s.idle >= 2 && v.advLine === undefined && v.advTitle !== undefined && s.h && s.h.phase !== 'done') { v.advTitle = 'dernier avertissement'; v.advWhy = 'Encore un tour sans jouer et la carte sera abandonnée.'; v.advCanApply = false; if (v.helpOn !== undefined) { v.helpOn = true; } }
if (s.tour && live && s.idle >= 2 && typeof v.advLine === 'string') { v.advLine = 'Encore un tour sans jouer et la carte sera abandonnée.'; v.advCanApply = false; v.advHasAlt = false; if (v.showAdvice !== undefined && s.h && s.h.phase !== 'done') { v.showAdvice = true; } }

if (typeof v.cancelQuit === 'function') { const c = v.cancelQuit; v.cancelQuit = () => { c(); this.setState({ leaveTo: '' }); }; }
if (typeof v.closeSheet === 'function') { const c = v.closeSheet; v.closeSheet = () => { c(); if (this.state.leaveTo) { this.setState({ leaveTo: '' }); } }; }
this.favPatch(v);
return v;
}
// V80 (EVO 18) : profil en deux onglets « Mon joueur | Favoris ★ » ; étoile ☆/★ sur la place des vrais joueurs d'une table à plusieurs
favPatch(v) {
const s = this.state; if (!s || !v) { return v; }
if (!this._favW && typeof window !== 'undefined') { this._favW = FAV.watch(() => { if (this.state) { this.setState({ favTick: Date.now() }); } }); }
const srch = typeof window !== 'undefined' && window.location ? (window.location.search || '') : '';
const ami = s.favAmi === undefined ? FAV.fromLink(srch) : s.favAmi;
const tab = s.ptab || (/[?&]tab=fav\b/.test(srch) || ami ? 'fav' : 'main');
const F = FAV.load(); const say = (r, at) => this.setState({ favMsg: r.why || r.msg || '', favWarn: !!r.full, favAt: at });
v.pTabMain = tab !== 'fav'; v.pTabFav = tab === 'fav'; v.pTab0Cls = tab !== 'fav' ? 'on' : ''; v.pTab1Cls = tab === 'fav' ? 'on' : '';
v.goPTabMain = () => this.setState({ ptab: 'main', favMsg: '', favRm: '' }); v.goPTabFav = () => this.setState({ ptab: 'fav', favMsg: '' });
v.favSentence = FAV.sentence; v.favCountTxt = F.list.length + ' / ' + FAV.MAX + ' favoris'; v.favNone = !F.list.length;
v.favNoneTxt = 'Aucun favori pour l’instant. Cherchez un joueur ci-dessous, ou touchez ☆ à côté d’un nom dans un classement.';
v.favOnlineTxt = FAV.onlineTxt(F); v.favLine = v.favOnlineTxt; v.mGoFav = () => this.setState({ screen: 'profil', ptab: 'fav', sheet: '', favMsg: '' });
const rows = []; FAV.groups(F).forEach((g) => { rows.push({ hd: true, it: false, lbl: g.lbl + ' · ' + g.items.length });
  g.items.forEach((f) => { const k = FAV.keyOf(f); const ask = s.favRm === k;
    rows.push({ hd: false, it: true, name: f.name, src: f.src || '', stCls: f.state.cls, stTxt: f.state.txt, ask, noAsk: !ask, rmTxt: 'Retirer ' + f.name + ' de vos favoris ?',
      askRm: () => this.setState({ favRm: k, favMsg: '' }), rmNo: () => this.setState({ favRm: '' }),
      rmYes: () => { const r = FAV.remove(FAV.load(), k); this.setState({ favRm: '' }); say(r, 'l'); } }); }); });
v.favRows = rows;
const q = s.favQ || ''; const res = FAV.search(q, F);
v.favQ = q; v.favOnQ = (e) => this.setState({ favQ: e && e.target ? e.target.value : String(e || ''), favMsg: '' });
v.favRes = res.map((p) => ({ name: p.name, src: p.src, lbl: p.fav ? '★ Favori' : '☆ Ajouter', cls: p.fav ? 'on' : '', add: () => { if (!FAV.find(FAV.load(), p)) { say(FAV.add(FAV.load(), p), 'q'); } } }));
v.favResHint = q.trim().length < 2 ? 'Tapez au moins 2 lettres d’un pseudo : joueurs inscrits aux qualifications ou croisés à une table de Practice.' : (res.length ? '' : 'Aucun joueur connu avec ce pseudo.');
v.favHasHint = !!v.favResHint;
v.favMsg = s.favMsg || ''; v.favMsgQ = !!s.favMsg && s.favAt === 'q'; v.favMsgL = !!s.favMsg && s.favAt !== 'q'; v.favMsgCls = s.favWarn ? 'fvmsg warn' : 'fvmsg';
v.favVisFavCls = F.vis === 'fav' ? 'on' : ''; v.favVisNoneCls = F.vis === 'none' ? 'on' : '';
v.favSetVisFav = () => { FAV.setVis(FAV.load(), 'fav'); }; v.favSetVisNone = () => { FAV.setVis(FAV.load(), 'none'); };
v.favVisTxt = FAV.visTxt(F.vis); v.favPrivacy = FAV.privacyTxt; v.favSolo = !FAV.presOn; v.favSoloTxt = FAV.soloTxt;
v.favShareTxt = s.favShare || ''; v.favHasShare = !!s.favShare;
v.favShare = () => { const href = typeof window !== 'undefined' && window.location ? window.location.href : ''; const url = FAV.shareLink(href.split('#')[0].split('?')[0] + '?go=profil&tab=fav'); let sent = false;
  try { if (navigator.share) { navigator.share({ title: 'Somabay World Cup 2027', text: 'Ajoutez-moi en favori sur Somabay World Cup 2027', url }).catch(() => {}); sent = true; } } catch (x) { sent = false; }
  try { if (!sent && navigator.clipboard) { navigator.clipboard.writeText(url).catch(() => {}); } } catch (x) { /* presse-papiers */ }
  this.setState({ favShare: url }); };
const amiOk = !!(ami && !FAV.isMe(ami)); const amiIn = amiOk && !!FAV.find(F, ami);
v.favAmi = amiOk; v.favAmiCan = amiOk && !amiIn; v.favAmiName = ami ? ami.name : '';
v.favAmiTxt = !amiOk ? '' : (amiIn ? ami.name + ' est dans vos favoris ★' : ami.name + ' vous propose de l’ajouter à vos favoris.');
v.favAmiLaterLbl = amiIn ? 'OK' : 'Plus tard';
v.favAmiAdd = () => { const r = FAV.add(FAV.load(), Object.assign({ src: 'Lien de partage' }, ami)); this.setState({ favAmi: null }); say(r, 'l'); };
v.favAmiLater = () => this.setState({ favAmi: null });
if (Array.isArray(v.seats)) { const real = this._mpReal || [];
  v.seats.forEach((st, i) => { const p = i > 0 && st ? real.find((x) => x.name === st.name) : null; if (!st) { return; } const on = !!p && !!FAV.find(F, p);
    st.fvOn = !!p; st.fvCls = on ? 'fvplate on' : 'fvplate'; st.fvIco = on ? '★' : '☆'; st.fvLbl = p ? (on ? 'Retirer ' + p.name + ' de mes favoris' : 'Ajouter ' + p.name + ' à mes favoris') : '';
    st.fvTap = () => { if (!p) { return; } const r = FAV.toggle(FAV.load(), Object.assign({ src: 'Table à plusieurs' }, p)); this.setState({ tableMsg: r.why }); }; }); }
return v;
}
tourStart() {
let on = false; try { on = /[?&]tour=1/.test(window.location.search || '') || localStorage.getItem('greencut.tourgo') === '1'; localStorage.removeItem('greencut.tourgo'); } catch (x) { on = false; }
let lg = ''; try { lg = localStorage.getItem('greencut.leaguego') || ''; const q = /[?&]league=([\w-]+)/.exec(window.location.search || ''); if (q) { lg = q[1]; } localStorage.removeItem('greencut.leaguego'); } catch (x) { lg = ''; }
const ft = lg ? LEAGUE.findTour(lg) : null;
if (ft) { if (!WALLET.saved()) { WALLET.set(WALLET.get()); } const w0 = WALLET.get(); return { tour: true, lg, course: ft.l.course, pts: w0.pts, fees: w0.fees, gate: true, fresh: true, hist: HIST.get() }; }
if (!on) { return null; }
if (!WALLET.saved()) { WALLET.set(WALLET.get()); }
const w = WALLET.get(); return { tour: true, course: TOUR_CFG.course, pts: w.pts, fees: w.fees, gate: true, fresh: true, hist: HIST.get() };
}
// Menu général commun (V42) : mêmes entrées, même ordre sur tous les écrans hors table
navMenu(open, toggle, page, o) {
let ps = ''; try { ps = localStorage.getItem('greencut.pseudo') || ''; } catch (x) { ps = ''; }
ps = ps || TOUR.heroName();
const L = (k) => this.tourLink(k);
return { menuOpen: !!open, toggleMenu: toggle, closeMenu: () => { if (open) { toggle(); } }, pseudo: ps, initials: initialsOf(ps),
  profilHref: L('profil'), classicHref2: L('classic'), tourHref2: L('tour'), leagueHref2: L('league'), modeHref2: L('mode'), cardHref: L('card'), boardHref: L('board'), learnHref: L('learn'),
  leagueNotif: LEAGUE.notifCount(LEAGUE.load()), hasLeagueNotif: LEAGUE.notifCount(LEAGUE.load()) > 0,
  favHref: L('favoris'), favLine: FAV.onlineTxt(FAV.load()), favN: FAV.onlineCount(FAV.load()), ...this.invBanner(L), ...(page ? NAV.test(this) : {}), ...(page ? NAV.vals(this, page, Object.assign({ pseudo: ps }, o || {})) : {}) };
}
// V82 : panneau « Inviter mes favoris à me rejoindre » (pages Somabay World Cup 2027 Tour et League, dans le bloc « Mes favoris dans ce tournoi »)
invPanel(tid) { const s = this.state || {}; const c = INV.ctx(tid); const set = (o) => this.setState(o);
  if (!c) { return { ivCan: false, ivClosed: false, ivNotIn: false, ivOpen: false }; }
  const rows = INV.rows(tid); const nCan = rows.filter((r) => r.can).length; const open = !!s.ivOpen && c.inn && c.open;
  const say = (res) => set({ ivMsg: res.why, ivOk: !!res.ok });
  return { ivCan: c.inn && c.open, ivClosed: c.inn && !c.open, ivClosedTxt: c.closedTxt, ivNotIn: !c.inn, ivNotInTxt: c.notInTxt,
    ivOpen: open, ivToggle: () => set({ ivOpen: !s.ivOpen, ivMsg: '' }), ivToggleLbl: open ? 'Fermer les invitations' : '✉ Inviter mes favoris à me rejoindre', ivUntil: c.untilTxt,
    ivRows: rows.map((r) => Object.assign({}, r, { go: () => say(INV.invite(tid, [r.key])), lbl: 'Prévenir ' + r.name })), ivHasRows: rows.length > 0, ivNone: rows.length === 0,
    ivNoneTxt: 'Vous n’avez pas encore de favori : touchez ☆ à côté d’un nom dans le classement, ou ouvrez Mon profil, onglet Favoris ★.',
    ivAllOn: nCan > 1, ivAllLbl: 'Prévenir mes ' + nCan + ' favoris', ivAll: () => say(INV.invite(tid, rows.filter((r) => r.can).map((r) => r.key))),
    ivMsg: s.ivMsg || '', ivHasMsg: !!s.ivMsg, ivMsgCls: 'ivmsg' + (s.ivOk ? ' ok' : ''), ivWa: INV.waHref(tid), ivSms: INV.smsHref(tid),
    ivDemo: () => { const r = INV.demo(tid); this.setState({ msg: [r.why] }); } }; }
// V82 : bandeau « … vous propose de le rejoindre » sur les écrans hors table (jamais pendant une partie)
invBanner(L) { const g = INV.pending(); if (!g) { return { invOn: false, invTxt: '', invSub: '', invHasSub: false, invSee: () => {}, invLater: () => {} }; }
  const href = g.kind === 'league' ? L('league') + '#l=' + g.lg : L('tour'); const sub = INV.sub(g);
  return { invOn: true, invTxt: INV.text(g), invSub: sub, invHasSub: !!sub, invLater: () => INV.mark(g.key, 'later'),
    invSee: () => { INV.mark(g.key, 'seen'); try { window.location.href = href; } catch (x) { /* rien */ } } }; }
tourLink(kind) {
const href = (typeof window !== 'undefined' && window.location && window.location.href) || ''; const dc = /\.dc\.html/.test(href); const desk = /(Prototype|GreencutTour|ModeJeu|LeagueTour)\.dc\.html/.test(href); const land = /Paysage/.test(href);
// V56 : sur le site, depuis une page desktop (Prototype.html, GreencutTour.html…), les liens mènent aux pages desktop
const siteDesk = !dc && (/\/(Prototype|GreencutTour|ModeJeu|LeagueTour|Parcours|Connexion|Ouverture)\.html/.test(href) || !!(window.GCUI && window.GCUI.desk));
const SD = { 'TableMobile.html': 'Prototype.html', 'ModeJeuMobile.html': 'ModeJeu.html', 'ParcoursMobile.html': 'Parcours.html', 'GreencutTourMobile.html': 'GreencutTour.html', 'LeagueTourMobile.html': 'LeagueTour.html' };
const pick = (d, m, l, site) => (dc ? (desk ? d : (land ? l : m)) : (siteDesk ? (SD[site] || site) : site));
if (kind === 'game' || kind === 'classic') { return pick('Prototype.dc.html', 'TableMobile.dc.html', 'TableMobilePaysage.dc.html', kind === 'classic' ? 'ChoixParcoursMobile.html' : 'TableMobile.html'); }
if (kind === 'mode') { return pick('ModeJeu.dc.html', 'ModeJeuMobile.dc.html', 'ModeJeuMobilePaysage.dc.html', 'ModeJeuMobile.html'); }
if (kind === 'league') { return pick('LeagueTour.dc.html', 'LeagueTourMobile.dc.html', 'LeagueTourMobilePaysage.dc.html', 'LeagueTourMobile.html'); }
if (kind === 'learn') { return pick('Parcours.dc.html', 'ParcoursMobile.dc.html', 'ParcoursMobilePaysage.dc.html', 'ParcoursMobile.html'); }
if (kind === 'profil' || kind === 'favoris' || kind === 'fees' || kind === 'card' || kind === 'board') { const from = /GreencutTour/.test(href) ? 'tour' : (/ModeJeu/.test(href) ? 'mode' : (/LeagueTour/.test(href) ? 'league' : (/[?&]from=(tour|mode|league)\b/.exec(href) || [])[1] || '')); return pick('Prototype.dc.html', 'TableMobile.dc.html', 'TableMobilePaysage.dc.html', 'TableMobile.html') + '?go=' + (kind === 'favoris' ? 'profil&tab=fav' : kind) + (from ? '&from=' + from : ''); }
return pick('GreencutTour.dc.html', 'GreencutTourMobile.dc.html', 'GreencutTourMobilePaysage.dc.html', 'GreencutTourMobile.html');
}
tourHook(p, n) {
if (!n) { return; }
if (typeof document !== 'undefined' && p && Array.isArray(n.hist) && n.hist !== p.hist) { HIST.set(n.hist); } // V94 : l'historique du compte est gardé d'une page à l'autre
this.departAttendu(n);
// V83 : table à plusieurs : fin de partie (18 trous joués) -> multiplayer.js rend les jetons restants sur le solde, une seule fois
if (this._mpEnd && n.h && n.hole >= 18 && n.h.phase === 'done' && Array.isArray(n.stacks)) { try { this._mpEnd(n); } catch (x) { /* solde local */ } }
if (this.finDirecte() && !n.regle && this.partieFinie(n)) { this.crediter(); }
// V83 : à une table à plusieurs, le solde est tenu par multiplayer.js (mise prise au lancement, jetons restants recrédités à la fin)
if (typeof document !== 'undefined' && !this._mpWallet && (n.tour || WALLET.saved()) && p && (n.pts !== p.pts || n.fees !== p.fees) && typeof n.pts === 'number') { WALLET.set({ pts: n.pts, fees: n.fees }); }
if (!n.tour || n.tourDone || !n.h || n.h.hole < 18 || n.h.phase !== 'done' || !n.strokes || !n.strokes[0] || n.strokes[0].length < 18) { return; }
const key = (n.games || 1) + ':' + (n.tourAt || 0); if (this._tourKey === key) { return; } this._tourKey = key;
if (n.lg) { const S = LEAGUE.load(); const ft = LEAGUE.findTour(n.lg); const c2 = LEAGUE.depositCard(S, n.lg, { strokes: n.strokes[0], bonus: this.bonusAll(n)[0], nP: n.nP, chips: n.stacks[0] }); const b2 = ft ? LEAGUE.bestCard(S, ft.t, c2 ? c2.r : 0) : null;
  this.setState({ tourDone: true, tourCard: c2 ? { round: c2.r, net: c2.net, brut: c2.brut, bonus: c2.bonus, kept: b2 === c2 || (b2 && b2.net === c2.net && b2.dep === c2.dep), best: b2 ? b2.net : null, at: TOUR.hhmm(c2.dep) } : null }); return; }
const T = TOUR.load(); const bn = this.bonusAll(n)[0];
const c = TOUR.depositCard(T, { strokes: n.strokes[0], bonus: bn, nP: n.nP, chips: n.stacks[0] });
const best = TOUR.bestCard(T, T.phase);
const card = c ? { round: c.r, net: c.net, brut: c.brut, bonus: c.bonus, kept: best === c || (best && best.net === c.net && best.dep === c.dep), best: best ? best.net : null, at: TOUR.hhmm(c.dep) } : null;
this.setState({ tourDone: true, tourCard: card });
}
tourPatch(v) {
v = this.tablePatch(this.tourPatch0(v)); if (v) { this.profilPatch(v); } if (v && this._abdMsg) { if (typeof v.gateIntro === 'string') { v.gateIntro = this._abdMsg + ' ' + v.gateIntro; } if (typeof v.tableMsg === 'string') { v.tableMsg = this._abdMsg; } } return v;
}
tourPatch0(v) {
v = this.gamePatch(v);
if (v && s0q(this.state) && this.apresAbandon().screen !== 'abandon') { const k = this.state; v.gateIntro = 'Vous avez quitté la table : la mise de départ (10 000 pts) est perdue ; ' + (k.refundAmt ? 'vos ' + this.fmt(k.refundAmt) + ' pts de jetons restants sont recrédités.' : 'il ne vous restait aucun jeton à rendre.'); }
const s = this.state; if (v) { v.modeBadge = 'MODE TOURNOI'; v.tourChipTip = 'Retour au tournoi (carte en cours non déposée si vous quittez la table)'; v.modeCls = s && s.tour ? (s.lg ? 'tourmode leaguemode' : 'tourmode') : 'classicmode'; v.modeHref = this.tourLink('mode'); v.classicHref = this.tourLink('classic'); v.lowFunds = !!(s && s.gate && s.pts < 10000 && (s.fees < 100 || s.expired)); v.lowLbl = 'Recharger le solde'; }
if (!s || (!s.tour && !s.fresh)) { if (v) { v.tourOn = false; v.tourHref = this.tourLink('tour'); v.tourBackLbl = 'tournoi'; } return v; }
if (s.tour && s.lg) { return this.leaguePatch(v); }
const U = TOUR; const T = U.load(); const cp = U.canPlay(T); const f = (n) => this.fmt(n);
v.tourHref = this.tourLink('tour'); v.tourOn = !!s.tour; v.tourBackLbl = '← Retour au tournoi'; v.tourGateLbl = '← tournoi';
if (!s.tour) { if (s.fresh && v.gateTitle !== undefined && !s.quit) { v.gateTitle = 'Nouvelle partie classique'; v.gateIntro = '10 000 jetons offerts pour cette partie. Elle ne compte pour rien : à la fin, les jetons disparaissent, rien n’est crédité.'; } if (v.lowFunds && v.gateIntro !== undefined) { v.gateIntro += ' Solde insuffisant pour la mise (moins de 10 000 pts et moins de 100 fees) : pour continuer le test, rechargez le solde de démonstration.'; } return v; }
const c = s.tourCard; const st = s.pts >= 10000 ? 'Je confirme : 10 000 pts' : 'Convertir 100 fees et jouer';
if (s.gate) {
  if (!cp.ok) { v.gateTitle = 'Carte de tournoi impossible'; v.gateIntro = cp.why; v.gateTxt = ''; v.startCls = 'off'; v.startGame = () => {}; v.startLabel = 'Tour fermé'; }
  else if (s.tourDone && c) { v.gateTitle = 'Carte déposée au tournoi'; v.gateIntro = 'Tour ' + c.round + ' · net ' + U.signed(c.net) + ' (brut ' + U.signed(c.brut) + ', bonus de jetons ' + U.signed(c.bonus) + '), déposée à ' + c.at + '. ' + (c.kept ? 'Carte retenue pour ce jour.' : 'Votre meilleure carte du jour reste à ' + U.signed(c.best) + '.') + ' Vos jetons ont été recrédités. Vous pouvez rejouer une carte (nouvelle mise de 10 000 pts) ou revenir au tournoi.'; v.startLabel = st; }
  else if (s.quit && this.apresAbandon().screen !== 'abandon') { v.gateTitle = 'Carte abandonnée'; v.gateIntro = (s.abdReason || 'Vous avez quitté la table') + ' : la carte ne compte pas et la mise de 10 000 pts est perdue ; vos jetons sont recrédités. Vous pouvez rejouer une carte tant que le tour est ouvert.'; v.startLabel = st; }
  else { v.gateTitle = 'Mode tournoi · carte du tour ' + T.phase; v.gateIntro = TOUR_CFG.name + ' · ' + TOUR_CFG.days[T.phase - 1] + '. Votre solde : ' + f(s.pts) + ' pts. Seule votre meilleure carte du jour (au net) compte.'; v.startLabel = st; }
  if (cp.ok && typeof v.startGame === 'function') { const go = v.startGame; v.startGame = () => { const k = this.state; const can = k.pts >= 10000 || (!k.expired && k.fees >= 100); const n = k.nP; go(); if (can) { const T2 = TOUR.load(); TOUR.dropCard(T2); TOUR.startCard(T2, n); } }; }
}
if (v.finalTxt !== undefined && s.tourDone && c && v.finalTxt.indexOf('Carte déposée') < 0) { v.finalTxt = (v.finalTxt ? v.finalTxt + ' ' : '') + 'Carte déposée au tournoi : net ' + U.signed(c.net) + (c.kept ? ' (retenue).' : ' (votre meilleure du jour reste ' + U.signed(c.best) + ').'); }
if (Array.isArray(v.nOpts)) { v.nOpts = v.nOpts.map((o) => Object.assign({}, o, { pick: () => { if (!this.state.gate) { return; } const k = this.state; this.setState(this.initial({ nP: Number(o.n), tour: true, course: TOUR_CFG.course, gate: true, fresh: true, pts: k.pts, fees: k.fees, hist: k.hist, soundOn: k.soundOn, sndVol: k.sndVol, av: k.av, pseudo: k.pseudo, pseudoDraft: k.pseudoDraft, club: k.club, ball: k.ball, level: k.level, help: k.help, tourDone: k.tourDone, tourCard: k.tourCard, sheet: '' })); } })); }
if (v.lowFunds && v.gateIntro) { v.gateIntro += ' Solde insuffisant pour la mise : pour continuer le test, rechargez le solde de démonstration.'; }
v.tourChip = 'TOURNOI · TOUR ' + Math.min(T.phase, 4); v.tourRound = String(Math.min(T.phase, 4)); v.tourChipLbl = '← tournoi · tour ' + v.tourRound;
return v;
}
// V66 : carte d'un tournoi de league (même table, mêmes règles ; couleurs bleu nuit et argent, badge « MODE LEAGUE · golf »)
leaguePatch(v) {
const s = this.state; const S = LEAGUE.load(); const ft = LEAGUE.findTour(s.lg); if (!ft) { return v; } const { l, t } = ft; const cp = LEAGUE.canPlay(S, s.lg); const T = LEAGUE.tst(S, s.lg); const U = TOUR; const f = (n) => this.fmt(n);
const r = Math.max(1, Math.min(T.phase, t.rounds)); const base = this.tourLink('league'); const href = base + (base.indexOf('#') < 0 ? '#l=' + l.id + '/tours' : '');
Object.assign(v, { tourOn: true, tourHref: href, tourBackLbl: '← Retour à la League', tourGateLbl: '← League', modeBadge: 'MODE LEAGUE · ' + COURSE_DATA[l.course].short.toUpperCase(), tourChipLbl: '← League · tour ' + r, tourChipTip: 'Retour à la ' + l.name + ' (carte en cours non déposée si vous quittez la table)', tourChip: 'LEAGUE · TOUR ' + r, tourRound: String(r), leagueOn: true });
const c = s.tourCard; const st = s.pts >= 10000 ? 'Je confirme : 10 000 pts' : 'Convertir 100 fees et jouer'; const crs = COURSE_DATA[l.course];
if (s.gate) {
  if (!cp.ok && !(s.tourDone && c)) { v.gateTitle = 'Carte de league impossible'; v.gateIntro = cp.why; v.gateTxt = ''; v.startCls = 'off'; v.startGame = () => {}; v.startLabel = 'Tour fermé'; }
  else if (s.tourDone && c) { v.gateTitle = 'Carte déposée · ' + t.name; v.gateIntro = 'Tour ' + c.round + ' · net ' + U.signed(c.net) + ' (brut ' + U.signed(c.brut) + ', bonus de jetons ' + U.signed(c.bonus) + '), déposée à ' + c.at + '. ' + (c.kept ? 'Carte retenue pour ce tour.' : 'Votre meilleure carte du tour reste à ' + U.signed(c.best) + '.') + ' Vos jetons ont été recrédités. Vous pouvez rejouer une carte tant que le tour est ouvert (nouvelle mise de 10 000 pts) ou revenir à la league pour voir le classement.'; v.startLabel = st; if (!cp.ok) { v.startCls = 'off'; v.startGame = () => {}; v.startLabel = 'Tour fermé'; } }
  else if (s.quit && this.apresAbandon().screen !== 'abandon') { v.gateTitle = 'Carte abandonnée'; v.gateIntro = (s.abdReason || 'Vous avez quitté la table') + ' : la carte ne compte pas et la mise de 10 000 pts est perdue ; vos jetons sont recrédités. Vous pouvez rejouer une carte tant que le tour est ouvert.'; v.startLabel = st; }
  else { v.gateTitle = 'Mode league · carte du tour ' + r + (t.rounds > 1 ? ' sur ' + t.rounds : ''); v.gateIntro = t.name + ' · ' + crs.name + (l.holes === 9 ? ' (9 trous joués deux fois)' : '') + ', Par ' + LEAGUE.parOf(l) + ' · ' + LEAGUE.dayTxt(t.start, r - 1) + '. Votre solde : ' + f(s.pts) + ' pts. Vous pouvez jouer plusieurs cartes ce jour-là : seule la meilleure au net compte. Sans carte déposée avant la fin du tour : abandon (ABD).'; v.startLabel = st; }
  if (cp.ok && typeof v.startGame === 'function') { const go = v.startGame; v.startGame = () => { const k = this.state; const can = k.pts >= 10000 || (!k.expired && k.fees >= 100); const n = k.nP; go(); if (can) { const S2 = LEAGUE.load(); LEAGUE.dropCard(S2, k.lg); LEAGUE.startCard(S2, k.lg, n); } }; }
}
if (v.finalTxt !== undefined && s.tourDone && c && v.finalTxt.indexOf('Carte déposée') < 0) { v.finalTxt = (v.finalTxt ? v.finalTxt + ' ' : '') + 'Carte déposée en league : net ' + U.signed(c.net) + (c.kept ? ' (retenue).' : ' (votre meilleure du tour reste ' + U.signed(c.best) + ').'); }
if (Array.isArray(v.nOpts)) { v.nOpts = v.nOpts.map((o) => Object.assign({}, o, { pick: () => { if (!this.state.gate) { return; } const k = this.state; this.setState(this.initial({ nP: Number(o.n), tour: true, lg: k.lg, course: l.course, gate: true, fresh: true, pts: k.pts, fees: k.fees, hist: k.hist, soundOn: k.soundOn, sndVol: k.sndVol, av: k.av, pseudo: k.pseudo, pseudoDraft: k.pseudoDraft, club: k.club, ball: k.ball, level: k.level, help: k.help, tourDone: k.tourDone, tourCard: k.tourCard, sheet: '' })); } })); }
if (v.lowFunds && v.gateIntro) { v.gateIntro += ' Solde insuffisant pour la mise : pour continuer le test, rechargez le solde de démonstration.'; }
return v;
}
// V95 : les jetons reviennent sur le solde dès la fin de la partie, une seule fois ; la mise suivante n'est demandée que si le joueur rejoue.
// À plusieurs, le solde est tenu par multiplayer.js : on garde seulement les montants à montrer. finDirecte : Somabay garde sa propre fin de partie.
finDirecte() { return false; }
crediter() {
const s = this.state; if (s.regle) { return; } const fin = Math.max(0, s.stacks[0] || 0);
if (this.aPlusieurs() || this._mpWallet) { this.setState({ regle: true, finJetons: s.mpAbd ? 0 : fin, finAvant: s.pts }); return; }
this.setState({ regle: true, finJetons: fin, finAvant: s.pts, pts: s.pts + fin, hist: [ this.histFin(s, fin) ].concat(s.hist) }); // V94 : une seule ligne par partie terminée
}
settle() { this.crediter(); this.setState({ gate: true }); }
finPartie() { if (this.finDirecte()) { this.crediter(); } else if (!this.state.gate) { this.settle(); } }
partieFinie(n) { return !!(n && n.h && n.h.hole >= 18 && n.h.phase === 'done' && !n.gate && !n.quit); }
newGame(pts, hist) {
const s = this.state; const g = 1 + (hist || []).reduce((m, x) => { const q = /^(?:Partie|Carte) (\d+)/.exec((x && x.a) || ''); return q ? Math.max(m, Number(q[1])) : m; }, s.fresh ? 0 : (s.games || 1)); // V94 : la première partie est la « Partie 1 »
const keep = { tour: !!s.tour, lg: s.tour ? (s.lg || '') : '', tourAt: s.tour ? Date.now() : 0, course: s.course, nP: s.nP, soundOn: s.soundOn, sndVol: s.sndVol, av: s.av, pseudo: s.pseudo, pseudoDraft: s.pseudoDraft, club: s.club, ball: s.ball, golf: s.golf, league: s.league, level: s.level, help: s.help, expired: s.expired, fees: s.fees, dir: s.dir, amt: s.amt, games: g, gate: false, finishedEarly: false, reload: false, screen: 'table', pts: pts - 10000, hist: [ { a: 'Partie ' + g + ' : mise de départ', t: 'À l’instant', d: '−10 000 pts', e: '', cls: 'hf' } ].concat(hist) };
this.setState(this.initial(keep));
}
bonus(stacks) {
const table = [-4, -2, -1, 2, 2, 2, 2, 2]; return stacks.map((v) => table[stacks.filter((x) => x > v).length]);
}
board(mode) {
const s = this.state; const P = this.pars(); const finished = s.strokes[0].length >= 18; const bn = this.bonusAll(s);
const nm = this.displayName(); const rows = [];
const names = [nm].concat(this.oppNames()); const brands = [SB.marque(s.club)].concat(this.oppBrands());
for (let i = 0; i < NP; i++) {
const played = s.strokes[i].length; let brut = 0; let sum = 0;
for (let k = 0; k < played; k++) { const sv = (typeof s.strokes[i][k] === 'number' && isFinite(s.strokes[i][k])) ? s.strokes[i][k] : P[k] + UNPLAYED; brut += sv; sum += sv - P[k]; }
const net = sum + (played > 0 ? bn[i] : 0);
const lastRel = played ? ((isFinite(s.strokes[i][played - 1]) ? s.strokes[i][played - 1] : P[played - 1] + UNPLAYED) - P[played - 1]) : null;
let back = 0; let backAbs = 0; for (let k = 9; k < played; k++) { const sv = isFinite(s.strokes[i][k]) ? s.strokes[i][k] : P[k] + UNPLAYED; back += sv - P[k]; backAbs += sv; }
const abd = (s.h && s.h.ab && s.h.ab[i]) || 0;
rows.push({ i, bonus0: played > 0, name: names[i], brand: brands[i], played, brut, sum, net, bonus: bn[i], last: lastRel, stack: s.stacks[i], back, backAbs, abd, elim: (!abd && s.stacks[i] <= 0 && s.h && s.h.eh && s.h.eh[i]) || 0 });
}
const sb = (mode || s.sortBy) === 'brut' ? 'sum' : 'net'; const ob = sb === 'sum' ? 'back' : 'sum'; const tb3 = sb === 'sum' ? 'net' : 'back';
rows.sort((a, b) => ((a.abd ? 1 : 0) - (b.abd ? 1 : 0)) || (a.abd && b.abd ? a.i - b.i : 0) || (a[sb] - b[sb]) || (a[ob] - b[ob]) || (a[tb3] - b[tb3]) || (b.stack - a.stack));
const sameKey = (a, b) => !a.abd && !b.abd && a[sb] === b[sb] && a[ob] === b[ob] && a[tb3] === b[tb3];
rows.forEach((r) => { if (r.abd) { r.pos = '–'; return; } const same = rows.filter((x) => sameKey(x, r)); r.pos = (same.length > 1 ? 'T' : '') + (rows.indexOf(same[0]) + 1); });
rows.forEach((r, n) => { r.tb = ''; const g = rows.filter((x) => x !== r && !x.abd && x[sb] === r[sb]); if (!g.length || r.played === 0 || r.abd) { return; } const o = g.indexOf(rows[n - 1]) >= 0 ? rows[n - 1] : g[0];
if (sb === 'net') { if (o.sum !== r.sum) { r.tb = 'départagé au brut'; } else if (o.back !== r.back) { r.tb = 'départagé au retour : ' + r.backAbs + ' contre ' + o.backAbs; } else { r.tb = 'égalité parfaite'; } }
else if (o.back !== r.back) { r.tb = 'départagé au retour : ' + r.backAbs + ' contre ' + o.backAbs; } else if (o.net !== r.net) { r.tb = 'départagé au net'; } else { r.tb = 'égalité parfaite'; } });
return { rows, finished };
}
displayName() { return (this.state.pseudo || '').trim() || 'Joueur'; }
cellCls(rel) { const L = this.scoreLook(rel, 4); return 'k-' + L.key + (L.sym ? ' sy-' + L.sym : ''); } // EVO 19 : mêmes symboles et couleurs que le bloc de score
maxAmt() { const s = this.state; return s.dir === 'f2p' ? Math.floor(s.fees / 100) * 100 : Math.floor(s.pts / 10000) * 100; }
holeMap(hole) {
const par = this.pars()[hole - 1];
const DA = [
[0.5, [[0.6, 1]], ['fl', 'r'], '', 'Léger dogleg à droite, fairway en montée, bunker à droite du fairway.'],
[-0.8, [[0.5, 1]], ['r', 'l'], '', 'Dogleg à gauche, trou très descendant : le plus long du parcours.'],
[0, [[0.6, -1], [0.6, 1], [0.45, 1]], ['fr', 'l', 'r'], '', 'Par 4 très court : green étroit, bunkers nombreux autour du fairway et du green.'],
[0, [], ['fl', 'fr'], '', 'Par 3 le plus long : green surélevé, gros bunker devant, vent difficile à lire.'],
[-0.7, [[0.5, -1]], ['fl', 'r'], '', 'Dogleg à gauche en montée, bunker de fairway dans le coude.'],
[0, [], ['fl', 'r'], '', 'Par 3 en descente : bunker devant à gauche, green qui penche vers la droite.'],
[0, [], ['fl', 'fr', 'l', 'r', 'b'], '', 'Fairway étroit entre les pins, green surélevé gardé par cinq bunkers.'],
[0.7, [], ['fr', 'l'], '', 'Dogleg à droite, second coup en montée et sans visibilité vers un green étroit.'],
[-0.3, [], ['fl', 'l'], '', 'Départ en descente ; deux bunkers à gauche du green, qui penche de l’arrière vers l’avant.'],
[-0.9, [[0.5, 1]], ['l', 'fr'], '', 'Dogleg à gauche très descendant, green surélevé : manquer à droite coûte cher.'],
[-0.2, [], ['r'], 'left', 'Début d’Amen Corner : approche en descente, étang à gauche du green.'],
[0, [], ['f', 'bl', 'br'], 'front', 'Par 3 mythique : Rae’s Creek devant le green, très étroit. Trop court = dans l’eau.'],
[-0.8, [], ['bl', 'b', 'br'], 'front', 'Dogleg à gauche : au 2e coup, il faut passer Rae’s Creek devant le green.'],
[-0.2, [], [], '', 'Le seul trou sans bunker ni eau : green à fausse avant, il penche de gauche à droite.'],
[0.2, [], ['b', 'r'], 'frontpond', 'Étang devant le green : tenter le green en 2 ou se placer avant l’eau.'],
[0, [], ['r', 'b'], 'left', 'Par 3 au-dessus d’un étang côté gauche ; green à deux niveaux.'],
[0.1, [], ['fl', 'fr'], '', 'Bunkers devant le green, qui a une forme de soucoupe.'],
[0.6, [[0.5, -1]], ['fl', 'fr'], '', 'Dogleg à droite, fairway qui monte vers le green ; bunker de fairway à gauche.']
];
const D = (this.crs().D || DA)[hole - 1];
const d = D[0]; const sh = [];
const P0 = [150 - d * 20, 272]; const P1 = [150 - d * 30, 118]; const P2 = [150 + d * 70, 52];
const at = (t) => [(1 - t) * (1 - t) * P0[0] + 2 * t * (1 - t) * P1[0] + t * t * P2[0], (1 - t) * (1 - t) * P0[1] + 2 * t * (1 - t) * P1[1] + t * t * P2[1]];
const put = (cx, cy, w, h, c, extra) => { sh.push(Object.assign({ x: Math.round(cx - w / 2), y: Math.round(cy - h / 2), w, h, c, rad: '50%', sh: 'none', r: 0 }, extra || {})); };
if (par > 3) { const fw = par === 5 ? 46 : 42; for (let k = 0; k <= 30; k++) { const p = at(k / 30); put(p[0], p[1], fw, fw, '#3aa866'); } }
else { for (let k = 0; k <= 12; k++) { const p = at(k / 12); put(p[0], p[1], 12, 12, '#2f8a55'); } }
const g = P2;
if (D[3] === 'front') { put(g[0], g[1] + 38, 150, 18, '#3aa7ff'); }
if (D[3] === 'frontpond') { put(g[0], g[1] + 44, 120, 30, '#3aa7ff'); }
if (D[3] === 'left') { put(g[0] - 62, g[1] + 8, 40, 64, '#3aa7ff'); }
const OFF = { fl: [-34, 20], fr: [34, 20], l: [-44, -2], r: [44, -2], bl: [-30, -26], br: [30, -26], b: [0, -32], f: [0, 28] };
D[2].forEach((k) => { put(g[0] + OFF[k][0], g[1] + OFF[k][1], 32, 20, '#f1d9a0'); });
D[1].forEach((b) => { const p = at(b[0]); put(p[0] + b[1] * 36, p[1], 28, 20, '#f1d9a0'); });
put(g[0], g[1], 66, 46, '#8af0b2', { sh: '0 0 0 2px #c9ffe0' });
put(g[0] + 1, g[1] - 14, 3, 26, '#ffffff', { rad: '1px' });
put(g[0] + 8, g[1] - 24, 14, 8, '#ff4fa3', { rad: '1px' });
put(P0[0], P0[1] + 8, 34, 12, '#b9acd6', { rad: '3px' });
const need = par === 3 ? '1 coup' : (par === 4 ? '2 coups' : '3 coups');
return { shapes: sh, note: PHRASE_M(D[4]), tip: 'Par ' + par + ' : ' + need + ' pour atteindre le green, puis le putt.' };
}
}
/* ---------- GREENCUT TOUR : mode Tournoi (version solo de test, données locales) ----------
   Règles : claude/tournoi_greencut_tour.md (plan de test validé le 24/11/2026). Tout reste sur l'appareil (points de démonstration). */
const TOUR_CFG = {
  id: 'emirates-2027', name: 'Emirates Golf Club', course: SB.parcoursDefaut(), place: '', par: 72,
  partner: 'Callaway', partnerUrl: 'https://eu.callawaygolf.com/', dates: '21–24 janvier 2027',
  days: ['Jeudi 21 janvier', 'Vendredi 22 janvier', 'Samedi 23 janvier', 'Dimanche 24 janvier'], dayShort: ['Jeudi', 'Vendredi', 'Samedi', 'Dimanche'],
  stake: 10000, purse: 2000000, cut: 50, base: 10000, field: 311, seed: 20270121, finale: false,
  lots: [[1, 1, 'Driver + fitting complet + sac Tour'], [2, 2, 'Série de fers avec fitting'], [3, 3, 'Putter Odyssey'], [4, 10, '3 douzaines de balles Chrome Tour + casquette'], [11, 50, '1 douzaine de balles Chrome Tour']]
};
const TOUR_Q = [-15, -3, 0, 2, 4, 5, 7, 8, 9, 10, 12, 13, 14, 15, 16, 18, 20, 22, 25, 28, 34]; // brut / par sur 2 000 cartes simulées par le moteur (V37)
// Profil du joueur (V52) : avatar, marques, golf de rattachement et ligue, gardés sur l'appareil
// V94 : texte reçu d'un autre joueur : une seule ligne, 40 caractères au plus (les pages l'affichent comme du texte simple)
const texteCourt = (x) => (typeof x === 'string' ? Array.from(x.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim()).slice(0, 40).join('') : '');
const PROFILE_KEY = 'greencut.profil';
const PROFILE_DEF = { av: 0, club: 'Titleist', ball: 'Pro V1', golf: 0, league: 0 };
const GOLF_NAMES = ['']; // V61 : + les 3 golfs des leagues de démonstration
function profileGet() { const d = Object.assign({}, PROFILE_DEF); try { const q = JSON.parse(localStorage.getItem(PROFILE_KEY) || 'null'); if (q && typeof q === 'object') {
  if (Number.isInteger(q.av) && q.av >= 0 && q.av < 50) { d.av = q.av; } if (typeof q.club === 'string' && q.club.length < 40) { d.club = q.club; } if (typeof q.ball === 'string' && q.ball.length < 40) { d.ball = q.ball; }
  if (Number.isInteger(q.golf) && q.golf >= 0 && q.golf < GOLF_NAMES.length) { d.golf = q.golf; } if (Number.isInteger(q.league) && q.league >= 0 && q.league < 3) { d.league = q.league; } } } catch (x) { /* profil par défaut */ } return d; }
function profileSave(k) { try { localStorage.setItem(PROFILE_KEY, JSON.stringify({ av: k.av, club: k.club, ball: k.ball, golf: k.golf, league: k.league })); } catch (x) { /* stockage indisponible */ } }
// Trous non joués (V54, décision de Cédric du 28/11/2026) : joueur éliminé, abandon, « Me coucher pour le reste de la partie » -> par + 2
// (un trou joué jusqu'au bout sans combinaison reste à par + 4, couché : combinaison + 1, sinon par + 4)
const UNPLAYED = 2;
const RETOUR_PAS = 5; // étapes d'historique posées par le bouton Retour (marge pour des Retours très rapides)
const s0q = (k) => !!(k && !k.tour && k.quit && k.refunded);
const IDLE_MS = 60000; const TOUR_KEY = 'greencut.tour', WALLET_KEY = 'greencut.wallet', GAME_KEY = 'greencut.partie', ABD_KEY = 'greencut.abandon';
const tourRng = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const tourStore = {
  get(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (x) { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (x) { /* stockage indisponible */ } },
  del(k) { try { localStorage.removeItem(k); } catch (x) { /* stockage indisponible */ } }
};
// Solde de démonstration : 18 400 pts (les 8 400 pts affichés au départ d'une partie + les 10 000 pts de sa mise, pas encore engagée) et 1 250 fees.
// v2 (V39) : un solde enregistré en V38 (créé à 8 400 pts, sans la mise de départ) reçoit une seule fois les 10 000 pts manquants.
const WALLET_DEMO = { pts: 18400, fees: 1250 };
const WALLET = {
  get() { const w = tourStore.get(WALLET_KEY); if (!(w && typeof w.pts === 'number' && typeof w.fees === 'number')) { return { pts: WALLET_DEMO.pts, fees: WALLET_DEMO.fees }; } if (w.v !== 2) { w.pts += 10000; w.v = 2; tourStore.set(WALLET_KEY, w); } return { pts: w.pts, fees: w.fees }; },
  set(w) { tourStore.set(WALLET_KEY, { v: 2, pts: Math.max(0, Math.round(w.pts)), fees: Math.max(0, Math.round(w.fees)) }); },
  saved() { return !!tourStore.get(WALLET_KEY); },
  reset() { this.set(WALLET_DEMO); return this.get(); },
  demo: WALLET_DEMO,
  low(w) { w = w || this.get(); return w.pts < 10000 && w.fees < 100; }
};
// V94 : historique du compte (mises, résultats, conversions), gardé sur l'appareil
const HIST = { KEY: 'greencut.hist', get() { const L = tourStore.get(this.KEY); return Array.isArray(L) ? L.filter((x) => x && typeof x.a === 'string').slice(0, 30) : []; }, set(L) { tourStore.set(this.KEY, L.slice(0, 30)); } };
const TOUR = {
  cfg: TOUR_CFG,
  signed(n) { return n === 0 ? 'E' : (n > 0 ? '+' + n : '−' + Math.abs(n)); },
  fmt(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); },
  hhmm(m) { const t = Math.floor(m); return String(Math.floor(t / 60) % 24).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'); },
  // Barème : N places, M pts de base chacune, reste B = X − N × M partagé en 1/r ; arrondi à 100 pts vers le bas ; reliquat au 1er
  payoutTable(X, N, M) {
    N = N || 50; M = M === undefined ? 10000 : M; const B = X - N * M; let S = 0; for (let r = 1; r <= N; r++) { S += 1 / r; }
    const p = []; for (let r = 1; r <= N; r++) { p.push(M + Math.floor(B * (1 / r) / S / 100) * 100); }
    p[0] += X - p.reduce((a, b) => a + b, 0); return p;
  },
  // groups : liste ordonnée de groupes d'ex aequo (tableaux d'identifiants) ; le 1er groupe est toujours seul (victoire départagée)
  distribute(groups, X, N) {
    N = N || 50; const tab = this.payoutTable(X, N); const pay = {}; let place = 0; let extra = 0; const ties = [];
    groups.forEach((g) => {
      if (place >= N) { g.forEach((id) => { pay[id] = 0; }); place += g.length; return; }
      const slots = tab.slice(place, Math.min(N, place + g.length)); const sum = slots.reduce((a, b) => a + b, 0);
      const share = Math.floor(sum / g.length / 100) * 100; extra += sum - share * g.length;
      if (g.length > 1) { ties.push({ place: place + 1, n: g.length, share }); }
      g.forEach((id) => { pay[id] = share; }); // ex aequo à cheval sur la 50e place : ils se partagent les montants des places 50 et moins
      place += g.length;
    });
    const first = groups.length ? groups[0][0] : null; if (first !== null && extra) { pay[first] += extra; }
    const paid = Object.keys(pay).reduce((a, k) => a + pay[k], 0);
    return { pay, paid, unpaid: X - paid, table: tab, ties };
  },
  lotFor(pos) { const l = TOUR_CFG.lots.find((x) => pos >= x[0] && pos <= x[1]); return l ? l[2] : ''; },
  // Champ simulé : 311 joueurs fictifs, graine fixe, scores nets plausibles (bonus −4 / −2 / −1 / +2 selon la table)
  field(seed) {
    const rnd = tourRng(seed || TOUR_CFG.seed); const A = ['Fairway', 'Birdie', 'Bogey', 'Eagle', 'Links', 'Wedge', 'Putt', 'Chip', 'Draw', 'Fade', 'Bunker', 'Albatros', 'Green', 'Flop', 'Caddie', 'Divot', 'Slice', 'Ace', 'Par', 'Iron'];
    const B = ['_fox', 'Queen', 'Max', 'Lady', 'Pro', 'Boss', 'Kid', '_jo', 'man', 'Flyer', '_pp', '42', '_77', 'Sam', 'Lou'];
    const G = ['Golf des Pins', 'Golf du Château', 'Golf des Étangs', 'Golf des Dunes', 'Golf du Lac', 'Golf de la Vallée', 'Golf du Domaine', 'Golf de la Forêt'];
    const q = (u) => { const x = u * 20; const i = Math.min(19, Math.floor(x)); return TOUR_Q[i] + (TOUR_Q[i + 1] - TOUR_Q[i]) * (x - i); };
    const seen = {}; const out = [];
    for (let n = 0; n < TOUR_CFG.field; n++) {
      let nm = ''; for (let t = 0; t < 20 && (!nm || seen[nm]); t++) { nm = A[Math.floor(rnd() * A.length)] + B[Math.floor(rnd() * B.length)] + (t > 2 || rnd() < 0.35 ? '_' + (10 + Math.floor(rnd() * 90)) : ''); }
      seen[nm] = 1; const skill = (rnd() + rnd() + rnd() - 1.5) * 4; const golf = G[Math.floor(rnd() * G.length)];
      let abd = 0; [0.015, 0.02, 0.008, 0.008].forEach((p, r) => { if (!abd && rnd() < p) { abd = r + 1; } });
      const rounds = [];
      for (let r = 0; r < 4; r++) {
        const u0 = rnd(); const k = u0 < 0.45 ? 1 : (u0 < 0.75 ? 2 : (u0 < 0.9 ? 3 : 4)); let best = null;
        for (let c = 0; c < k; c++) {
          const u = rnd(); const brut = Math.max(-18, Math.round(q(u) + skill)); const nP = 4 + Math.floor(rnd() * 3);
          const pos = Math.floor(Math.max(0, Math.min(0.999, u + (rnd() - 0.5) * 0.5)) * nP); const bonus = [-4, -2, -1, 2, 2, 2][pos];
          const card = { net: brut + bonus, brut, bonus, b9: Math.max(27, 37 + Math.round(brut * 0.5 + (rnd() - 0.5) * 4)), dep: 420 + rnd() * 990 + n / 1000 };
          if (!best || card.net < best.net) { best = card; }
        }
        rounds.push(abd && r + 1 >= abd ? null : best);
      }
      out.push({ id: 'f' + n, name: nm, golf, abd, rounds });
    }
    return out;
  },
  heroName() { try { return localStorage.getItem('greencut.pseudo') || 'MaxFairway'; } catch (x) { return 'MaxFairway'; } },
  create(o) { o = o || {}; return { v: 1, id: TOUR_CFG.id, phase: 1, seed: o.seed || TOUR_CFG.seed, hero: { name: o.name || this.heroName(), golf: o.golf || GOLF_NAMES[profileGet().golf], cards: { 1: [], 2: [], 3: [], 4: [] }, abd: 0 }, cut: null, results: null, log: [] }; },
  load() { const T = tourStore.get(TOUR_KEY); if (T && T.v === 1 && T.id === TOUR_CFG.id) { T.hero.name = this.heroName(); T.hero.golf = GOLF_NAMES[profileGet().golf]; return T; } return this.create(); },
  save(T) { tourStore.set(TOUR_KEY, T); return T; },
  reset() { tourStore.del(TOUR_KEY); return this.save(this.create()); },
  _field: null, _seed: 0,
  fieldOf(T) { if (!this._field || this._seed !== T.seed) { this._field = this.field(T.seed); this._seed = T.seed; } return this._field; },
  // carte retenue du jour = meilleure carte au net ; à net égal, la première déposée
  bestCard(T, r) { const cs = (T.hero.cards[r] || []).filter((c) => c.done); let b = null; cs.forEach((c) => { if (!b || c.net < b.net) { b = c; } }); return b; },
  heroRounds(T) { const out = []; for (let r = 1; r <= 4; r++) { out.push(T.hero.abd && r >= T.hero.abd ? null : this.bestCard(T, r)); } return out; },
  players(T) { return [{ id: 'me', name: T.hero.name, golf: T.hero.golf, me: true, abd: T.hero.abd, rounds: this.heroRounds(T) }].concat(this.fieldOf(T)); },
  sumR(p, a, b, f) { let s = 0; for (let r = a; r <= b; r++) { s += p.rounds[r - 1][f]; } return s; },
  playedAll(p, n) { for (let r = 1; r <= n; r++) { if (!p.rounds[r - 1]) { return false; } } return true; },
  // clé de départage après n tours : net cumulé, brut cumulé, net du dernier tour, 9 derniers trous du dernier tour, heure de dépôt (la plus tôt)
  key(p, n) { const L = p.rounds[n - 1]; return [this.sumR(p, 1, n, 'net'), this.sumR(p, 1, n, 'brut'), L.net, L.b9, L.dep]; },
  cmp(a, b) { for (let k = 0; k < a.length; k++) { if (a[k] !== b[k]) { return a[k] - b[k]; } } return 0; },
  order(list, n) { return list.slice().sort((x, y) => this.cmp(this.key(x, n), this.key(y, n)) || (x.id < y.id ? -1 : 1)); },
  computeCut(T) {
    const el = this.players(T).filter((p) => this.playedAll(p, 2)); const ord = this.order(el, 2); const q = ord.slice(0, TOUR_CFG.finale ? ord.length : TOUR_CFG.cut);
    const last = q[q.length - 1]; const next = ord[q.length];
    return { ids: q.map((p) => p.id), n: q.length, eligible: ord.length, line: last ? this.sumR(last, 1, 2, 'net') : null, nextLine: next ? this.sumR(next, 1, 2, 'net') : null, tieBroken: !!(last && next && this.sumR(last, 1, 2, 'net') === this.sumR(next, 1, 2, 'net')) };
  },
  qualified(T, id) { return !T.cut || T.cut.ids.indexOf(id) >= 0; },
  finalGroups(T) {
    const fin = this.players(T).filter((p) => this.qualified(T, p.id) && this.playedAll(p, 4)); const ord = this.order(fin, 4); const groups = [];
    ord.forEach((p, i) => { const t = this.sumR(p, 1, 4, 'net'); const g = groups[groups.length - 1]; if (i > 1 && g && g.t === t) { g.ids.push(p.id); } else { groups.push({ t, ids: [p.id] }); } });
    return { ord, groups };
  },
  computeResults(T) {
    const { ord, groups } = this.finalGroups(T); const d = this.distribute(groups.map((g) => g.ids), TOUR_CFG.purse); const pos = {}; let k = 1;
    groups.forEach((g) => { g.ids.forEach((id) => { pos[id] = { pos: k, tie: g.ids.length > 1 }; }); k += g.ids.length; });
    const me = pos.me ? pos.me.pos : 0;
    return { finishers: ord.length, paidCount: Object.keys(d.pay).filter((x) => d.pay[x] > 0).length, paid: d.paid, unpaid: d.unpaid, winner: ord[0] ? ord[0].name : '', heroPos: me, heroTie: pos.me ? pos.me.tie : false, heroPay: d.pay.me || 0, heroLot: me ? this.lotFor(me) : '', pay: d.pay, pos };
  },
  canPlay(T) {
    const p = T.phase; if (p > 4) { return { ok: false, why: 'Le tournoi est terminé : résultats publiés.' }; }
    if (T.hero.abd) { return { ok: false, why: 'Abandon (ABD) au tour ' + T.hero.abd + ' : vous ne pouvez plus jouer les tours suivants.' }; }
    if (p >= 3 && !this.qualified(T, 'me')) { return { ok: false, why: 'Vous n’avez pas passé le cut : le tournoi s’arrête pour vous après le tour 2.' }; }
    return { ok: true, why: '', round: p };
  },
  // Début d'une carte : la mise de 10 000 pts est engagée (prise sur le solde, accord du joueur demandé par la table)
  startCard(T, nP) { const c = this.canPlay(T); if (!c.ok) { return null; } const card = { r: T.phase, n: (T.hero.cards[T.phase] || []).length + 1, nP: Math.max(4, Math.min(6, nP || 6)), started: Date.now(), done: false }; T.hero.cards[T.phase].push(card); this.save(T); return card; },
  // Dépôt de la carte terminée : 18 trous, bonus de jetons de la table, heure de dépôt (minutes depuis minuit)
  depositCard(T, o) {
    const r = T.phase; const cs = T.hero.cards[r] || []; let card = cs.filter((c) => !c.done).pop(); if (!card) { const c = this.canPlay(T); if (!c.ok) { return null; } card = { r, n: cs.length + 1, nP: o.nP || 6 }; cs.push(card); T.hero.cards[r] = cs; }
    const st = o.strokes.slice(0, 18); const P = COURSE_DATA[TOUR_CFG.course].pars; const sum = st.reduce((a, b) => a + b, 0);
    const now = new Date(); const dep = typeof o.dep === 'number' ? o.dep : now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
    Object.assign(card, { done: true, strokes: st, brut: sum - 72, bonus: o.bonus, net: sum - 72 + o.bonus, b9: st.slice(9).reduce((a, b) => a + b, 0), out: st.slice(0, 9).reduce((a, b) => a + b, 0), dep, chips: o.chips || 0, nP: card.nP || o.nP || 6, pars: P });
    const best = this.bestCard(T, r); card.kept = best === card; this.save(T); return card;
  },
  // Carte commencée puis abandonnée (« Quitter la table ») : elle ne compte pas ; la mise est perdue comme en partie normale
  dropCard(T) { const cs = T.hero.cards[T.phase] || []; T.hero.cards[T.phase] = cs.filter((c) => c.done); this.save(T); return T; },
  // Horloge de test : jeudi → vendredi → (cut publié) samedi → dimanche → résultats
  advance(T) {
    const p = T.phase; const msg = []; if (p > 4) { return { T, msg: ['Le tournoi est terminé. Utilisez « Recommencer le tournoi ».'], credit: 0 }; }
    T.hero.cards[p] = (T.hero.cards[p] || []).filter((c) => c.done);
    const inPlay = !T.hero.abd && (p <= 2 || this.qualified(T, 'me'));
    if (inPlay && !this.bestCard(T, p)) { T.hero.abd = p; msg.push('Aucune carte déposée au tour ' + p + ' : abandon (ABD). Mise de départ non engagée, vous ne pouvez plus jouer les tours suivants.'); }
    let credit = 0;
    if (p === 2) { T.cut = this.computeCut(T); const me = this.qualified(T, 'me') && !T.hero.abd; msg.push('Cut publié : ' + T.cut.n + ' qualifiés à ' + this.signed(T.cut.line) + (T.cut.tieBroken ? ' (égalité sur la ligne départagée)' : '') + '.' + (T.hero.abd ? '' : (me ? ' Vous êtes qualifié(e) pour le week-end !' : ' Vous n’avez pas passé le cut.'))); }
    if (p === 4) {
      const R = this.computeResults(T); T.results = { heroPos: R.heroPos, heroTie: R.heroTie, heroPay: R.heroPay, heroLot: R.heroLot, paid: R.paid, unpaid: R.unpaid, paidCount: R.paidCount, finishers: R.finishers, winner: R.winner, credited: false };
      if (R.heroPay > 0) { const w = WALLET.get(); w.pts += R.heroPay; WALLET.set(w); credit = R.heroPay; T.results.credited = true; msg.push('Résultats : vous terminez ' + (R.heroTie ? 'T' : '') + R.heroPos + (R.heroPos === 1 ? 'er' : 'e') + '. ' + this.fmt(R.heroPay) + ' pts (' + this.fmt(R.heroPay / 100) + ' fees) crédités sur votre solde.'); }
      else { msg.push('Résultats publiés : vainqueur ' + R.winner + '.' + (R.heroPos ? ' Vous terminez ' + R.heroPos + 'e.' : '')); }
    }
    T.phase = p + 1; if (!msg.length) { msg.push(TOUR_CFG.days[T.phase - 1] + ' : tour ' + T.phase + ' ouvert.'); } T.log = (T.log || []).concat(msg); this.save(T);
    return { T, msg, credit };
  },
  phaseLabel(T) { const p = T.phase; if (p > 4) { return 'Résultats · lundi 25 janvier'; } return TOUR_CFG.days[p - 1] + ' · tour ' + p + (p === 3 ? ' (cut publié)' : ''); },
  nextLabel(T) { return ['', 'Passer au vendredi (tour 2)', 'Publier le cut et passer au samedi', 'Passer au dimanche (tour 4)', 'Clore le tournoi et publier les résultats', ''][T.phase] || ''; },
  // Classement : vue d'un tour (1 à 4), net (officiel) ou brut ; joueurs en abandon en bas, sous la ligne « Abandons »
  standings(T, o) {
    o = o || {}; const P = Math.min(T.phase, 4); const view = Math.max(1, Math.min(o.round || P, P)); const mode = o.mode === 'brut' ? 'brut' : 'net'; const closed = T.phase > view;
    const all = this.players(T); const isAbd = (p) => !!p.abd && p.abd <= view && p.abd < T.phase && (p.abd <= 2 || this.qualified(T, p.id));
    const cutOn = !!T.cut && view >= 3; const rows = []; const tot = (p, n, f) => { let s = 0; let k = 0; for (let r = 1; r <= n; r++) { if (p.rounds[r - 1]) { s += p.rounds[r - 1][f]; k++; } } return { s, k }; };
    const sortKey = (p, n) => { const a = tot(p, n, mode); const b = tot(p, n, mode === 'net' ? 'brut' : 'net'); const L = p.rounds[Math.min(n, a.k) - 1] || { net: 0, b9: 99, dep: 9999 }; return [a.s, b.s, L[mode] || 0, L.b9, L.dep]; };
    const rank = (list, n) => list.slice().sort((x, y) => this.cmp(sortKey(x, n), sortKey(y, n)) || (x.id < y.id ? -1 : 1));
    const prevPos = {}; if (view >= 2) { rank(all.filter((p) => !(p.abd && p.abd <= view - 1) && this.playedAll(p, view - 1) && (!(T.cut && view - 1 >= 3) || this.qualified(T, p.id))), view - 1).forEach((p, i) => { prevPos[p.id] = i + 1; }); }
    const live = all.filter((p) => !isAbd(p)); const inQ = cutOn ? live.filter((p) => this.qualified(T, p.id)) : live; const outQ = cutOn ? live.filter((p) => !this.qualified(T, p.id)) : [];
    const mk = (p, pos, tie, sect) => {
      const cells = []; for (let r = 1; r <= 4; r++) { const x = p.rounds[r - 1]; let t = ''; if (r > view) { t = ''; } else if (sect === 'cut' && r >= 3) { t = 'CUT'; } else if (p.abd && r >= p.abd && p.abd < T.phase) { t = 'ABD'; } else if (x) { t = this.signed(x[mode]); } else { t = r === T.phase ? '—' : ''; } cells.push(t); }
      const n = sect === 'cut' ? Math.min(view, 2) : view; const t = tot(p, n, mode); const mv = prevPos[p.id] && pos ? prevPos[p.id] - pos : 0;
      return { id: p.id, me: !!p.me, name: p.name, golf: p.golf, pos: pos ? (tie ? 'T' : '') + pos : '', cells, tot: t.k ? this.signed(t.s) : '—', thru: t.k, move: mv > 0 ? '▲' + mv : (mv < 0 ? '▼' + (-mv) : ''), moveCls: mv > 0 ? 'up' : (mv < 0 ? 'dn' : ''), sect, toPlay: !p.rounds[view - 1] && view === T.phase && sect !== 'abd' };
    };
    const place = (list, n, sect, start) => {
      const none = list.filter((p) => tot(p, n, mode).k === 0); const ord = rank(list.filter((p) => tot(p, n, mode).k > 0), n); const out = []; ord.forEach((p) => { const t = tot(p, n, mode).s; const g = out[out.length - 1]; if (g && g.t === t) { g.ps.push(p); } else { out.push({ t, ps: [p] }); } });
      let k = (start || 0) + 1; const fin = !!(T.results && view === 4 && sect === 'in');
      out.forEach((g, gi) => {
        if (fin && gi === 0 && g.ps.length > 1) { rows.push(mk(g.ps[0], 1, false, sect)); const rest = g.ps.slice(1); rest.forEach((p) => { rows.push(mk(p, 2, rest.length > 1, sect)); }); }
        else { g.ps.forEach((p) => { rows.push(mk(p, k, g.ps.length > 1, sect)); }); }
        k += g.ps.length;
      });
      none.forEach((p) => { rows.push(mk(p, 0, false, sect)); });
    };
    place(inQ, view, 'in'); const nIn = rows.length; place(outQ, 2, 'cut', nIn);
    all.filter(isAbd).forEach((p) => { rows.push(mk(p, 0, false, 'abd')); });
    const meIdx = rows.findIndex((r) => r.me);
    // V71 : cut provisoire pendant les tours 1 et 2 (avant la publication du cut)
    let cw = null; if (!T.cut && view <= 2 && view === P) { const nt = (p) => tot(p, view, 'net'); const has = live.filter((p) => nt(p).k > 0); const meP = has.find((p) => p.me);
      cw = this.cutWatch(has.map((p) => nt(p).s), meP ? nt(meP).s : null, TOUR_CFG.cut);
      if (cw) { cw.idx = mode === 'net' ? rows.findIndex((r) => r.sect === 'in' && r.thru > 0 && nt(all.find((p) => p.id === r.id)).s > cw.line) : -1; cw.label = 'Cut provisoire à ' + cw.lineTxt + ' · les ' + cw.n + ' premiers après le tour 2 sont qualifiés'; } }
    return { cw, rows, view, mode, closed, cutOn, nIn, cutLine: T.cut ? this.signed(T.cut.line) : '', cutN: T.cut ? T.cut.n : 0, nAbd: rows.filter((r) => r.sect === 'abd').length, nCut: rows.filter((r) => r.sect === 'cut').length, meIdx, me: rows[meIdx] || null, total: all.length };
  },
  // V71 : cut provisoire (avant sa publication) : score net de la n-ième place parmi les joueurs qui ont une carte,
  // et situation du joueur par rapport à cette ligne (dans le cut, sur la ligne, hors du cut). null si tout le monde passe.
  cutWatch(nets, meNet, n) { if (!n || nets.length <= n) { return null; } const s = nets.slice().sort((x, y) => x - y); const line = s[n - 1]; const lt = this.signed(line);
    let meTxt = ''; let meCls = ''; if (meNet !== null && meNet !== undefined) { const d = meNet - line; const k = Math.abs(d); const cp = k + ' coup' + (k > 1 ? 's' : '');
      if (d < 0) { meTxt = 'Dans le cut (' + lt + ') · ' + cp + ' d’avance'; meCls = 'cin'; } else if (d === 0) { meTxt = 'Sur la ligne du cut (' + lt + ') · aucune marge'; meCls = 'cline'; } else { meTxt = 'Hors du cut (' + lt + ') · ' + cp + ' de retard'; meCls = 'cout'; } }
    return { line, lineTxt: lt, n, meTxt, meCls }; },
  // Projection du cut pendant les tours 1 et 2 : 50e place provisoire
  cutProjection(T) { if (T.cut || T.phase > 2) { return null; } const n = T.phase; const el = this.players(T).filter((p) => !(p.abd && p.abd <= n) && this.playedAll(p, n)); const ord = this.order(el, n); const p = ord[Math.min(ord.length, TOUR_CFG.cut) - 1]; return p ? this.signed(this.sumR(p, 1, n, 'net')) : ''; }
};
// Initiales du pseudo : « Tiger Woods » → TW, « MaxFairway » → MF, « Max » → MA
function initialsOf(name) {
  const n = String(name || '').trim(); if (!n) { return '?'; }
  const w = n.replace(/([a-zà-ÿ])([A-ZÀ-Þ])/g, '$1 $2').split(/[\s._-]+/).filter(Boolean);
  const s = w.length > 1 ? w[0].charAt(0) + w[1].charAt(0) : w[0].slice(0, 2);
  return s.toUpperCase();
}
/* ---------- LEAGUE TOUR (V61) : les tournois de votre golf, entre membres du golf, avec des lots offerts par le golf ----------
   Spécification : claude/ligues_specifications.md (v4, 28/11/2026). Version de démonstration : données sur l'appareil, membres simulés,
   la validation par le golf se fait avec les boutons de test. V61 : adhésion, accueil, inscriptions et places ; cartes jouées en V62. */
const LEAGUE_KEY = 'greencut.leagues';
const FR_JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const FR_MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const LEAGUE_CFG = [];
// V76 : date de début calculée (jour de la visite + startIn jours)
LEAGUE_CFG.forEach((l) => l.tours.forEach((t) => { Object.defineProperty(t, 'start', { enumerable: true, get() { return LEAGUE.plusDays(LEAGUE.anchor(), t.startIn); } }); }));
const LEAGUE = {
  cfg: LEAGUE_CFG,
  sentence: 'League Tour : les tournois de votre golf, entre membres du golf, avec des lots offerts par le golf.',
  steps: ['Je demande à rejoindre la league de mon golf.', 'Le golf valide.', 'Je joue ses tournois.'],
  fmt(n) { return TOUR.fmt(n); },
  get(id) { return LEAGUE_CFG.find((l) => l.id === id) || null; },
  // dates : « jeudi 10 décembre » ; jours consécutifs (décision du 28/11/2026)
  day(iso, plus) { const p = iso.split('-').map(Number); const d = new Date(Date.UTC(p[0], p[1] - 1, p[2] + (plus || 0))); return { w: FR_JOURS[d.getUTCDay()], d: d.getUTCDate(), m: FR_MOIS[d.getUTCMonth()], y: d.getUTCFullYear(), iso: d.toISOString().slice(0, 10) }; },
  dayTxt(iso, plus) { const x = this.day(iso, plus); return x.w + ' ' + (x.d === 1 ? '1er' : x.d) + ' ' + x.m; },
  short(isoDate) { const p = isoDate.split('-'); return p[2] + '/' + p[1]; },
  today() { if (this._today) { return this._today; } const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); },
  plusDays(iso, n) { return this.day(iso, n).iso; },
  datesTxt(t) { const a = this.day(t.start); if (t.rounds === 1) { return this.dayTxt(t.start) + ' ' + a.y; } const b = this.day(t.start, t.rounds - 1); return 'du ' + a.w + ' ' + a.d + (a.m === b.m ? '' : ' ' + a.m) + ' au ' + b.w + ' ' + b.d + ' ' + b.m + ' ' + b.y; },
  roundsTxt(t) { return t.rounds === 1 ? '1 tour' : t.rounds + ' tours sur ' + t.rounds + ' jours'; },
  cutTxt(t) { if (!t.cut || t.rounds < 2) { return 'Sans cut : tous les inscrits jouent tous les tours.'; } const after = t.rounds === 2 ? 1 : 2; return 'Cut : les ' + t.cut + ' premiers après le tour ' + after + ' jouent ' + (t.rounds - after === 1 ? 'le tour ' + t.rounds : 'les tours ' + (after + 1) + (t.rounds - after === 2 ? ' et ' : ' à ') + t.rounds) + '.'; },
  closeTxt(t) { return 'Inscriptions jusqu’au ' + this.dayTxt(t.start, -1) + ' à 23:59'; },
  // V63 (retour de Cédric) : inscription, liste d'attente et désinscription closes la veille du tour 1 à 23:59 ; une fois le tour 1 commencé, plus de désinscription
  regOpen(t, S) { if (S && this.phaseOf(S, t) > 0) { return false; } return this.today() <= this.plusDays(t.start, -1); },
  // membres simulés (graine fixe par league)
  members(l) { const rnd = tourRng(l.seed); const P = ['Alex', 'Camille', 'Jules', 'Léa', 'Hugo', 'Chloé', 'Louis', 'Inès', 'Paul', 'Zoé', 'Nathan', 'Emma', 'Tom', 'Manon', 'Lucas', 'Sarah', 'Théo', 'Julie', 'Marc', 'Anne', 'Pierre', 'Claire', 'Yann', 'Elsa'];
    const N = ['Fairway', 'Birdie', 'Eagle', 'Wedge', 'Putt', 'Chip', 'Links', 'Green', 'Drive', 'Par', 'Iron', 'Tee']; const seen = {}; const out = [];
    for (let n = 0; n < l.members; n++) { let nm = ''; for (let k = 0; k < 30 && (!nm || seen[nm]); k++) { nm = P[Math.floor(rnd() * P.length)] + N[Math.floor(rnd() * N.length)] + (k > 3 || rnd() < 0.3 ? String(10 + Math.floor(rnd() * 90)) : ''); } seen[nm] = 1; out.push({ id: l.id + n, name: nm, golf: l.golf }); }
    return out; },
  // V76 (décision de Cédric du 09/12/2026) : tournois de démonstration datés à partir du jour de la visite (startIn = jours après ce jour).
  // Tant que le joueur ne s'est inscrit nulle part et n'a ouvert aucun tournoi, ce jour suit la date du jour (la démonstration reste toujours vivante) ;
  // dès qu'il s'inscrit (ou rejoint une liste d'attente) ou fait avancer un tournoi, les dates sont figées. « Recommencer » repart du jour même.
  engaged(S) { return !!(S && ((S.reg && Object.keys(S.reg).length) || (S.t && Object.keys(S.t).some((k) => S.t[k] && S.t[k].phase > 0)))); },
  anchor() { if (!this._anchor) { this.load(); } return this._anchor; },
  create() { const S = { v: 1, m: {}, reg: {}, t: {}, anchor: this.today() }; this._anchor = S.anchor; return S; },
  load() { const S = tourStore.get(LEAGUE_KEY); if (S && S.v === 1 && S.m && S.reg) { S.t = S.t || {}; if (!S.anchor || !this.engaged(S)) { S.anchor = this.today(); } this._anchor = S.anchor; return S; } return this.create(); },
  save(S) { if (!S.anchor) { S.anchor = this.today(); } this._anchor = S.anchor; tourStore.set(LEAGUE_KEY, S); return S; },
  reset() { tourStore.del(LEAGUE_KEY); return this.create(); },
  status(S, id) { const m = S.m[id]; return m ? m.st : 'none'; },
  // nouvelle demande possible 30 jours après un refus (Proposition validée dans la spécification, § 4.4)
  retryDate(S, id) { const m = S.m[id]; return m && m.st === 'refused' ? this.plusDays(m.d, 30) : ''; },
  canRequest(S, id) { const st = this.status(S, id); if (st === 'pending' || st === 'member') { return false; } if (st === 'refused') { return this.today() >= this.retryDate(S, id); } return true; },
  request(S, id, consent) { if (!this.get(id)) { return { ok: false, why: 'League inconnue.' }; } if (!consent) { return { ok: false, why: 'Cochez l’accord de transmission de vos données au golf : sans lui, le golf ne peut pas vous reconnaître.' }; }
    if (!this.canRequest(S, id)) { return { ok: false, why: this.status(S, id) === 'refused' ? 'Nouvelle demande possible à partir du ' + this.short(this.retryDate(S, id)) + '.' : 'Demande déjà envoyée.' }; }
    S.m[id] = { st: 'pending', d: this.today(), consent: true, msg: '', seen: false, notif: false }; this.save(S); return { ok: true }; },
  cancel(S, id) { if (this.status(S, id) !== 'pending') { return false; } delete S.m[id]; this.save(S); return true; },
  // boutons de test : le golf valide ou refuse (dans la vraie version : back office du golf)
  golfValidate(S, id) { if (this.status(S, id) !== 'pending') { return false; } S.m[id] = Object.assign(S.m[id], { st: 'member', d: this.today(), notif: true, seen: false }); this.save(S); return true; },
  golfRefuse(S, id, msg) { if (this.status(S, id) !== 'pending') { return false; } S.m[id] = Object.assign(S.m[id], { st: 'refused', d: this.today(), notif: true, msg: msg || '' }); this.save(S); return true; },
  enter(S, id) { const m = S.m[id]; if (m) { m.seen = true; m.notif = false; this.save(S); } return S; },
  read(S, id) { const m = S.m[id]; if (m && m.notif && m.st !== 'member') { m.notif = false; this.save(S); } return S; },
  leave(S, id) { if (this.status(S, id) !== 'member') { return false; } delete S.m[id]; const l = this.get(id); l.tours.forEach((t) => { delete S.reg[t.id]; }); this.save(S); return true; },
  notifCount(S) { return Object.keys(S.m).filter((k) => S.m[k].notif).length; },
  myLeagues(S) { return LEAGUE_CFG.filter((l) => ['member', 'pending'].indexOf(this.status(S, l.id)) >= 0); },
  // places : « 20 / 50 places disponibles », « Plus que 4 places » (10 places ou moins, ou 20 % des places ou moins), « Complet · liste d'attente »
  placesTxt(free, places) { if (free <= 0) { return 'Complet · liste d’attente'; } if (free <= 10 || free <= places * 0.2) { return 'Plus que ' + free + ' place' + (free > 1 ? 's' : ''); } return free + ' / ' + places + ' places disponibles'; },
  tour(S, l, t) { const r = S.reg[t.id]; const inn = !!(r && r.st === 'in'); const wait = !!(r && r.st === 'wait'); const n = t.reg + (inn ? 1 : 0); const free = Math.max(0, t.places - n);
    const scarce = free > 0 && (free <= 10 || free <= t.places * 0.2);
    return Object.assign({}, t, { league: l.id, n, free, full: free <= 0, scarce, inn, wait, waitPos: wait ? r.pos : 0, waitN: t.wait + (wait ? 1 : 0), placesTxt: this.placesTxt(free, t.places), dates: this.datesTxt(t), roundsTxt: this.roundsTxt(t), cutTxt: this.cutTxt(t), closeTxt: this.closeTxt(t),
      days: Array.from({ length: t.rounds }, (_, i) => ({ r: i + 1, txt: this.dayTxt(t.start, i) })), regOpen: this.regOpen(t, S), unregTxt: this.regOpen(t, S) ? 'Désinscription possible jusqu’au ' + this.dayTxt(t.start, -1) + ' à 23:59 ; ensuite, plus de désinscription.' : 'Le tour 1 a commencé : la désinscription n’est plus possible.', rewardTxt: t.rewarded + ' joueurs récompensés au classement' + (t.draw.length ? ' + ' + t.draw.length + ' lot' + (t.draw.length > 1 ? 's' : '') + ' tiré' + (t.draw.length > 1 ? 's' : '') + ' au sort' : '') }); },
  register(S, tid) { const l = LEAGUE_CFG.find((x) => x.tours.some((t) => t.id === tid)); if (!l || this.status(S, l.id) !== 'member') { return { ok: false, why: 'Inscription réservée aux membres de la league.' }; }
    if (S.reg[tid]) { return { ok: false, why: 'Déjà inscrit.' }; } const t = this.tour(S, l, l.tours.find((x) => x.id === tid));
    if (!t.regOpen) { return { ok: false, why: 'Inscriptions closes depuis le ' + this.dayTxt(t.start, -1) + ' à 23:59.' }; }
    if (t.free > 0) { S.reg[tid] = { st: 'in', d: this.today() }; this.save(S); return { ok: true, st: 'in' }; }
    S.reg[tid] = { st: 'wait', d: this.today(), pos: t.waitN + 1 }; this.save(S); return { ok: true, st: 'wait', pos: t.waitN + 1 }; },
  unregister(S, tid) { if (!S.reg[tid]) { return { ok: false, why: 'Pas d’inscription à annuler.' }; } const l = LEAGUE_CFG.find((x) => x.tours.some((t) => t.id === tid)); const t = l.tours.find((x) => x.id === tid);
    if (!this.regOpen(t, S)) { return { ok: false, why: 'Le tour 1 a commencé : la désinscription n’est plus possible.' }; } delete S.reg[tid]; this.save(S); return { ok: true }; },
  /* ---------- V66 : tournoi de league joué (spécification v4, § 4.8, 4.9 et 5) ----------
     Données : S.t[tid] = { phase, cards, abd, cut, res, log } (phase 0 = avant le tour 1, 1 à N = tour en cours, N + 1 = terminé).
     Champ = membres simulés inscrits (graine fixe) ; le joueur joue s'il est inscrit (pas en liste d'attente). Horloge de test : advance(). */
  findTour(tid) { for (const l of LEAGUE_CFG) { const t = l.tours.find((x) => x.id === tid); if (t) { return { l, t }; } } return null; },
  tst(S, tid) { S.t = S.t || {}; if (!S.t[tid]) { S.t[tid] = { phase: 0, cards: {}, abd: 0, cut: null, res: null, log: [] }; } return S.t[tid]; },
  phaseOf(S, t) { return S && S.t && S.t[t.id] ? S.t[t.id].phase : 0; },
  cutAfter(t) { return t.cut && t.rounds >= 2 ? (t.rounds === 2 ? 1 : 2) : 0; },
  heroIn(S, t) { const r = S.reg[t.id]; return !!(r && r.st === 'in'); },
  parOf(l) { return COURSE_DATA[l.course].pars.reduce((a, b) => a + b, 0); },
  _fields: {},
  // membres inscrits simulés : cartes de chaque tour (meilleure de 1 à 4 cartes), quelques abandons
  fieldOf(l, t) {
    const k = t.id; if (this._fields[k]) { return this._fields[k]; }
    const rnd = tourRng(l.seed * 7 + t.rounds); const q = (u) => { const x = u * 20; const i = Math.min(19, Math.floor(x)); return TOUR_Q[i] + (TOUR_Q[i + 1] - TOUR_Q[i]) * (x - i); };
    const out = this.members(l).slice(0, t.reg).map((m, n) => {
      const skill = (rnd() + rnd() + rnd() - 1.5) * 3; let abd = 0; for (let r = 1; r <= t.rounds && !abd; r++) { if (rnd() < 0.02) { abd = r; } }
      const rounds = [];
      for (let r = 0; r < t.rounds; r++) {
        const u0 = rnd(); const kk = u0 < 0.6 ? 1 : (u0 < 0.9 ? 2 : 3); let best = null;
        for (let c = 0; c < kk; c++) { const u = rnd(); const brut = Math.max(-18, Math.round(q(u) + skill)); const nP = 4 + Math.floor(rnd() * 3); const pos = Math.floor(Math.max(0, Math.min(0.999, u + (rnd() - 0.5) * 0.5)) * nP); const bonus = [-4, -2, -1, 2, 2, 2][pos];
          const card = { net: brut + bonus, brut, bonus, b9: Math.max(27, 37 + Math.round(brut * 0.5 + (rnd() - 0.5) * 4)), dep: 420 + rnd() * 990 + n / 1000 }; if (!best || card.net < best.net) { best = card; } }
        rounds.push(abd && r + 1 >= abd ? null : best);
      }
      return { id: 'm' + n, name: m.name, golf: m.golf, abd, rounds };
    });
    this._fields[k] = out; return out;
  },
  bestCard(S, t, r) { const T = this.tst(S, t.id); const cs = (T.cards[r] || []).filter((c) => c.done); let b = null; cs.forEach((c) => { if (!b || c.net < b.net) { b = c; } }); return b; },
  players(S, l, t) { const T = this.tst(S, t.id); const f = this.fieldOf(l, t); if (!this.heroIn(S, t)) { return f; }
    const rounds = []; for (let r = 1; r <= t.rounds; r++) { rounds.push(T.abd && r >= T.abd ? null : this.bestCard(S, t, r)); }
    return [{ id: 'me', name: TOUR.heroName(), golf: GOLF_NAMES[profileGet().golf], me: true, abd: T.abd, rounds }].concat(f); },
  qualified(S, t, id) { const T = this.tst(S, t.id); return !T.cut || T.cut.ids.indexOf(id) >= 0; },
  canPlay(S, tid) { const ft = this.findTour(tid); if (!ft) { return { ok: false, why: 'Tournoi inconnu.' }; } const { l, t } = ft; const T = this.tst(S, tid); const p = T.phase;
    if (this.status(S, l.id) !== 'member') { return { ok: false, why: 'Réservé aux membres de la ' + l.name + '.' }; }
    if (!this.heroIn(S, t)) { return { ok: false, why: S.reg[t.id] ? 'Vous êtes sur la liste d’attente : seuls les inscrits jouent le tournoi.' : 'Vous n’êtes pas inscrit à ce tournoi.' }; }
    if (p === 0) { return { ok: false, why: 'Le tour 1 commence le ' + this.dayTxt(t.start) + '.' }; }
    if (p > t.rounds) { return { ok: false, why: 'Le tournoi est terminé : résultats publiés.' }; }
    if (T.abd) { return { ok: false, why: 'Abandon (ABD) au tour ' + T.abd + ' : vous ne pouvez plus jouer les tours suivants.' }; }
    if (this.cutAfter(t) && p > this.cutAfter(t) && !this.qualified(S, t, 'me')) { return { ok: false, why: 'Vous n’avez pas passé le cut : le tournoi s’arrête pour vous après le tour ' + this.cutAfter(t) + '.' }; }
    return { ok: true, why: '', round: p }; },
  startCard(S, tid, nP) { const c = this.canPlay(S, tid); if (!c.ok) { return null; } const T = this.tst(S, tid); const r = T.phase; T.cards[r] = (T.cards[r] || []).filter((x) => x.done); const card = { r, n: T.cards[r].length + 1, nP: Math.max(4, Math.min(6, nP || 6)), done: false }; T.cards[r].push(card); this.save(S); return card; },
  dropCard(S, tid) { const T = this.tst(S, tid); const r = T.phase; T.cards[r] = (T.cards[r] || []).filter((c) => c.done); this.save(S); return S; },
  depositCard(S, tid, o) { const ft = this.findTour(tid); if (!ft) { return null; } const { l, t } = ft; const T = this.tst(S, tid); const r = T.phase; const cs = T.cards[r] || [];
    let card = cs.filter((c) => !c.done).pop(); if (!card) { if (!this.canPlay(S, tid).ok) { return null; } card = { r, n: cs.length + 1, nP: o.nP || 6 }; cs.push(card); T.cards[r] = cs; }
    const st = o.strokes.slice(0, 18); const par = this.parOf(l); const sum = st.reduce((a, b) => a + b, 0); const now = new Date(); const dep = typeof o.dep === 'number' ? o.dep : now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
    Object.assign(card, { done: true, strokes: st, brut: sum - par, bonus: o.bonus, net: sum - par + o.bonus, b9: st.slice(9).reduce((a, b) => a + b, 0), dep, chips: o.chips || 0 });
    card.kept = this.bestCard(S, t, r) === card; this.save(S); return card; },
  computeCut(S, l, t) { const a = this.cutAfter(t); const el = this.players(S, l, t).filter((p) => TOUR.playedAll(p, a)); const ord = TOUR.order(el, a); const q = ord.slice(0, t.cut); const last = q[q.length - 1]; const next = ord[q.length];
    return { ids: q.map((p) => p.id), n: q.length, after: a, line: last ? TOUR.sumR(last, 1, a, 'net') : null, tieBroken: !!(last && next && TOUR.sumR(last, 1, a, 'net') === TOUR.sumR(next, 1, a, 'net')) }; },
  lotFor(t, pos) { if (pos > t.rewarded) { return ''; } const x = t.lots.find((y) => pos >= y[0] && pos <= y[1]); return x ? x[2] : ''; },
  // résultats : places strictement départagées (un lot ne se partage pas) ; tirage au sort parmi ceux qui ont joué tous les tours sans lot au classement
  computeResults(S, l, t) { const fin = this.players(S, l, t).filter((p) => this.qualified(S, t, p.id) && TOUR.playedAll(p, t.rounds)); const ord = TOUR.order(fin, t.rounds);
    const lots = ord.slice(0, t.rewarded).map((p, i) => ({ pos: i + 1, id: p.id, name: p.name, golf: p.golf, lot: this.lotFor(t, i + 1), net: TOUR.sumR(p, 1, t.rounds, 'net') }));
    const pool = ord.slice(t.rewarded); const rnd = tourRng(l.seed + 4242); const draws = []; const left = pool.slice();
    t.draw.forEach((lot) => { if (!left.length) { return; } const i = Math.floor(rnd() * left.length); const p = left.splice(i, 1)[0]; draws.push({ id: p.id, name: p.name, golf: p.golf, lot }); });
    const hp = ord.findIndex((p) => p.me); const hd = draws.find((d) => d.id === 'me');
    return { finishers: ord.length, winner: ord[0] ? ord[0].name : '', winnerNet: ord[0] ? TOUR.sumR(ord[0], 1, t.rounds, 'net') : 0, lots, draws, drawPool: pool.length, drawAt: new Date().toISOString(),
      heroPos: hp >= 0 ? hp + 1 : 0, heroLot: hp >= 0 ? this.lotFor(t, hp + 1) : '', heroDraw: hd ? hd.lot : '' }; },
  // horloge de test : avant le tour 1 → tour 1 → … → résultats (le cut est publié à la fin du tour 1 ou 2)
  advance(S, tid) { const ft = this.findTour(tid); const { l, t } = ft; const T = this.tst(S, tid); const p = T.phase; const msg = [];
    if (p > t.rounds) { return { S, msg: ['Le tournoi est terminé. Utilisez « Recommencer le tournoi ».'] }; }
    if (p === 0) { T.phase = 1; msg.push('Tour 1 ouvert : ' + this.dayTxt(t.start) + '. Inscriptions et désinscriptions closes.' + (this.heroIn(S, t) ? ' Jouez votre carte du tour 1.' : '')); T.log.push(msg[0]); this.save(S); return { S, msg }; }
    T.cards[p] = (T.cards[p] || []).filter((c) => c.done); const a = this.cutAfter(t);
    const inPlay = this.heroIn(S, t) && !T.abd && (!a || p <= a || this.qualified(S, t, 'me'));
    if (inPlay && !this.bestCard(S, t, p)) { T.abd = p; msg.push('Aucune carte déposée au tour ' + p + ' : abandon (ABD), plus de tour suivant, aucun lot.'); }
    if (a && p === a) { T.cut = this.computeCut(S, l, t); const me = this.heroIn(S, t) && !T.abd; msg.push('Cut publié : les ' + T.cut.n + ' premiers à ' + TOUR.signed(T.cut.line) + ' jouent la suite' + (T.cut.tieBroken ? ' (égalité sur la ligne départagée)' : '') + '.' + (me ? (this.qualified(S, t, 'me') ? ' Vous êtes qualifié(e) !' : ' Vous n’avez pas passé le cut.') : '')); }
    if (p === t.rounds) { T.res = this.computeResults(S, l, t); const R = T.res;
      msg.push('Résultats publiés : vainqueur ' + R.winner + ' (' + TOUR.signed(R.winnerNet) + ').' + (R.heroPos ? ' Vous terminez ' + R.heroPos + (R.heroPos === 1 ? 'er' : 'e') + (R.heroLot ? ' et gagnez : ' + R.heroLot + '.' : '.') : '') + (R.draws.length ? ' Tirage au sort : ' + R.draws.map((d) => d.name + ' (' + d.lot + ')').join(', ') + '.' : '') + (R.heroDraw ? ' Vous êtes tiré(e) au sort : ' + R.heroDraw + ' !' : '')); }
    T.phase = p + 1; if (!msg.length) { msg.push('Tour ' + T.phase + ' ouvert : ' + this.dayTxt(t.start, T.phase - 1) + '.'); } T.log = T.log.concat(msg); this.save(S); return { S, msg }; },
  resetTour(S, tid) { if (S.t) { delete S.t[tid]; } this.save(S); return S; },
  nextLabel(S, t) { const p = this.phaseOf(S, t); if (p === 0) { return 'Passer au tour 1 (' + this.dayTxt(t.start) + ')'; } if (p > t.rounds) { return ''; } if (p === t.rounds) { return 'Clore le tournoi et publier les résultats'; } return (this.cutAfter(t) === p ? 'Publier le cut et passer au tour ' : 'Passer au tour ') + (p + 1) + ' (' + this.dayTxt(t.start, p) + ')'; },
  phaseTxt(S, t) { const p = this.phaseOf(S, t); if (p === 0) { return 'Avant le tournoi · inscriptions ouvertes'; } if (p > t.rounds) { return 'Tournoi terminé · résultats publiés'; } return 'Tour ' + p + ' ouvert · ' + this.dayTxt(t.start, p - 1); },
  // classement d'un tour : net (officiel) ou brut ; ligne de cut ; abandons en bas ; pas de colonne points
  standings(S, tid, o) { o = o || {}; const { l, t } = this.findTour(tid); const T = this.tst(S, tid); const P = Math.max(1, Math.min(T.phase, t.rounds)); const view = Math.max(1, Math.min(o.round || P, P)); const mode = o.mode === 'brut' ? 'brut' : 'net';
    const all = this.players(S, l, t); const a = this.cutAfter(t); const cutOn = !!T.cut && view > a;
    const isAbd = (p) => !!p.abd && p.abd <= view && p.abd < T.phase;
    const tot = (p, n) => { let s = 0; let k = 0; for (let r = 1; r <= n; r++) { if (p.rounds[r - 1]) { s += p.rounds[r - 1][mode]; k++; } } return { s, k }; };
    const key = (p, n) => { const x = tot(p, n); const L = p.rounds[Math.min(n, x.k) - 1] || { b9: 99, dep: 9999, net: 0, brut: 0 }; return [x.s, L[mode], L.b9, L.dep]; };
    const live = all.filter((p) => !isAbd(p)); const inQ = cutOn ? live.filter((p) => this.qualified(S, t, p.id)) : live; const outQ = cutOn ? live.filter((p) => !this.qualified(S, t, p.id)) : [];
    const rows = []; const fin = !!T.res && view === t.rounds;
    // V67 : progression ▲ / régression ▼ depuis le tour précédent (comme au Somabay World Cup 2027 Tour)
    const prevPos = {}; if (view >= 2) { const pv = view - 1; live.filter((p) => tot(p, pv).k === pv && (!T.cut || pv <= a || this.qualified(S, t, p.id))).sort((x, y) => TOUR.cmp(key(x, pv), key(y, pv)) || (x.id < y.id ? -1 : 1)).forEach((p, i) => { prevPos[p.id] = i + 1; }); }
    const mk = (p, pos, tie, sect) => { const cells = []; for (let r = 1; r <= t.rounds; r++) { const x = p.rounds[r - 1]; let c = ''; if (r > view) { c = ''; } else if (sect === 'cut' && r > a) { c = 'CUT'; } else if (p.abd && r >= p.abd && p.abd < T.phase) { c = 'ABD'; } else if (x) { c = TOUR.signed(x[mode]); } else { c = r === T.phase ? '—' : ''; } cells.push({ c }); }
      const n = sect === 'cut' ? a : view; const x = tot(p, n); const lot = fin && sect === 'in' && pos ? this.lotFor(t, pos) : '';
      const mv = sect === 'in' && pos && prevPos[p.id] && x.k === view ? prevPos[p.id] - pos : 0;
      return { id: p.id, me: !!p.me, name: p.name, golf: p.golf, pos: pos ? (tie ? 'T' : '') + pos : '', cells, tot: x.k ? TOUR.signed(x.s) : '—', thru: x.k, sect, lot, move: mv > 0 ? '▲' + mv : (mv < 0 ? '▼' + (-mv) : ''), moveCls: mv > 0 ? 'up' : (mv < 0 ? 'dn' : ''), cls: (p.me ? 'mine ' : '') + sect }; };
    const place = (list, n, sect, start) => { const has = list.filter((p) => tot(p, n).k > 0); const none = list.filter((p) => tot(p, n).k === 0);
      const ord = has.slice().sort((x, y) => TOUR.cmp(key(x, n), key(y, n)) || (x.id < y.id ? -1 : 1)); let k = (start || 0) + 1;
      ord.forEach((p, i) => { const tie = !fin && ord.some((q, j) => j !== i && tot(q, n).s === tot(p, n).s); const first = ord.findIndex((q) => tot(q, n).s === tot(p, n).s); rows.push(mk(p, fin ? k + i : (start || 0) + first + 1, tie, sect)); });
      none.forEach((p) => { rows.push(mk(p, 0, false, sect)); }); };
    place(inQ, view, 'in'); const nIn = rows.length; place(outQ, a, 'cut', nIn); all.filter(isAbd).forEach((p) => { rows.push(mk(p, 0, false, 'abd')); });
    const meIdx = rows.findIndex((r) => r.me);
    // V71 : cut provisoire jusqu'à sa publication (comme au Somabay World Cup 2027 Tour)
    let cw = null; if (a && !T.cut && view <= a && view === P) { const nt = (p) => { let s = 0; let k = 0; for (let r = 1; r <= view; r++) { if (p.rounds[r - 1]) { s += p.rounds[r - 1].net; k++; } } return { s, k }; }; const has = live.filter((p) => nt(p).k > 0); const meP = has.find((p) => p.me);
      cw = TOUR.cutWatch(has.map((p) => nt(p).s), meP ? nt(meP).s : null, t.cut);
      if (cw) { cw.idx = mode === 'net' ? rows.findIndex((r) => r.sect === 'in' && r.thru > 0 && nt(all.find((p) => p.id === r.id)).s > cw.line) : -1; cw.label = 'Cut provisoire à ' + cw.lineTxt + ' · les ' + cw.n + ' premiers après le tour ' + a + ' sont qualifiés'; } }
    return { cw, rows, view, mode, rounds: t.rounds, cutOn, nIn, cutLine: T.cut ? TOUR.signed(T.cut.line) : '', cutN: T.cut ? T.cut.n : 0, me: meIdx >= 0 ? rows[meIdx] : null, total: all.length, fin }; },
  heroGolf() { return GOLF_NAMES[profileGet().golf]; },
  norm(x) { return String(x || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); },
  // leagues actives : un tournoi en cours ou à venir ; la league de « Mon golf » en premier, puis par date du prochain tournoi
  list(S, q) { const g = this.heroGolf(); const k = this.norm(q);
    return LEAGUE_CFG.filter((l) => l.tours.length).filter((l) => !k || this.norm(l.name + ' ' + l.golf + ' ' + l.city).indexOf(k) >= 0)
      .sort((a, b) => ((b.golf === g) - (a.golf === g)) || (a.tours[0].start < b.tours[0].start ? -1 : (a.tours[0].start > b.tours[0].start ? 1 : 0))); }
};
// V87 (décision de Cédric du 21/12/2026) : pseudos réservés, dans les deux jeux (Somabay World Cup 2027 et Somabay).
// Refusés : « Somabay World Cup 2027 », « Somabay », « LeClub Golf » et leurs variantes proches (majuscules, accents, espaces,
// tirets, points, chiffres ajoutés…). Le pseudo garde toujours l'écriture exacte saisie par le joueur.
// Version de test : un pseudo déjà enregistré n'est pas bloqué, mais le joueur voit une fois le message « désormais réservé ».
const PSEUDO = {
  RESERVES: ['greencut', 'somabay', 'leclubgolf'],
  msg: 'Ce pseudo est réservé : choisissez-en un autre.',
  avisTxt: 'Ce pseudo est désormais réservé : merci d’en choisir un autre dans votre profil.',
  cle(p) { return String(p || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]/g, ''); },
  reserve(p) { const k = this.cle(p); return !!k && this.RESERVES.indexOf(k) >= 0; },
  // message à montrer une seule fois par pseudo (gardé sur l'appareil) : '' sinon
  avis() { try { const p = localStorage.getItem('greencut.pseudo') || ''; if (!this.reserve(p) || localStorage.getItem('greencut.pseudoAvis') === p) { return ''; }
    localStorage.setItem('greencut.pseudoAvis', p); return this.avisTxt; } catch (x) { return ''; } }
};
// EVO 18 · V80 (décisions de Cédric du 13/12/2026) : « Mes favoris ».
// Favori à sens unique (pas d'accord à demander), 20 au maximum, repère ★ turquoise dans tous les modes.
// Gardés sur l'appareil (greencut.favoris). État en ligne : rempli par presence.js (Firebase, variante multijoueur) dans FAV.pres ;
// sans Firebase (variante solo), tous les favoris sont « Hors ligne ».
// Vie privée : « Qui voit que je suis en ligne : mes favoris / personne ». Avec « mes favoris », je publie mon état
// seulement pour les joueurs que j'ai moi-même dans mes favoris (presence.js n'écrit que dans leur boîte).
const FAV_KEY = 'greencut.favoris', SEEN_KEY = 'greencut.vus', DEV_KEY = 'greencut.appareil', UID_KEY = 'greencut.uid';
const FAV = {
  MAX: 20,
  fullTxt: '20 favoris au maximum : retirez-en un pour en ajouter un autre.',
  sentence: 'Vos favoris sont les joueurs que vous suivez : une ★ les repère dans les classements, et vous voyez s’ils sont en ligne.',
  privacyTxt: 'Vous voyez l’état d’un favori seulement s’il vous a, lui aussi, dans ses favoris (et s’il n’a pas choisi « personne »).',
  soloTxt: 'Version de secours : l’état « en ligne » de vos favoris n’est pas affiché, ils apparaissent « Hors ligne ».',
  pres: {}, presOn: false, _ls: [],
  norm(x) { return String(x || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim(); },
  keyOf(p) { return p && p.uid ? 'u:' + p.uid : 'n:' + this.norm(p && p.name); },
  create() { return { v: 1, list: [], vis: 'fav' }; },
  load() { const F = tourStore.get(FAV_KEY); if (F && F.v === 1 && Array.isArray(F.list)) { F.list = F.list.filter((f) => f && typeof f.name === 'string' && f.name).slice(0, this.MAX); F.vis = F.vis === 'none' ? 'none' : 'fav'; return F; } return this.create(); },
  save(F) { tourStore.set(FAV_KEY, F); this.notify(); return F; },
  count(F) { return (F || this.load()).list.length; },
  find(F, p) { if (typeof p === 'string') { return F.list.find((f) => this.keyOf(f) === p) || null; } const n = this.norm(p && p.name);
    return F.list.find((f) => (!!(p && p.uid) && f.uid === p.uid) || (!!n && this.norm(f.name) === n && !(p.uid && f.uid))) || null; },
  isFav(name, uid, F) { F = F || this.load(); return !!this.find(F, { name, uid }); },
  me() { return { name: TOUR.heroName(), uid: this.myId() }; },
  isMe(p) { const m = this.me(); return !!p && ((!!p.uid && p.uid === m.uid) || (!p.uid && this.norm(p.name) === this.norm(m.name))); },
  // Ajouter : pas de doublon, pas soi-même, 20 au maximum (message de Cédric)
  add(F, p) { const name = String(p && p.name || '').trim().slice(0, 24); if (!name) { return { ok: false, why: 'Pseudo manquant.' }; }
    if (this.isMe({ name, uid: p.uid })) { return { ok: false, why: 'C’est vous : vous ne pouvez pas vous ajouter à vos favoris.' }; }
    if (this.find(F, { name, uid: p.uid })) { return { ok: false, why: name + ' est déjà dans vos favoris.' }; }
    if (F.list.length >= this.MAX) { return { ok: false, why: this.fullTxt, full: true }; }
    const f = { name, src: p.src || '', at: Date.now() }; if (p.uid) { f.uid = String(p.uid).slice(0, 64); } if (p.demo) { f.demo = p.demo; }
    F.list.push(f); this.save(F); return { ok: true, why: name + ' ajouté à vos favoris ★', f }; },
  remove(F, p) { const f = this.find(F, p); if (!f) { return { ok: false, why: 'Ce joueur n’est pas dans vos favoris.' }; } F.list = F.list.filter((x) => x !== f); this.save(F); return { ok: true, why: f.name + ' retiré de vos favoris.', f }; },
  toggle(F, p) { return this.find(F, p) ? this.remove(F, p) : this.add(F, p); },
  setVis(F, v) { F.vis = v === 'none' ? 'none' : 'fav'; this.save(F); return F.vis; },
  visTxt(v) { return v === 'none' ? 'Personne ne voit que vous êtes en ligne.' : 'Seuls les joueurs que vous avez dans vos favoris voient que vous êtes en ligne.'; },
  // Identifiant de l'appareil (version de test) : l'identifiant Firebase quand il est connu, sinon un identifiant tiré au hasard et gardé
  device() { let d = ''; try { d = localStorage.getItem(DEV_KEY) || ''; if (!d) { d = 'd' + Math.random().toString(36).slice(2, 12); localStorage.setItem(DEV_KEY, d); } } catch (x) { d = 'd0'; } return d; },
  myId() { try { return localStorage.getItem(UID_KEY) || this.device(); } catch (x) { return 'd0'; } },
  // Testeurs croisés à une table multijoueur (pour « + Ajouter un favori »)
  remember(uid, name) { if (!uid || !name || this.isMe({ uid, name })) { return; } const L = (tourStore.get(SEEN_KEY) || []).filter((x) => x && x.uid !== uid); L.unshift({ uid, name: String(name).slice(0, 24), at: Date.now() }); tourStore.set(SEEN_KEY, L.slice(0, 50)); },
  seen() { const L = tourStore.get(SEEN_KEY); return Array.isArray(L) ? L : []; },
  // Joueurs connus du jeu : champ du Somabay World Cup 2027 Tour, membres des leagues, testeurs vus en multijoueur
  known() { const out = []; const seen = {}; const push = (name, src, uid) => { const k = uid ? 'u:' + uid : 'n:' + this.norm(name); if (!name || seen[k] || this.isMe({ name, uid })) { return; } seen[k] = 1; out.push({ name, src, uid: uid || '' }); };
    this.seen().forEach((x) => push(x.name, 'Testeur vu en multijoueur', x.uid));
    try { TOUR.fieldOf(TOUR.load()).forEach((p) => push(p.name, 'tournoi')); } catch (x) { /* rien */ }
    LEAGUE_CFG.forEach((l) => { LEAGUE.members(l).forEach((m) => push(m.name, l.name)); }); return out; },
  search(q, F) { F = F || this.load(); const k = this.norm(q); if (k.length < 2) { return []; }
    const all = this.known().filter((p) => this.norm(p.name).indexOf(k) >= 0); all.sort((a, b) => (this.norm(a.name).indexOf(k) === 0 ? 0 : 1) - (this.norm(b.name).indexOf(k) === 0 ? 0 : 1) || (a.name < b.name ? -1 : 1));
    return all.slice(0, 8).map((p) => Object.assign({}, p, { fav: !!this.find(F, p) })); },
  ago(ms) { const m = Math.max(0, Math.round(ms / 60000)); if (m < 2) { return 'à l’instant'; } if (m < 60) { return 'il y a ' + m + ' min'; } const h = Math.round(m / 60); if (h < 24) { return 'il y a ' + h + ' h'; } const d = Math.round(h / 24); return 'il y a ' + d + ' jour' + (d > 1 ? 's' : ''); },
  // État d'un favori : En ligne (vert) · En partie · où (jaune) · Hors ligne (gris). Jamais cliquable (règle de la V69).
  state(f, now) { now = now || (this.now ? this.now() : Date.now()); const mk = (st, txt) => ({ st, txt, cls: 'fst ' + st, ord: st === 'on' ? 0 : (st === 'game' ? 1 : 2) });
    if (f.demo) { const d = f.demo; if (d.s === 'on') { return mk('on', 'En ligne'); } if (d.s === 'game') { return mk('game', 'En partie · ' + d.w); } return mk('off', 'Hors ligne · vu ' + this.ago((d.ago || 120) * 60000)); }
    const p = f.uid && this.presOn ? this.pres[f.uid] : null;
    if (p && p.s !== 'off' && now - (p.t || 0) < 3 * 60000) { return p.s === 'game' ? mk('game', 'En partie · ' + (p.w || 'Somabay World Cup 2027')) : mk('on', 'En ligne'); }
    if (p && p.t) { return mk('off', 'Hors ligne · vu ' + this.ago(now - p.t)); }
    return mk('off', 'Hors ligne'); },
  // Liste triée : en ligne, puis en partie, puis hors ligne (puis par pseudo)
  sorted(F, now) { F = F || this.load(); return F.list.map((f) => Object.assign({}, f, { state: this.state(f, now) })).sort((a, b) => a.state.ord - b.state.ord || this.norm(a.name).localeCompare(this.norm(b.name))); },
  groups(F, now) { const L = this.sorted(F, now); return [['on', 'En ligne'], ['game', 'En partie'], ['off', 'Hors ligne']].map(([k, lb]) => ({ k, lbl: lb, items: L.filter((f) => f.state.st === k) })).filter((g) => g.items.length); },
  onlineCount(F, now) { return this.sorted(F, now).filter((f) => f.state.st !== 'off').length; },
  onlineTxt(F, now) { F = F || this.load(); const n = F.list.length; if (!n) { return 'Aucun favori pour l’instant : ajoutez les joueurs que vous suivez.'; } const k = this.onlineCount(F, now); return k ? k + ' favori' + (k > 1 ? 's' : '') + ' en ligne' : 'Aucun favori en ligne · ' + n + ' favori' + (n > 1 ? 's' : ''); },
  // Classements Tour et League : ★ sur les lignes des favoris ; filtre « Mes favoris » = mini-classement entre favoris
  // (vraies positions gardées, la ligne « Vous » reste, le repère du cut provisoire suit la vraie ligne)
  mark(rows, F) { F = F || this.load(); return rows.map((r) => Object.assign({}, r, { fav: !r.me && !!this.find(F, { name: r.name }) })); },
  only(rows) { return rows.filter((r) => r.fav || r.me); },
  num(t) { if (t === 'E') { return 0; } const v = Number(String(t).replace('−', '-').replace('+', '')); return isNaN(v) ? null : v; },
  // Lignes d'un classement affiché (Tour ou League) : ★ et bordure turquoise, étoile ☆/★ (jamais sur « Vous ») ; filtre « Mes favoris » :
  // seules les lignes des favoris et la mienne restent, avec leurs vraies positions ; les repères (cut, cut provisoire, abandons) suivent la vraie ligne
  board(list, F, o) { F = F || this.load(); o = o || {}; const tap = o.tap || (() => {});
    let L = list.map((r) => { const fav = !r.me && !!this.find(F, { name: r.name }); const p = { name: r.name, src: o.src || '' };
      return Object.assign({}, r, { fav, rc: (r.rc || '') + (fav ? ' fav' : ''), fvShow: !r.me, fvCls: fav ? 'lbfav on' : 'lbfav', fvIco: fav ? '★' : '☆',
        fvLbl: fav ? 'Retirer ' + r.name + ' de mes favoris' : 'Ajouter ' + r.name + ' à mes favoris', fvTap: () => { tap(this.toggle(this.load(), p)); } }); });
    if (o.only) { L = L.filter((r) => r.fav || r.me); const S = o.seps || {}; L.forEach((r, k) => { Object.keys(S).forEach((key) => { const sp = S[key]; r[key] = sp >= 0 && r.i >= sp && (k === 0 || L[k - 1].i < sp); }); }); }
    return L; },
  boardCount(rows, F) { F = F || this.load(); return rows.filter((r) => !r.me && !!this.find(F, { name: r.name })).length; },
  onlyEmptyTxt: 'Aucun de vos favoris dans ce classement. Touchez ☆ à côté d’un nom pour l’ajouter à vos favoris.',
  tourEmptyTxt: 'Aucun de vos favoris ne joue ce tournoi. Pour en ajouter, touchez ☆ à côté d’un nom dans le classement, ou ouvrez Mon profil, onglet Favoris ★.',
  // Bloc « Mes favoris dans ce tournoi » : position et écart avec moi (« Jo_Drive 3e · 4 coups devant vous »)
  inTour(rows, F) { const R = this.mark(rows, F); const me = R.find((r) => r.me); const mt = me && me.thru ? this.num(me.tot) : null;
    return R.filter((r) => r.fav).map((r) => { const ft = r.thru ? this.num(r.tot) : null; const pos = r.pos ? r.pos.replace(/^T/, 'T') + (r.pos.replace(/^T/, '') === '1' ? 'er' : 'e') : (r.sect === 'abd' ? 'ABD' : (r.sect === 'cut' ? 'CUT' : '—'));
      let gap = ''; let txt = '';
      if (ft === null) { gap = 'pas encore de carte'; txt = r.name + (r.sect === 'abd' || r.sect === 'cut' ? ' ' + pos : '') + ' · ' + gap; }
      else if (mt === null) { gap = r.tot === 'E' ? 'au par' : 'à ' + r.tot; txt = r.name + ' ' + pos + ' ' + gap; }
      else { const d = mt - ft; const k = Math.abs(d); gap = d === 0 ? 'à égalité avec vous' : k + ' coup' + (k > 1 ? 's' : '') + (d > 0 ? ' devant vous' : ' derrière vous'); txt = r.name + ' ' + pos + ' · ' + gap; }
      return { name: r.name, pos, gap, txt, sect: r.sect }; }); },
  // Cadre TEST : 3 favoris de démonstration pris parmi les joueurs simulés du tournoi, avec des états variés
  demo(F, names, where) { const st = [{ s: 'on' }, { s: 'game', w: where }, { s: 'off', ago: 135 }]; let k = 0; const added = [];
    for (const nm of names) { if (k >= 3) { break; } if (this.find(F, { name: nm }) || this.isMe({ name: nm })) { continue; } if (F.list.length >= this.MAX) { break; } F.list.push({ name: nm, src: 'Démonstration', at: Date.now(), demo: st[k] }); added.push(nm); k++; }
    this.save(F); return { added, msg: added.length ? 'Favoris de démonstration ajoutés : ' + added.join(', ') + '.' : (F.list.length >= this.MAX ? this.fullTxt : 'Pas de nouveau joueur à ajouter.') }; },
  // Lien « Ajoutez-moi en favori » : ouvre l'onglet Favoris du profil et propose d'ajouter l'expéditeur
  shareLink(base) { const m = this.me(); return base + (base.indexOf('?') >= 0 ? '&' : '?') + 'ami=' + encodeURIComponent(m.uid) + '&n=' + encodeURIComponent(m.name); },
  fromLink(search) { const q = String(search || ''); const a = /[?&]ami=([^&]+)/.exec(q); const n = /[?&]n=([^&]+)/.exec(q); if (!a || !n) { return null; } try { return { uid: decodeURIComponent(a[1]).slice(0, 64), name: decodeURIComponent(n[1]).slice(0, 24) }; } catch (x) { return null; } },
  watch(cb) { this._ls.push(cb); return () => { this._ls = this._ls.filter((x) => x !== cb); }; },
  notify() { this._ls.slice().forEach((cb) => { try { cb(); } catch (x) { /* rien */ } }); }
};
// EVO 18 · V82 « Viens me rejoindre » (décisions de Cédric du 13/12/2026) : inviter ses favoris à un tournoi où l'on est inscrit.
// Somabay World Cup 2027 Tour : tous les favoris qui n'y sont pas inscrits, jusqu'à la fin du tour 1. League : seulement les favoris membres de la league,
// jusqu'à la clôture des inscriptions (la veille du tour 1 à 23:59). Une seule invitation par favori et par tournoi.
// Les autres favoris sont affichés grisés avec la raison. Tournoi de league complet : l'invitation propose la liste d'attente.
// Version de test : invitations gardées sur l'appareil (greencut.invit) ; entre testeurs, envoi par Firebase (presence.js, boîte inv/{favori}).
// Joueurs simulés : l'invitation est notée « prévenu », ils ne reçoivent rien. Bouton TEST : « Simuler une invitation reçue ».
const INV_KEY = 'greencut.invit';
const INV = {
  MAX_GOT: 20, send: null,
  load() { const I = tourStore.get(INV_KEY); if (I && I.v === 1) { I.sent = I.sent && typeof I.sent === 'object' ? I.sent : {}; I.got = Array.isArray(I.got) ? I.got.filter((g) => g && g.tid && g.from) : []; return I; } return { v: 1, sent: {}, got: [] }; },
  save(I) { tourStore.set(INV_KEY, I); FAV.notify(); return I; },
  // Tournoi : Somabay World Cup 2027 Tour (id du tournoi) ou tournoi de league (id du tournoi de league)
  ctx(tid) {
    if (tid === TOUR_CFG.id) { const T = TOUR.load(); return { tid, kind: 'tour', title: TOUR_CFG.name, inn: true, open: T.phase <= 1, full: false, notInTxt: '',
      untilTxt: 'Invitations possibles jusqu’à la fin du tour 1 (' + TOUR_CFG.days[0].toLowerCase() + ').', closedTxt: 'Le tour 1 est terminé : vous ne pouvez plus inviter vos favoris à ce tournoi.' }; }
    const ft = LEAGUE.findTour(tid); if (!ft) { return null; } const S = LEAGUE.load(); const t = LEAGUE.tour(S, ft.l, ft.t);
    return { tid, kind: 'league', title: ft.t.name, l: ft.l, t: ft.t, inn: LEAGUE.heroIn(S, ft.t), open: t.regOpen, full: t.full,
      notInTxt: 'Inscrivez-vous à ce tournoi pour pouvoir y inviter vos favoris.',
      untilTxt: 'Invitations possibles jusqu’au ' + LEAGUE.dayTxt(ft.t.start, -1) + ' à 23:59 (clôture des inscriptions), seulement pour les favoris membres de la league.',
      closedTxt: 'Inscriptions closes : vous ne pouvez plus inviter vos favoris à ce tournoi.' };
  },
  sentTo(I, tid) { return Array.isArray(I.sent[tid]) ? I.sent[tid] : []; },
  // Raison de griser un favori ('' = il peut être invité)
  why(c, f, I) { if (this.sentTo(I, c.tid).indexOf(FAV.keyOf(f)) >= 0) { return 'Déjà prévenu'; } const n = FAV.norm(f.name);
    if (c.kind === 'tour') { return !f.uid && TOUR.fieldOf(TOUR.load()).some((p) => FAV.norm(p.name) === n) ? 'Déjà inscrit' : ''; }
    if (f.uid) { return ''; } // testeur réel : son appareil vérifie à la réception s'il est membre
    const mem = LEAGUE.members(c.l); const k = mem.findIndex((m) => FAV.norm(m.name) === n); if (k < 0) { return 'Pas membre de la league'; }
    if (k < c.t.reg) { return 'Déjà inscrit'; } if (k < c.t.reg + c.t.wait) { return 'Déjà sur la liste d’attente'; } return ''; },
  // Liste du panneau : favoris qu'on peut inviter d'abord, puis les autres (grisés, avec la raison)
  rows(tid, F) { const c = this.ctx(tid); if (!c) { return []; } const I = this.load(); F = F || FAV.load();
    const R = FAV.sorted(F).map((f) => { const w = this.why(c, f, I); return { name: f.name, uid: f.uid || '', key: FAV.keyOf(f), state: f.state, can: !w, why: w,
      note: w || (c.full ? 'Tournoi complet : la liste d’attente lui sera proposée' : f.state.txt), cls: 'ivrow' + (w ? ' off' : '') }; });
    return R.filter((r) => r.can).concat(R.filter((r) => !r.can)); },
  // Envoyer : une seule fois par favori et par tournoi ; les testeurs réels reçoivent l'invitation (Firebase), les joueurs simulés sont seulement notés
  invite(tid, keys) { const c = this.ctx(tid); if (!c) { return { ok: false, why: 'Tournoi inconnu.' }; }
    if (!c.inn) { return { ok: false, why: c.notInTxt }; } if (!c.open) { return { ok: false, why: c.closedTxt }; }
    const I = this.load(); const F = FAV.load(); const me = FAV.me(); const done = [];
    keys.forEach((k) => { const f = F.list.find((x) => FAV.keyOf(x) === k); if (!f || this.why(c, f, I)) { return; }
      I.sent[tid] = this.sentTo(I, tid).concat([k]); done.push(f.name);
      if (f.uid && typeof this.send === 'function') { try { this.send(f.uid, { f: me.uid, n: String(me.name).slice(0, 24), k: c.kind, id: tid, ti: c.title.slice(0, 60), t: Date.now() }); } catch (x) { /* rien */ } } });
    if (!done.length) { return { ok: false, why: 'Aucun favori à prévenir.' }; } this.save(I);
    return { ok: true, n: done.length, why: (done.length === 1 ? done[0] + ' est prévenu' : done.length + ' favoris prévenus : ' + done.join(', ')) + '.' }; },
  // Lien du tournoi à partager (WhatsApp, SMS)
  link(tid) { const c = this.ctx(tid); let base = ''; try { base = String(window.location.href).split('#')[0].split('?')[0].replace(/[^/]*$/, ''); } catch (x) { base = ''; }
    const page = c && c.kind === 'league' ? 'LeagueTourMobile.html#l=' + c.l.id : 'GreencutTourMobile.html'; return base + page; },
  shareText(tid) { const c = this.ctx(tid); return 'Je joue « ' + (c ? c.title : 'Somabay World Cup 2027') + ' » sur Somabay World Cup 2027 : rejoins-moi ! ' + this.link(tid); },
  waHref(tid) { return 'https://wa.me/?text=' + encodeURIComponent(this.shareText(tid)); },
  smsHref(tid) { return 'sms:?&body=' + encodeURIComponent(this.shareText(tid)); },
  // Réception (Firebase ou bouton TEST) : une invitation par expéditeur et par tournoi
  receive(p) { if (!p || !p.id || !p.n) { return false; } const kind = p.id === TOUR_CFG.id ? 'tour' : (LEAGUE.findTour(p.id) ? 'league' : ''); if (!kind) { return false; }
    const I = this.load(); const key = (p.f ? 'u:' + p.f : 'n:' + FAV.norm(p.n)) + '|' + p.id; if (I.got.some((g) => g.key === key)) { return false; }
    const ft = kind === 'league' ? LEAGUE.findTour(p.id) : null;
    I.got.unshift({ key, from: String(p.n).slice(0, 24), fuid: p.f || '', kind, tid: p.id, title: ft ? ft.t.name : TOUR_CFG.name, lg: ft ? ft.l.id : '', at: Date.now(), st: 'new' });
    I.got = I.got.slice(0, this.MAX_GOT); this.save(I); return true; },
  // Invitation à afficher (bandeau sur les écrans hors table) : la plus récente non traitée
  pending() { const I = this.load(); return I.got.find((g) => g.st === 'new') || null; },
  mark(key, st) { const I = this.load(); const g = I.got.find((x) => x.key === key); if (g) { g.st = st; this.save(I); } },
  text(g) { return g.from + ' joue « ' + g.title + ' » et vous propose de le rejoindre.'; },
  sub(g) { if (g.kind !== 'league') { return ''; } const ft = LEAGUE.findTour(g.tid); if (!ft) { return ''; } const S = LEAGUE.load();
    if (LEAGUE.status(S, ft.l.id) !== 'member') { return 'Ce tournoi est réservé aux membres de la ' + ft.l.name + ' : vous pouvez demander à la rejoindre.'; }
    if (S.reg[g.tid]) { return 'Vous êtes déjà inscrit à ce tournoi.'; } const t = LEAGUE.tour(S, ft.l, ft.t);
    if (!t.regOpen) { return 'Les inscriptions à ce tournoi sont closes.'; } return t.full ? 'Le tournoi est complet : vous pouvez vous inscrire sur la liste d’attente.' : ''; },
  // Bouton TEST : simuler une invitation reçue d'un favori (ou d'un joueur simulé) pour ce tournoi
  demo(tid) { const c = this.ctx(tid); if (!c) { return { ok: false, why: 'Tournoi inconnu.' } } const F = FAV.load(); let from = F.list.length ? F.list[0].name : '';
    if (!from) { const pool = c.kind === 'tour' ? TOUR.fieldOf(TOUR.load()) : LEAGUE.members(c.l); from = pool[3] ? pool[3].name : 'Jo_Drive'; }
    const I = this.load(); I.got = I.got.filter((g) => !(g.tid === tid && g.from === from)); this.save(I);
    this.receive({ n: from, id: tid, k: c.kind }); return { ok: true, why: 'Invitation de test reçue de ' + from + ' : elle s’affiche en haut de l’écran.' }; }
};
// V83 (EVO 18) : invitations à une table à plusieurs (décisions de Cédric du 13/12/2026, choix validés le 13/12/2026)
// - l'hôte coche jusqu'à 5 favoris « En ligne » (places de la table moins une) ; un favori « En partie » ne peut pas être coché ;
// - l'invité reçoit un bandeau sur les écrans du jeu (jamais pendant une partie à plusieurs) : hôte, parcours, places, mise, « Accepter / Refuser » ;
//   l'invitation expire au bout de 2 minutes ;
// - chacun confirme sa propre mise de 10 000 pts dans le salon ; l'hôte lance quand tous les joueurs présents ont misé.
const TINV_KEY = 'greencut.tinvit';
const TINV = {
  EXP_MS: 120000, STAKE: 10000, MAX: 5, MAX_GOT: 20, send: null, reply: null, _ls: [],
  now() { return FAV.now ? FAV.now() : Date.now(); },
  on(f) { this._ls.push(f); return () => { this._ls = this._ls.filter((x) => x !== f); }; },
  notify() { this._ls.slice().forEach((f) => { try { f(); } catch (x) { /* rien */ } }); },
  load() { const I = tourStore.get(TINV_KEY); if (I && I.v === 1 && Array.isArray(I.got)) { I.got = I.got.filter((g) => g && g.code && g.from); return I; } return { v: 1, got: [] }; },
  save(I) { tourStore.set(TINV_KEY, I); this.notify(); return I; },
  // Nombre de favoris qu'on peut inviter : places de la table moins la mienne, 5 au plus
  maxFor(nP) { return Math.max(0, Math.min(this.MAX, (Math.round(nP) || 6) - 1)); },
  left(t, now) { return Math.max(0, this.EXP_MS - ((now || this.now()) - (t || 0))); },
  clock(ms) { const s = Math.ceil(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); },
  // Liste du salon de l'hôte. sent = { uid: { name, t, r: ''|'oui'|'non' } } ; seated = identifiants déjà assis à la table.
  // Seuls les favoris qui sont de vrais testeurs (identifiant connu) et « En ligne » peuvent être invités ; « En partie » : grisé avec la raison ;
  // « Hors ligne » : pas proposé.
  rows(o) { o = o || {}; const now = o.now || this.now(); const F = o.F || FAV.load(); const sent = o.sent || {}; const seated = o.seated || []; const max = this.maxFor(o.nP);
    const busy = Object.keys(sent).filter((u) => seated.indexOf(u) < 0 && this.live(sent[u], now)).length;
    const room = Math.max(0, max - Math.max(0, seated.length - 1) - busy); const picked = (o.picked || []).filter((u) => !sent[u]);
    const rows = FAV.sorted(F, now).filter((f) => f.uid && !f.demo && (f.state.st !== 'off' || sent[f.uid] || seated.indexOf(f.uid) >= 0)).map((f) => {
      const s = sent[f.uid]; const r = { uid: f.uid, name: f.name, st: f.state.st, stTxt: f.state.txt, cls: 'tvrow', can: false, on: picked.indexOf(f.uid) >= 0, why: '', status: '' };
      if (seated.indexOf(f.uid) >= 0) { r.status = 'À la table'; r.cls += ' ok'; return r; }
      if (s) { r.status = this.status(s, now); r.cls += s.r === 'non' || !this.live(s, now) ? ' off' : ' wait'; if (!(s.r === 'non' || !this.live(s, now))) { return r; } }
      if (f.state.st === 'game') { r.why = 'En partie : il ne peut pas être invité'; r.cls += ' off'; return r; }
      r.can = r.on || picked.length < room; if (!r.can) { r.why = 'Plus de place à inviter'; r.cls += ' off'; } return r; });
    return { rows, max, room, picked: picked.length, none: !rows.length, noneTxt: 'Aucun favori en ligne pour l’instant. Vous pouvez aussi copier le lien d’invitation.' }; },
  live(s, now) { return !!s && s.r !== 'non' && (s.r === 'oui' || this.left(s.t, now) > 0); },
  status(s, now) { if (s.r === 'oui') { return 'A accepté'; } if (s.r === 'non') { return 'A refusé'; } const l = this.left(s.t, now); return l > 0 ? 'Invité · ' + this.clock(l) : 'Pas de réponse'; },
  // Invitation envoyée par l'hôte (vrais testeurs uniquement) ; renvoie le texte du message
  invite(code, tbl, list) { const out = []; const at = this.now(); const sent = {};
    (list || []).forEach((f) => { if (!f || !f.uid) { return; } sent[f.uid] = { name: f.name, t: at, r: '' }; out.push(f.name);
      if (this.send) { this.send(f.uid, { n: FAV.me().name, c: code, co: tbl.course, p: tbl.places, np: tbl.nP }); } });
    return { sent, msg: out.length ? (out.length === 1 ? out[0] + ' est invité : il a 2 minutes pour répondre.' : out.length + ' favoris invités : ' + out.join(', ') + '. Ils ont 2 minutes pour répondre.') : '' }; },
  // Réception (presence.js) : f = hôte, n = pseudo, c = code de la table, co = parcours, p = places libres, np = places, t = heure
  receive(p) { if (!p || !/^[A-Z0-9]{5}$/.test(String(p.c || '').toUpperCase()) || !p.n) { return null; } const I = this.load();
    const code = String(p.c).toUpperCase(); const g = { key: (p.f ? 'u:' + p.f : 'n:' + FAV.norm(p.n)) + '|' + code, fuid: p.f ? String(p.f).slice(0, 64) : '', from: String(p.n).slice(0, 24), code,
      course: String(p.co || SB.parcoursDefaut()).slice(0, 40), places: Math.max(0, Math.min(5, Number(p.p) || 0)), nP: Math.max(4, Math.min(6, Number(p.np) || 6)), t: Number(p.t) || this.now(), st: 'new', demo: !!p.demo };
    if (I.got.some((x) => x.key === g.key)) { return null; } I.got.unshift(g); I.got = I.got.slice(0, this.MAX_GOT); this.save(I); return g; },
  pending(now) { now = now || this.now(); return this.load().got.filter((g) => g.st === 'new' && this.left(g.t, now) > 0); },
  courseName(id) { const c = COURSE_DATA[id]; return c ? c.name : 'Parcours'; },
  text(g) { return g.from + ' vous invite à sa table à plusieurs'; },
  sub(g) { return this.courseName(g.course) + ' · ' + g.places + ' place' + (g.places > 1 ? 's' : '') + ' libre' + (g.places > 1 ? 's' : '') + ' sur ' + g.nP + ' · mise 10 000 pts'; },
  // Partie en cours au moment d'accepter : elle reste en pause et se reprend plus tard (classique : sur l'appareil ; carte de tournoi : dans cet onglet)
  pauseTxt() { let st = null; try { st = playStatus(); } catch (x) { st = null; } if (!st) { return ''; }
    if (st.tour.on || st.league.on) { return 'Votre carte de tournoi en cours reste en pause dans cet onglet : vous la reprendrez après la table (fermer l’onglet abandonnerait la carte).'; }
    if (st.classic.on) { return 'Votre partie classique en cours reste en pause : vous la reprendrez plus tard.'; } return ''; },
  answer(key, yes) { const I = this.load(); const g = I.got.find((x) => x.key === key); if (!g) { return null; } g.st = yes ? 'yes' : 'no'; this.save(I);
    if (this.reply && g.fuid && !g.demo) { this.reply(g.fuid, { n: FAV.me().name, c: g.code, r: yes ? 'oui' : 'non' }); }
    if (!yes) { return { g, href: '' }; }
    return { g, href: g.demo ? '' : 'SalonMobile.html?m=join&code=' + g.code + '&auto=1', msg: g.demo ? 'Invitation de test : avec une vraie invitation, vous rejoindriez la table de ' + g.from + ' (code ' + g.code + ').' : '' }; },
  // Réponse reçue par l'hôte (presence.js) : r = oui | non
  answered(sent, p, code) { const s = p && p.f && sent[p.f]; if (!s || String(p.c || '').toUpperCase() !== String(code || '').toUpperCase()) { return false; } s.r = p.r === 'oui' ? 'oui' : 'non'; return true; },
  // La mise de chacun (10 000 pts sur son propre solde)
  canStake(w) { w = w || WALLET.get(); return w.pts >= this.STAKE; },
  stakeTxt(w) { w = w || WALLET.get(); return this.canStake(w) ? '10 000 jetons offerts à chacun pour cette partie de Practice : ils ne sont jamais crédités. Touchez « Je suis prêt ».'
    : 'Solde insuffisant pour la mise (' + w.pts.toLocaleString('fr-FR').replace(/ | /g, ' ') + ' pts) : rechargez le solde de démonstration pour continuer le test.'; },
  waitTxt(seats) { const w = (seats || []).filter((s) => !s.bet).map((s) => s.pseudo); return w.length ? 'En attente de la mise de ' + w.join(', ') + '.' : ''; },
  // Bouton TEST du salon : une invitation de test s'affiche en haut de l'écran
  demo() { const F = FAV.load(); const f = F.list[0]; const I = this.load(); I.got = I.got.filter((g) => !g.demo); this.save(I);
    return this.receive({ n: f ? f.name : 'Jo_Drive', c: 'TEST1', co: SB.parcoursDefaut(), p: 3, np: 6, demo: true }); }
};
// Où je joue, pour l'état « En partie · … » publié à mes favoris (« Somabay World Cup 2027 Tour · tour 2 », « League Kempferhof », « Partie classique »)
function playWhere() { const st = playStatus(); if (st.tour.on) { const T = TOUR.load(); return 'tournoi · tour ' + Math.min(T.phase, 4); }
  if (st.league.on) { let lg = ''; try { const r = JSON.parse(sessionStorage.getItem(GAME_KEY) || 'null'); lg = r && r.s ? r.s.lg : ''; } catch (x) { lg = ''; } const ft = lg ? LEAGUE.findTour(lg) : null; return ft ? 'League ' + ft.l.golf.replace(/^UGOLF /, '').replace(/ Golf Club$/, '') : 'League Tour'; }
  if (st.classic.on) { return 'Partie classique'; } return ''; }
// Carte de tournoi abandonnée (page ou appli fermée en cours de carte) : la carte ne compte pas, la mise est perdue,
// les jetons restants reviennent sur le solde (règle du 25/11/2026). Appelée au chargement de la table, du Tour et du Mode de jeu.
// V69 : état de jeu affiché sur l'écran Mode de jeu et les pages Tour / League (2 états seulement, jamais cliquable) :
// « En cours » (partie ou carte entamée) ou « Commencer une partie » (avec « · tour n » quand un tour de tournoi est ouvert au joueur).
// ---------- V96 : navigation commune (en-tête, menu ☰, menu du bas, « Jouer », partie en cours) ----------
const NAV = {
  // parties gardées sur l'appareil : cl = partie classique, ss = carte de tournoi de cet onglet
  lire() {
    const live = (s) => !!(s && s.h && !s.gate && !s.quit && !s.finishedEarly && !(s.h.hole >= 18 && s.h.phase === 'done'));
    const rd = (st) => { try { const r = st ? JSON.parse(st.getItem(GAME_KEY) || 'null') : null; return r && r.v === 1 && r.s && Date.now() - (r.t || 0) <= 12 * 3600 * 1000 && live(r.s) ? r.s : null; } catch (x) { return null; } };
    return { cl: typeof localStorage !== 'undefined' ? rd(localStorage) : null, ss: typeof sessionStorage !== 'undefined' ? rd(sessionStorage) : null };
  },
  // parties en cours, celle du mode demandé d'abord
  parties(c, pref) { const { cl, ss } = this.lire(); const L = []; const g = c.tourLink('game'); const u = (q) => g + (g.indexOf('?') >= 0 ? '&' : '?') + q;
    if (cl && !cl.tour) { L.push({ k: 'classic', nom: 'Partie classique', trou: cl.h.hole, lbl: 'Reprendre ma partie classique', href: u('classic=1'), lg: '' }); }
    if (ss && ss.tour && !ss.lg) { L.push({ k: 'tour', nom: 'Carte du tournoi', trou: ss.h.hole, lbl: 'Reprendre ma carte du Tour', href: u('tour=1'), lg: '' }); }
    if (ss && ss.tour && ss.lg) { const ft = LEAGUE.findTour(ss.lg); L.push({ k: 'league', nom: 'Carte de league' + (ft ? ' · ' + ft.l.golf.replace(/^UGOLF /, '').replace(/ Golf Club$/, '') : ''), trou: ss.h.hole, lbl: 'Reprendre ma carte de league', href: u('league=' + ss.lg), lg: ss.lg }); }
    return L.sort((a, b) => (b.k === pref ? 1 : 0) - (a.k === pref ? 1 : 0)); },
  va(u) { if (typeof window !== 'undefined' && u) { if (window.__gcSortie && window.__gcSortie(u)) { return; } window.location.href = u; } },
  // « Jouer » hors partie en cours : où il mène, ou pourquoi il est gris. Ne prélève jamais rien.
  jouer(c, mode, lgId) { const g = c.tourLink('game'); const u = (q) => g + (g.indexOf('?') >= 0 ? '&' : '?') + q;
    if (mode === 'tour') { const cp = TOUR.canPlay(TOUR.load()); return cp.ok ? { ok: true, href: u('tour=1') } : { ok: false, why: cp.why, lbl: 'Voir le classement', href: c.tourLink('tour') + '#board' }; }
    if (mode !== 'league') { return { ok: true, href: c.tourLink('classic') }; }
    const S = LEAGUE.load(); const base = c.tourLink('league'); const ouv = []; LEAGUE_CFG.forEach((l) => l.tours.forEach((t) => { if (LEAGUE.canPlay(S, t.id).ok) { ouv.push({ l, t }); } }));
    const ici = ouv.filter((x) => x.l.id === lgId)[0]; const un = ici || (!lgId && ouv.length === 1 ? ouv[0] : null);
    if (un) { return { ok: true, href: u('league=' + un.t.id) }; }
    if (ouv.length) { return { ok: true, liste: true, href: base }; }
    const l0 = lgId ? LEAGUE.get(lgId) : null; const mem = LEAGUE_CFG.filter((l) => LEAGUE.status(S, l.id) === 'member'); const l = l0 && (LEAGUE.status(S, l0.id) === 'member' || LEAGUE.status(S, l0.id) === 'pending') ? l0 : (mem[0] || LEAGUE_CFG.filter((x) => LEAGUE.status(S, x.id) === 'pending')[0]);
    if (!l) { return { ok: false, why: 'Rejoignez d’abord la league de votre golf.', lbl: 'Voir les leagues', href: base, liste: true }; }
    const vers = base + '#l=' + l.id; if (LEAGUE.status(S, l.id) === 'pending') { return { ok: false, why: 'Votre demande pour la ' + l.name + ' attend la validation du golf.', lbl: 'Voir ma demande', href: vers }; }
    const t = LEAGUE.tour(S, l, l.tours[0]); if (!t.inn && !t.wait && t.regOpen) { return { ok: false, why: 'Inscrivez-vous d’abord au tournoi de la ' + l.name + '.', lbl: 'Voir le tournoi', href: vers }; }
    return { ok: false, why: LEAGUE.canPlay(S, l.tours[0].id).why, lbl: 'Voir le tournoi', href: vers }; },
  // une nouvelle carte de tournoi quand une autre est en pause : phrase et partie à reprendre (rien n'est jamais effacé sans prévenir)
  occupe(c, k, lg) { const p = this.parties(c, k).filter((x) => x.k !== 'classic')[0]; return p && !(p.k === k && p.lg === (lg || '')) ? p : null; },
  // « Version mobile / ordinateur » : dernière ligne du menu ☰ (même choix enregistré qu'avant)
  version() { const u = typeof window !== 'undefined' ? window.GCUI : null; const on = !!(u && u.other && (u.desk || u.wide || u.big || window.innerWidth >= 1024));
    return { vmOn: on, vmLbl: u && u.desk ? 'Version mobile' : 'Version ordinateur', vmGo: () => { if (window.gcVersion) { window.gcVersion(); } } }; },
  // valeurs du modèle. page : mode, tour, league, parcours, learn, profil, favoris, fees
  vals(c, page, o) { o = o || {}; const s = c.state || {}; const set = (x) => c.setState(x); let from = ''; try { from = (/[?&]from=(tour|league)\b/.exec(window.location.search || '') || [])[1] || ''; } catch (x) { from = ''; }
    const mode = page === 'tour' || page === 'league' ? page : (page === 'profil' || page === 'favoris' || page === 'fees' ? (from || 'classic') : 'classic'); const P = this.parties(c, mode);
    const sans = page === 'mode' || page === 'parcours'; const J = P.length ? { ok: true, href: P[0].href } : this.jouer(c, page === 'tour' || page === 'league' ? page : 'classic', o.lg || '');
    const w = WALLET.get(); const on = page === 'mode' ? 'M' : (page === 'favoris' ? 'F' : (page === 'learn' ? 'A' : (page === 'profil' || page === 'fees' ? 'P' : ''))); const v = {};
    ['M', 'F', 'A', 'P'].forEach((k) => { v['nv' + k] = k === on ? 'on' : ''; v['nv' + k + 'c'] = k === on ? 'page' : 'false'; });
    const rien = () => {}; const ici = (f) => (f ? (e) => { if (e && e.preventDefault) { e.preventDefault(); } f(); } : rien);
    return Object.assign(v, { nvGoF: ici(o.favoris), nvGoP: ici(o.profil), nvPseudo: o.pseudo || '', nvSolde: w.pts.toLocaleString('fr-FR').replace(/[   ]/g, ' ') + ' pts',
      nvPlayOn: !sans, nvPlayLbl: P.length ? 'Reprendre' : 'Jouer', nvPlayCls: J.ok ? '' : 'gris', nvPlayOff: J.ok ? 'false' : 'true', nvBasCls: sans ? 'q4' : 'q5',
      nvPlay: () => { if (!J.ok) { set({ nvWhy: true, menu: false }); return; } if (J.liste && o.liste) { o.liste(); return; } this.va(J.href); },
      nvWhyOn: !!s.nvWhy && !J.ok, nvWhy: J.why || '', nvWhyLbl: J.lbl || '', nvWhyX: () => set({ nvWhy: false }), nvWhyGo: () => { set({ nvWhy: false }); if (o.motif && o.motif(J)) { return; } this.va(J.href); },
      nvOccOn: !!s.nvOcc, nvOccTxt: s.nvOcc ? s.nvOcc.txt : '', nvOccLbl: s.nvOcc ? s.nvOcc.lbl : '', nvOccGo: () => { const x = s.nvOcc; set({ nvOcc: null }); this.va(x.href); }, nvOcc2: !!(s.nvOcc && s.nvOcc.lbl2), nvOccLbl2: s.nvOcc ? s.nvOcc.lbl2 || '' : '', nvOccGo2: () => { const x = s.nvOcc; set({ nvOcc: null }); this.va(x.href2); }, nvOccX: () => set({ nvOcc: null }),
      ecOn: P.length > 0 && o.bandeau !== false, ecs: P.map((p) => ({ nom: p.nom, trou: p.trou, lbl: p.lbl, k: p.k, go: () => this.va(p.href) })) }, this.version()); },
  // mise et solde avant / après, toujours visibles près du bouton pour jouer
  mise(w) { const f = (n) => w0(n) + ' pts'; const w0 = (n) => GreencutEngineBase.prototype.fmt.call({}, n); const bas = w.pts < 10000;
    return { soldAv: f(w.pts), soldAp: f(bas ? w.pts : w.pts - 10000), soldConv: bas, soldConvTxt: w.fees >= 100 ? 'Il vous reste moins de 10 000 pts : à la table, 100 fees deviennent 10 000 pts, avec votre accord, puis la mise est prise.' : 'Il vous reste moins de 10 000 pts et moins de 100 fees : la mise est impossible. Gagnez des fees avec votre carte LeClub Golf.' }; },
  // blocs repliables d'une page : pl_x (ouvert), plA_x (aria), plC_x (flèche), plT_x (toucher)
  plis(c, L) { const s = c.state || {}; const v = {}; L.forEach((k) => { const on = !!s['pl_' + k]; v['pl_' + k] = on; v['plA_' + k] = on ? 'true' : 'false'; v['plC_' + k] = on ? '▴' : '▾'; v['plT_' + k] = () => c.setState({ ['pl_' + k]: !(c.state || {})['pl_' + k] }); }); return v; },
  // bloc « TEST · testeurs uniquement », replié en bas de chaque page
  test(c) { const on = c.testOuvert(); return { testOuvert: on, testLbl2: on ? 'Fermer ▴' : 'Ouvrir ▾', testAria: on ? 'true' : 'false', testTap: () => c.setState({ testOpen: !c.testOuvert() }) }; },
  // téléphone : quand le clavier est ouvert, le menu du bas s'efface puis revient (modèle Somabay S16)
  clavier() { if (typeof window === 'undefined' || !window.document || !window.addEventListener || window.__gcClav) { return; } window.__gcClav = true; const vv = window.visualViewport; let haut = vv ? vv.height : 0; let att = 0;
    const champ = () => { const a = document.activeElement; return !!(a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && !/^(range|checkbox|radio|button)$/.test(a.type)); };
    const maj = () => { clearTimeout(att); att = setTimeout(() => { const h = vv ? vv.height : window.innerHeight; if (!champ()) { haut = Math.max(h, window.innerHeight); } const tactile = window.matchMedia && matchMedia('(pointer: coarse)').matches; document.documentElement.classList.toggle('gc-clav', champ() && (tactile || h < haut - 120)); }, 60); };
    document.addEventListener('focusin', maj); document.addEventListener('focusout', maj); if (vv) { vv.addEventListener('resize', maj); } }
};
function playStatus() {
  const { cl, ss } = NAV.lire();
  const mk = (on, round) => ({ on, txt: on ? 'En cours' : 'Commencer une partie' + (round ? ' · tour ' + round : ''), cls: 'gc-state' + (on ? ' on' : '') });
  const T = TOUR.load(); const tr = T.phase <= 4 && TOUR.canPlay(T).ok ? T.phase : 0;
  const S = LEAGUE.load(); const lgOf = (tid) => { const ft = LEAGUE.findTour(tid); return ft && LEAGUE.canPlay(S, tid).ok ? LEAGUE.phaseOf(S, ft.t) : 0; };
  let lr = 0; LEAGUE_CFG.forEach((l) => l.tours.forEach((t) => { if (!lr) { lr = lgOf(t.id); } }));
  return { classic: mk(!!(cl && !cl.tour), 0), tour: mk(!!(ss && ss.tour && !ss.lg), tr), league: mk(!!(ss && ss.lg), lr),
    leagueTour: (tid) => mk(!!(ss && ss.lg === tid), lgOf(tid)) };
}
function settleAbandoned() {
  if (typeof localStorage === 'undefined') { return ''; }
  try {
    if (typeof sessionStorage !== 'undefined' && sessionStorage.getItem(GAME_KEY)) { return ''; }
    const a = JSON.parse(localStorage.getItem(ABD_KEY) || 'null'); localStorage.removeItem(ABD_KEY); if (!a) { return ''; }
    const chips = Math.max(0, Math.round(a.chips || 0)); const w = WALLET.get(); w.pts += chips; WALLET.set(w);
    if (a.lg) { const S = LEAGUE.load(); LEAGUE.dropCard(S, a.lg); } else { const T = TOUR.load(); TOUR.dropCard(T); }
    return 'Carte de tournoi abandonnée (page fermée en cours de partie) : elle ne compte pas et la mise de 10 000 pts est perdue ; vos ' + chips.toLocaleString('fr-FR').replace(/\u202f|\u00a0/g, ' ') + ' pts de jetons sont recrédités.';
  } catch (x) { return ''; }
}
window.GreencutEngine = {
  version: '1.2.0',
  initials: initialsOf,
  settleAbandoned,
  playStatus,
  nav: NAV,
  tour: TOUR,
  league: LEAGUE,
  wallet: WALLET,
  hist: HIST,
  texteCourt,
  // V94 : golf et balle envoyés avec ma place à une table à plusieurs
  maCarte() { const p = profileGet(); return { golf: GOLF_NAMES[p.golf] || '', ball: '' }; },
  // V94 : message du Mode de jeu après un départ sans jetons (montré une fois)
  departMsg() { try { const d = JSON.parse(sessionStorage.getItem('greencut.parti') || 'null'); sessionStorage.removeItem('greencut.parti'); return d && Date.now() - d.t < 600000 ? d : null; } catch (x) { return null; } },
  fav: FAV,
  pseudo: PSEUDO,
  inv: INV,
  tinv: TINV,
  playWhere,
  cards() { return GreencutEngineBase.prototype.cards.call({}); },
  cardHelp(r) { return GreencutEngineBase.prototype.cardHelp.call({}, r); },
  scoreLook(rel, par, o) { return GreencutEngineBase.prototype.scoreLook.call(GreencutEngineBase.prototype, rel, par, o); },
  courseCatalog() { return GreencutEngineBase.prototype.courseCatalog.call({}); },
  courseSearch(q) { return GreencutEngineBase.prototype.courseSearch.call({ courseCatalog: GreencutEngineBase.prototype.courseCatalog }, q); },
  courseInfo(id) { const c = COURSE_DATA[id]; if (!c) { return null; } return { id: c.id, name: c.name, place: c.place, country: c.country, tee: c.tee, source: c.source || '', tip: c.tip, unit: 'm', nine: !!c.nine, demoDist: !!c.demoDist, par: c.pars.reduce((a, b) => a + b, 0), len: METRES(c).reduce((a, b) => a + b, 0), holes: c.pars.map((p, i) => ({ n: i + 1, par: p, yds: c.yards[i], m: METRES(c)[i], name: c.names[i], idx: c.idx[i] })) }; },
  fmt(n) { return GreencutEngineBase.prototype.fmt.call({}, n); },
  courseSaved() { try { const q = localStorage.getItem('greencut.course'); if (q && COURSE_DATA[q] && !COURSE_DATA[q].leagueOnly && !COURSE_DATA[q].tourOnly) { return q; } } catch (x) { } return SB.parcoursDefaut(); },
  courseSave(id) { if (!COURSE_DATA[id]) { return false; } try { localStorage.setItem('greencut.course', id); } catch (x) { } return true; },
  install(C) { Object.getOwnPropertyNames(GreencutEngineBase.prototype).forEach((n) => { if (n !== 'constructor') { C.prototype[n] = GreencutEngineBase.prototype[n]; } }); return C; }
};
})();
