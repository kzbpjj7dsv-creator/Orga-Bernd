import { h, render, useState, useEffect, useMemo, useRef, htm } from '../vendor/ui.js';
import { createClient } from '../vendor/supabase.js';
import { SUPABASE_URL, SUPABASE_KEY, VAPID_PUBLIC } from '../config.js?v=25';
import { APP_VERSION, MODULE_SEED, SHIFT_SEED, PRAESENZ_SEED, TEIL_SEED, SCHRITTE, FORMAT_CHECK, PRUEFUNGSFORM, TODO_LISTEN, EVENT_TYPEN, BERND } from './data.js?v=25';
import { berndSVG } from './bernd.js?v=25';
import { makeMehr } from './mehr.js?v=25';
import { makeMehr2 } from './mehr2.js?v=25';
import { planeWoche } from './planer.js?v=25';
import { makeKontakte } from './kontakte.js?v=25';

const html = htm.bind(h);
const sb = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: true, autoRefreshToken: true } });

// ---------------- Hilfsfunktionen ----------------
const hasNotif = () => typeof Notification !== 'undefined';
const pad = n => String(n).padStart(2, '0');
const WT = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const MON = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const dayStart = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const sameDay = (a, b) => dayStart(a).getTime() === dayStart(b).getTime();
const isoDate = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const hm = d => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const fmtDate = d => d ? `${WT[new Date(d).getDay()]}, ${new Date(d).getDate()}. ${MON[new Date(d).getMonth()].slice(0, 3)}.` : '–';
const daysUntil = d => Math.ceil((dayStart(d) - dayStart(new Date())) / 864e5);
const mondayOf = d => { const x = dayStart(d); const wd = (x.getDay() + 6) % 7; return addDays(x, -wd); };
const fixJahr = d => (d || '').replace(/^00(\d\d)-/, '20$1-'); // „16.12.26“ → 2026 statt Jahr 26
const combine = (dateStr, timeStr) => new Date(`${fixJahr(dateStr)}T${timeStr}`);
const trunc2 = x => Math.floor(x * 100 + 1e-9) / 100;
const fmtNote = x => x == null ? '–' : x.toFixed(x * 10 % 1 === 0 ? 1 : 2).replace('.', ',');
const hashDay = () => { const d = new Date(); return d.getFullYear() * 400 + d.getMonth() * 31 + d.getDate(); };
const progress = t => {
  const s = t.schritte || []; if (!s.length) return 0;
  return Math.round(s.filter(x => x.erledigt).length / s.length * 100);
};

function useHash() {
  const [hash, setHash] = useState(location.hash || '#/home');
  useEffect(() => { const f = () => setHash(location.hash || '#/home'); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  return hash;
}
const go = p => { location.hash = p; window.scrollTo(0, 0); };

async function pushAktivieren() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !hasNotif())
    return toast('Auf dem iPhone geht das nur in der App vom Home-Bildschirm (iOS 16.4 oder neuer).');
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') return toast('Nicht erlaubt – in den iPhone-Einstellungen unter Mitteilungen änderbar.');
  const reg = await navigator.serviceWorker.ready;
  const key = Uint8Array.from(atob(VAPID_PUBLIC.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - VAPID_PUBLIC.length % 4) % 4)), c => c.charCodeAt(0));
  let sub = await reg.pushManager.getSubscription();
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  const j = sub.toJSON();
  const r = await sb.from('push_subscriptions').upsert({ endpoint: j.endpoint, keys: j.keys, geraet: /iPhone|iPad/.test(navigator.userAgent) ? 'iPhone/iPad' : /Windows/.test(navigator.userAgent) ? 'Windows' : 'Browser' }, { onConflict: 'endpoint' });
  if (r.error) return toast('Fehler: ' + r.error.message);
  toast('Bernd darf dir jetzt schreiben. 🐧');
  try { reg.showNotification('Bernd', { body: 'Test: Benachrichtigungen funktionieren!', icon: 'icons/icon-192.png' }); } catch (e) { }
}

async function testAlarm() {
  const { data } = await sb.auth.getSession();
  const r = await fetch(SUPABASE_URL + '/functions/v1/bernd-push', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + data.session?.access_token, apikey: SUPABASE_KEY }, body: JSON.stringify({ test: true }) }).then(x => x.json()).catch(() => null);
  toast(!r ? 'Testalarm fehlgeschlagen.' : r.sent ? `Testalarm an ${r.sent} Gerät(e) geschickt.` : 'Kein Gerät registriert – erst „Aktivieren“ tippen.');
}

let toastTimer;
function toast(msg) {
  let el = document.querySelector('.toast');
  if (!el) { el = document.createElement('div'); el.className = 'toast'; document.body.appendChild(el); }
  el.textContent = msg; el.style.display = 'block';
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.style.display = 'none', 2600);
}

// Wiederholungen (vereinfachte RRULE: FREQ=DAILY|WEEKLY|MONTHLY|YEARLY;INTERVAL=n;UNTIL=YYYY-MM-DD)
function expand(events, from, to) {
  const out = [];
  for (const e of events) {
    const s = new Date(e.start_at), en = e.ende_at ? new Date(e.ende_at) : new Date(s.getTime() + 36e5);
    const dur = en - s;
    if (!e.wiederholung) { if (en >= from && s < to) out.push({ ...e, _s: s, _e: en }); continue; }
    const p = Object.fromEntries(e.wiederholung.split(';').map(x => x.split('=')));
    const iv = +(p.INTERVAL || 1); const until = p.UNTIL ? new Date(p.UNTIL + 'T23:59') : null;
    let cur = new Date(s), i = 0;
    while (cur < to && i < 2000) {
      if (until && cur > until) break;
      const ce = new Date(cur.getTime() + dur);
      if (ce >= from) out.push({ ...e, _s: new Date(cur), _e: ce, _rep: true });
      i++;
      if (p.FREQ === 'DAILY') cur.setDate(cur.getDate() + iv);
      else if (p.FREQ === 'WEEKLY') cur.setDate(cur.getDate() + 7 * iv);
      else if (p.FREQ === 'MONTHLY') cur.setMonth(cur.getMonth() + iv);
      else if (p.FREQ === 'YEARLY') cur.setFullYear(cur.getFullYear() + iv);
      else break;
    }
  }
  return out.sort((a, b) => a._s - b._s);
}

// Nachtmodus
function applyNight(settings) {
  const hr = new Date().getHours();
  const mode = settings?.nachtmodus || 'sonnenuntergang';
  const night = mode === 'immer' ? true : mode === 'nie' ? false : (hr >= 19 || hr < 7);
  document.documentElement.classList.toggle('nacht', night);
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', night ? '#6E1A28' : '#F6C1CB');
}

// ---------------- Icons ----------------
const IC = {
  home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  kal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  stud: '<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c3 2 9 2 12 0v-5"/>',
  auf: '<path d="M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2"/>',
  mehr: '<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>',
  bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z"/>',
  euro: '<path d="M18 7a7 7 0 1 0 0 10"/><path d="M4 10h9M4 14h9"/>',
  wallet: '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18M16 15h2"/>',
  doc: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',
  person: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>',
  book: '<path d="M4 4h7a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H4z"/><path d="M20 4h-4a2 2 0 0 0-2 2v12h6z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/>',
  gift: '<rect x="3" y="8" width="18" height="13" rx="1"/><path d="M3 12h18M12 8v13M12 8s-2-5-5-4 0 4 5 4zM12 8s2-5 5-4 0 4-5 4z"/>',
  shirt: '<path d="M8 4h8l3 4-3 2v10H8V10L5 8z"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/>',
  cart: '<path d="M3 4h2l2.4 11h11l2-8H6.2"/><circle cx="9" cy="19" r="1.5"/><circle cx="17" cy="19" r="1.5"/>',
  bag: '<rect x="4" y="7" width="16" height="13" rx="2"/><path d="M9 7V5a3 3 0 0 1 6 0v2"/>',
  award: '<circle cx="12" cy="9" r="5"/><path d="M8.5 13 7 21l5-3 5 3-1.5-8"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.7-3.5 3.3-5.5 6.5-5.5s5.8 2 6.5 5.5"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18.5 14.5c1.6.8 2.7 2.8 3 5.5"/>',
  cross: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M12 7v10M7 12h10"/>',
  cards: '<rect x="3" y="6" width="14" height="14" rx="2"/><path d="M7 3h12a2 2 0 0 1 2 2v12"/>',
  pin: '<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  back: '<path d="M15 5l-7 7 7 7"/>', plus: '<path d="M12 5v14M5 12h14"/>', play: '<path d="M7 4l13 8-13 8z"/>',
  pause: '<path d="M9 5v14M15 5v14"/>', minus: '<path d="M5 12h14"/>', stop: '<rect x="6" y="6" width="12" height="12" rx="2"/>',
};
const Icon = ({ n, size = 20, color = 'currentColor', fill = 'none' }) =>
  html`<svg width=${size} height=${size} viewBox="0 0 24 24" fill=${fill} stroke=${color} stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" dangerouslySetInnerHTML=${{ __html: IC[n] }}></svg>`;
const Bernd = ({ mood, size = 96, outfit }) => html`<span style="display:flex" dangerouslySetInnerHTML=${{ __html: berndSVG(mood, size, outfit) }}></span>`;
const Back = ({ to, label }) => html`<button class=${"back" + (to === "#/mehr" ? " to-mehr" : "")} onClick=${() => to ? go(to) : history.back()}><${Icon} n="back" size=${18} />${label}</button>`;
const CTX = { html, useState, useEffect, useMemo, useRef, sb, Icon, Bernd, Back, toast, go, fmtDate, isoDate, addDays, dayStart, daysUntil, pad };
const M = makeMehr(CTX);
const M2 = makeMehr2(CTX, M);
const K = makeKontakte(CTX, M);

// Bernd plant: zukünftige Bernd-Arbeitsphasen löschen und neu verteilen
async function replan(st, setSt, quiet) {
  const now = new Date().toISOString();
  const alt = st.events.filter(e => e.von_bernd && e.start_at > now);
  if (alt.length) await sb.from('events').delete().in('id', alt.map(e => e.id));
  const rest = st.events.filter(e => !(e.von_bernd && e.start_at > now));
  const neu = planeWoche({ ...st, events: rest }, expand);
  let ins = [];
  if (neu.length) { const r = await sb.from('events').insert(neu).select(); if (r.error) { toast('Planen fehlgeschlagen: ' + r.error.message); return; } ins = r.data; }
  setSt(s => ({ ...s, events: [...rest, ...ins] }));
  localStorage.setItem('bernd_plan', isoDate(new Date()));
  if (!quiet) toast(neu.length ? `Bernd hat ${neu.length} Arbeitsphasen eingeplant.` : 'Keine offenen Abgaben mit Termin – nichts zu planen.');
}

// ---------------- Daten-Store ----------------
function useStore(user) {
  const [st, setSt] = useState({ loading: true });
  const load = async () => {
    const q = t => sb.from(t).select('*');
    const [p, m, t, td, e, s, ws] = await Promise.all([
      sb.from('profiles').select('*').eq('id', user.id).maybeSingle(), q('modules').order('semester').order('code'),
      q('tasks').order('abgabe', { nullsFirst: false }), q('todos').order('created_at'), q('events'),
      q('shift_templates').order('kuerzel'), sb.from('work_sessions').select('*').gte('start_at', addDays(new Date(), -60).toISOString()),
    ]);
    const err = [p, m, t, td, e, s, ws].find(r => r.error);
    if (err) { setSt({ loading: false, error: err.error.message }); return; }
    let profile = p.data;
    if (!profile) { const r = await sb.from('profiles').insert({ id: user.id }).select().single(); profile = r.data; }
    let modules = m.data, shifts = s.data;
    if (!modules.length) {
      const rows = MODULE_SEED.map(x => ({ zulassungsrelevant: false, pauschal_angerechnet: false, ...x, anwesenheit_erledigt: x.semester === 1 }));
      const r = await sb.from('modules').insert(rows).select(); modules = r.data || [];
    }
    if (!shifts.length) { const r = await sb.from('shift_templates').insert(SHIFT_SEED).select(); shifts = r.data || []; }
    let teil = (await sb.from('teilmodule').select('*').order('sort')).data || [];
    if (!teil.length && modules.length) {
      const rows = modules.flatMap(m => (TEIL_SEED[m.code] || []).map((t, i) => ({ module_id: m.id, nr: t.nr, name: t.name, lp: t.lp, sort: i, pruefungsform: t.pruefungsform || null })));
      if (rows.length) { const r = await sb.from('teilmodule').insert(rows).select(); teil = r.data || []; }
    }
    let events = e.data;
    if (!events.some(x => x.quelle === 'kontaktstudium')) {
      const rows = PRAESENZ_SEED.map(([von, bis, titel]) => ({ typ: 'uni', titel, ganztags: true, quelle: 'kontaktstudium',
        start_at: new Date(von + 'T00:00').toISOString(), ende_at: addDays(new Date(bis + 'T00:00'), 1).toISOString() }));
      const r = await sb.from('events').insert(rows).select(); events = [...events, ...(r.data || [])];
    }
    // Alarm angetippt? Dann quittieren, damit Bernd nicht weiter nachhakt
    const ok = new URLSearchParams(location.search).get('ok');
    if (ok) { if (ok.startsWith('alarm:')) await sb.from('alarm_quittungen').upsert({ key: ok }, { onConflict: 'user_id,key' }); history.replaceState(null, '', location.pathname + location.hash); toast('Alarm bestätigt. Bernd gibt Ruhe. 🐧'); }
    const fresh = { loading: false, profile, modules, teil, tasks: t.data, todos: td.data, events, shifts, sessions: ws.data };
    setSt(fresh);
    if (localStorage.getItem('bernd_plan') !== isoDate(new Date())) replan(fresh, setSt, true);
    applyNight(profile?.settings);
  };
  useEffect(() => { load(); }, [user.id]);
  const api = {
    reload: load,
    replan: quiet => setSt(s => { replan(s, setSt, quiet); return s; }),
    async upsert(table, row, key) {
      const r = row.id ? await sb.from(table).update(row).eq('id', row.id).select().single() : await sb.from(table).insert(row).select().single();
      if (r.error) { toast('Fehler: ' + r.error.message); return null; }
      setSt(s => ({ ...s, [key]: row.id ? s[key].map(x => x.id === row.id ? r.data : x) : [...s[key], r.data] }));
      return r.data;
    },
    async insertMany(table, rows, key) {
      const r = await sb.from(table).insert(rows).select();
      if (r.error) { toast('Fehler: ' + r.error.message); return []; }
      setSt(s => ({ ...s, [key]: [...s[key], ...r.data] })); return r.data;
    },
    async remove(table, id, key) {
      const r = await sb.from(table).delete().eq('id', id);
      if (r.error) { toast('Fehler: ' + r.error.message); return; }
      setSt(s => ({ ...s, [key]: s[key].filter(x => x.id !== id) }));
    },
    async saveProfile(patch) {
      const r = await sb.from('profiles').update(patch).eq('id', user.id).select().single();
      if (r.error) { toast('Fehler: ' + r.error.message); return; }
      setSt(s => ({ ...s, profile: r.data })); applyNight(r.data.settings);
    },
  };
  return [st, api];
}

// ---------------- Bernds Stimmung ----------------
function berndMood(st) {
  const now = new Date(), set = st.profile?.settings || {};
  if (set.schonmodus) return 'schonmodus';
  const today = expand(st.events, dayStart(now), addDays(dayStart(now), 1));
  if (today.some(e => e.typ === 'urlaub')) return 'urlaub';
  if (today.some(e => e.typ === 'dienst' && e._s <= now && e._e > now)) return 'dienst';
  if (today.some(e => e.typ === 'ruhezeit' && e._s <= now && e._e > now)) return 'ruhe';
  const offen = st.tasks.filter(t => t.status === 'offen' && t.abgabe);
  if (offen.some(t => { const d = daysUntil(t.abgabe); const p = progress(t); return (d <= 3 && d >= 0 && p < 60) || (d <= 7 && d >= 0 && p < 30); })) return 'wuetend';
  const missed = today.filter(e => e.typ === 'arbeitsphase' && e._e < now).some(e =>
    !st.sessions.some(s => new Date(s.start_at) < e._e && (s.ende_at ? new Date(s.ende_at) : now) > e._s));
  if (missed) return 'enttaeuscht';
  return 'zufrieden';
}
function berndLine(mood, frech = 3) {
  const key = mood === 'schonmodus' ? 'schonmodus' : mood;
  const set = BERND[key]; const lvl = set.length === 1 ? set[0] : set[Math.min(Math.max(frech, 1), 4) - 1];
  return lvl[hashDay() % lvl.length];
}

// ---------------- Login ----------------
function Login() {
  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState(''); const [pw, setPw] = useState(''); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState('');
  const submit = async e => {
    e.preventDefault(); setBusy(true); setMsg('');
    const r = mode === 'login' ? await sb.auth.signInWithPassword({ email, password: pw })
      : await sb.auth.signUp({ email, password: pw, options: { emailRedirectTo: location.origin + location.pathname } });
    setBusy(false);
    if (r.error) setMsg(r.error.message === 'Invalid login credentials' ? 'E-Mail oder Passwort stimmt nicht.' : r.error.message);
    else if (mode === 'register' && !r.data.session) setMsg('Fast geschafft: Bitte bestätige den Link in der E-Mail, dann hier einloggen.');
  };
  return html`<div class="center">
    <${Bernd} mood="zufrieden" size=${140} />
    <h1 style="margin:0;font-size:28px;font-weight:900">Hallo, ich bin Bernd.</h1>
    <p class="small" style="margin:0">Melde dich an, dann geht’s los.</p>
    <form onSubmit=${submit} style="width:100%;max-width:360px;display:flex;flex-direction:column;gap:10px">
      <label class="sr" for="em">E-Mail</label><input id="em" class="input" type="email" placeholder="E-Mail" autocomplete="email" value=${email} onInput=${e => setEmail(e.target.value)} required />
      <label class="sr" for="pw">Passwort</label><input id="pw" class="input" type="password" placeholder="Passwort (mind. 8 Zeichen)" minlength="8" autocomplete=${mode === 'login' ? 'current-password' : 'new-password'} value=${pw} onInput=${e => setPw(e.target.value)} required />
      <button class="btn" disabled=${busy}>${busy ? '…' : mode === 'login' ? 'Anmelden' : 'Konto anlegen'}</button>
      ${msg && html`<div class="card small" style="text-align:left">${msg}</div>`}
      <span class="tiny">Private App – neue Registrierungen sind geschlossen.</span>
    </form>
  </div>`;
}

// ---------------- Navigation ----------------
const MEHR_LINKS = [['kontakte', 'Kontakte & Karte', 'pin', ['adressbuch', 'kontakt'], 'Adressbuch mit Deutschlandkarte'], ['rueckblick', 'Wochenrückblick', 'chart', [], 'Bernds Bilanz der Woche'], ['einkauf', 'Einkaufsliste', 'cart', [], 'Lidl, Aldi, Rewe, Drogerie'],
  ['packliste', 'Dienst-Packliste', 'bag', [], 'Pro Diensttyp'], ['karteikarten', 'Karteikarten', 'cards', [], 'Lernen in Pausen'],
  ['praxisanleiter', 'Praxisanleiter', 'users', [], 'Azubis & Fortbildung'], ['ehkurse', 'Erste-Hilfe-Kurse', 'cross', ['ehkurs'], 'Kurse & Honorare'],
  ['zertifikate', 'Zertifikate', 'award', [], 'Mit Ablauf-Erinnerung'], ['brainstorming', 'Brainstorming', 'bulb', ['idee']], ['finanzen', 'Finanzen', 'euro', ['buchung']], ['stipendium', 'Stipendium', 'wallet', []], ['steuern', 'Steuern', 'doc', []],
  ['dozierende', 'Dozierende', 'person', ['dozent']], ['nachschlagen', 'Nachschlagen', 'book', ['dokument']], ['urlaube', 'Urlaube', 'sun', ['urlaub']], ['geschenke', 'Geschenkideen', 'gift', ['geschenk']],
  ['outfits', 'Bernd & Outfits', 'shirt', []], ['einstellungen', 'Einstellungen', 'gear', []]];
function Tabs({ route }) {
  const t = [['home', 'Home', 'home', '--t-home'], ['kalender', 'Kalender', 'kal', '--t-kal'], ['studium', 'Studium', 'stud', '--t-stud'], ['aufgaben', 'Aufgaben', 'auf', '--t-auf']];
  const sub = MEHR_LINKS.find(([r, , , alt]) => r === route || alt.includes(route));
  const active = { modul: 'studium', semester: 'studium', todos: 'aufgaben', timer: 'aufgaben', nullbock: 'aufgaben', eintrag: 'kalender' }[route] || (sub ? 'mehr' : route);
  const link = (r, l, ic, c, on, cls = '') => html`<a href=${'#/' + r} class=${(on ? 'on ' : '') + cls} style=${on ? `color:var(${c})` : ''}>
      <span style=${on ? `background:var(${c})` : ''}><${Icon} n=${ic} color=${on ? '#fff' : `var(${c})`} /></span>${l}</a>`;
  return html`<nav class="tabs" aria-label="Hauptnavigation"><div class="brand"><${Bernd} mood="zufrieden" size=${40} />Bernd</div><div class="in">
    ${t.map(([r, l, ic, c]) => link(r, l, ic, c, active === r))}
    ${link('mehr', 'Mehr', 'mehr', '--t-mehr', active === 'mehr', 'mob-only')}
    <div class="side-only side-sep">Mehr</div>
    ${MEHR_LINKS.map(([r, l, ic]) => link(r, l, ic, '--t-mehr', sub?.[0] === r, 'side-only'))}
  </div></nav>`;
}

// ---------------- Home ----------------
function Home({ st }) {
  const now = new Date(); const mood = berndMood(st); const set = st.profile?.settings || {};
  const gruss = now.getHours() < 11 ? 'Guten Morgen' : now.getHours() < 18 ? 'Hallo' : 'Guten Abend';
  const heute = expand(st.events, dayStart(now), addDays(dayStart(now), 1));
  const abgaben = st.tasks.filter(t => t.status === 'offen' && t.abgabe && daysUntil(t.abgabe) >= 0).slice(0, 3);
  const cpSem = st.modules.filter(m => m.semester === aktSemester(st)).reduce((a, m) => a + Number(m.cp || 0), 0);
  const cpDone = cpErreicht(st.modules);
  const minHeute = st.sessions.filter(s => sameDay(s.start_at, now)).reduce((a, s) => a + (s.arbeit_min || 0), 0);
  const name = st.profile?.vorname || 'Arlene';
  return html`
  <div class="hero">
    <div class="col"><span class="sub">${fmtDate(now)}</span><h1>${gruss}, ${name}</h1></div>
    <div class="row" style="align-items:flex-end"><${Bernd} mood=${mood} size=${96} outfit=${st.profile?.bernd_outfit} /><div class="bubble">${berndLine(mood, set.bernd_frechheit)}</div></div>
  </div>
  <div class="content"><div class="split"><div class="col">
    ${laufenderTimer() ? html`<a class="btn" href="#/timer"><${Icon} n="play" fill="currentColor" color="none" />Zur laufenden Arbeitsphase</a>` : html`<a class="btn" href=${'#/timer/start' + (heute.find(e => e.typ === 'arbeitsphase' && e.task_id && e._e > now)?.task_id ? '/' + heute.find(e => e.typ === 'arbeitsphase' && e.task_id && e._e > now).task_id : '')}><${Icon} n="play" fill="currentColor" color="none" />Arbeitsphase starten</a>`}
    <div class="row"><div class="stat"><span class="small b">Heute gearbeitet</span><b>${Math.floor(minHeute / 60)}:${pad(minHeute % 60)} Std.</b></div>
      <div class="stat"><span class="small b">Studium</span><b>${cpDone} / 180 CP</b></div></div>
    <div class="between"><span class="h2">Heute</span><a class="small b" href="#/kalender">Kalender</a></div>
    ${heute.length ? heute.map(e => html`<${EventRow} e=${e} />`) : html`<div class="card small">Nichts eingetragen. Freie Bahn für Arbeitsphasen.</div>`}
    </div><div class="col">
    <div class="between"><span class="h2">Nächste Abgaben</span><a class="small b" href="#/aufgaben">Alle</a></div>
    ${abgaben.length ? abgaben.map(t => html`<${TaskCard} t=${t} st=${st} />`) : html`<div class="card small">Keine offenen Abgaben mit Termin. Trag sie im Studium-Reiter beim Modul ein.</div>`}
    <span class="tiny">Semester ${aktSemester(st)}: ${cpSem} CP geplant</span>
  </div></div></div>`;
}
const aktSemester = st => st.profile?.settings?.semester || 1;
const cpErreicht = mods => mods.filter(m => m.bestanden || (m.note != null && m.note <= 4)).reduce((a, m) => a + Number(m.cp || 0), 0);

function EventRow({ e, onClick }) {
  const t = EVENT_TYPEN[e.typ] || EVENT_TYPEN.privat;
  return html`<div class="card row" style="padding:9px 12px;cursor:${onClick ? 'pointer' : 'default'}" onClick=${onClick}>
    <span style="width:6px;align-self:stretch;border-radius:3px;background:${t.farbe}"></span>
    <div class="col" style="flex:1;gap:1px"><span class="b" style="font-size:14px">${e.titel || t.label}</span><span class="tiny">${t.label}${e.ort ? ' · ' + e.ort : ''}${e._rep ? ' · wiederholt' : ''}</span></div>
    <span class="small b">${e.ganztags ? 'ganztags' : `${hm(e._s)}–${hm(e._e)}`}</span></div>`;
}

function TaskCard({ t, st }) {
  const m = st.modules.find(x => x.id === t.module_id); const d = t.abgabe ? daysUntil(t.abgabe) : null; const p = progress(t);
  const urgent = d != null && d <= 7;
  return html`<a class="card col" style="text-decoration:none;color:var(--text);${urgent ? 'border:2px solid #A3202E' : ''}" href=${t.teilmodul_id ? '#/teil/' + t.teilmodul_id : '#/modul/' + t.module_id}>
    <div class="between"><div class="col" style="gap:1px"><span class="b" style="font-size:15px">${t.titel}</span><span class="tiny">${m ? m.name + ' · ' + m.code : ''}</span></div>
      <span class=${'chip' + (urgent ? ' dark' : '')}>${d == null ? 'ohne Termin' : d === 0 ? 'heute' : d < 0 ? 'überfällig' : `in ${d} Tag${d === 1 ? '' : 'en'}`}</span></div>
    <div class="row"><div class="bar"><i style=${`width:${Math.max(p, 2)}%;background:var(--t-auf)`}></i></div><span class="tiny b">${p} %</span></div></a>`;
}

// ---------------- Studium ----------------
function gesamtnote(mods) {
  const g = mods.filter(m => m.benotet && m.gewicht > 0 && m.note != null);
  const sw = g.reduce((a, m) => a + Number(m.gewicht), 0);
  if (!sw) return null;
  return trunc2(g.reduce((a, m) => a + Math.floor(Number(m.note) * 10 + 1e-9) / 10 * Number(m.gewicht), 0) / sw);
}
function Studium({ st }) {
  const cp = cpErreicht(st.modules); const note = gesamtnote(st.modules); const akt = aktSemester(st);
  const sems = [1, 2, 3, 4, 5, 6].map(s => { const ms = st.modules.filter(m => m.semester === s); return { s, ms, cp: ms.reduce((a, m) => a + Number(m.cp), 0), done: cpErreicht(ms) }; });
  return html`<div class="hero"><h1>Studium</h1><span class="sub">B.Sc. Berufspädagogik & Management im RD · Pädagogik</span>
    <div class="row"><div class="stat"><span class="small b">Studium gesamt</span><b>${cp} / 180 CP</b><div class="bar" style="flex:none;height:6px"><i style=${`width:${Math.max(cp / 1.8, 2)}%`}></i></div></div>
      <div class="stat"><span class="small b">Notenschnitt</span><b>${note == null ? '–' : note.toFixed(2).replace('.', ',')}</b><span class="tiny">gewichtet nach BPO</span></div></div></div>
  <div class="content"><span class="h2">Deine Semester</span>
    ${sems.map(x => html`<a class="card between" style=${`text-decoration:none;color:var(--text);${x.s === akt ? 'border:2px solid var(--accent)' : ''}`} href=${'#/semester/' + x.s}>
      <div class="col" style="gap:1px"><span class="b">${x.s}. Semester</span><span class="tiny">${x.ms.length} Module</span></div>
      <div class="col" style="align-items:flex-end"><span class="b small">${x.done} / ${x.cp} CP</span><span class=${'chip' + (x.s === akt ? ' dark' : '')}>${x.s === akt ? 'läuft' : x.s < akt ? 'vorbei' : 'geplant'}</span></div></a>`)}
    <div class="card small">BMRD-02 und BMRD-03 musst du bestanden haben, um zu den Prüfungen im 5. und 6. Semester zugelassen zu werden (§ 12 BPO).</div>
  </div>`;
}
function Semester({ st, s }) {
  const ms = st.modules.filter(m => m.semester === +s);
  const karten = ms.flatMap(m => { const ts = (st.teil || []).filter(t => t.module_id === m.id).sort((a, b) => a.sort - b.sort); return ts.length ? ts.map(t => ({ m, t })) : [{ m }]; });
  return html`<div class="hero"><${Back} to="#/studium" label="Studium" /><h1>${s}. Semester</h1><span class="sub">${cpErreicht(ms)} / ${ms.reduce((a, m) => a + Number(m.cp), 0)} CP</span></div>
  <div class="content">${karten.map(({ m, t }) => {
    const ts = st.tasks.filter(x => t ? x.teilmodul_id === t.id : x.module_id === m.id);
    const fertig = m.bestanden || m.note != null;
    const p = ts.length ? Math.round(ts.reduce((a, x) => a + progress(x), 0) / ts.length) : (fertig ? 100 : 0);
    const pf = (t && t.pruefungsform) || m.pruefungsform; const d = (t || m).dozent || {};
    return html`<a class="card col" style="text-decoration:none;color:var(--text)" href=${t ? '#/teil/' + t.id : '#/modul/' + m.id}>
      <div class="row" style="align-items:flex-start">${t && html`<span dangerouslySetInnerHTML=${{ __html: M.avatar(d.figur, 46) }} style="display:flex;flex-shrink:0"></span>`}
        <div class="col" style="gap:2px;flex:1"><div class="between" style="align-items:flex-start"><span class="b" style="font-size:14px">${t ? t.nr + ' ' + t.name : m.name}</span><span class="b small" style="white-space:nowrap">${t ? String(t.lp).replace('.', ',') + ' LP' : m.cp + ' CP'}</span></div>
          ${t && d.name && html`<span class="tiny">${d.name}</span>`}</div></div>
      <div class="chips">${pf && html`<span class="chip">${PRUEFUNGSFORM[pf] || pf}</span>`}
        ${m.anwesenheit_erledigt && html`<span class="chip ok">Anwesenheit ✓</span>`}
        ${m.note != null && html`<span class="chip dark">Note ${fmtNote(Number(m.note))}</span>`}${m.bestanden && !m.benotet && html`<span class="chip ok">bestanden</span>`}
        ${ts.length > 0 && html`<span class="chip">${ts.length} Aufgabe${ts.length === 1 ? '' : 'n'}</span>`}</div>
      <div class="row"><div class="bar" style="height:6px"><i style=${`width:${Math.max(p, 2)}%`}></i></div><span class="tiny b">${p} %</span></div></a>`;
  })}</div>`;
}

function Teil({ st, api, id }) {
  const t = (st.teil || []).find(x => x.id === id);
  const [neu, setNeu] = useState(false);
  if (!t) return html`<div class="content"><${Back} to="#/studium" label="Studium" /><div class="card">Teilmodul nicht gefunden.</div></div>`;
  const m = st.modules.find(x => x.id === t.module_id) || {};
  const partner = (st.teil || []).filter(x => x.module_id === m.id && x.id !== t.id && !(x.pruefungsform || t.pruefungsform));
  const ts = st.tasks.filter(x => x.teilmodul_id === t.id);
  const modulweit = st.tasks.filter(x => x.module_id === m.id && !x.teilmodul_id);
  const pf = t.pruefungsform || m.pruefungsform; const doz = t.dozent || {};
  const saveT = patch => api.upsert('teilmodule', { id: t.id, ...patch }, 'teil');
  const saveM = patch => api.upsert('modules', { id: m.id, ...patch }, 'modules');
  return html`<div class="hero"><${Back} to=${'#/semester/' + m.semester} label=${m.semester + '. Semester'} />
    <div class="col" style="gap:2px"><span style="font-size:22px;font-weight:900;line-height:1.15">${t.nr} ${t.name}</span><span class="sub">${String(t.lp).replace('.', ',')} LP · ${PRUEFUNGSFORM[pf] || pf || '–'}</span></div>
    <div class="card row" style="background:#fff;color:#3D1418;align-items:center">
      <a href=${'#/dozent/' + t.id} aria-label="Figur stylen" style="display:flex;flex-direction:column;align-items:center;gap:2px;text-decoration:none;color:#8C1C2B"><span dangerouslySetInnerHTML=${{ __html: M.avatar(doz.figur, 72) }} style="display:flex"></span><span class="tiny b">stylen ›</span></a>
      <div class="col" style="gap:6px;flex:1">
        <input class="input" style="min-height:38px" placeholder="Name Dozent*in" value=${doz.name || ''} onChange=${e => saveT({ dozent: { ...doz, name: e.target.value } })} aria-label="Name Dozent*in" />
        <input class="input" style="min-height:38px;font-style:italic" placeholder="Dein Spruch für diese Person" value=${doz.spruch || ''} onChange=${e => saveT({ dozent: { ...doz, spruch: e.target.value } })} aria-label="Spruch" /></div></div></div>
  <div class="content">
    <div class="between"><span class="h2">Aufgaben</span><button class="btn small" onClick=${() => setNeu(!neu)}>${neu ? 'Abbrechen' : '+ Aufgabe'}</button></div>
    ${neu && html`<${TaskForm} m=${m} teil=${t} api=${api} done=${() => setNeu(false)} />`}
    ${ts.length ? ts.map(x => html`<${TaskDetail} t=${x} api=${api} />`) : !neu && html`<div class="card small">Noch keine Aufgabe. Leg die Abgabe an, dann plant Bernd mit.</div>`}
    ${modulweit.length > 0 && html`<span class="b small" style="margin-top:4px">Fürs ganze Modul ${m.code}</span>${modulweit.map(x => html`<${TaskDetail} t=${x} teile=${(st.teil || []).filter(y => y.module_id === m.id)} api=${api} />`)}`}
    <span class="h2">Modulprüfung</span>
    <div class="card" style="padding:2px 14px">
      <div class="tiny" style="padding:10px 0 4px">${m.code} · ${m.name} · ${m.cp} CP${partner.length ? ' – gilt gemeinsam mit ' + partner.map(x => x.nr).join(', ') : ''}</div>
      <label class="field">Anwesenheit erledigt<input type="checkbox" checked=${m.anwesenheit_erledigt} onChange=${e => saveM({ anwesenheit_erledigt: e.target.checked })} /></label>
      ${m.benotet ? html`<label class="field">Modulnote<input type="number" step="0.1" min="1" max="5" placeholder="z. B. 1,7" value=${m.note ?? ''} onChange=${e => saveM({ note: e.target.value === '' ? null : Number(e.target.value.replace(',', '.')) })} /></label>`
      : html`<label class="field">Bestanden<input type="checkbox" checked=${!!m.bestanden} onChange=${e => saveM({ bestanden: e.target.checked })} /></label>`}
      ${m.zulassungsrelevant && html`<div class="tiny" style="padding:8px 0">Pflicht für die Zulassung zu den Prüfungen im 5./6. Semester.</div>`}</div>
    <div class="card col"><span class="b small">Notizen</span><textarea class="input" placeholder="Links, Bewertungskriterien, Literatur …" value=${t.notizen || ''} onChange=${e => saveT({ notizen: e.target.value })}></textarea></div>
  </div>`;
}

function Modul({ st, api, id }) {
  const m = st.modules.find(x => x.id === id);
  const [neu, setNeu] = useState(false);
  if (!m) return html`<div class="content"><${Back} label="Zurück" /><div class="card">Modul nicht gefunden.</div></div>`;
  const ts = st.tasks.filter(t => t.module_id === m.id);
  const teile = (st.teil || []).filter(t => t.module_id === m.id).sort((a, b) => a.sort - b.sort);
  if (teile.length) { setTimeout(() => history.replaceState(null, '', '#/teil/' + teile[0].id) || dispatchEvent(new HashChangeEvent('hashchange')), 0); return null; }
  const save = patch => api.upsert('modules', { id: m.id, ...patch }, 'modules');
  const doz = m.dozent || {};
  return html`<div class="hero"><${Back} to=${'#/semester/' + m.semester} label=${m.semester + '. Semester'} />
    <div class="col" style="gap:2px"><span style="font-size:22px;font-weight:900;line-height:1.15">${m.name}</span><span class="sub">${m.code} · ${m.cp} CP · ${PRUEFUNGSFORM[m.pruefungsform] || m.pruefungsform || '–'}</span></div>
    ${!teile.length && html`<div class="card col" style="gap:6px;background:#fff;color:#3D1418">
      <input class="input" style="min-height:38px" placeholder="Name Dozent*in" value=${doz.name || ''} onChange=${e => save({ dozent: { ...doz, name: e.target.value } })} aria-label="Name Dozent*in" />
      <input class="input" style="min-height:38px;font-style:italic" placeholder="Dein Spruch für diese Person" value=${doz.spruch || ''} onChange=${e => save({ dozent: { ...doz, spruch: e.target.value } })} aria-label="Spruch" />
      <a class="row small b" style="color:#8C1C2B;text-decoration:none" href=${'#/dozent/' + m.id}><span dangerouslySetInnerHTML=${{ __html: M.avatar(doz.figur, 44) }} style="display:flex"></span>Figur im Kleiderschrank stylen ›</a></div>`}</div>
  <div class="content">
    <div class="card" style="padding:2px 14px">
      <label class="field">Anwesenheit erledigt<input type="checkbox" checked=${m.anwesenheit_erledigt} onChange=${e => save({ anwesenheit_erledigt: e.target.checked })} /></label>
      ${m.benotet ? html`<label class="field">Modulnote<input type="number" step="0.1" min="1" max="5" placeholder="z. B. 1,7" value=${m.note ?? ''} onChange=${e => save({ note: e.target.value === '' ? null : Number(e.target.value.replace(',', '.')) })} /></label>`
      : html`<label class="field">Bestanden<input type="checkbox" checked=${!!m.bestanden} onChange=${e => save({ bestanden: e.target.checked })} /></label>`}
      ${m.zulassungsrelevant && html`<div class="tiny" style="padding:8px 0">Pflicht für die Zulassung zu den Prüfungen im 5./6. Semester.</div>`}
    </div>
    ${teile.length > 0 && html`<span class="h2">Teilmodule</span>
      ${teile.map(t => { const d = t.dozent || {}; const n = ts.filter(x => x.teilmodul_id === t.id).length;
        return html`<div class="card col" style="gap:8px">
          <div class="between"><span class="b" style="font-size:14px;color:var(--text)">${t.nr} ${t.name}</span><span class="chip">${String(t.lp).replace('.', ',')} LP</span></div>
          <a class="row" style="text-decoration:none;color:var(--text)" href=${'#/dozent/' + t.id}><span dangerouslySetInnerHTML=${{ __html: M.avatar(d.figur, 48) }} style="display:flex;flex-shrink:0"></span>
            <span class="col" style="gap:1px;flex:1"><span class="b small">${d.name || 'Dozent*in eintragen'}</span>${d.spruch ? html`<span class="tiny" style="font-style:italic">„${d.spruch}“</span>` : html`<span class="tiny">Name, Spruch & Figur stylen ›</span>`}</span></a>
          ${n > 0 && html`<span class="tiny">${n} Aufgabe${n === 1 ? '' : 'n'} in diesem Teilmodul</span>`}</div>`; })}`}
    <div class="between"><span class="h2">Aufgaben</span><button class="btn small" onClick=${() => setNeu(!neu)}>${neu ? 'Abbrechen' : '+ Aufgabe'}</button></div>
    ${neu && html`<${TaskForm} m=${m} teile=${teile} api=${api} done=${() => setNeu(false)} />`}
    ${ts.length ? ts.map(t => html`<${TaskDetail} t=${t} teile=${teile} api=${api} />`) : !neu && html`<div class="card small">Noch keine Aufgabe. Leg die Abgabe an, dann plant Bernd mit.</div>`}
    <div class="card col"><span class="b small">Notizen</span><textarea class="input" placeholder="Links, Bewertungskriterien, Literatur …" value=${m.notizen || ''} onChange=${e => save({ notizen: e.target.value })}></textarea></div>
  </div>`;
}
function TaskForm({ m, teil, teile = [], api, done }) {
  const art0 = (teil && teil.pruefungsform) || m.pruefungsform || '';
  const [f, setF] = useState({ titel: PRUEFUNGSFORM[art0] || 'Aufgabe', art: art0, abgabe: '', zeit: '23:59', umfang_seiten: '', teilmodul_id: teil ? teil.id : '' });
  const [titelEigen, setTitelEigen] = useState(false);
  const setArt = art => setF(x => ({ ...x, art, titel: titelEigen ? x.titel : (PRUEFUNGSFORM[art] || 'Aufgabe') }));
  const submit = async e => {
    e.preventDefault();
    const schritte = (SCHRITTE[f.art] || SCHRITTE._).map(text => ({ text, erledigt: false }));
    const ab = f.abgabe ? combine(f.abgabe, f.zeit) : null;
    if (ab && (ab.getFullYear() < 2020 || ab.getFullYear() > 2099)) return toast('Bitte das Abgabedatum prüfen.');
    const r = await api.upsert('tasks', { module_id: m.id, titel: f.titel, art: f.art, abgabe: ab ? ab.toISOString() : null, umfang_seiten: f.umfang_seiten ? +f.umfang_seiten : null, schritte, status: 'offen', teilmodul_id: f.teilmodul_id || null }, 'tasks');
    if (r && ab) await api.upsert('events', { typ: 'abgabe', titel: `Abgabe: ${f.titel}${teil ? ' (' + teil.nr + ')' : ''}`, start_at: ab.toISOString(), ganztags: true, task_id: r.id }, 'events');
    if (r) { toast('Aufgabe angelegt'); api.replan(true); done(); }
  };
  return html`<form class="card" style="padding:2px 14px" onSubmit=${submit}>
    <label class="field">Art<select value=${f.art} onChange=${e => setArt(e.target.value)}>${Object.entries(PRUEFUNGSFORM).map(([k, v]) => html`<option value=${k}>${v}</option>`)}<option value="">Sonstiges</option></select></label>
    <label class="field">Titel<input value=${f.titel} onInput=${e => { setTitelEigen(true); setF({ ...f, titel: e.target.value }); }} required /></label>
    ${!teil && teile.length > 0 && html`<label class="field">Teilmodul<select value=${f.teilmodul_id} onChange=${e => setF({ ...f, teilmodul_id: e.target.value })}><option value="">ganzes Modul</option>${teile.map(t => html`<option value=${t.id}>${t.nr} ${t.name}</option>`)}</select></label>`}
    <label class="field">Abgabe am<input type="date" min="2024-01-01" max="2099-12-31" value=${f.abgabe} onInput=${e => setF({ ...f, abgabe: e.target.value })} /></label>
    <label class="field">Uhrzeit<input type="time" value=${f.zeit} onInput=${e => setF({ ...f, zeit: e.target.value })} /></label>
    <label class="field">Umfang (Seiten)<input type="number" min="0" value=${f.umfang_seiten} onInput=${e => setF({ ...f, umfang_seiten: e.target.value })} /></label>
    <div style="padding:10px 0"><button class="btn">Speichern</button></div></form>`;
}
function TaskDetail({ t, teile = [], api }) {
  const [open, setOpen] = useState(false); const p = progress(t); const d = t.abgabe ? daysUntil(t.abgabe) : null;
  const save = patch => api.upsert('tasks', { id: t.id, ...patch }, 'tasks');
  const toggle = i => save({ schritte: t.schritte.map((s, j) => j === i ? { ...s, erledigt: !s.erledigt } : s) });
  return html`<div class="card col" style="gap:8px">
    <button class="between" style="background:none;border:0;padding:0;text-align:left;cursor:pointer" onClick=${() => setOpen(!open)}>
      <div class="col" style="gap:1px"><span class="b" style="font-size:15px">${t.titel}</span><span class="tiny">${teile.find(x => x.id === t.teilmodul_id) ? teile.find(x => x.id === t.teilmodul_id).nr + ' · ' : ''}${t.art && PRUEFUNGSFORM[t.art] && PRUEFUNGSFORM[t.art] !== t.titel ? PRUEFUNGSFORM[t.art] + ' · ' : ''}${t.abgabe ? 'Abgabe ' + fmtDate(t.abgabe) + ' · ' + hm(new Date(t.abgabe)) : 'ohne Termin'}${t.umfang_seiten ? ' · ' + t.umfang_seiten + ' Seiten' : ''}</span></div>
      <span class=${'chip' + (d != null && d <= 7 && t.status === 'offen' ? ' dark' : '')}>${t.status === 'offen' ? (d == null ? 'offen' : d < 0 ? 'überfällig' : `in ${d} T.`) : t.status}</span></button>
    <div class="row"><div class="bar"><i style=${`width:${Math.max(p, 2)}%`}></i></div><span class="tiny b">${t.schritte?.filter(s => s.erledigt).length || 0} / ${t.schritte?.length || 0}</span></div>
    ${open && html`<div class="col" style="gap:0">
      ${(t.schritte || []).map((s, i) => html`<label class=${'check' + (s.erledigt ? ' done' : '')}><input type="checkbox" checked=${s.erledigt} onChange=${() => toggle(i)} /><span style="font-size:14px;font-weight:700">${s.text}</span></label>`)}
      ${t.schritte?.some(s => s.text.startsWith('Format-Check')) && html`<details style="margin:6px 0"><summary class="small b" style="cursor:pointer">Format-Check laut Leitfaden</summary><ul class="small" style="margin:6px 0;padding-left:18px">${FORMAT_CHECK.map(x => html`<li>${x}</li>`)}</ul></details>`}
      ${t.umfang_seiten && html`<label class="field">Seiten geschrieben<input type="number" min="0" max=${t.umfang_seiten} value=${t.seiten_geschrieben || 0} onChange=${e => save({ seiten_geschrieben: +e.target.value })} /></label>`}
      ${teile.length > 0 && html`<label class="field">Teilmodul<select value=${t.teilmodul_id || ''} onChange=${e => save({ teilmodul_id: e.target.value || null })}><option value="">ganzes Modul</option>${teile.map(x => html`<option value=${x.id}>${x.nr} ${x.name.length > 34 ? x.name.slice(0, 32) + '…' : x.name}</option>`)}</select></label>`}
      <label class="field">Art<select value=${t.art || ''} onChange=${e => { const art = e.target.value; const patch = { art }; if (!(t.schritte || []).some(x => x.erledigt)) patch.schritte = (SCHRITTE[art] || SCHRITTE._).map(text => ({ text, erledigt: false })); save(patch); }}>${Object.entries(PRUEFUNGSFORM).map(([k, v]) => html`<option value=${k}>${v}</option>`)}<option value="">Sonstiges</option></select></label>
      <label class="field">Titel<input value=${t.titel} onChange=${e => e.target.value && save({ titel: e.target.value })} /></label>
      <label class="field">Abgabe am<input type="date" min="2024-01-01" max="2099-12-31" value=${t.abgabe ? isoDate(new Date(t.abgabe)) : ''} onChange=${e => save({ abgabe: e.target.value ? combine(e.target.value, t.abgabe ? hm(new Date(t.abgabe)) : '23:59').toISOString() : null })} /></label>
      <label class="field">Status<select value=${t.status} onChange=${e => save({ status: e.target.value })}><option value="offen">offen</option><option value="abgegeben">abgegeben</option><option value="bewertet">bewertet</option></select></label>
      <label class="field">Note dieser Leistung<input type="number" step="0.1" min="1" max="5" value=${t.note ?? ''} onChange=${e => save({ note: e.target.value === '' ? null : +e.target.value })} /></label>
      <div class="row" style="padding-top:8px"><a class="btn small" style="flex:1" href=${'#/timer/start/' + t.id}>Arbeitsphase starten</a>
        <button class="btn small ghost" onClick=${() => confirm('Aufgabe wirklich löschen?') && api.remove('tasks', t.id, 'tasks')}>Löschen</button></div>
    </div>`}
  </div>`;
}

// ---------------- Kalender ----------------
function Kalender({ st, api, datum, ansicht }) {
  const start = datum && /^\d{4}-\d{2}-\d{2}$/.test(datum) ? new Date(datum + 'T12:00') : new Date();
  const [view, setViewS] = useState(ansicht === 'woche' ? 'Woche' : ansicht === 'monat' ? 'Monat' : (localStorage.getItem('kal_view') || 'Monat'));
  const [ref, setRef] = useState(start); const [selDay, setSelDay] = useState(start); const [selEv, setSelEv] = useState(null);
  const merke = (d, v = view) => history.replaceState(null, '', `#/kalender/${isoDate(d)}/${v === 'Woche' ? 'woche' : 'monat'}`);
  const setView = v => { setViewS(v); localStorage.setItem('kal_view', v); merke(selDay, v); };
  const tap = useRef({ t: 0, d: null });
  const waehle = (d, doppel = true) => {
    const now = Date.now();
    if (doppel && tap.current.d && sameDay(tap.current.d, d) && now - tap.current.t < 450) { tap.current = { t: 0, d: null }; go('#/eintrag/' + isoDate(d)); return; }
    tap.current = { t: now, d }; setSelDay(d); setSelEv(null); merke(d);
  };
  const H = window.innerWidth >= 768 ? 26 : 17;
  const mon = mondayOf(ref); const days = [...Array(7)].map((_, i) => addDays(mon, i));
  const evs = useMemo(() => expand(st.events, addDays(mon, -31), addDays(mon, 45)), [st.events, ref]);
  const del = async e => { if (e._rep ? confirm('Ganze Serie löschen?') : confirm('Eintrag löschen?')) { await api.remove('events', e.id, 'events'); setSelEv(null); } };
  const month = useMemo(() => { const first = new Date(ref.getFullYear(), ref.getMonth(), 1); const s0 = mondayOf(first); return [...Array(42)].map((_, i) => addDays(s0, i)); }, [ref]);
  const shift = n => { const r = view === 'Woche' ? addDays(ref, 7 * n) : new Date(ref.getFullYear(), ref.getMonth() + n, 1); setRef(r); };
  const name = e => e.titel || EVENT_TYPEN[e.typ]?.label || 'Termin';
  const amTag = d => { const ds = dayStart(d), de = addDays(ds, 1); return evs.filter(e => e._e > ds && e._s < de).sort((a, b) => (b.ganztags ? 1 : 0) - (a.ganztags ? 1 : 0) || a._s - b._s); };
  const neuLink = '#/eintrag/' + isoDate(selDay);
  const tageDiff = (a, b) => Math.round((dayStart(b) - dayStart(a)) / 864e5);
  // Termine als Balken: ein Balken von Start- bis Endtag. Endet ein Termin mit Uhrzeit am Folgetag bis 12 Uhr
  // (24er, Nachtdienst), zählt nur der Starttag. Gleiche Termine an aufeinanderfolgenden Tagen werden verbunden.
  const spannen = (von, bis, nurGanz) => {
    const items = [];
    for (const e of evs) {
      if (nurGanz ? !(e.ganztags || e.typ === 'abgabe') : e.typ === 'ruhezeit') continue;
      const a = dayStart(e._s); let z = dayStart(new Date(e._e.getTime() - 1));
      if (!e.ganztags && z > a && e._e - z <= 12 * 36e5) z = addDays(z, -1);
      if (z < a) z = a;
      if (z < dayStart(von) || a > dayStart(bis)) continue;
      items.push({ e, a, z, key: e.typ + '|' + name(e) });
    }
    items.sort((x, y) => x.a - y.a || y.z - x.z || x.e._s - y.e._s);
    const out = [];
    for (const it of items) {
      const verbinden = !['arbeitsphase', 'dienst'].includes(it.e.typ);
      const m = out.find(x => x.key === it.key && (verbinden ? it.a <= addDays(x.z, 1) : +x.a === +it.a && +x.z === +it.z));
      if (m) { if (it.z > m.z) m.z = it.z; } else out.push({ ...it });
    }
    return out;
  };
  const reihen = (w0, sp, maxL) => {
    const w6 = addDays(w0, 6), segs = [];
    for (const x of sp) { if (x.z < w0 || x.a > w6) continue; segs.push({ ...x, c0: Math.max(0, tageDiff(w0, x.a)), c1: Math.min(6, tageDiff(w0, x.z)), links: x.a < w0, rechts: x.z > w6 }); }
    segs.sort((x, y) => x.c0 - y.c0 || (y.c1 - y.c0) - (x.c1 - x.c0) || (y.e.ganztags ? 1 : 0) - (x.e.ganztags ? 1 : 0) || x.e._s - y.e._s);
    const belegt = [], mehr = Array(7).fill(0), gezeigt = [];
    for (const x of segs) {
      let l = 0; while (l < maxL && belegt[l] && belegt[l].slice(x.c0, x.c1 + 1).some(Boolean)) l++;
      if (l >= maxL) { for (let c = x.c0; c <= x.c1; c++) mehr[c]++; continue; }
      belegt[l] = belegt[l] || Array(7).fill(false); for (let c = x.c0; c <= x.c1; c++) belegt[l][c] = true; gezeigt.push({ ...x, l });
    }
    return { gezeigt, mehr };
  };
  const balken = (x, cls, versatz = 0) => html`<span class=${cls + (x.links ? ' l' : '') + (x.rechts ? ' r' : '')} title=${name(x.e)} style=${`grid-column:${x.c0 + 1 + versatz} / ${x.c1 + 2 + versatz};grid-row:${x.l + (cls === 'mb' ? 2 : 1)};background:${EVENT_TYPEN[x.e.typ]?.farbe};color:${EVENT_TYPEN[x.e.typ]?.text}`}>${!x.e.ganztags && x.c0 === x.c1 && window.innerWidth >= 768 ? hm(x.e._s) + ' ' : ''}${name(x.e)}</span>`;
  const desk = window.innerWidth >= 768;
  return html`<div class="hero"><div class="between"><h1>Kalender</h1><a href=${neuLink} aria-label="Eintrag hinzufügen" style="width:44px;height:44px;border-radius:22px;background:var(--t-stud);display:flex;align-items:center;justify-content:center"><${Icon} n="plus" color="#fff" /></a></div>
    <div class="seg">${['Monat', 'Woche'].map(v => html`<button class=${view === v ? 'on' : ''} onClick=${() => setView(v)}>${v}</button>`)}</div>
    <div class="between"><button class="back" onClick=${() => shift(-1)}>‹ zurück</button>
      <button class="back b small" onClick=${() => { const t = new Date(); setRef(t); waehle(t, false); }}>${view === 'Woche' ? `${days[0].getDate()}. – ${days[6].getDate()}. ${MON[days[6].getMonth()]} ${days[6].getFullYear()}` : `${MON[ref.getMonth()]} ${ref.getFullYear()}`}</button>
      <button class="back" onClick=${() => shift(1)}>weiter ›</button></div></div>
  <div class="content">
  ${view === 'Woche' ? (() => { const wl = desk ? 3 : 2; const { gezeigt, mehr } = reihen(days[0], spannen(days[0], days[6], true), wl); return html`
    <div class="wkgrid">${days.map((d, i) => html`<div style=${`grid-column:${i + 2}`} class=${'dh' + (sameDay(d, new Date()) ? ' today' : '') + (sameDay(d, selDay) && !sameDay(d, new Date()) ? ' picked' : '')} onClick=${() => waehle(d)}><small>${WT[d.getDay()]}</small><b>${d.getDate()}</b></div>`)}</div>
    <div class="wkgrid wkall" style=${`grid-template-rows:repeat(${wl},18px) 12px`}>${days.map((d, i) => html`<div class="wkcell" style=${`grid-column:${i + 2};grid-row:1 / -1`} onClick=${() => waehle(d)}>${mehr[i] ? html`<span class="mm">+${mehr[i]}</span>` : ''}</div>`)}${gezeigt.map(x => balken(x, 'wb', 1))}</div>
    <div class="week"><div class="hours">${[0, 6, 12, 18].map(x => html`<div style=${`height:${6 * H}px`}>${pad(x)}</div>`)}</div>
    ${days.map(d => {
      const list = amTag(d); const ds = dayStart(d);
      return html`<div class="day">
        <div class="lane" style=${`height:${24 * H}px`}>${list.filter(e => !e.ganztags && e.typ !== 'abgabe').map(e => {
          const s0 = Math.max(0, (e._s - ds) / 36e5), en = Math.min(24, (e._e - ds) / 36e5); const t = EVENT_TYPEN[e.typ] || EVENT_TYPEN.privat;
          return html`<div class="ev" title=${`${name(e)} ${hm(e._s)}–${hm(e._e)}`} onClick=${() => { waehle(d, false); setSelEv(e); }} style=${`top:${s0 * H}px;height:${Math.max((en - s0) * H - 2, 8)}px;background:${t.farbe};color:${t.text}`}>${e._s < ds ? '… ' : ''}${name(e)}</div>`;
        })}</div></div>`;
    })}</div>`; })() : (() => { const ml = desk ? 4 : 3; const sp = spannen(month[0], month[41], false); return html`<div class="card" style="padding:8px"><div class="month"><div class="mhead">${['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map(x => html`<span class="wd">${x}</span>`)}</div>
    ${[0, 1, 2, 3, 4, 5].map(w => { const w0 = month[w * 7]; const { gezeigt, mehr } = reihen(w0, sp, ml); const wt = month.slice(w * 7, w * 7 + 7);
      return html`<div class="mrow" style=${`grid-template-rows:${desk ? 26 : 22}px repeat(${ml},${desk ? 19 : 15}px) ${desk ? 16 : 13}px`}>
        ${wt.map((d, i) => html`<button class=${(sameDay(d, selDay) ? 'sel ' : '') + (sameDay(d, new Date()) ? 'heute' : '')} style=${`grid-column:${i + 1};grid-row:1 / -1;${d.getMonth() === ref.getMonth() ? '' : 'opacity:.4'}`} onClick=${() => waehle(d)}>
          <span class="dn">${d.getDate()}</span>${mehr[i] ? html`<span class="mm">+${mehr[i]}</span>` : ''}</button>`)}
        ${gezeigt.map(x => balken(x, 'mb'))}</div>`; })}
    </div></div>`; })()}
  <div class="between"><span class="h2">${fmtDate(selDay)}</span><a class="btn small" href=${neuLink}>+ Eintrag an diesem Tag</a></div>
  <span class="tiny">Tipp: Doppelt auf einen Tag tippen, um direkt einen Termin einzutragen.</span>
  ${(() => { const list = amTag(selDay); return list.length ? list.map(e => html`<${EventRow} e=${e} onClick=${() => setSelEv(e)} />`) : html`<div class="card small">Keine Einträge.</div>`; })()}
  ${selEv && html`<div class="card col"><span class="b">${name(selEv)}</span><span class="small">${selEv.ganztags ? `${fmtDate(selEv._s)}${!sameDay(selEv._s, addDays(selEv._e, -1)) ? ' – ' + fmtDate(addDays(selEv._e, -1)) : ''} · ganztags` : `${fmtDate(selEv._s)} ${hm(selEv._s)}–${hm(selEv._e)}`}${selEv.ort ? ' · ' + selEv.ort : ''}</span>
    ${selEv.typ === 'erste_hilfe' && html`<a class="btn small" href=${'#/ehkurs/' + selEv.id}>Kurs-Details & Honorar</a>`}${selEv.typ === 'geburtstag' && html`<a class="btn small" href=${'#/geschenk/' + selEv.id}>Geschenkideen</a>`}<button class="btn small ghost" onClick=${() => del(selEv)}>Löschen</button></div>`}
  ${view === 'Woche' ? html`<div class="legend">${['dienst', 'ruhezeit', 'arbeitsphase', 'uni', 'schule', 'online', 'erste_hilfe', 'dlrg', 'privat', 'geburtstag', 'abgabe', 'urlaub', 'sport'].map(k => html`<span><i style=${`background:${EVENT_TYPEN[k].farbe}`}></i>${EVENT_TYPEN[k].label}</span>`)}</div>` : ''}
  <button class="btn ghost small" onClick=${() => api.replan(false)}>Bernd neu planen lassen</button>
  </div>`;
}

function Eintrag({ st, api, datum }) {
  const tag = datum && /^\d{4}-\d{2}-\d{2}$/.test(datum) ? datum : isoDate(new Date());
  const zurueck = '#/kalender/' + tag;
  const [typ, setTyp] = useState('privat'); const [tpl, setTpl] = useState(null);
  const [f, setF] = useState({ titel: '', datum: tag, bis_datum: tag, von: '10:00', bis: '11:00', ganztags: false, ort: '', wdh: '', ruhe: true });
  const typen = ['privat', 'dienst', 'arbeitsphase', 'schule', 'uni', 'online', 'erste_hilfe', 'urlaub', 'sport', 'geburtstag', 'dlrg'];
  const set = (k, v) => setF(x => { const n = { ...x, [k]: v }; if (k === 'datum' && x.bis_datum < v) n.bis_datum = v; return n; });
  const pickTyp = t => { setTyp(t); if (t === 'schule') setF(x => ({ ...x, titel: x.titel || 'Schule Schleswig', von: '09:00', bis: '16:15', ort: x.ort || 'Schleswig' })); if (t === 'geburtstag') setF(x => ({ ...x, ganztags: true, wdh: 'FREQ=YEARLY', bis_datum: x.datum })); if (t === 'urlaub') setF(x => ({ ...x, ganztags: true })); };
  const mehrtaegig = typ !== 'dienst' && typ !== 'geburtstag';
  const tage = Math.round((new Date(f.bis_datum) - new Date(f.datum)) / 864e5) + 1;
  const submit = async e => {
    e.preventDefault();
    if (f.bis_datum < f.datum) return toast('Das Enddatum liegt vor dem Startdatum.');
    let titel = f.titel; const rows = [];
    if (typ === 'dienst') {
      if (!tpl) { toast('Bitte eine Dienstvorlage wählen'); return; }
      let s0 = combine(f.datum, tpl.start_zeit.slice(0, 5)), e0 = combine(f.datum, tpl.ende_zeit.slice(0, 5)); if (e0 <= s0) e0 = addDays(e0, 1); titel = titel || tpl.kuerzel;
      rows.push({ start: s0, end: e0 });
    } else if (f.ganztags) {
      rows.push({ start: combine(f.datum, '00:00'), end: addDays(combine(mehrtaegig ? f.bis_datum : f.datum, '00:00'), 1) });
    } else {
      if (tage > 62) return toast('Bitte höchstens zwei Monate am Stück eintragen.');
      for (let i = 0; i < (mehrtaegig ? tage : 1); i++) {
        const d = isoDate(addDays(new Date(f.datum + 'T12:00'), i));
        let s0 = combine(d, f.von), e0 = combine(d, f.bis); if (e0 <= s0) e0 = addDays(e0, 1); rows.push({ start: s0, end: e0 });
      }
    }
    let first = null;
    for (const r0 of rows) {
      const row = { typ, titel: titel || EVENT_TYPEN[typ].label, start_at: r0.start.toISOString(), ende_at: r0.end.toISOString(), ganztags: f.ganztags && typ !== 'dienst', ort: f.ort || null, wiederholung: f.wdh || null, shift_template_id: tpl?.id || null };
      const r = await api.upsert('events', row, 'events'); if (!r) return; first = first || r;
      if (typ === 'dienst' && tpl?.ruhezeit_danach && f.ruhe) {
        const [rh, rm] = (st.profile?.settings?.ruhezeit_bis || '13:00').split(':'); const rEnd = new Date(r0.end); rEnd.setHours(+rh, +rm, 0, 0);
        if (rEnd > r0.end) await api.upsert('events', { typ: 'ruhezeit', titel: 'Ruhezeit', start_at: r0.end.toISOString(), ende_at: rEnd.toISOString() }, 'events');
      }
    }
    if (first && typ === 'urlaub') {
      const v = await sb.from('vacations').insert({ reiseziel: f.ort || titel || 'Urlaub', start_datum: f.datum, ende_datum: f.bis_datum, event_id: first.id }).select().single();
      if (v.data) { await M.seedVacation(v.data); toast('Urlaub angelegt – die Planung wartet unter Mehr → Urlaube'); go('#/urlaub/' + v.data.id); return; }
    }
    if (first && typ === 'geburtstag') { toast('Geburtstag eingetragen – jetzt Geschenkideen sammeln!'); go('#/geschenk/' + first.id); return; }
    if (first) { toast(rows.length > 1 ? `${rows.length} Tage eingetragen` : 'Eingetragen'); api.replan(true); go(zurueck); }
  };
  return html`<div class="hero"><${Back} to=${zurueck} label="Kalender" /><h1>Neuer Eintrag</h1><span class="sub">${fmtDate(f.datum)}${f.bis_datum !== f.datum ? ' – ' + fmtDate(f.bis_datum) : ''}</span></div>
  <form class="content" onSubmit=${submit}>
    <div class="chips">${typen.map(t => html`<button type="button" class=${'pill' + (typ === t ? ' on' : '')} onClick=${() => pickTyp(t)}>${EVENT_TYPEN[t].label}</button>`)}</div>
    ${typ === 'dienst' && html`<span class="b small">Dienstvorlage</span><div class="tgrid">${st.shifts.map(s0 => html`<button type="button" class=${tpl?.id === s0.id ? 'on' : ''} onClick=${() => setTpl(s0)}><b>${s0.kuerzel}</b><small>${s0.start_zeit.slice(0, 5)}–${s0.ende_zeit.slice(0, 5)}</small></button>`)}</div>`}
    <div class="card" style="padding:2px 14px">
      ${typ !== 'dienst' && html`<label class="field">${typ === 'geburtstag' ? 'Wessen Geburtstag?' : 'Was?'}<input value=${f.titel} placeholder=${typ === 'geburtstag' ? 'z. B. Mama' : 'z. B. FoBi, Raclette-Essen'} onInput=${e => set('titel', e.target.value)} /></label>`}
      <label class="field">${mehrtaegig ? 'Von (Datum)' : 'Datum'}<input type="date" value=${f.datum} onInput=${e => set('datum', e.target.value)} required /></label>
      ${mehrtaegig && html`<label class="field">Bis (Datum)<input type="date" min=${f.datum} value=${f.bis_datum} onInput=${e => set('bis_datum', e.target.value)} /></label>`}
      ${typ !== 'dienst' && typ !== 'urlaub' && typ !== 'geburtstag' && html`<label class="field">Ganztägig<input type="checkbox" checked=${f.ganztags} onChange=${e => set('ganztags', e.target.checked)} /></label>`}
      ${typ !== 'dienst' && !f.ganztags && html`<label class="field">Uhrzeit von<input type="time" value=${f.von} onInput=${e => set('von', e.target.value)} /></label><label class="field">Uhrzeit bis<input type="time" value=${f.bis} onInput=${e => set('bis', e.target.value)} /></label>`}
      ${mehrtaegig && tage > 1 && !f.ganztags && html`<div class="tiny" style="padding:6px 0">Wird an ${tage} Tagen jeweils von ${f.von} bis ${f.bis} Uhr eingetragen.</div>`}
      ${['erste_hilfe', 'schule', 'uni', 'privat', 'dlrg', 'sport', 'urlaub', 'online'].includes(typ) && html`<label class="field">${typ === 'urlaub' ? 'Reiseziel' : 'Ort'}<input value=${f.ort} placeholder=${typ === 'online' ? 'Link' : ''} onInput=${e => set('ort', e.target.value)} /></label>`}
      ${typ === 'dienst' && tpl?.ruhezeit_danach && html`<label class="field"><span class="col" style="gap:0">Ruhezeit danach<span class="tiny">bis ${st.profile?.settings?.ruhezeit_bis || '13:00'} blocken, Bernd schweigt</span></span><input type="checkbox" checked=${f.ruhe} onChange=${e => set('ruhe', e.target.checked)} /></label>`}
      ${(tage === 1 || typ === 'dienst') && html`<label class="field">Wiederholen<select value=${f.wdh} onChange=${e => set('wdh', e.target.value)}>
        <option value="">nie</option><option value="FREQ=DAILY">täglich</option><option value="FREQ=WEEKLY">wöchentlich</option><option value="FREQ=WEEKLY;INTERVAL=2">alle 2 Wochen</option><option value="FREQ=MONTHLY">monatlich</option><option value="FREQ=YEARLY">jährlich</option></select></label>`}
    </div>
    <button class="btn">Eintragen</button>
  </form>`;
}

// ---------------- Aufgaben & To-dos ----------------
function Aufgaben({ st }) {
  const offen = st.tasks.filter(t => t.status === 'offen').sort((a, b) => (a.abgabe ? new Date(a.abgabe) : 9e15) - (b.abgabe ? new Date(b.abgabe) : 9e15));
  return html`<div class="hero"><h1>Aufgaben</h1><div class="seg"><a class="on" href="#/aufgaben">Abgaben</a><a href="#/todos">To-dos</a></div></div>
  <div class="content"><span class="h2">Nach Abgabetermin sortiert</span>
    ${offen.length ? offen.map(t => html`<${TaskCard} t=${t} st=${st} />`) : html`<div class="card small">Keine offenen Abgaben. Neue Aufgaben legst du im Studium-Reiter beim jeweiligen Modul an.</div>`}
    <a class="btn ghost" href="#/nullbock" style="border:2px solid var(--t-auf);color:var(--accent)">Null Bock heute? Bernd hat Alternativen</a></div>`;
}
function NullBock({ st }) {
  const t = st.tasks.filter(x => x.status === 'offen' && x.abgabe).sort((a, b) => new Date(a.abgabe) - new Date(b.abgabe))[0];
  const naechster = t?.schritte?.find(s => !s.erledigt)?.text;
  const anderes = st.tasks.find(x => x.status === 'offen' && x.id !== t?.id);
  const todo = st.todos.find(x => !x.erledigt && x.liste === 'studium');
  const alts = [
    ['Mini-Version', t ? `15 Minuten an „${naechster || t.titel}“ – nur Material sortieren` : '15 Minuten Unterlagen sortieren', 15],
    ['Anderer Einstieg', t ? `Gliederung oder Notizen statt Fließtext für „${t.titel}“` : 'Ideen sammeln statt schreiben', 45],
    ...(anderes ? [['Anderes Modul', `Weiter an „${anderes.titel}“`, 45]] : []),
    ...(todo ? [['Kleines To-do', todo.titel, 15]] : []),
    ['Kopf frei kriegen', '20 Minuten raus, danach eine Arbeitsphase', 45],
  ];
  return html`<div class="hero"><${Back} to="#/aufgaben" label="Aufgaben" />
    <div class="row" style="align-items:flex-end"><${Bernd} mood="enttaeuscht" size=${96} /><div class="bubble">${t ? `Keine Lust auf „${t.titel}“? Verständlich. Kürzer wird sie davon nicht. Nimm wenigstens was Kleines.` : 'Nichts Dringendes offen. Gönn dir was. Ausnahmsweise.'}</div></div></div>
  <div class="content"><span class="h2">Bernds Alternativen für heute</span>
    ${alts.map(([k, txt, min]) => html`<a class="card between" style="text-decoration:none;color:var(--text)" href=${'#/timer/start' + (t ? '/' + t.id : '')}><div class="col" style="gap:1px"><span class="tiny b" style="color:var(--accent)">${k}</span><span class="b" style="font-size:14px">${txt}</span></div><span class="chip">${min} Min.</span></a>`)}
    ${t && html`<a class="btn" href=${'#/timer/start/' + t.id}>Ach, dann doch „${t.titel}“</a>`}</div>`;
}
function Todos({ st, api }) {
  const [liste, setListe] = useState('studium'); const [txt, setTxt] = useState(''); const [due, setDue] = useState(''); const [wichtig, setWichtig] = useState(false);
  const items = st.todos.filter(t => t.liste === liste).sort((a, b) => a.erledigt - b.erledigt || (b.wichtig - a.wichtig));
  const add = async e => { e.preventDefault(); if (!txt.trim()) return; await api.upsert('todos', { liste, titel: txt.trim(), faellig: due || null, wichtig }, 'todos'); setTxt(''); setDue(''); setWichtig(false); };
  return html`<div class="hero"><h1>Aufgaben</h1><div class="seg"><a href="#/aufgaben">Abgaben</a><a class="on" href="#/todos">To-dos</a></div></div>
  <div class="content">
    <div class="chips">${TODO_LISTEN.map(([k, l]) => html`<button class=${'pill' + (liste === k ? ' on' : '')} style=${liste === k ? 'background:var(--t-auf);border-color:var(--t-auf)' : ''} onClick=${() => setListe(k)}>${l} <span class="tiny" style="color:inherit;opacity:.8">${st.todos.filter(t => t.liste === k && !t.erledigt).length}</span></button>`)}</div>
    <form class="card col" onSubmit=${add} style="gap:8px">
      <input class="input" placeholder="Neues To-do …" value=${txt} onInput=${e => setTxt(e.target.value)} aria-label="Neues To-do" />
      <div class="row"><input class="input" type="date" style="flex:1" value=${due} onInput=${e => setDue(e.target.value)} aria-label="Fällig am" />
        <label class="row small b" style="gap:6px"><input type="checkbox" checked=${wichtig} onChange=${e => setWichtig(e.target.checked)} style="width:20px;height:20px;accent-color:#A3202E" />wichtig</label>
        <button class="btn small">+</button></div></form>
    <div class="card" style="padding:4px 14px">${items.length ? items.map(t => html`<div class="between" style="min-height:44px;border-bottom:1px solid var(--line)">
      <label class=${'check' + (t.erledigt ? ' done' : '')} style="flex:1"><input type="checkbox" checked=${t.erledigt} onChange=${e => api.upsert('todos', { id: t.id, erledigt: e.target.checked }, 'todos')} />
        <span class="col" style="gap:0"><span class="b" style="font-size:14px">${t.titel}</span>${t.faellig && html`<span class="tiny">bis ${fmtDate(t.faellig)}</span>`}</span></label>
      ${t.wichtig && html`<span style="width:8px;height:8px;border-radius:4px;background:#A3202E" aria-label="wichtig"></span>`}
      <button class="back" aria-label="To-do löschen" onClick=${() => api.remove('todos', t.id, 'todos')} style="padding:0 4px">✕</button></div>`) : html`<div class="small" style="padding:10px 0">Liste ist leer.</div>`}</div>
  </div>`;
}

// ---------------- Arbeitsphase-Timer ----------------
// Die Zeit wird nie "gezählt", sondern immer aus Startzeitpunkt + Phasenlängen berechnet.
// So stimmt sie auch, wenn das iPhone gesperrt war oder die App geschlossen wurde.
// Phasenwechsel werden zusätzlich beim Server eingetragen und kommen als Push auf den Sperrbildschirm.
const TKEY = 'bernd_timer';
const uhr = ms => new Date(ms).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
const phasenName = i => i % 2 === 0 ? 'Arbeitsphase' : 'Pause';
// Läuft gerade eine Arbeitsphase, die noch "frisch" ist? (Rhythmus noch nicht komplett durch, nicht stundenlang pausiert)
// Nur ein alter, vergessener Timer wird beim Direktstart ersetzt – ein laufender bleibt erhalten.
function laufenderTimer() {
  try {
    const t = JSON.parse(localStorage.getItem(TKEY) || 'null'); if (!t?.phases) return null;
    const sum = a => a.reduce((x, y) => x + y, 0) * 6e4;
    const beginn = t.phaseStart - sum(t.phases.slice(0, t.idx)); // Pausen sind in phaseStart schon herausgerechnet
    if (t.pausedAt) return Date.now() - t.pausedAt < 2 * 36e5 ? t : null;
    return Date.now() - beginn < sum(t.phases) ? t : null;
  } catch (e) { return null; }
}
const zumTimer = () => { history.replaceState(null, '', '#/timer'); dispatchEvent(new HashChangeEvent('hashchange')); };
async function timerNotiz(title, body, laut = false) {
  try {
    if (!hasNotif() || Notification.permission !== 'granted' || !('serviceWorker' in navigator)) return;
    const reg = await navigator.serviceWorker.ready;
    await reg.showNotification(title, { body, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: 'bernd-timer', renotify: laut, silent: !laut, data: { url: './#/timer' } });
  } catch (e) { }
}
async function timerNotizWeg() {
  try { const reg = await navigator.serviceWorker.ready; (await reg.getNotifications({ tag: 'bernd-timer' })).forEach(n => n.close()); } catch (e) { }
}
// Kommende Phasenwechsel (ca. 8 Stunden) beim Server eintragen; bei Pause/Ende alles löschen.
async function timerPlanen(t) {
  try {
    await sb.from('timer_pushes').delete().not('id', 'is', null);
    if (!t || t.pausedAt) return;
    const rows = []; let idx = t.idx, ende = t.phaseStart;
    for (let k = 0; k < 16 && ende - t.phaseStart < 8 * 36e5; k++) {
      ende += t.phases[idx] * 6e4; const wasWork = idx % 2 === 0; idx = (idx + 1) % t.phases.length;
      const bis = uhr(ende + t.phases[idx] * 6e4);
      rows.push(wasWork
        ? { due_at: new Date(ende).toISOString(), title: '☕ Pause! – Bernd', body: `${t.phases[idx]} Min. Pause, bis ${bis} Uhr. Aufstehen, Wasser trinken.` }
        : { due_at: new Date(ende).toISOString(), title: '💪 Weiter geht’s – Bernd', body: `Arbeitsphase: ${t.phases[idx]} Min., bis ${bis} Uhr.` });
    }
    if (rows.length) await sb.from('timer_pushes').insert(rows);
  } catch (e) { }
}
// Mitteilung, die auf dem Sperrbildschirm zeigt, was gerade läuft und bis wann
function timerStatus(t) {
  if (!t) return timerNotizWeg();
  const len = t.phases[t.idx] * 6e4;
  if (t.pausedAt) return timerNotiz('⏸ Pausiert – Bernd', `${phasenName(t.idx)} angehalten, noch ${Math.ceil((len - (t.pausedAt - t.phaseStart)) / 6e4)} Min. übrig. Zum Fortsetzen antippen.`);
  return timerNotiz(`${t.idx % 2 === 0 ? '📚' : '☕'} ${phasenName(t.idx)} läuft – Bernd`, `Bis ${uhr(t.phaseStart + len)} Uhr (${t.phases[t.idx]} Min.) · Phase ${t.idx + 1} von ${t.phases.length}`);
}
function Timer({ st, api, taskId, neu }) {
  const rhythm = st.profile?.settings?.rhythmus || [45, 5, 45, 20, 45, 5];
  // Beim direkten Start ("Arbeitsphase starten") wird ein alter, noch laufender Timer nicht angezeigt, sondern gleich ersetzt.
  const [t, setT] = useState(() => neu ? null : JSON.parse(localStorage.getItem(TKEY) || 'null'));
  const gestartet = useRef(false);
  const [pick, setPick] = useState(taskId || '');
  const [pushOk, setPushOk] = useState(true);
  const [tk, tick] = useState(0);
  useEffect(() => {
    const i = setInterval(() => tick(x => x + 1), 1000);
    const vis = () => tick(x => x + 1); // beim Zurückkehren in die App sofort nachrechnen
    document.addEventListener('visibilitychange', vis);
    (async () => { try { const reg = await navigator.serviceWorker.ready; setPushOk(!!(await reg.pushManager.getSubscription())); } catch (e) { setPushOk(false); } })();
    return () => { clearInterval(i); document.removeEventListener('visibilitychange', vis); };
  }, []);
  const save = (v, plan = true) => {
    setT(v); v ? localStorage.setItem(TKEY, JSON.stringify(v)) : localStorage.removeItem(TKEY);
    if (plan) { timerPlanen(v); timerStatus(v); }
  };
  const offen = st.tasks.filter(x => x.status === 'offen');
  const start = async (id = pick) => {
    const task = st.tasks.find(x => x.id === id);
    try { if (hasNotif() && Notification.permission === 'default') await Notification.requestPermission(); } catch (e) { }
    const r = await api.upsert('work_sessions', { task_id: task?.id || null, module_id: task?.module_id || null, start_at: new Date().toISOString() }, 'sessions');
    save({ sid: r?.id, taskId: task?.id || null, phases: [...rhythm], idx: 0, phaseStart: Date.now(), pausedAt: null, workMin: 0 });
  };
  // Gearbeitete Minuten eines Timers (auch eines alten, der im Hintergrund weitergelaufen ist)
  const arbeitMin = x => {
    let n = { ...x };
    if (!n.pausedAt) while (Date.now() - n.phaseStart >= n.phases[n.idx] * 6e4) {
      if (n.idx % 2 === 0) n.workMin += n.phases[n.idx];
      n.phaseStart += n.phases[n.idx] * 6e4; n.idx = (n.idx + 1) % n.phases.length;
    }
    return n.workMin + (n.idx % 2 === 0 ? Math.floor(((n.pausedAt || Date.now()) - n.phaseStart) / 6e4) : 0);
  };
  const finish = async (abgebrochen = false) => {
    if (!t) return; const work = arbeitMin(t);
    save(null);
    if (t.sid) await api.upsert('work_sessions', { id: t.sid, ende_at: new Date().toISOString(), arbeit_min: work, abgebrochen }, 'sessions');
    toast(`${work} Minuten gearbeitet. Bernd ist ${work >= 45 ? 'stolz' : 'zufrieden'}.`);
  };
  // Direktstart: alten Timer still abschließen, dann frisch mit Phase 1 (z. B. 45 Min.) beginnen
  useEffect(() => {
    if (!neu || gestartet.current) return; gestartet.current = true;
    (async () => {
      const alt = JSON.parse(localStorage.getItem(TKEY) || 'null');
      if (laufenderTimer() && (!taskId || alt.taskId === taskId)) { setT(alt); zumTimer(); return; } // läuft schon → einfach anzeigen
      if (alt?.sid) { try { await api.upsert('work_sessions', { id: alt.sid, ende_at: new Date().toISOString(), arbeit_min: arbeitMin(alt), abgebrochen: false }, 'sessions'); } catch (e) { } }
      await start(taskId || '');
      zumTimer(); // auch der Router weiß jetzt "#/timer" – Neuladen oder Zurückkehren setzt nichts zurück
    })();
  }, [neu]);
  // Phasenwechsel nachholen – auch mehrere auf einmal, falls die App länger im Hintergrund war
  useEffect(() => {
    if (!t || t.pausedAt) return;
    let n = t, wechsel = 0;
    while (Date.now() - n.phaseStart >= n.phases[n.idx] * 6e4 && wechsel < 50) {
      const len = n.phases[n.idx] * 6e4; const wasWork = n.idx % 2 === 0;
      n = { ...n, workMin: n.workMin + (wasWork ? n.phases[n.idx] : 0), idx: (n.idx + 1) % n.phases.length, phaseStart: n.phaseStart + len }; wechsel++;
    }
    if (!wechsel) return;
    const msg = n.idx % 2 === 1 ? `Pause! ${n.phases[n.idx]} Minuten.` : 'Weiter geht’s: Arbeitsphase.';
    const live = Date.now() - n.phaseStart < 5000; // Wechsel passiert gerade jetzt (App ist offen)
    if (live) { try { navigator.vibrate?.([200, 100, 200]); } catch (e) { } }
    toast(msg); save(n, false);
    timerPlanen(n); // Server-Plan neu aufsetzen
    if (live) timerNotiz(n.idx % 2 === 1 ? '☕ Pause! – Bernd' : '💪 Weiter geht’s – Bernd', `${phasenName(n.idx)}: ${n.phases[n.idx]} Min., bis ${uhr(n.phaseStart + n.phases[n.idx] * 6e4)} Uhr.`, true);
    else timerStatus(n);
  }, [tk, t]);
  if (!t && neu) return html`<div class="center"><${Bernd} mood="zufrieden" size=${120} outfit=${st.profile?.bernd_outfit} /><b>Bernd stellt die Uhr auf ${rhythm[0]} Minuten …</b></div>`;
  if (!t) return html`<div class="hero"><${Back} label="Zurück" /><h1>Arbeitsphase</h1><span class="sub">Rhythmus: ${rhythm.join(' · ')} Min.</span></div>
    <div class="content"><div class="row" style="justify-content:center"><${Bernd} mood="zufrieden" size=${140} outfit=${st.profile?.bernd_outfit} /></div>
      <label class="card col"><span class="b small">Woran arbeitest du?</span><select class="input" value=${pick} onChange=${e => setPick(e.target.value)}><option value="">Ohne bestimmte Aufgabe</option>
        ${offen.map(x => html`<option value=${x.id}>${x.titel} · ${st.modules.find(m => m.id === x.module_id)?.code || ''}</option>`)}</select></label>
      <button class="btn" onClick=${() => start()}><${Icon} n="play" fill="currentColor" color="none" />Los geht’s</button>
      ${!pushOk && html`<a class="card small" href="#/einstellungen" style="color:var(--text)"><b>Push ist auf diesem Gerät noch aus.</b> Dann läuft die Zeit zwar weiter, aber Bernd kann dich bei gesperrtem Bildschirm nicht an Pausen erinnern. → Einstellungen → Benachrichtigungen aktivieren</a>`}
      <div class="card small">Die Arbeitsphase läuft weiter, auch wenn du die App schließt oder das iPhone sperrst. Auf dem Sperrbildschirm siehst du, bis wann die Phase geht, und bei jedem Wechsel meldet sich Bernd.</div></div>`;
  const len = t.phases[t.idx] * 6e4; const el = (t.pausedAt || Date.now()) - t.phaseStart; const rest = Math.max(0, len - el);
  const isWork = t.idx % 2 === 0; const C = 2 * Math.PI * 96; const task = st.tasks.find(x => x.id === t.taskId);
  const workDone = t.workMin + (isWork ? Math.floor(el / 6e4) : 0);
  const adj = d => { const ph = [...t.phases]; ph[t.idx] = Math.max(1, ph[t.idx] + d); save({ ...t, phases: ph }); };
  const pause = () => t.pausedAt ? save({ ...t, phaseStart: t.phaseStart + (Date.now() - t.pausedAt), pausedAt: null }) : save({ ...t, pausedAt: Date.now() });
  return html`<div class="hero"><${Back} to="#/home" label="Home" /><span style="font-size:20px;font-weight:900">${task ? task.titel : 'Freie Arbeitsphase'}</span>
    <div class="row"><span class="chip dark">${isWork ? 'Arbeitsphase' : 'Pause'}</span><span class="small b">Phase ${t.idx + 1} von ${t.phases.length}</span></div></div>
  <div class="content timer">
    <svg width="230" height="230" viewBox="0 0 220 220" role="img" aria-label=${`Noch ${Math.ceil(rest / 6e4)} Minuten`}>
      <circle cx="110" cy="110" r="96" fill="none" stroke="var(--soft)" stroke-width="14" />
      <circle cx="110" cy="110" r="96" fill="none" stroke=${isWork ? '#A3202E' : '#2E7D5B'} stroke-width="14" stroke-linecap="round" stroke-dasharray=${C} stroke-dashoffset=${C * (1 - el / len)} transform="rotate(-90 110 110)" />
      <text x="110" y="112" text-anchor="middle" font-size="46" font-weight="900" fill="var(--text)" font-family="Nunito">${pad(Math.floor(rest / 6e4))}:${pad(Math.floor(rest / 1000) % 60)}</text>
      <text x="110" y="142" text-anchor="middle" font-size="14" font-weight="800" fill="var(--muted)" font-family="Nunito">${t.pausedAt ? 'pausiert' : isWork ? 'konzentrieren' : 'durchatmen'}</text></svg>
    <div class="phases">${t.phases.map((p, i) => html`<i style=${`flex:${p};background:${i < t.idx ? (i % 2 ? '#F6C1CB' : '#A3202E') : i === t.idx ? (i % 2 ? '#2E7D5B' : '#D9536A') : 'var(--card)'}`}></i>`)}</div>
    <div class="between" style="width:100%"><span class="tiny">${t.phases.join(' · ')} Min.</span><span class="tiny">gearbeitet: ${workDone} Min.</span></div>
    <div class="row" style="gap:14px"><button class="ctrl" aria-label="5 Minuten kürzer" onClick=${() => adj(-5)}><${Icon} n="minus" /></button>
      <button class="ctrl" aria-label=${t.pausedAt ? 'Weiter' : 'Pausieren'} onClick=${pause}><${Icon} n=${t.pausedAt ? 'play' : 'pause'} /></button>
      <button class="ctrl" aria-label="5 Minuten länger" onClick=${() => adj(5)}><${Icon} n="plus" /></button></div>
    <div class="card row" style="width:100%"><${Bernd} mood="zufrieden" size=${56} outfit=${st.profile?.bernd_outfit} /><span class="small b" style="color:var(--text)">${isWork ? 'Läuft. Ich sag nichts, sonst bring ich dich raus.' : 'Pause. Wasser trinken, aufstehen, nicht aufs Handy starren. Okay, ein bisschen.'}</span></div>
    <button class="btn" onClick=${pause}><${Icon} n=${t.pausedAt ? 'play' : 'pause'} fill=${t.pausedAt ? 'currentColor' : 'none'} color=${t.pausedAt ? 'none' : 'currentColor'} />${t.pausedAt ? 'Fortsetzen' : 'Pausieren'}</button>
    <span class="tiny" style="text-align:center">${t.pausedAt ? `Angehalten seit ${uhr(t.pausedAt)} Uhr – die Zeit steht, bis du fortsetzt.` : `${phasenName(t.idx)} bis ${uhr(t.phaseStart + len)} Uhr · läuft auch bei gesperrtem iPhone weiter`}</span>
    <button class="btn ghost" onClick=${() => finish(false)}><${Icon} n="stop" />Arbeitsphase beenden</button>
  </div>`;
}

// ---------------- Mehr & Einstellungen ----------------
function Mehr() {
  const SUB = { brainstorming: 'Ideen → PICO & ECLIPSE', finanzen: 'Einnahmen, Ausgaben, Sparen', stipendium: 'Ausgaben & Bescheide', steuern: 'Werbungskosten sammeln', dozierende: 'Kleiderschrank & Sprüche',
    nachschlagen: 'Handlungsempfehlungen RD SH', urlaube: 'Reisen planen', geschenke: 'Zu jedem Geburtstag', outfits: 'Freigeschaltete Looks', einstellungen: 'Zeiten, Bernd, Aussehen' };
  return html`<div class="hero"><h1>Mehr</h1><span class="sub">Alles, was nicht in die anderen Reiter passt</span></div>
  <div class="content"><div class="tiles">${MEHR_LINKS.map(([r, n, ic, , sub]) => html`<a class="card tile" href=${'#/' + r}><span class="ic"><${Icon} n=${ic} /></span><span class="b" style="font-size:14px">${n}</span><span class="tiny">${sub || SUB[r] || ''}</span></a>`)}</div>
    <button class="btn ghost" onClick=${() => sb.auth.signOut()}>Abmelden</button></div>`;
}
function KalAbo({ st, api }) {
  const tok = st.profile?.ical_token;
  const url = tok ? `${SUPABASE_URL}/functions/v1/bernd-ical?t=${tok}` : '';
  const neu = async () => { if (tok && !confirm('Neuen Link erzeugen? Der alte Link funktioniert danach nicht mehr.')) return;
    const t = [...crypto.getRandomValues(new Uint8Array(24))].map(b => b.toString(16).padStart(2, '0')).join(''); await api.saveProfile({ ical_token: t }); };
  return html`<div class="card col">
    <span class="small" style="color:var(--text)">Deine Termine aus Bernd als Abo im Kalender deines iPhones. Von dort kann TimeTree sie anzeigen. Nur zum Anschauen, Änderungen machst du in Bernd.</span>
    ${tok ? html`<a class="btn small" href=${url.replace(/^https:/, 'webcal:')}>Im iPhone-Kalender abonnieren</a>
      <button class="btn small ghost" onClick=${() => { navigator.clipboard?.writeText(url); toast('Link kopiert'); }}>Link kopieren (für Google Kalender)</button>
      <button class="back" style="justify-content:center;font-size:12px" onClick=${neu}>Neuen Link erzeugen (alter wird ungültig)</button>`
    : html`<button class="btn small" onClick=${neu}>Privaten Kalender-Link erstellen</button>`}
    <span class="tiny">Der Link ist geheim wie ein Passwort: Wer ihn hat, sieht deine Termine. Ruhezeiten werden nicht übertragen.</span></div>`;
}
function Dienstvorlagen({ st, api }) {
  const [neu, setNeu] = useState({ kuerzel: '', start_zeit: '08:00', ende_zeit: '16:00', ruhezeit_danach: false });
  const save = (x, patch) => api.upsert('shift_templates', { id: x.id, ...patch }, 'shifts');
  const liste = [...st.shifts].sort((a, b) => a.start_zeit.localeCompare(b.start_zeit) || a.kuerzel.localeCompare(b.kuerzel));
  return html`<span class="h2">Dienstvorlagen</span>
    <div class="card col" style="gap:8px">${liste.map(x => html`<div class="dvrow">
      <input class="input dvname" value=${x.kuerzel} onChange=${e => e.target.value && save(x, { kuerzel: e.target.value })} aria-label="Name" />
      <input class="input dvzeit" type="time" value=${x.start_zeit.slice(0, 5)} onChange=${e => save(x, { start_zeit: e.target.value })} aria-label="Beginn" />
      <input class="input dvzeit" type="time" value=${x.ende_zeit.slice(0, 5)} onChange=${e => save(x, { ende_zeit: e.target.value })} aria-label="Ende" />
      <label class="tiny row" style="gap:4px"><input type="checkbox" checked=${x.ruhezeit_danach} onChange=${e => save(x, { ruhezeit_danach: e.target.checked })} />Ruhezeit</label>
      <button class="btn ghost small" style="width:auto;padding:0 10px" onClick=${() => confirm(`Vorlage „${x.kuerzel}“ löschen? Eingetragene Dienste bleiben erhalten.`) && api.remove('shift_templates', x.id, 'shifts')} aria-label="Löschen">✕</button></div>`)}
      <div class="dvrow" style="border-top:1px solid var(--line);padding-top:8px">
        <input class="input dvname" placeholder="Neuer Dienst" value=${neu.kuerzel} onInput=${e => setNeu({ ...neu, kuerzel: e.target.value })} />
        <input class="input dvzeit" type="time" value=${neu.start_zeit} onInput=${e => setNeu({ ...neu, start_zeit: e.target.value })} />
        <input class="input dvzeit" type="time" value=${neu.ende_zeit} onInput=${e => setNeu({ ...neu, ende_zeit: e.target.value })} />
        <label class="tiny row" style="gap:4px"><input type="checkbox" checked=${neu.ruhezeit_danach} onChange=${e => setNeu({ ...neu, ruhezeit_danach: e.target.checked })} />Ruhezeit</label>
        <button class="btn small" style="width:auto;padding:0 12px" onClick=${async () => { if (!neu.kuerzel) return toast('Bitte einen Namen eingeben'); if (await api.upsert('shift_templates', neu, 'shifts')) setNeu({ ...neu, kuerzel: '' }); }}>+</button></div>
      <span class="tiny">Endet ein Dienst früher als er beginnt, geht er bis in den nächsten Tag.</span></div>`;
}

function Einstellungen({ st, api }) {
  const s = st.profile?.settings || {};
  const set = patch => api.saveProfile({ settings: { ...s, ...patch } });
  const [z1, z2] = s.zeitfenster || [['10:00', '16:00'], ['19:00', '21:00']];
  const frech = ['lieb', 'frech', 'schwarzer Humor', 'gnadenlos'];
  return html`<div class="hero"><${Back} to="#/mehr" label="Mehr" /><h1>Einstellungen</h1></div>
  <div class="content">
    <span class="tiny b">PROFIL</span>
    <div class="card" style="padding:2px 14px"><label class="field">Vorname<input value=${st.profile?.vorname || ''} placeholder="Arlene" onChange=${e => api.saveProfile({ vorname: e.target.value })} /></label>
      <label class="field">Aktuelles Semester<select value=${s.semester || 1} onChange=${e => set({ semester: +e.target.value })}>${[1, 2, 3, 4, 5, 6].map(x => html`<option value=${x}>${x}.</option>`)}</select></label></div>
    <span class="tiny b">ARBEITSPHASEN</span>
    <div class="card" style="padding:2px 14px">
      <label class="field">Zeitfenster 1<span><input type="time" value=${z1[0]} onChange=${e => set({ zeitfenster: [[e.target.value, z1[1]], z2] })} style="max-width:90px" /> – <input type="time" value=${z1[1]} onChange=${e => set({ zeitfenster: [[z1[0], e.target.value], z2] })} style="max-width:90px" /></span></label>
      <label class="field">Zeitfenster 2<span><input type="time" value=${z2[0]} onChange=${e => set({ zeitfenster: [z1, [e.target.value, z2[1]]] })} style="max-width:90px" /> – <input type="time" value=${z2[1]} onChange=${e => set({ zeitfenster: [z1, [z2[0], e.target.value]] })} style="max-width:90px" /></span></label>
      <label class="field">Rhythmus (Min.)<input value=${(s.rhythmus || [45, 5, 45, 20, 45, 5]).join(' ')} onChange=${e => { const r = e.target.value.split(/[\s,·]+/).map(Number).filter(x => x > 0); if (r.length >= 2) set({ rhythmus: r }); }} /></label>
      <label class="field">Tagesmaximum (Std.)<input type="number" min="1" max="10" step="0.5" value=${(s.tagesmaximum_min || 360) / 60} onChange=${e => set({ tagesmaximum_min: Math.round(+e.target.value * 60) })} /></label>
      <label class="field">Wochenende erlaubt<input type="checkbox" checked=${s.wochenende !== false} onChange=${e => set({ wochenende: e.target.checked })} /></label></div>
    <span class="tiny b">BERND</span>
    <div class="card col"><span class="b small">Wie frech ist Bernd? <span style="color:var(--accent)">${frech[(s.bernd_frechheit || 3) - 1]}</span></span>
      <input type="range" min="1" max="4" value=${s.bernd_frechheit || 3} onChange=${e => set({ bernd_frechheit: +e.target.value })} aria-label="Frechheit" />
      <label class="field">Schonmodus (heute lieb sein)<input type="checkbox" checked=${!!s.schonmodus} onChange=${e => set({ schonmodus: e.target.checked })} /></label>
      <label class="field"><span class="col" style="gap:0">Erinnerung am Vorabend<span class="tiny">an alle Termine von morgen</span></span><input type="checkbox" checked=${s.vorabend !== false} onChange=${e => set({ vorabend: e.target.checked })} /></label>
      ${s.vorabend !== false && html`<label class="field">Uhrzeit Vorabend-Erinnerung<select value=${s.vorabend_uhr || '20:00'} onChange=${e => set({ vorabend_uhr: e.target.value })}>${['17:00', '18:00', '19:00', '20:00', '21:00', '22:00'].map(x => html`<option>${x}</option>`)}</select></label>`}
      <label class="field"><span class="col" style="gap:0">Benachrichtigungen<span class="tiny">auf jedem Gerät einmal aktivieren</span></span><button class="btn small" onClick=${pushAktivieren}>Aktivieren</button></label></div>
    <span class="tiny b">ALARM BEI FÄLLIGKEIT</span>
    <div class="card col">
      <label class="field"><span class="col" style="gap:0">Alarm am Vortag<span class="tiny">wenn eine Abgabe, Aufgabe oder ein To-do morgen fällig ist</span></span><input type="checkbox" checked=${s.alarm_morgen !== false} onChange=${e => set({ alarm_morgen: e.target.checked })} /></label>
      ${s.alarm_morgen !== false && html`<label class="field">Erster Alarm um<select value=${s.alarm_uhr || '10:00'} onChange=${e => set({ alarm_uhr: e.target.value })}>${['07:00', '08:00', '09:00', '10:00', '11:00', '12:00', '14:00', '16:00', '18:00', '20:00'].map(x => html`<option>${x}</option>`)}</select></label>
      <label class="field"><span class="col" style="gap:0">Nachhaken<span class="tiny">alle 2 Std. bis 22 Uhr, bis du den Alarm antippst oder es erledigt ist</span></span><input type="checkbox" checked=${s.alarm_nachhaken !== false} onChange=${e => set({ alarm_nachhaken: e.target.checked })} /></label>`}
      <span class="tiny">iPhone: Einstellungen → Mitteilungen → Bernd → Bannerstil <b>Dauerhaft</b>, dann bleibt der Alarm stehen, bis du ihn wegwischst.</span>
      <button class="btn small" onClick=${testAlarm}>Testalarm senden</button></div>
    <span class="tiny b">DIENSTE & KALENDER</span>
    <div class="card" style="padding:2px 14px">
      <label class="field">Ruhezeit nach Nacht/24h bis<input type="time" value=${s.ruhezeit_bis || '13:00'} onChange=${e => set({ ruhezeit_bis: e.target.value })} /></label>
      <label class="field">Fahrtkosten-Satz (€/km)<input inputmode="decimal" value=${String(s.km_satz ?? 0.30).replace('.', ',')} onChange=${e => set({ km_satz: Number(e.target.value.replace(',', '.')) || 0.30 })} /></label>
      <label class="field">Moodle-Kalender-Link<input placeholder="https://…" value=${st.profile?.moodle_ical_url || ''} onChange=${e => api.saveProfile({ moodle_ical_url: e.target.value })} /></label>
      <div class="tiny" style="padding:6px 0 10px">Der Abgleich mit Moodle wird in Etappe 2 aktiviert.</div></div>
    <span class="tiny b">KALENDER-ABO (iPhone, Google, TimeTree)</span>
    <${KalAbo} st=${st} api=${api} />
    <span class="tiny b">AUSSEHEN</span>
    <div class="card" style="padding:2px 14px"><label class="field">Nachtmodus<select value=${s.nachtmodus || 'sonnenuntergang'} onChange=${e => set({ nachtmodus: e.target.value })}><option value="sonnenuntergang">automatisch abends</option><option value="immer">immer</option><option value="nie">nie</option></select></label></div>
    <${Dienstvorlagen} st=${st} api=${api} />
    <button class="btn ghost small" onClick=${async () => { try { for (const g of await navigator.serviceWorker.getRegistrations()) await g.unregister(); for (const k of await caches.keys()) await caches.delete(k); } catch (e) {} location.reload(); }}>App neu laden (Cache leeren)</button>
    <div class="tiny" style="text-align:center;padding:6px 0">App-Version ${APP_VERSION}</div>
  </div>`;
}

// ---------------- App ----------------
function Main({ user }) {
  const [st, api] = useStore(user); const hash = useHash(); CTX.reloadStore = api.reload;
  const [route, a1, a2] = hash.replace(/^#\//, '').split('/');
  useEffect(() => { if ((!location.hash || location.hash === '#/home') && laufenderTimer()) zumTimer(); }, []); // App neu geöffnet → direkt zur laufenden Phase
  useEffect(() => { const i = setInterval(() => applyNight(st.profile?.settings), 6e4); return () => clearInterval(i); }, [st.profile]);
  if (st.loading) return html`<div class="center"><${Bernd} mood="ruhe" size=${120} /><b>Bernd sortiert deine Daten …</b></div>`;
  if (st.error) return html`<div class="center"><${Bernd} mood="enttaeuscht" size=${120} /><b>Da ging was schief.</b><div class="card small">${st.error}</div><button class="btn small" onClick=${api.reload}>Nochmal versuchen</button></div>`;
  const P = { st, api };
  const view = {
    home: () => html`<${Home} ...${P} />`, studium: () => html`<${Studium} ...${P} />`, semester: () => html`<${Semester} ...${P} s=${a1} />`,
    modul: () => html`<${Modul} ...${P} id=${a1} />`, kalender: () => html`<${Kalender} ...${P} datum=${a1} ansicht=${a2} />`, eintrag: () => html`<${Eintrag} ...${P} datum=${a1} />`,
    aufgaben: () => html`<${Aufgaben} ...${P} />`, todos: () => html`<${Todos} ...${P} />`, nullbock: () => html`<${NullBock} ...${P} />`,
    timer: () => html`<${Timer} ...${P} neu=${a1 === 'start'} taskId=${a1 === 'start' ? a2 : a1} />`, mehr: () => html`<${Mehr} />`, einstellungen: () => html`<${Einstellungen} ...${P} />`,
    finanzen: () => html`<${M.Finanzen} />`, buchung: () => html`<${M.Buchung} />`, stipendium: () => html`<${M.Stipendium} />`, steuern: () => html`<${M.Steuern} ...${P} />`,
    nachschlagen: () => html`<${M.Nachschlagen} />`, dokument: () => html`<${M.Dokument} id=${a1} />`, urlaube: () => html`<${M.Urlaube} />`, urlaub: () => html`<${M.Urlaub} id=${a1} />`,
    dozierende: () => html`<${M.Dozierende} ...${P} />`, dozent: () => html`<${M.Kleiderschrank} ...${P} id=${a1} />`, teil: () => html`<${Teil} ...${P} id=${a1} />`, outfits: () => html`<${M.Outfits} ...${P} />`,
    brainstorming: () => html`<${M.Brainstorming} ...${P} />`, idee: () => html`<${M.Idee} ...${P} id=${a1} />`,
    einkauf: () => html`<${M2.Einkauf} />`, packliste: () => html`<${M2.Packliste} ...${P} />`, zertifikate: () => html`<${M2.Zertifikate} />`, praxisanleiter: () => html`<${M2.Praxisanleiter} ...${P} />`,
    ehkurse: () => html`<${M2.EHKurse} ...${P} />`, ehkurs: () => html`<${M2.EHKurs} ...${P} id=${a1} />`, karteikarten: () => html`<${M2.Karteikarten} ...${P} />`, rueckblick: () => html`<${M2.Rueckblick} ...${P} />`,
    kontakte: () => html`<${K.KontakteKarte} ...${P} id=${a1} />`, adressbuch: () => html`<${K.Adressbuch} ...${P} />`, kontakt: () => html`<${K.Kontakt} ...${P} id=${a1} />`,
    geschenke: () => html`<${M.Geschenke} ...${P} />`, geschenk: () => html`<${M.Geschenk} ...${P} id=${a1} />`,
  }[route] || (() => html`<${Home} ...${P} />`);
  return html`<div class="app">${view()}</div><${Tabs} route=${route} />`;
}
function App() {
  const [session, setSession] = useState(undefined);
  useEffect(() => {
    sb.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = sb.auth.onAuthStateChange((_e, s) => setSession(s));
    applyNight({});
    return () => data.subscription.unsubscribe();
  }, []);
  if (session === undefined) return html`<div class="center"><b>Bernd wacht auf …</b></div>`;
  return session ? html`<${Main} user=${session.user} />` : html`<${Login} />`;
}
render(html`<${App} />`, document.getElementById('root'));
window.berndLaeuft = true;
