// Kontakte: rosa Deutschlandkarte mit Männchen + Adressbuch, verknüpft mit dem Geburtstagskalender.
import { KARTE, proj, LAENDER } from './karte-de.js?v=24';

export function makeKontakte(C, M) {
  const { html, useState, useEffect, useMemo, useRef, sb, Icon, toast, go, fmtDate, addDays, dayStart, daysUntil } = C;
  const { useTable, Hero, Seg, Loading } = M;

  // ---------- Stammdaten ----------
  const ITEMS = [['', 'Nur Männchen'], ['rtw', 'Rettungsdienst – im RTW'], ['dlrg', 'DLRG – mit Rettungsring'], ['feuerwehr', 'Feuerwehr – mit Helm'],
    ['uni', 'Studium – mit Doktorhut'], ['familie', 'Familie – mit Herz'], ['klinik', 'Klinik/Pflege – mit Stethoskop']];
  const GRUPPEN = ['Familie', 'Freunde', 'Arbeit', 'Uni', 'DLRG', 'Sonstige'];
  const FARBE = { Familie: '#E66A8A', Freunde: '#F08AA0', Arbeit: '#A3202E', Uni: '#C04A6B', DLRG: '#E2574C', Sonstige: '#B98A93' };
  const KREISE_SH = ['Dithmarschen', 'Herzogtum Lauenburg', 'Nordfriesland', 'Ostholstein', 'Pinneberg', 'Plön', 'Rendsburg-Eckernförde', 'Schleswig-Flensburg',
    'Segeberg', 'Steinburg', 'Stormarn', 'Flensburg (Stadt)', 'Kiel (Stadt)', 'Lübeck (Stadt)', 'Neumünster (Stadt)', 'Hamburg'];
  const FUNKTIONEN = ['Notfallsanitäter*in', 'Rettungssanitäter*in', 'Rettungshelfer*in', 'Notärzt*in', 'Praxisanleiter*in', 'Azubi NotSan', 'Wachleitung'];
  const STAEDTE = [['Flensburg', 9.437, 54.793, 1], ['Schleswig', 9.555, 54.517, 1], ['Kiel', 10.135, 54.323, 0], ['Lübeck', 10.687, 53.866, 1], ['Hamburg', 9.993, 53.551, 0],
    ['Rostock', 12.1, 54.09, 1], ['Bremen', 8.807, 53.079, 1], ['Hannover', 9.732, 52.375, 0], ['Berlin', 13.405, 52.52, 0], ['Leipzig', 12.374, 51.34, 1], ['Dresden', 13.738, 51.05, 1],
    ['Dortmund', 7.466, 51.514, 1], ['Köln', 6.96, 50.94, 0], ['Frankfurt', 8.682, 50.11, 0], ['Nürnberg', 11.08, 49.45, 1], ['Stuttgart', 9.18, 48.78, 0], ['München', 11.576, 48.137, 0]];
  const LANDFARBE = ['#F6C1CB', '#F2B0BE', '#F9D0D8'];

  const anzeige = k => k.spitzname || [k.vorname, k.nachname].filter(Boolean).join(' ');
  const sortName = k => ((k.nachname || k.vorname || '') + ' ' + (k.vorname || '')).toLowerCase();
  const naechsterGeb = k => { if (!k.geburtstag) return null; const [, m, d] = k.geburtstag.split('-').map(Number); const t = dayStart(new Date());
    let n = new Date(t.getFullYear(), m - 1, d); if (n < t) n = new Date(t.getFullYear() + 1, m - 1, d); return n; };
  const gebIn = k => { const n = naechsterGeb(k); return n ? daysUntil(n) : null; };
  const alterBald = k => { const n = naechsterGeb(k); return n && k.jahr_bekannt ? n.getFullYear() - +k.geburtstag.slice(0, 4) : null; };
  const gebText = k => { if (!k.geburtstag) return ''; const [y, m, d] = k.geburtstag.split('-'); return `${+d}.${+m}.${k.jahr_bekannt ? y : ''}`; };

  // ---------- Männchen (SVG, Füße bei 0,0) ----------
  const OUT = '#3D1418', SKIN = '#FFE3DA';
  const kopf = (x, y, r = 4) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${SKIN}" stroke="${OUT}" stroke-width=".9"/>
    <circle cx="${x - r * .35}" cy="${y - r * .08}" r="${r * .14}" fill="${OUT}"/><circle cx="${x + r * .35}" cy="${y - r * .08}" r="${r * .14}" fill="${OUT}"/>
    <path d="M${x - r * .38} ${y + r * .32}q${r * .38} ${r * .3} ${r * .76} 0" fill="none" stroke="${OUT}" stroke-width="${r * .17}" stroke-linecap="round"/>`;
  function figur(k, opt = {}) {
    const bday = opt.bday ?? (gebIn(k) !== null && gebIn(k) <= 7);
    let s;
    if (k.item === 'rtw') {
      s = `<ellipse cx="0" cy=".4" rx="13" ry="2" fill="rgba(61,20,24,.2)"/>
      <rect x="-12" y="-14" width="17.5" height="12.5" rx="1.6" fill="#fff" stroke="${OUT}" stroke-width=".9"/>
      <path d="M5.5 -10H9.2L12.4 -5.6V-1.5H5.5Z" fill="#fff" stroke="${OUT}" stroke-width=".9" stroke-linejoin="round"/>
      <path d="M6.5 -9.1H8.8L11 -5.9H6.5Z" fill="#BFE3F5"/>${kopf(8.1, -7.2, 1.7)}
      <rect x="-12" y="-5.4" width="24.4" height="1.9" fill="#E3001B"/>
      <path d="M-4.3 -12.1v4.4M-6.5 -9.9h4.4" stroke="#E3001B" stroke-width="1.6"/>
      <rect x="-1.6" y="-16.1" width="3.6" height="2.1" rx=".7" fill="#2F6FE4" stroke="${OUT}" stroke-width=".5"/>
      <circle cx="-7" cy="-1" r="2.3" fill="${OUT}"/><circle cx="-7" cy="-1" r=".9" fill="#ddd"/><circle cx="7.8" cy="-1" r="2.3" fill="${OUT}"/><circle cx="7.8" cy="-1" r=".9" fill="#ddd"/>`;
    } else {
      s = `<ellipse cx="0" cy="0" rx="6" ry="1.8" fill="rgba(61,20,24,.2)"/>
      <path d="M-4.5 0V-6.5Q-4.5 -10.5 0 -10.5Q4.5 -10.5 4.5 -6.5V0Z" fill="${FARBE[k.gruppe] || '#E66A8A'}" stroke="${OUT}" stroke-width=".9"/>${kopf(0, -14.3)}`;
      if (k.item === 'dlrg') s += `<ellipse cx="0" cy="-5" rx="6.6" ry="2.6" fill="none" stroke="#E3001B" stroke-width="2.2"/><ellipse cx="0" cy="-5" rx="6.6" ry="2.6" fill="none" stroke="#fff" stroke-width="2.2" stroke-dasharray="2.6 2.6"/>`;
      if (k.item === 'feuerwehr') s += `<path d="M-4.7 -15.2Q-4.7 -19.9 0 -19.9Q4.7 -19.9 4.7 -15.2Z" fill="#F2C94C" stroke="${OUT}" stroke-width=".8"/><path d="M-5.8 -15H5.8" stroke="${OUT}" stroke-width="1.3" stroke-linecap="round"/><path d="M0 -19.9V-15.4" stroke="#B8901E" stroke-width=".9"/>`;
      if (k.item === 'uni') s += `<rect x="-3.2" y="-18.4" width="6.4" height="2.2" fill="${OUT}"/><path d="M0 -21.4L7.2 -18.7L0 -16.2L-7.2 -18.7Z" fill="${OUT}"/><path d="M5.2 -19V-15.2" stroke="#F2C94C" stroke-width=".9"/><circle cx="5.2" cy="-15" r=".7" fill="#F2C94C"/>`;
      if (k.item === 'familie') s += `<path d="M7 -13.5c-3.2-2.3-3.8-4.4-1.9-5.2c.9-.4 1.6.1 1.9.7c.3-.6 1-1.1 1.9-.7c1.9.8 1.3 2.9-1.9 5.2z" fill="#E3001B" stroke="${OUT}" stroke-width=".4"/>`;
      if (k.item === 'klinik') s += `<path d="M-2.7 -10.3Q-3.1 -6 0 -5.6Q3.1 -6 2.7 -10.3" fill="none" stroke="#4F5F6B" stroke-width=".9"/><circle cx="0" cy="-5.2" r="1.2" fill="#A7B6C1" stroke="#4F5F6B" stroke-width=".5"/>`;
    }
    if (bday) { const bx = k.item === 'rtw' ? -14.5 : -8.6; s += `<path d="M${bx + 2.2} -1Q${bx - .5} -8 ${bx} -14" stroke="${OUT}" stroke-width=".5" fill="none"/><ellipse cx="${bx}" cy="-17.4" rx="2.7" ry="3.3" fill="#FF8FA3" stroke="${OUT}" stroke-width=".6"/><path d="M${bx - .7} -18.9q.4-.9 1.1-1" stroke="#fff" stroke-width=".6" fill="none" stroke-linecap="round"/>`; }
    return s;
  }
  const Avatar = ({ k, size = 40 }) => html`<svg width=${size} height=${size} viewBox="-19 -23 35 26" aria-hidden="true" dangerouslySetInnerHTML=${{ __html: figur(k) }}></svg>`;

  // ---------- Geocoding (OpenStreetMap / Nominatim) ----------
  async function geocode(k) {
    const base = 'https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=de&accept-language=de';
    const versuche = [];
    if (k.strasse && (k.ort || k.plz)) versuche.push(`&street=${encodeURIComponent(k.strasse)}${k.plz ? '&postalcode=' + encodeURIComponent(k.plz) : ''}${k.ort ? '&city=' + encodeURIComponent(k.ort) : ''}`);
    if (k.plz) versuche.push(`&postalcode=${encodeURIComponent(k.plz)}${k.ort ? '&city=' + encodeURIComponent(k.ort) : ''}`);
    if (k.ort) versuche.push(`&q=${encodeURIComponent(k.ort)}`);
    for (const v of versuche) {
      try { const r = await fetch(base + v); const j = await r.json(); if (j[0]) return { lat: +j[0].lat, lon: +j[0].lon }; } catch (e) { }
    }
    return null;
  }

  // ---------- Geburtstag ↔ Kalender ----------
  async function syncGeburtstag(k, st, api) {
    const ev = k.event_id && st.events.find(e => e.id === k.event_id);
    if (!k.geburtstag) {
      if (ev && confirm(`Den Geburtstag von ${anzeige(k)} auch aus dem Kalender löschen? Geschenkideen dazu gehen dann verloren.`)) { await api.remove('events', ev.id, 'events'); return null; }
      return ev ? ev.id : null;
    }
    const [y, m, d] = k.geburtstag.split('-').map(Number); const start = new Date(y, m - 1, d);
    const row = { typ: 'geburtstag', titel: anzeige(k), start_at: start.toISOString(), ende_at: addDays(start, 1).toISOString(), ganztags: true, wiederholung: 'FREQ=YEARLY' };
    if (ev) { await api.upsert('events', { id: ev.id, ...row }, 'events'); return ev.id; }
    const r = await api.upsert('events', row, 'events'); return r?.id || null;
  }
  const personOf = e => (e.titel || '').replace(/^Geburtstag( von)?:?\s*/i, '').trim() || 'Unbekannt';

  // ---------- Karte ----------
  const R = KARTE.h / KARTE.w; const FULL = [0, 0, KARTE.w];
  function Karte({ list, selKey, onSel, fokus }) {
    const ref = useRef(null); const ptr = useRef(new Map()); const moved = useRef(false);
    const [vb, setVb] = useState(FULL);
    const clamp = ([x, y, w]) => { w = Math.min(KARTE.w * 1.05, Math.max(22, w)); const h = w * R;
      return [Math.min(Math.max(x, -w * .25), KARTE.w - w * .75), Math.min(Math.max(y, -h * .25), KARTE.h - h * .75), w]; };
    const zoomAt = (mx, my, f) => setVb(([x, y, w]) => { const nw = Math.min(KARTE.w * 1.05, Math.max(22, w * f)); const q = nw / w; return clamp([mx - (mx - x) * q, my - (my - y) * q, nw]); });
    const toMap = (cx, cy, v = vb) => { const r = ref.current.getBoundingClientRect(); return [v[0] + (cx - r.left) / r.width * v[2], v[1] + (cy - r.top) / r.height * v[2] * R]; };
    const center = (lon, lat, w) => { const [x, y] = proj(lon, lat); setVb(clamp([x - w / 2, y - w * R / 2, w])); };
    const alle = () => { const p = list.filter(k => k.lat != null).map(k => proj(k.lon, k.lat)); if (!p.length) return setVb(FULL);
      const xs = p.map(a => a[0]), ys = p.map(a => a[1]); const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      const w = Math.max(60, (x1 - x0) * 1.4, (y1 - y0) * 1.4 / R); setVb(clamp([(x0 + x1) / 2 - w / 2, (y0 + y1) / 2 - w * R / 2, w])); };
    useEffect(() => { if (fokus?.lat != null) center(fokus.lon, fokus.lat, 90); }, [fokus?.id]);
    useEffect(() => {
      const el = ref.current; if (!el) return;
      const wheel = e => { e.preventDefault(); const [mx, my] = toMap(e.clientX, e.clientY); zoomAt(mx, my, e.deltaY > 0 ? 1.15 : 1 / 1.15); };
      el.addEventListener('wheel', wheel, { passive: false }); return () => el.removeEventListener('wheel', wheel);
    });
    const down = e => {
      ptr.current.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY }); if (ptr.current.size === 1) moved.current = false;
      const move = ev => {
        const p = ptr.current.get(ev.pointerId); if (!p) return; const r = ref.current.getBoundingClientRect();
        if (ptr.current.size === 1) {
          const dx = ev.clientX - p.x, dy = ev.clientY - p.y; if (Math.hypot(ev.clientX - p.x0, ev.clientY - p.y0) > 6) moved.current = true;
          setVb(([x, y, w]) => clamp([x - dx / r.width * w, y - dy / r.height * w * R, w]));
        } else if (ptr.current.size === 2) {
          moved.current = true; const [a, b] = [...ptr.current.values()]; const o = a === p ? b : a;
          const d0 = Math.hypot(p.x - o.x, p.y - o.y), d1 = Math.hypot(ev.clientX - o.x, ev.clientY - o.y);
          if (d0 > 0 && d1 > 0) { const [mx, my] = toMap((o.x + ev.clientX) / 2, (o.y + ev.clientY) / 2); zoomAt(mx, my, d0 / d1); }
        }
        p.x = ev.clientX; p.y = ev.clientY;
      };
      const up = ev => { ptr.current.delete(ev.pointerId); if (!ptr.current.size) { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); } };
      if (ptr.current.size === 1) { addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up); }
    };
    // Kontakte am gleichen Ort im Kreis anordnen
    const s = vb[2] / KARTE.w * 1.7;
    const orte = useMemo(() => { const g = {}; for (const k of list) { if (k.lat == null) continue; const key = k.lat.toFixed(2) + ',' + k.lon.toFixed(2); (g[key] = g[key] || []).push(k); } return g; }, [list]);
    const figs = [];
    for (const [key, ks] of Object.entries(orte)) {
      const [x, y] = proj(ks[0].lon, ks[0].lat); const zeig = ks.length > 6 ? ks.slice(0, 5) : ks;
      const breit = zeig.some(k => k.item === 'rtw');
      zeig.forEach((k, i) => { const n = zeig.length; const r = n === 1 ? 0 : (breit ? 17 : 9) + n * 1.4; const a = Math.PI + i * 2 * Math.PI / n;
        figs.push({ k, key, x: x + Math.cos(a) * r * s, y: y + Math.sin(a) * r * .55 * s }); });
      if (ks.length > 6) figs.push({ mehr: ks.length - 5, key, x: x + 14 * s, y: y + 2 * s });
    }
    figs.sort((a, b) => a.y - b.y);
    const klick = key => () => { if (!moved.current) onSel(key === selKey ? null : key); };
    const nah = vb[2] < 260;
    return html`<div class="karte-wrap">
      <svg ref=${ref} class="karte" viewBox=${`${vb[0]} ${vb[1]} ${vb[2]} ${vb[2] * R}`} style=${`aspect-ratio:${KARTE.w}/${KARTE.h}`} onPointerDown=${down} role="img" aria-label="Deutschlandkarte mit Kontakten">
        <g class="laender">${LAENDER.map(([n, d], i) => html`<path d=${d} fill=${LANDFARBE[i % 3]}><title>${n}</title></path>`)}</g>
        <g class="staedte">${STAEDTE.filter(c => !c[3] || nah).map(([n, lon, lat]) => { const [x, y] = proj(lon, lat);
          return html`<g><circle cx=${x} cy=${y} r=${1.6 * s} /><text x=${x + 3 * s} y=${y + 1.6 * s} font-size=${5.5 * s}>${n}</text></g>`; })}</g>
        ${figs.map(f => f.mehr ? html`<g transform=${`translate(${f.x} ${f.y}) scale(${s})`} class="fig" onClick=${klick(f.key)}><circle r="6" fill="#A3202E" stroke="#fff" stroke-width="1.2" /><text y="2.3" text-anchor="middle" font-size="6.5" font-weight="900" fill="#fff">+${f.mehr}</text></g>`
          : html`<g transform=${`translate(${f.x} ${f.y}) scale(${s})`} class=${'fig' + (f.key === selKey ? ' sel' : '')} onClick=${klick(f.key)}>
            ${f.key === selKey && html`<ellipse cx="0" cy="0" rx=${f.k.item === 'rtw' ? 15 : 8} ry="3" fill="none" stroke="#A3202E" stroke-width="1.4" />`}
            <g dangerouslySetInnerHTML=${{ __html: figur(f.k) }}></g>
            ${nah && html`<text y="5.5" text-anchor="middle" font-size="4.6" font-weight="900" class="figname">${f.k.spitzname || f.k.vorname}</text>`}</g>`)}
      </svg>
      <div class="karte-ctrl"><button aria-label="Hineinzoomen" onClick=${() => zoomAt(vb[0] + vb[2] / 2, vb[1] + vb[2] * R / 2, 1 / 1.6)}><${Icon} n="plus" /></button>
        <button aria-label="Herauszoomen" onClick=${() => zoomAt(vb[0] + vb[2] / 2, vb[1] + vb[2] * R / 2, 1.6)}><${Icon} n="minus" /></button></div>
      <div class="chips karte-presets"><button class="chip" onClick=${() => setVb(FULL)}>Ganz Deutschland</button><button class="chip" onClick=${() => center(9.8, 54.25, 190)}>Schleswig-Holstein</button><button class="chip" onClick=${alle}>Alle Kontakte</button></div>
    </div>`;
  }

  // ---------- Seiten ----------
  const Kopf = ({ tab, sub }) => html`<${Hero} title="Kontakte" sub=${sub}>
    <div class="seg"><button class=${tab === 'karte' ? 'on' : ''} onClick=${() => go('#/kontakte')}>Karte</button><button class=${tab === 'buch' ? 'on' : ''} onClick=${() => go('#/adressbuch')}>Adressbuch</button></div></${Hero}>`;
  const Zeile = ({ k }) => { const g = gebIn(k);
    return html`<a class="card between" style="text-decoration:none;color:var(--text);padding:8px 12px" href=${'#/kontakt/' + k.id}><div class="row" style="gap:10px;min-width:0"><${Avatar} k=${k} />
      <div class="col" style="gap:1px;min-width:0"><span class="b" style="font-size:15px">${anzeige(k)}</span>
        <span class="tiny">${[k.ort, k.item === 'rtw' && k.rd_kreis ? '🚑 ' + k.rd_kreis : ''].filter(Boolean).join(' · ') || 'kein Wohnort'}</span></div></div>
      ${g !== null && g <= 30 && html`<span class=${'chip' + (g <= 7 ? ' dark' : '')}>🎂 ${g === 0 ? 'heute' : 'in ' + g + ' T.'}</span>`}</a>`; };

  function KontakteKarte({ id }) {
    const [ks] = useTable('contacts', 'vorname');
    const [filter, setFilter] = useState('Alle'); const [sel, setSel] = useState(null);
    const fokus = ks && id ? ks.find(k => k.id === id) : null;
    useEffect(() => { if (fokus?.lat != null) setSel(fokus.lat.toFixed(2) + ',' + fokus.lon.toFixed(2)); }, [fokus?.id]);
    if (!ks) return html`<${Kopf} tab="karte" /><${Loading} />`;
    const typen = [...new Set(ks.map(k => k.item).filter(Boolean))];
    const opts = ['Alle', ...ITEMS.filter(([v]) => typen.includes(v)).map(([, l]) => l.split(' – ')[0])];
    const list = filter === 'Alle' ? ks : ks.filter(k => (ITEMS.find(([v]) => v === k.item)?.[1] || '').startsWith(filter));
    const ohne = ks.filter(k => k.lat == null).length;
    const hier = sel ? list.filter(k => k.lat != null && k.lat.toFixed(2) + ',' + k.lon.toFixed(2) === sel) : [];
    return html`<${Kopf} tab="karte" sub=${ks.length ? `${ks.length} Kontakt${ks.length === 1 ? '' : 'e'}${ohne ? ` · ${ohne} ohne Wohnort` : ''}` : 'Deine Leute auf einen Blick'} />
    <div class="content">
      ${opts.length > 2 && html`<div class="chips">${opts.map(o => html`<button class=${'chip' + (o === filter ? ' dark' : '')} style="border:0;cursor:pointer" onClick=${() => { setFilter(o); setSel(null); }}>${o}</button>`)}</div>`}
      <${Karte} list=${list} selKey=${sel} onSel=${setSel} fokus=${fokus} />
      ${hier.length ? html`<div class="col" style="gap:8px"><span class="tiny b">${hier[0].ort?.toUpperCase() || 'HIER'}</span>${hier.map(k => html`<${Zeile} k=${k} />`)}</div>`
        : html`<span class="tiny" style="text-align:center">${ks.length ? 'Tippe auf ein Männchen, um zu sehen, wer dort wohnt. Mit zwei Fingern zoomen.' : 'Noch niemand auf der Karte. Leg im Adressbuch deinen ersten Kontakt an.'}</span>`}
      <a class="btn" href="#/kontakt/neu"><${Icon} n="plus" />Kontakt anlegen</a>
      <span class="tiny" style="text-align:center;opacity:.7">Karte: amCharts · Orte: © OpenStreetMap-Mitwirkende</span></div>`;
  }

  function Adressbuch({ st, api }) {
    const [ks, save, , reload] = useTable('contacts', 'vorname');
    const [q, setQ] = useState(''); const [ansicht, setAnsicht] = useState('Alle');
    if (!ks) return html`<${Kopf} tab="buch" /><${Loading} />`;
    const verknuepft = new Set(ks.map(k => k.event_id).filter(Boolean));
    const offen = st.events.filter(e => e.typ === 'geburtstag' && !verknuepft.has(e.id));
    const uebernehmen = async () => {
      for (const e of offen) { const d = new Date(e.start_at); const name = personOf(e).split(' ');
        await save({ vorname: name[0], nachname: name.slice(1).join(' ') || null, geburtstag: `2000-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, jahr_bekannt: false, event_id: e.id }); }
      toast(`${offen.length} Geburtstag${offen.length === 1 ? '' : 'e'} ins Adressbuch übernommen – ergänz jetzt noch die Wohnorte.`); reload();
    };
    const such = q.trim().toLowerCase();
    const list = ks.filter(k => !such || [anzeige(k), k.vorname, k.nachname, k.ort, k.rd_kreis, k.rd_wache, k.gruppe].some(x => (x || '').toLowerCase().includes(such)))
      .filter(k => ansicht === 'Alle' || (ansicht === 'Rettungsdienst' ? k.item === 'rtw' : gebIn(k) !== null)).sort((a, b) => sortName(a).localeCompare(sortName(b), 'de'));
    let gruppen;
    if (ansicht === 'Rettungsdienst') { gruppen = {}; for (const k of list) (gruppen[k.rd_kreis || 'Kreis noch offen'] = gruppen[k.rd_kreis || 'Kreis noch offen'] || []).push(k); }
    else if (ansicht === 'Geburtstage') { gruppen = { 'NÄCHSTE GEBURTSTAGE': [...list].sort((a, b) => gebIn(a) - gebIn(b)) }; }
    else { gruppen = {}; for (const k of list) { const b = (k.nachname || k.vorname || '#')[0].toUpperCase(); (gruppen[b] = gruppen[b] || []).push(k); } }
    return html`<${Kopf} tab="buch" sub=${`${ks.length} Kontakt${ks.length === 1 ? '' : 'e'}`} />
    <div class="content">
      <input class="input" type="search" placeholder="Suchen: Name, Ort, Kreis, Wache …" value=${q} onInput=${e => setQ(e.target.value)} />
      <${Seg} opts=${['Alle', 'Rettungsdienst', 'Geburtstage']} val=${ansicht} set=${setAnsicht} />
      ${offen.length > 0 && html`<button class="card between" style="border:0;cursor:pointer;text-align:left;color:var(--text)" onClick=${uebernehmen}>
        <span class="col" style="gap:1px"><span class="b small">🎂 ${offen.length} Geburtstag${offen.length === 1 ? '' : 'e'} aus dem Kalender übernehmen</span><span class="tiny">${offen.slice(0, 4).map(personOf).join(', ')}${offen.length > 4 ? ' …' : ''}</span></span><span class="chip dark">Übernehmen</span></button>`}
      ${Object.entries(gruppen).map(([g, ks2]) => html`<span class="tiny b">${ansicht === 'Rettungsdienst' ? '🚑 ' + g.toUpperCase() + ` · ${ks2.length}` : g}</span>${ks2.map(k => html`<${Zeile} k=${k} />`)}`)}
      ${!list.length && html`<div class="card small">${ks.length ? 'Niemand gefunden.' : 'Dein Adressbuch ist noch leer. Jeder Kontakt mit Wohnort taucht automatisch auf der Karte auf.'}</div>`}
      <a class="btn" href="#/kontakt/neu"><${Icon} n="plus" />Kontakt anlegen</a></div>`;
  }

  const LEER = { vorname: '', nachname: '', spitzname: '', gruppe: 'Freunde', item: '', rd_kreis: '', rd_wache: '', rd_funktion: '', strasse: '', plz: '', ort: '', telefon: '', email: '', geburtstag: '', jahr_bekannt: true, notiz: '' };
  function Kontakt({ st, api, id }) {
    const neu = id === 'neu';
    const [ks, save, del] = useTable('contacts', 'vorname');
    const [f, setF] = useState(null); const [busy, setBusy] = useState(false);
    const alt = ks && !neu ? ks.find(k => k.id === id) : null;
    useEffect(() => { if (ks && !f) setF(neu ? { ...LEER } : alt ? Object.fromEntries(Object.entries({ ...LEER, ...alt }).map(([a, b]) => [a, b ?? (typeof LEER[a] === 'boolean' ? true : '')])) : null); }, [ks]);
    if (!ks || (!f && alt)) return html`<${Hero} title="Kontakt" back="#/adressbuch" backLabel="Adressbuch" /><${Loading} />`;
    if (!f) return html`<${Hero} title="Kontakt" back="#/adressbuch" backLabel="Adressbuch" /><div class="content"><div class="card">Kontakt nicht gefunden.</div></div>`;
    const set = (k, v) => setF(x => ({ ...x, [k]: v }));
    const absenden = async e => {
      e.preventDefault(); if (!f.vorname.trim()) return toast('Bitte mindestens einen Vornamen eingeben');
      setBusy(true);
      const row = Object.fromEntries(Object.entries(f).filter(([a]) => a in LEER).map(([a, b]) => [a, typeof b === 'string' ? (b.trim() || null) : b]));
      if (row.item !== 'rtw') Object.assign(row, { rd_kreis: null, rd_wache: null, rd_funktion: null });
      if (row.geburtstag && !row.jahr_bekannt) row.geburtstag = '2000' + row.geburtstag.slice(4);
      const adrNeu = !alt || ['strasse', 'plz', 'ort'].some(a => (alt[a] || null) !== row[a]) || alt.lat == null;
      if (adrNeu) {
        if (row.ort || row.plz) { const g = await geocode(row); if (g) Object.assign(row, g); else { row.lat = null; row.lon = null; toast('Wohnort nicht gefunden – bitte Ort oder PLZ prüfen. Gespeichert wird trotzdem.'); } }
        else { row.lat = null; row.lon = null; }
      }
      row.event_id = await syncGeburtstag({ ...row, event_id: alt?.event_id }, st, api);
      const r = await save(neu ? row : { id, ...row }); setBusy(false); if (!r) return;
      toast(r.lat != null ? `${anzeige(r)} ist jetzt auf der Karte${r.event_id ? ' und im Geburtstagskalender' : ''}.` : 'Gespeichert');
      go(r.lat != null ? '#/kontakte/' + r.id : '#/adressbuch');
    };
    const loeschen = async () => {
      if (!confirm(`${anzeige(alt)} aus dem Adressbuch löschen?`)) return;
      if (alt.event_id && st.events.some(e => e.id === alt.event_id) && confirm('Den Geburtstag auch aus dem Kalender löschen? (Abbrechen = im Kalender behalten)')) await api.remove('events', alt.event_id, 'events');
      await del(alt.id); go('#/adressbuch');
    };
    const vorschau = { ...f, geburtstag: f.geburtstag || null };
    const g = alt ? gebIn(alt) : null; const wird = alt ? alterBald(alt) : null;
    return html`<${Hero} title=${neu ? 'Neuer Kontakt' : anzeige(alt)} back="#/adressbuch" backLabel="Adressbuch" sub=${!neu && [alt.ort, alt.geburtstag && `🎂 ${gebText(alt)}${g !== null ? ` · ${g === 0 ? 'heute!' : 'in ' + g + ' Tagen'}${wird ? ` (wird ${wird})` : ''}` : ''}`].filter(Boolean).join(' · ')} />
    <div class="content">
      ${!neu && html`<div class="chips">${alt.telefon && html`<a class="chip dark" href=${'tel:' + alt.telefon.replace(/\s/g, '')}>📞 Anrufen</a>`}${alt.telefon && html`<a class="chip" href=${'sms:' + alt.telefon.replace(/\s/g, '')}>💬 Nachricht</a>`}
        ${alt.email && html`<a class="chip" href=${'mailto:' + alt.email}>✉️ E-Mail</a>`}${alt.lat != null && html`<a class="chip" href=${'#/kontakte/' + alt.id}>📍 Auf der Karte</a>`}
        ${alt.event_id && st.events.some(e => e.id === alt.event_id) && html`<a class="chip" href=${'#/geschenk/' + alt.event_id}>🎁 Geschenkideen</a>`}</div>`}
      <form class="col" style="gap:12px" onSubmit=${absenden}>
        <div class="card" style="padding:2px 14px">
          <label class="field">Vorname<input value=${f.vorname} placeholder="Max" onInput=${e => set('vorname', e.target.value)} /></label>
          <label class="field">Nachname<input value=${f.nachname} placeholder="Mustermann" onInput=${e => set('nachname', e.target.value)} /></label>
          <label class="field"><span class="col" style="gap:0">Spitzname<span class="tiny">so heißt er/sie im Kalender</span></span><input value=${f.spitzname} placeholder="optional" onInput=${e => set('spitzname', e.target.value)} /></label>
          <label class="field">Gruppe<select value=${f.gruppe} onChange=${e => set('gruppe', e.target.value)}>${GRUPPEN.map(x => html`<option>${x}</option>`)}</select></label></div>

        <span class="tiny b">FIGUR AUF DER KARTE</span>
        <div class="items">${ITEMS.map(([v, l]) => html`<button type="button" class=${'card item' + (f.item === v ? ' on' : '')} onClick=${() => set('item', v)}>
          <${Avatar} k=${{ ...vorschau, item: v }} size=${44} /><span class="tiny b">${l.split(' – ')[0] === 'Nur Männchen' ? 'Nur Männchen' : l.split(' – ')[1]}</span></button>`)}</div>

        ${f.item === 'rtw' && html`<span class="tiny b">RETTUNGSDIENST</span><div class="card" style="padding:2px 14px">
          <label class="field">Fährt im Kreis<input list="kreise" value=${f.rd_kreis} placeholder="z. B. Schleswig-Flensburg" onInput=${e => set('rd_kreis', e.target.value)} /></label>
          <datalist id="kreise">${KREISE_SH.map(x => html`<option value=${x} />`)}</datalist>
          <label class="field">Rettungswache<input value=${f.rd_wache} placeholder="optional" onInput=${e => set('rd_wache', e.target.value)} /></label>
          <label class="field">Funktion<input list="funktionen" value=${f.rd_funktion} placeholder="optional" onInput=${e => set('rd_funktion', e.target.value)} /></label>
          <datalist id="funktionen">${FUNKTIONEN.map(x => html`<option value=${x} />`)}</datalist></div>`}

        <span class="tiny b">WOHNORT</span>
        <div class="card" style="padding:2px 14px">
          <label class="field">Straße & Nr.<input value=${f.strasse} placeholder="optional" autocomplete="street-address" onInput=${e => set('strasse', e.target.value)} /></label>
          <label class="field">PLZ<input value=${f.plz} inputmode="numeric" maxlength="5" placeholder="24837" onInput=${e => set('plz', e.target.value)} /></label>
          <label class="field">Ort<input value=${f.ort} placeholder="Schleswig" onInput=${e => set('ort', e.target.value)} /></label></div>
        <span class="tiny">Mit Ort oder PLZ erscheint die Person auf der Karte. Die Straße macht die Position genauer, ist aber kein Muss.</span>

        <span class="tiny b">GEBURTSTAG & KONTAKT</span>
        <div class="card" style="padding:2px 14px">
          <label class="field">Geburtstag<input type="date" value=${f.geburtstag} onInput=${e => set('geburtstag', e.target.value)} /></label>
          ${f.geburtstag && html`<label class="field">Jahr unbekannt<input type="checkbox" checked=${!f.jahr_bekannt} onChange=${e => set('jahr_bekannt', !e.target.checked)} /></label>`}
          <label class="field">Telefon<input type="tel" value=${f.telefon} placeholder="optional" onInput=${e => set('telefon', e.target.value)} /></label>
          <label class="field">E-Mail<input type="email" value=${f.email} placeholder="optional" onInput=${e => set('email', e.target.value)} /></label></div>
        ${f.geburtstag && html`<span class="tiny">🎂 Der Geburtstag landet automatisch im Kalender – mit Geschenkideen und Erinnerung am Vorabend.</span>`}
        <textarea class="input" placeholder="Notizen (z. B. Lieblingsessen, Kinder, Allergien beim Grillen …)" value=${f.notiz} onInput=${e => set('notiz', e.target.value)}></textarea>
        <button class="btn" disabled=${busy}>${busy ? 'Suche Ort …' : 'Speichern'}</button>
      </form>
      ${!neu && html`<button class="btn ghost small" onClick=${loeschen}>Kontakt löschen</button>`}</div>`;
  }

  return { KontakteKarte, Adressbuch, Kontakt, Avatar };
}
