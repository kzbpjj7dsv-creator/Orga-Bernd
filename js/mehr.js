// Etappe 2: Finanzen, Stipendium, Steuern, Nachschlagen, Urlaub, Dozierende, Bernd & Outfits, Brainstorming
import { TOC_SH } from './toc-sh.js?v=23';

export function makeMehr(C) {
  const { html, useState, useEffect, useMemo, sb, Icon, Bernd, Back, toast, go, fmtDate, isoDate, addDays, dayStart, daysUntil, pad } = C;
  const eur = v => (Math.round(Number(v || 0) * 100) / 100).toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });
  const MON = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];

  // generischer Tabellen-Hook
  function useTable(table, order = 'created_at') {
    const [rows, setRows] = useState(null);
    const load = async () => { const r = await sb.from(table).select('*').order(order, { ascending: true }); if (r.error) toast('Fehler: ' + r.error.message); setRows(r.data || []); };
    useEffect(() => { load(); }, []);
    const save = async row => {
      const r = row.id ? await sb.from(table).update(row).eq('id', row.id).select().single() : await sb.from(table).insert(row).select().single();
      if (r.error) { toast('Fehler: ' + r.error.message); return null; }
      setRows(x => row.id ? x.map(y => y.id === row.id ? r.data : y) : [...(x || []), r.data]); return r.data;
    };
    const del = async id => { const r = await sb.from(table).delete().eq('id', id); if (r.error) return toast('Fehler: ' + r.error.message); setRows(x => x.filter(y => y.id !== id)); };
    return [rows, save, del, load];
  }
  const uid = async () => (await sb.auth.getUser()).data.user?.id;
  async function upload(bucket, folder, file) {
    const id = await uid(); const safe = file.name.replace(/[^\w.\-]+/g, '_');
    const path = `${id}/${folder ? folder + '/' : ''}${Date.now()}_${safe}`;
    const r = await sb.storage.from(bucket).upload(path, file, { upsert: false });
    if (r.error) { toast('Upload fehlgeschlagen: ' + r.error.message); return null; }
    return path;
  }
  async function openFile(bucket, path, page) {
    const w = window.open('', '_blank');
    const r = await sb.storage.from(bucket).createSignedUrl(path, 3600);
    if (r.error) { w?.close(); return toast('Fehler: ' + r.error.message); }
    const url = r.data.signedUrl + (page ? `#page=${page}` : '');
    if (w) w.location.href = url; else location.href = url;
  }
  const Loading = () => html`<div class="content"><div class="card small">Lade …</div></div>`;
  const Hero = ({ title, sub, back = '#/mehr', backLabel = 'Mehr', children }) => html`<div class="hero"><${Back} to=${back} label=${backLabel} /><h1>${title}</h1>${sub && html`<span class="sub">${sub}</span>`}${children}</div>`;
  const Seg = ({ opts, val, set }) => html`<div class="seg">${opts.map(o => html`<button class=${val === o ? 'on' : ''} onClick=${() => set(o)}>${o}</button>`)}</div>`;

  // ======================= FINANZEN =======================
  const KAT = ['Wohnen', 'Lebensmittel', 'Mobilität', 'Versicherungen & Verträge', 'Freizeit', 'Studium', 'Geschenke', 'Sonstiges'];
  const PAL = ['#B8323F', '#D9731A', '#008BA8', '#8152B5', '#A88A12', '#E66A8A', '#3E8E41', '#8A7F82'];
  const QUELLEN = [['gehalt_rd', 'Gehalt Rettungsdienst'], ['schule', 'Schule'], ['erste_hilfe', 'Erste-Hilfe-Kurse'], ['ehrenamt', 'Ehrenamt'], ['sonstiges', 'Sonstiges']];
  const STEUER = [['fahrtkosten', 'Fahrtkosten'], ['gebuehren', 'Studiengebühren & Beiträge'], ['buecher', 'Bücher & Lernmaterial'], ['technik', 'Laptop & Technik'], ['sonstiges', 'Sonstiges']];

  const fixInMonth = (f, y, m) => {
    const ab = new Date(f.gueltig_ab || '2000-01-01'), bis = f.gueltig_bis ? new Date(f.gueltig_bis) : null;
    const first = new Date(y, m, 1), last = new Date(y, m + 1, 0);
    if (ab > last || (bis && bis < first)) return 0;
    return f.intervall === 'jaehrlich' ? Number(f.betrag) / 12 : Number(f.betrag);
  };
  function monthData(tx, fix, y, m) {
    const inM = tx.filter(t => { const d = new Date(t.datum); return d.getFullYear() === y && d.getMonth() === m; });
    const ein = inM.filter(t => t.art === 'einnahme');
    const aus = inM.filter(t => t.art === 'ausgabe');
    const byKat = Object.fromEntries(KAT.map(k => [k, 0]));
    aus.forEach(t => { byKat[KAT.includes(t.kategorie) ? t.kategorie : 'Sonstiges'] += Number(t.betrag); });
    fix.forEach(f => { byKat[KAT.includes(f.kategorie) ? f.kategorie : 'Sonstiges'] += fixInMonth(f, y, m); });
    const byQ = Object.fromEntries(QUELLEN.map(([k]) => [k, 0]));
    ein.forEach(t => { byQ[t.quelle in byQ ? t.quelle : 'sonstiges'] += Number(t.betrag); });
    const sumE = Object.values(byQ).reduce((a, b) => a + b, 0), sumA = Object.values(byKat).reduce((a, b) => a + b, 0);
    return { byKat, byQ, sumE, sumA, inM };
  }
  function Donut({ data, size = 150 }) {
    const tot = data.reduce((a, d) => a + d.v, 0);
    if (!tot) return html`<div style=${`width:${size}px;height:${size}px;border-radius:50%;border:26px solid var(--soft);box-sizing:border-box`}></div>`;
    const cx = size / 2, R = size / 2 - 2, r = R - 26; let a = -Math.PI / 2; const P = (rad, ang) => [cx + rad * Math.cos(ang), cx + rad * Math.sin(ang)];
    const segs = data.filter(d => d.v > 0).map(d => {
      const b = a + 2 * Math.PI * d.v / tot * (d.v === tot ? 0.9999 : 1); const la = b - a > Math.PI ? 1 : 0;
      const [x1, y1] = P(R, a), [x2, y2] = P(R, b), [x3, y3] = P(r, b), [x4, y4] = P(r, a); a = b;
      return html`<path d=${`M${x1} ${y1}A${R} ${R} 0 ${la} 1 ${x2} ${y2}L${x3} ${y3}A${r} ${r} 0 ${la} 0 ${x4} ${y4}Z`} fill=${d.c} stroke="var(--card)" stroke-width="2"><title>${d.n}: ${eur(d.v)} (${Math.round(d.v / tot * 100)} %)</title></path>`;
    });
    return html`<svg width=${size} height=${size} viewBox=${`0 0 ${size} ${size}`} role="img" aria-label="Ausgaben nach Bereich">${segs}
      <text x=${cx} y=${cx - 2} text-anchor="middle" font-size="16" font-weight="900" fill="var(--text)" font-family="Nunito">${eur(tot)}</text>
      <text x=${cx} y=${cx + 15} text-anchor="middle" font-size="11" font-weight="700" fill="var(--muted)" font-family="Nunito">Ausgaben</text></svg>`;
  }
  function Finanzen() {
    const [tab, setTab] = useState('Monat'); const [ref, setRef] = useState(new Date());
    const [tx, saveTx, delTx] = useTable('transactions', 'datum'); const [fix, saveFix, delFix] = useTable('fixed_costs', 'titel');
    if (!tx || !fix) return html`<${Hero} title="Finanzen" /><${Loading} />`;
    const y = ref.getFullYear(), m = ref.getMonth(); const md = monthData(tx, fix, y, m);
    return html`<${Hero} title="Finanzen"><${Seg} opts=${['Monat', 'Jahr', 'Fixkosten']} val=${tab} set=${setTab} />
      ${tab !== 'Fixkosten' && html`<div class="between"><button class="back" onClick=${() => setRef(tab === 'Monat' ? new Date(y, m - 1, 1) : new Date(y - 1, 0, 1))}>‹</button><span class="b">${tab === 'Monat' ? MON[m] + ' ' + y : y}</span><button class="back" onClick=${() => setRef(tab === 'Monat' ? new Date(y, m + 1, 1) : new Date(y + 1, 0, 1))}>›</button></div>`}</${Hero}>
    <div class="content">
      ${tab === 'Monat' && html`
        <div class="row"><div class="stat"><span class="tiny b">Einnahmen</span><b>${eur(md.sumE)}</b></div><div class="stat"><span class="tiny b">Ausgaben</span><b>${eur(md.sumA)}</b></div>
          <div class="stat"><span class="tiny b">Gespart</span><b style=${`color:${md.sumE - md.sumA >= 0 ? 'var(--ok)' : 'var(--accent)'}`}>${eur(md.sumE - md.sumA)}</b></div></div>
        <div class="card row" style="align-items:center"><${Donut} data=${KAT.map((k, i) => ({ n: k, v: md.byKat[k], c: PAL[i] }))} />
          <div class="col" style="flex:1;gap:2px">${KAT.map((k, i) => html`<div class="row" style="gap:6px;min-height:19px"><i style=${`width:10px;height:10px;border-radius:3px;background:${PAL[i]};flex-shrink:0`}></i><span class="small" style="flex:1;color:var(--text)">${k}</span><span class="small b" style="color:var(--text)">${eur(md.byKat[k])}</span></div>`)}</div></div>
        <div class="card col"><span class="tiny b">EINNAHMEN</span>${QUELLEN.map(([k, l]) => html`<div class="between small" style="color:var(--text)"><span>${l}</span><b>${eur(md.byQ[k])}</b></div>`)}</div>
        <a class="btn" href="#/buchung">+ Einnahme oder Ausgabe</a>
        <span class="h2">Buchungen im ${MON[m]}</span>
        ${md.inM.length ? md.inM.slice().reverse().map(t => html`<div class="card between" style="padding:9px 12px"><div class="col" style="gap:1px"><span class="b small" style="color:var(--text)">${t.titel || (t.art === 'einnahme' ? QUELLEN.find(q => q[0] === t.quelle)?.[1] : t.kategorie)}</span><span class="tiny">${fmtDate(t.datum)}${t.fuer_stipendium ? ' · Stipendium' : ''}${t.fuer_steuer ? ' · Steuer' : ''}</span></div>
          <div class="row"><b style=${`color:${t.art === 'einnahme' ? 'var(--ok)' : 'var(--text)'}`}>${t.art === 'einnahme' ? '+' : '−'}${eur(t.betrag)}</b><button class="back" aria-label="Löschen" onClick=${() => confirm('Buchung löschen?') && delTx(t.id)}>✕</button></div></div>`) : html`<div class="card small">Noch keine Buchungen in diesem Monat. Fixkosten werden automatisch eingerechnet.</div>`}`}
      ${tab === 'Jahr' && (() => {
        const months = [...Array(12)].map((_, i) => monthData(tx, fix, y, i)); const sav = months.map(x => x.sumE - x.sumA);
        const mx = Math.max(1, ...sav.map(Math.abs)); const tE = months.reduce((a, x) => a + x.sumE, 0), tA = months.reduce((a, x) => a + x.sumA, 0);
        const yk = KAT.map((k, i) => ({ k, c: PAL[i], v: months.reduce((a, x) => a + x.byKat[k], 0) })).sort((a, b) => b.v - a.v);
        return html`<div class="row"><div class="stat"><span class="tiny b">Einnahmen</span><b>${eur(tE)}</b></div><div class="stat"><span class="tiny b">Ausgaben</span><b>${eur(tA)}</b></div><div class="stat"><span class="tiny b">Gespart</span><b style="color:var(--ok)">${eur(tE - tA)}</b></div></div>
          <div class="card col"><span class="b small" style="color:var(--text)">Gespart pro Monat</span>
            <div class="row" style="gap:2px;align-items:flex-end;height:140px;border-bottom:1px solid var(--line)">${sav.map((s, i) => html`<div title=${`${MON[i]}: ${eur(s)}`} style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%">
              <div style=${`width:14px;height:${Math.max(2, Math.abs(s) / mx * 120)}px;border-radius:4px 4px 0 0;background:${s < 0 ? '#8A7F82' : i === new Date().getMonth() && y === new Date().getFullYear() ? '#B8323F' : '#E8A0AD'}`}></div></div>`)}</div>
            <div class="row" style="gap:2px">${MON.map(x => html`<span class="tiny" style="flex:1;text-align:center">${x[0]}</span>`)}</div>
            <span class="tiny">Grau = Monat mit mehr Ausgaben als Einnahmen.</span></div>
          <div class="card col"><span class="b small" style="color:var(--text)">Größte Ausgabenbereiche</span>${yk.slice(0, 5).map(x => html`<div class="row" style="gap:8px"><i style=${`width:10px;height:10px;border-radius:3px;background:${x.c}`}></i><span class="small" style="flex:1;color:var(--text)">${x.k}</span><b class="small" style="color:var(--text)">${eur(x.v)}</b></div>`)}</div>`;
      })()}
      ${tab === 'Fixkosten' && html`<${FixListe} fix=${fix} save=${saveFix} del=${delFix} />`}
    </div>`;
  }
  function FixListe({ fix, save, del }) {
    const [f, setF] = useState({ titel: '', kategorie: 'Wohnen', betrag: '', intervall: 'monatlich', tag: 1 });
    const sum = fix.reduce((a, x) => a + fixInMonth(x, new Date().getFullYear(), new Date().getMonth()), 0);
    const add = async e => { e.preventDefault(); if (!f.titel || !f.betrag) return; await save({ ...f, betrag: Number(String(f.betrag).replace(',', '.')), tag: +f.tag }); setF({ ...f, titel: '', betrag: '' }); };
    return html`<div class="stat"><span class="tiny b">Fixkosten pro Monat</span><b>${eur(sum)}</b></div>
      <div class="card" style="padding:2px 14px">${fix.length ? fix.map(x => html`<div class="between" style="min-height:48px;border-bottom:1px solid var(--line)"><div class="col" style="gap:0"><span class="b small" style="color:var(--text)">${x.titel}</span><span class="tiny">${x.kategorie} · ${x.intervall === 'jaehrlich' ? 'jährlich' : 'zum ' + x.tag + '.'}</span></div>
        <div class="row"><b class="small" style="color:var(--text)">${eur(x.betrag)}</b><button class="back" aria-label="Löschen" onClick=${() => confirm('Fixkosten löschen?') && del(x.id)}>✕</button></div></div>`) : html`<div class="small" style="padding:10px 0">Noch keine Fixkosten.</div>`}</div>
      <form class="card" style="padding:2px 14px" onSubmit=${add}><span class="tiny b" style="display:block;padding-top:10px">NEUE FIXKOSTEN</span>
        <label class="field">Was?<input value=${f.titel} placeholder="z. B. Miete" onInput=${e => setF({ ...f, titel: e.target.value })} /></label>
        <label class="field">Betrag (€)<input inputmode="decimal" value=${f.betrag} onInput=${e => setF({ ...f, betrag: e.target.value })} /></label>
        <label class="field">Kategorie<select value=${f.kategorie} onChange=${e => setF({ ...f, kategorie: e.target.value })}>${KAT.map(k => html`<option>${k}</option>`)}</select></label>
        <label class="field">Intervall<select value=${f.intervall} onChange=${e => setF({ ...f, intervall: e.target.value })}><option value="monatlich">monatlich</option><option value="jaehrlich">jährlich</option></select></label>
        <label class="field">Fällig am (Tag)<input type="number" min="1" max="31" value=${f.tag} onInput=${e => setF({ ...f, tag: e.target.value })} /></label>
        <div style="padding:10px 0"><button class="btn">Anlegen</button></div></form>`;
  }
  function Buchung() {
    const [art, setArt] = useState('ausgabe'); const [file, setFile] = useState(null); const [busy, setBusy] = useState(false);
    const [f, setF] = useState({ betrag: '', datum: isoDate(new Date()), kategorie: 'Lebensmittel', quelle: 'gehalt_rd', titel: '', notiz: '', fuer_stipendium: false, vom_stipendium_erstattet: false, fuer_steuer: false, steuer_kategorie: 'buecher', km: '' });
    const s = (k, v) => setF({ ...f, [k]: v });
    const submit = async e => {
      e.preventDefault(); if (!f.betrag) return toast('Bitte Betrag eingeben'); setBusy(true);
      let beleg_path = null; if (file) beleg_path = await upload('belege', String(new Date(f.datum).getFullYear()), file);
      const row = { art, betrag: Number(String(f.betrag).replace(',', '.')), datum: f.datum, titel: f.titel || null, notiz: f.notiz || null, beleg_path,
        ...(art === 'einnahme' ? { quelle: f.quelle } : { kategorie: f.kategorie, fuer_stipendium: f.fuer_stipendium, vom_stipendium_erstattet: f.vom_stipendium_erstattet, fuer_steuer: f.fuer_steuer, steuer_kategorie: f.fuer_steuer ? f.steuer_kategorie : null, km: f.km ? Number(f.km) : null }) };
      const r = await sb.from('transactions').insert(row); setBusy(false);
      if (r.error) return toast('Fehler: ' + r.error.message); toast('Gespeichert'); history.back();
    };
    return html`<${Hero} title="Neue Buchung" back="" backLabel="Zurück"><${Seg} opts=${['Ausgabe', 'Einnahme']} val=${art === 'ausgabe' ? 'Ausgabe' : 'Einnahme'} set=${v => setArt(v === 'Ausgabe' ? 'ausgabe' : 'einnahme')} /></${Hero}>
    <form class="content" onSubmit=${submit}>
      ${art === 'einnahme' ? html`<span class="b small">Woher?</span><div class="chips">${QUELLEN.map(([k, l]) => html`<button type="button" class=${'pill' + (f.quelle === k ? ' on' : '')} onClick=${() => s('quelle', k)}>${l}</button>`)}</div>`
      : html`<label class="card col" style="cursor:pointer;align-items:center;border:2px dashed var(--t-auf)"><span class="b small" style="color:var(--accent)">${file ? '📎 ' + file.name : 'Beleg fotografieren oder hochladen'}</span><input type="file" accept="image/*,application/pdf" capture="environment" style="display:none" onChange=${e => setFile(e.target.files[0])} /></label>`}
      <div class="card" style="padding:2px 14px">
        <label class="field">Betrag (€)<input inputmode="decimal" placeholder="0,00" value=${f.betrag} onInput=${e => s('betrag', e.target.value)} required /></label>
        <label class="field">Datum<input type="date" value=${f.datum} onInput=${e => s('datum', e.target.value)} /></label>
        <label class="field">${art === 'einnahme' ? 'Notiz' : 'Was?'}<input value=${art === 'einnahme' ? f.notiz : f.titel} placeholder=${art === 'einnahme' ? 'z. B. inkl. Nachtzuschläge' : 'z. B. Fachbuch'} onInput=${e => s(art === 'einnahme' ? 'notiz' : 'titel', e.target.value)} /></label>
        ${art === 'ausgabe' && html`<label class="field">Kategorie<select value=${f.kategorie} onChange=${e => s('kategorie', e.target.value)}>${KAT.map(k => html`<option>${k}</option>`)}</select></label>`}
      </div>
      ${art === 'ausgabe' && html`<div class="card" style="padding:2px 14px">
        <label class="field"><span class="col" style="gap:0">Fürs Stipendium<span class="tiny">erscheint unter Stipendium</span></span><input type="checkbox" checked=${f.fuer_stipendium} onChange=${e => s('fuer_stipendium', e.target.checked)} /></label>
        <label class="field"><span class="col" style="gap:0">Vom Stipendium erstattet<span class="tiny">zählt dann nicht für die Steuer</span></span><input type="checkbox" checked=${f.vom_stipendium_erstattet} onChange=${e => s('vom_stipendium_erstattet', e.target.checked)} /></label>
        <label class="field"><span class="col" style="gap:0">Für die Steuer<span class="tiny">landet in der Jahresübersicht</span></span><input type="checkbox" checked=${f.fuer_steuer} onChange=${e => s('fuer_steuer', e.target.checked)} /></label>
        ${f.fuer_steuer && html`<label class="field">Steuer-Kategorie<select value=${f.steuer_kategorie} onChange=${e => s('steuer_kategorie', e.target.value)}>${STEUER.map(([k, l]) => html`<option value=${k}>${l}</option>`)}</select></label>`}
        ${f.fuer_steuer && f.steuer_kategorie === 'fahrtkosten' && html`<label class="field">Kilometer<input inputmode="decimal" value=${f.km} onInput=${e => s('km', e.target.value)} /></label>`}
      </div>`}
      <button class="btn" disabled=${busy}>${busy ? 'Speichere …' : 'Speichern'}</button></form>`;
  }

  // ======================= STIPENDIUM =======================
  const semesterOf = d => { const x = new Date(d); const y = x.getFullYear(), m = x.getMonth(); return m >= 2 && m <= 8 ? `SoSe ${y}` : m >= 9 ? `WiSe ${y}/${String(y + 1).slice(2)}` : `WiSe ${y - 1}/${String(y).slice(2)}`; };
  function Stipendium() {
    const [tab, setTab] = useState('Ausgaben'); const [tx, saveTx] = useTable('transactions', 'datum'); const [docs, saveDoc, delDoc] = useTable('scholarship_docs', 'created_at');
    const [sem, setSem] = useState(semesterOf(new Date())); const [busy, setBusy] = useState(false);
    if (!tx || !docs) return html`<${Hero} title="Stipendium" /><${Loading} />`;
    const st = tx.filter(t => t.fuer_stipendium && semesterOf(t.datum) === sem);
    const sum = st.reduce((a, t) => a + Number(t.betrag), 0), erst = st.filter(t => t.vom_stipendium_erstattet).reduce((a, t) => a + Number(t.betrag), 0);
    const sems = [...new Set([semesterOf(new Date()), ...tx.filter(t => t.fuer_stipendium).map(t => semesterOf(t.datum)), ...docs.map(d => d.semester)])].sort();
    const up = async (ordner, file) => { if (!file) return; setBusy(true); const p = await upload('bescheide', `${sem.replace(/\W+/g, '_')}/${ordner}`, file); if (p) await saveDoc({ semester: sem, ordner, titel: file.name, storage_path: p }); setBusy(false); };
    const ORD = [['buchung', 'Buchungsbescheide'], ['zahlung', 'Zahlungsbescheide'], ['stunden', 'Stundenbescheide']];
    return html`<${Hero} title="Stipendium"><${Seg} opts=${['Ausgaben', 'Bescheide']} val=${tab} set=${setTab} />
      <label class="field" style="border:0">Semester<select value=${sem} onChange=${e => setSem(e.target.value)}>${sems.map(x => html`<option>${x}</option>`)}</select></label></${Hero}>
    <div class="content">${tab === 'Ausgaben' ? html`
      <div class="row"><div class="stat"><span class="tiny b">Ausgaben</span><b>${eur(sum)}</b></div><div class="stat"><span class="tiny b">Erstattet</span><b>${eur(erst)}</b><span class="tiny">offen: ${eur(sum - erst)}</span></div></div>
      ${st.length ? st.slice().reverse().map(t => html`<div class="card between" style="padding:10px 12px"><div class="col" style="gap:3px"><span class="b small" style="color:var(--text)">${t.titel || t.kategorie}</span><span class="tiny">${fmtDate(t.datum)}</span>
        <div class="chips">${t.vom_stipendium_erstattet ? html`<span class="chip ok">erstattet</span>` : html`<button class="chip dark" style="border:0;cursor:pointer" onClick=${() => saveTx({ id: t.id, vom_stipendium_erstattet: true })}>als erstattet markieren</button>`}${t.fuer_steuer && html`<span class="chip">Steuer</span>`}${t.beleg_path && html`<button class="chip" style="border:0;cursor:pointer" onClick=${() => openFile('belege', t.beleg_path)}>Beleg ansehen</button>`}</div></div><b style="color:var(--text)">${eur(t.betrag)}</b></div>`)
        : html`<div class="card small">Noch keine Stipendium-Ausgaben in diesem Semester. Leg eine Ausgabe an und setze den Haken „Fürs Stipendium“.</div>`}
      <a class="btn" href="#/buchung">Ausgabe mit Beleg erfassen</a>` : html`
      ${ORD.map(([k, l]) => { const ds = docs.filter(d => d.semester === sem && d.ordner === k); return html`<div class="card col">
        <div class="between"><span class="b" style="color:var(--text)">📁 ${l}</span><span class="tiny b">${ds.length} Datei${ds.length === 1 ? '' : 'en'}</span></div>
        ${ds.map(d => html`<div class="between" style="min-height:38px;border-top:1px solid var(--line)"><button class="back" style="font-weight:700;font-size:13px" onClick=${() => openFile('bescheide', d.storage_path)}>${d.titel}</button><button class="back" aria-label="Löschen" onClick=${async () => { if (confirm('Datei löschen?')) { await sb.storage.from('bescheide').remove([d.storage_path]); delDoc(d.id); } }}>✕</button></div>`)}
        <label class="btn small ghost" style="cursor:pointer">${busy ? 'Lädt hoch …' : '+ Hochladen (PDF oder Foto)'}<input type="file" accept="image/*,application/pdf" style="display:none" onChange=${e => up(k, e.target.files[0])} /></label></div>`; })}`}
    </div>`;
  }

  // ======================= STEUERN =======================
  function Steuern({ st }) {
    const [tx] = useTable('transactions', 'datum'); const [jahr, setJahr] = useState(new Date().getFullYear());
    const satz = st.profile?.settings?.km_satz ?? 0.30;
    if (!tx) return html`<${Hero} title="Steuern" /><${Loading} />`;
    const rel = tx.filter(t => t.fuer_steuer && !t.vom_stipendium_erstattet && new Date(t.datum).getFullYear() === jahr);
    const wert = t => t.steuer_kategorie === 'fahrtkosten' && t.km ? Number(t.km) * satz : Number(t.betrag);
    const sums = Object.fromEntries(STEUER.map(([k]) => [k, rel.filter(t => (t.steuer_kategorie || 'sonstiges') === k).reduce((a, t) => a + wert(t), 0)]));
    const total = Object.values(sums).reduce((a, b) => a + b, 0);
    const csv = () => {
      const rows = [['Datum', 'Kategorie', 'Beschreibung', 'Kilometer', 'Betrag (EUR)', 'Beleg']].concat(rel.map(t => [t.datum, STEUER.find(s => s[0] === t.steuer_kategorie)?.[1] || 'Sonstiges', t.titel || t.kategorie || '', t.km || '', wert(t).toFixed(2).replace('.', ','), t.beleg_path ? 'ja' : 'nein']));
      const blob = new Blob(['﻿' + rows.map(r => r.map(x => `"${String(x).replace(/"/g, '""')}"`).join(';')).join('\n')], { type: 'text/csv;charset=utf-8' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `Steuer_Studium_${jahr}.csv`; a.click();
    };
    return html`<${Hero} title="Steuern"><div class="between"><button class="back" onClick=${() => setJahr(jahr - 1)}>‹</button><span class="b">Jahr ${jahr}</span><button class="back" onClick=${() => setJahr(jahr + 1)}>›</button></div>
      <div class="row"><div class="stat"><span class="tiny b">Gesammelt</span><b>${eur(total)}</b><span class="tiny">ohne Erstattungen</span></div><div class="stat"><span class="tiny b">Belege</span><b>${rel.length}</b><span class="tiny">${rel.filter(t => !t.beleg_path).length} ohne Foto</span></div></div></${Hero}>
    <div class="content"><div class="card" style="padding:2px 14px">${STEUER.map(([k, l]) => html`<div class="between" style="min-height:48px;border-bottom:1px solid var(--line)"><span class="b small" style="color:var(--text)">${l}</span><b class="small" style="color:var(--text)">${eur(sums[k])}</b></div>`)}</div>
      <div class="card small">Fahrtkosten werden mit ${String(satz).replace('.', ',')} €/km gerechnet (in den Einstellungen änderbar). Ob und wie etwas absetzbar ist, klärst du am besten mit Steuerberatung oder Lohnsteuerhilfe.</div>
      <a class="btn ghost" href="#/buchung">+ Ausgabe oder Fahrt erfassen</a>
      <button class="btn" onClick=${csv}>Jahresübersicht exportieren (Excel/CSV)</button></div>`;
  }

  // ======================= NACHSCHLAGEN =======================
  function Nachschlagen() {
    const [docs, save, del] = useTable('documents', 'titel'); const [q, setQ] = useState(''); const [neu, setNeu] = useState(false);
    if (!docs) return html`<${Hero} title="Nachschlagen" /><${Loading} />`;
    const hits = q.length >= 2 ? docs.flatMap(d => (d.inhalt || []).filter(x => x.titel.toLowerCase().includes(q.toLowerCase())).map(x => ({ d, x }))) : [];
    const bereiche = [...new Set(docs.map(d => d.bereich))];
    return html`<${Hero} title="Nachschlagen"><input class="input" placeholder="In allen Dokumenten suchen, z. B. Anaphylaxie" value=${q} onInput=${e => setQ(e.target.value)} aria-label="Suchen" /></${Hero}>
    <div class="content">
      ${q.length >= 2 ? html`<span class="h2">${hits.length} Treffer</span>${hits.map(({ d, x }) => html`<button class="card between" style="cursor:pointer;text-align:left" onClick=${() => openFile('nachschlagen', d.storage_path, x.seite)}><div class="col" style="gap:0"><span class="b small" style="color:var(--text)">${x.titel}</span><span class="tiny">${d.titel}</span></div><span class="tiny">S. ${x.seite}</span></button>`)}`
      : html`${bereiche.map(b => html`<span class="tiny b">${b.toUpperCase()}</span>${docs.filter(d => d.bereich === b).map(d => html`<a class="card row" style="text-decoration:none;color:var(--text)" href=${'#/dokument/' + d.id}>
          <span style="width:40px;height:48px;border-radius:8px;background:#8C1C2B;color:#fff;font-size:10px;font-weight:900;display:flex;align-items:flex-end;justify-content:center;padding-bottom:6px;flex-shrink:0">PDF</span>
          <div class="col" style="gap:2px"><span class="b" style="font-size:14px">${d.titel}</span><span class="tiny">${d.stand ? 'Stand ' + new Date(d.stand).toLocaleDateString('de-DE') : ''} · ${(d.inhalt || []).length} Kapitel</span></div></a>`)}`)}
      ${!docs.length && html`<div class="card small">Noch keine Dokumente. Lade die Handlungsempfehlungen RD SH als PDF hoch – das Inhaltsverzeichnis wird automatisch ergänzt.</div>`}
      ${docs.some(d => d.stand && (new Date() - new Date(d.stand)) / 864e5 > 365) && html`<div class="card small">Bernd: Ein Dokument ist älter als ein Jahr. Schau mal, ob es eine neue Version gibt.</div>`}
      <button class="btn dashed" onClick=${() => setNeu(!neu)}>${neu ? 'Abbrechen' : '+ Dokument hinzufügen'}</button>
      ${neu && html`<${DokForm} save=${save} done=${() => setNeu(false)} />`}`}
    </div>`;
  }
  function DokForm({ save, done }) {
    const [f, setF] = useState({ titel: 'Handlungsempfehlungen RD Schleswig-Holstein', bereich: 'Rettungsdienst', stand: '2025-07-15', preset: 'sh' }); const [file, setFile] = useState(null); const [busy, setBusy] = useState(false);
    const submit = async e => {
      e.preventDefault(); if (!file) return toast('Bitte eine PDF-Datei wählen'); setBusy(true);
      const p = await upload('nachschlagen', '', file);
      if (p) { await save({ titel: f.titel, bereich: f.bereich, stand: f.stand || null, storage_path: p, inhalt: f.preset === 'sh' ? TOC_SH : [] }); toast('Dokument gespeichert'); done(); }
      setBusy(false);
    };
    return html`<form class="card" style="padding:2px 14px" onSubmit=${submit}>
      <label class="field">Vorlage<select value=${f.preset} onChange=${e => setF(e.target.value === 'sh' ? { titel: 'Handlungsempfehlungen RD Schleswig-Holstein', bereich: 'Rettungsdienst', stand: '2025-07-15', preset: 'sh' } : { titel: '', bereich: 'Studium', stand: '', preset: '' })}><option value="sh">Handlungsempfehlungen RD SH (v10.0)</option><option value="">Eigenes Dokument</option></select></label>
      <label class="field">Titel<input value=${f.titel} onInput=${e => setF({ ...f, titel: e.target.value })} required /></label>
      <label class="field">Bereich<input value=${f.bereich} onInput=${e => setF({ ...f, bereich: e.target.value })} required /></label>
      <label class="field">Stand<input type="date" value=${f.stand} onInput=${e => setF({ ...f, stand: e.target.value })} /></label>
      <label class="field">PDF<input type="file" accept="application/pdf" onChange=${e => setFile(e.target.files[0])} /></label>
      <div style="padding:10px 0"><button class="btn" disabled=${busy}>${busy ? 'Lädt hoch …' : 'Speichern'}</button></div></form>`;
  }
  function Dokument({ id }) {
    const [docs, save, del] = useTable('documents', 'titel'); const [g, setG] = useState(null); const [neu, setNeu] = useState({ titel: '', seite: '', gruppe: '' });
    if (!docs) return html`<${Hero} title="Dokument" back="#/nachschlagen" backLabel="Nachschlagen" /><${Loading} />`;
    const d = docs.find(x => x.id === id); if (!d) return html`<div class="content"><${Back} to="#/nachschlagen" label="Nachschlagen" /><div class="card">Nicht gefunden.</div></div>`;
    const gruppen = [...new Set((d.inhalt || []).map(x => x.gruppe || 'Inhalt'))]; const akt = g || gruppen[0];
    const fav = d.favoriten || []; const toggleFav = s => save({ id: d.id, favoriten: fav.includes(s) ? fav.filter(x => x !== s) : [...fav, s] });
    const list = (d.inhalt || []).filter(x => (x.gruppe || 'Inhalt') === akt);
    return html`<${Hero} title=${d.titel} back="#/nachschlagen" backLabel="Nachschlagen" sub=${d.stand ? 'Stand ' + new Date(d.stand).toLocaleDateString('de-DE') : ''}>
      ${gruppen.length > 1 && html`<${Seg} opts=${gruppen} val=${akt} set=${setG} />`}</${Hero}>
    <div class="content"><button class="btn" onClick=${() => openFile('nachschlagen', d.storage_path)}>PDF öffnen</button>
      ${fav.length > 0 && html`<span class="tiny b">FAVORITEN</span><div class="chips">${(d.inhalt || []).filter(x => fav.includes(x.seite)).map(x => html`<button class="pill" onClick=${() => openFile('nachschlagen', d.storage_path, x.seite)}>★ ${x.titel.replace(/^Algorithmus \d+ – /, '')}</button>`)}</div>`}
      <div class="card" style="padding:4px 14px">${list.map(x => html`<div class="row" style="min-height:44px;border-bottom:1px solid var(--line)">
        <button class="back" style="flex:1;font-weight:700;font-size:14px;text-align:left" onClick=${() => openFile('nachschlagen', d.storage_path, x.seite)}>${x.titel}</button>
        <span class="tiny">S. ${x.seite}</span><button class="back" aria-label="Favorit" style=${`color:${fav.includes(x.seite) ? '#B4413F' : 'var(--muted)'}`} onClick=${() => toggleFav(x.seite)}>${fav.includes(x.seite) ? '★' : '☆'}</button></div>`)}
        ${!list.length && html`<div class="small" style="padding:10px 0">Noch kein Inhaltsverzeichnis. Füge unten Kapitel hinzu.</div>`}</div>
      <form class="card row" style="flex-wrap:wrap" onSubmit=${e => { e.preventDefault(); if (!neu.titel || !neu.seite) return; save({ id: d.id, inhalt: [...(d.inhalt || []), { titel: neu.titel, seite: +neu.seite, gruppe: neu.gruppe || akt || 'Inhalt' }] }); setNeu({ titel: '', seite: '', gruppe: '' }); }}>
        <input class="input" style="flex:2;min-width:150px" placeholder="Kapitel" value=${neu.titel} onInput=${e => setNeu({ ...neu, titel: e.target.value })} aria-label="Kapitel" />
        <input class="input" style="flex:1;min-width:70px" placeholder="Seite" inputmode="numeric" value=${neu.seite} onInput=${e => setNeu({ ...neu, seite: e.target.value })} aria-label="Seite" /><button class="btn small">+</button></form>
      <span class="tiny">Tippen öffnet das PDF auf der richtigen Seite (je nach Browser). Die Inhalte bleiben im Original-PDF.</span>
      <button class="btn ghost small" onClick=${async () => { if (confirm('Dokument löschen?')) { await sb.storage.from('nachschlagen').remove([d.storage_path]); await del(d.id); go('#/nachschlagen'); } }}>Dokument löschen</button></div>`;
  }

  // ======================= URLAUB =======================
  const PACK = { Dokumente: ['Ausweis', 'Tickets / Buchung', 'Krankenversicherungskarte'], Kleidung: ['Kleidung für [Tage] Tage', 'Schlafsachen', 'Jacke'], Technik: ['Handy-Ladekabel', 'Powerbank'], 'Kosmetik & Apotheke': ['Kulturbeutel', 'Reiseapotheke'] };
  const TODO_U = ['Dienstfrei beantragen', 'Unterkunft buchen', 'Anreise planen', 'Abgaben vorher erledigen'];
  function Urlaube() {
    const [v, save] = useTable('vacations', 'start_datum'); const [f, setF] = useState({ reiseziel: '', start_datum: '', ende_datum: '' });
    if (!v) return html`<${Hero} title="Urlaube" /><${Loading} />`;
    const add = async e => {
      e.preventDefault(); if (!f.reiseziel || !f.start_datum || !f.ende_datum) return toast('Bitte alles ausfüllen');
      const ev = await sb.from('events').insert({ typ: 'urlaub', titel: 'Urlaub: ' + f.reiseziel, ort: f.reiseziel, ganztags: true, start_at: new Date(f.start_datum + 'T00:00').toISOString(), ende_at: addDays(new Date(f.ende_datum + 'T00:00'), 1).toISOString() }).select().single();
      const r = await save({ ...f, event_id: ev.data?.id }); if (r) { await seedVacation(r); go('#/urlaub/' + r.id); C.reloadStore?.(); }
    };
    return html`<${Hero} title="Urlaube" sub="Bernd geht in den Urlaubsmodus, wenn du es tust." />
    <div class="content">${v.slice().reverse().map(x => html`<a class="card between" style="text-decoration:none;color:var(--text)" href=${'#/urlaub/' + x.id}><div class="col" style="gap:1px"><span class="b">${x.reiseziel}</span><span class="tiny">${fmtDate(x.start_datum)} – ${fmtDate(x.ende_datum)}</span></div><span class="chip">${daysUntil(x.start_datum) > 0 ? 'in ' + daysUntil(x.start_datum) + ' T.' : daysUntil(x.ende_datum) >= 0 ? 'jetzt' : 'vorbei'}</span></a>`)}
      <form class="card" style="padding:2px 14px" onSubmit=${add}><span class="tiny b" style="display:block;padding-top:10px">NEUER URLAUB</span>
        <label class="field">Reiseziel<input value=${f.reiseziel} placeholder="z. B. Kopenhagen" onInput=${e => setF({ ...f, reiseziel: e.target.value })} /></label>
        <label class="field">Von<input type="date" value=${f.start_datum} onInput=${e => setF({ ...f, start_datum: e.target.value })} /></label>
        <label class="field">Bis<input type="date" value=${f.ende_datum} onInput=${e => setF({ ...f, ende_datum: e.target.value })} /></label>
        <div style="padding:10px 0"><button class="btn">Urlaub anlegen</button></div></form></div>`;
  }
  async function seedVacation(v) {
    const tage = Math.round((new Date(v.ende_datum) - new Date(v.start_datum)) / 864e5) + 1;
    const rows = [...TODO_U.map(t => ({ vacation_id: v.id, typ: 'todo', text: t })), ...Object.entries(PACK).flatMap(([k, arr]) => arr.map(t => ({ vacation_id: v.id, typ: 'pack', kategorie: k, text: t.replace('[Tage]', tage) })))];
    await sb.from('vacation_items').insert(rows);
  }
  function Urlaub({ id }) {
    const [vs, saveV, delV] = useTable('vacations', 'start_datum'); const [items, saveI, delI] = useTable('vacation_items', 'created_at');
    const [tab, setTab] = useState('Übersicht'); const [wetter, setWetter] = useState(null); const [neu, setNeu] = useState('');
    const v = vs?.find(x => x.id === id);
    useEffect(() => { if (v) ladeWetter(v, saveV).then(setWetter); }, [v?.id]);
    if (!vs || !items) return html`<${Hero} title="Urlaub" back="#/urlaube" backLabel="Urlaube" /><${Loading} />`;
    if (!v) return html`<div class="content"><${Back} to="#/urlaube" label="Urlaube" /><div class="card">Nicht gefunden.</div></div>`;
    const my = items.filter(i => i.vacation_id === v.id); const todos = my.filter(i => i.typ === 'todo'), pack = my.filter(i => i.typ === 'pack');
    const Item = ({ i }) => html`<div class="between" style="min-height:40px"><label class=${'check' + (i.erledigt ? ' done' : '')} style="flex:1"><input type="checkbox" checked=${i.erledigt} onChange=${e => saveI({ id: i.id, erledigt: e.target.checked })} /><span class="small b" style="color:var(--text)">${i.text}</span></label><button class="back" aria-label="Löschen" onClick=${() => delI(i.id)}>✕</button></div>`;
    const add = typ => async e => { e.preventDefault(); if (!neu.trim()) return; await saveI({ vacation_id: v.id, typ, text: neu.trim(), kategorie: typ === 'pack' ? 'Eigenes' : null }); setNeu(''); };
    const d = daysUntil(v.start_datum);
    return html`<${Hero} title=${v.reiseziel} back="#/urlaube" backLabel="Urlaube">
      <div class="row"><${Bernd} mood="urlaub" size=${80} /><div class="col"><span class="b small">${fmtDate(v.start_datum)} – ${fmtDate(v.ende_datum)}</span><span class="b" style="color:var(--t-stud)">${d > 0 ? `noch ${d} Tag${d === 1 ? '' : 'e'}` : daysUntil(v.ende_datum) >= 0 ? 'Gute Erholung!' : 'Vorbei – schön war’s?'}</span></div></div>
      <${Seg} opts=${['Übersicht', 'To-dos', 'Packliste']} val=${tab} set=${setTab} /></${Hero}>
    <div class="content">
      ${tab === 'Übersicht' && html`<div class="card col"><span class="b" style="color:var(--text)">Wetter am Reiseziel</span>
          ${!wetter ? html`<span class="small">Lade Wetter …</span>` : wetter.fehler ? html`<span class="small">${wetter.fehler}</span>` : html`<span class="tiny">${wetter.art}</span>
          <div class="row" style="gap:6px;overflow-x:auto">${wetter.tage.map(t => html`<div style="min-width:58px;background:var(--bg);border-radius:10px;padding:6px 4px;display:flex;flex-direction:column;align-items:center;gap:2px"><span class="tiny b">${t.label}</span><span style="font-size:18px">${t.icon}</span><span class="small b" style="color:var(--text)">${t.max}°</span><span class="tiny">${t.min}°</span></div>`)}</div>`}</div>
        <div class="card col"><div class="between"><span class="b" style="color:var(--text)">To-dos</span><span class="tiny b">${todos.filter(i => i.erledigt).length} / ${todos.length}</span></div>${todos.slice(0, 4).map(i => html`<${Item} i=${i} />`)}</div>
        <div class="card between"><span class="b" style="color:var(--text)">Packliste</span><span class="b" style="color:var(--t-stud)">${pack.filter(i => i.erledigt).length} / ${pack.length}</span></div>
        <button class="btn ghost small" onClick=${async () => { if (confirm('Urlaub löschen?')) { if (v.event_id) await sb.from('events').delete().eq('id', v.event_id); await delV(v.id); C.reloadStore?.(); go('#/urlaube'); } }}>Urlaub löschen</button>`}
      ${tab === 'To-dos' && html`<div class="card" style="padding:4px 14px">${todos.map(i => html`<${Item} i=${i} />`)}</div>
        <form class="row" onSubmit=${add('todo')}><input class="input" placeholder="Neues To-do" value=${neu} onInput=${e => setNeu(e.target.value)} aria-label="Neues To-do" /><button class="btn small">+</button></form>`}
      ${tab === 'Packliste' && html`${[...new Set(pack.map(i => i.kategorie))].map(k => html`<div class="card" style="padding:6px 14px"><span class="tiny b">${(k || '').toUpperCase()}</span>${pack.filter(i => i.kategorie === k).map(i => html`<${Item} i=${i} />`)}</div>`)}
        ${wetter?.kalt && html`<div class="card small">Bernd: Es wird kalt am Reiseziel. Mütze und warme Jacke einpacken!</div>`}${wetter?.regen && html`<div class="card small">Bernd: Regen ist angesagt. Regenjacke oder Schirm mitnehmen.</div>`}
        <form class="row" onSubmit=${add('pack')}><input class="input" placeholder="Eigener Punkt" value=${neu} onInput=${e => setNeu(e.target.value)} aria-label="Eigener Punkt" /><button class="btn small">+</button></form>`}
    </div>`;
  }
  const WICON = c => c <= 1 ? '☀️' : c <= 3 ? '⛅' : c <= 48 ? '🌫️' : c <= 67 ? '🌧️' : c <= 77 ? '🌨️' : c <= 82 ? '🌦️' : '⛈️';
  async function ladeWetter(v, saveV) {
    try {
      let { lat, lon } = v;
      if (lat == null) {
        const g = await (await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(v.reiseziel)}&count=1&language=de`)).json();
        if (!g.results?.length) return { fehler: 'Reiseziel nicht gefunden. Versuch es mit dem Stadtnamen.' };
        lat = g.results[0].latitude; lon = g.results[0].longitude; saveV({ id: v.id, lat, lon });
      }
      const start = new Date(v.start_datum), ende = new Date(v.ende_datum); const tageBis = daysUntil(v.start_datum);
      let url, art;
      if (tageBis <= 14 && daysUntil(v.ende_datum) >= 0) {
        url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&daily=weathercode,temperature_2m_max,temperature_2m_min,precipitation_sum&timezone=auto&forecast_days=16`; art = 'Vorhersage';
      } else {
        const ys = new Date(start); ys.setFullYear(ys.getFullYear() - 1); const ye = new Date(ende); ye.setFullYear(ye.getFullYear() - 1);
        if (ye > new Date()) return { fehler: 'Zu weit in der Zukunft für eine Vorhersage.' };
        url = `https://archive-api.open-meteo.com/v1/archive?latitude=${lat}&longitude=${lon}&start_date=${isoDate(ys)}&end_date=${isoDate(ye)}&daily=weathercode,temperature_2m_max,temperature_2m_min,precipitation_sum&timezone=auto`;
        art = 'Typische Werte: so war das Wetter im selben Zeitraum letztes Jahr. Die echte Vorhersage erscheint ca. 2 Wochen vor Abreise.';
      }
      const w = (await (await fetch(url)).json()).daily; if (!w) return { fehler: 'Wetter gerade nicht verfügbar.' };
      let tage = w.time.map((t, i) => ({ t, max: Math.round(w.temperature_2m_max[i]), min: Math.round(w.temperature_2m_min[i]), icon: WICON(w.weathercode[i]), regen: w.precipitation_sum[i] }));
      if (art === 'Vorhersage') tage = tage.filter(x => x.t >= v.start_datum && x.t <= v.ende_datum);
      tage = tage.slice(0, 14).map(x => ({ ...x, label: new Date(x.t).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric' }) }));
      return { art, tage, kalt: tage.some(x => x.min < 5), regen: tage.filter(x => x.regen > 2).length >= 2 };
    } catch (e) { return { fehler: 'Wetter gerade nicht verfügbar (offline?).' }; }
  }

  // ======================= DOZIERENDE =======================
  let avN = 0;
  const shade = (hex, f) => { const n = parseInt(hex.slice(1), 16); const c = [n >> 16, (n >> 8) & 255, n & 255].map(v => Math.max(0, Math.min(255, Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f)))); return '#' + c.map(v => v.toString(16).padStart(2, '0')).join(''); };
  function avatar(o = {}, size = 64) {
    const { g = 'w', skin = '#E9B99A', hair = 'long', hc = '#5A3A2A', top = 'blazer', tc = '#B8323F', glasses = false, beard = false, ear = false, ec = '#5B4636' } = o;
    const id = 'av' + (++avN); const sd = shade(skin, -0.18), sdd = shade(skin, -0.32), hl = shade(hc, 0.22), hd = shade(hc, -0.3), td = shade(tc, -0.25), tl = shade(tc, 0.12);
    let s = `<defs><clipPath id="${id}c"><circle cx="60" cy="60" r="58"/></clipPath>
      <radialGradient id="${id}f" cx="0.45" cy="0.4" r="0.65"><stop offset="0.55" stop-color="${skin}"/><stop offset="1" stop-color="${sd}"/></radialGradient>
      <linearGradient id="${id}n" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sdd}"/><stop offset="0.6" stop-color="${sd}"/></linearGradient>
      <linearGradient id="${id}h" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${hl}"/><stop offset="1" stop-color="${hd}"/></linearGradient>
      <linearGradient id="${id}t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${tl}"/><stop offset="1" stop-color="${td}"/></linearGradient>
      <linearGradient id="${id}b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FCE8E4"/><stop offset="1" stop-color="#F6CDD3"/></linearGradient></defs><g clip-path="url(#${id}c)">
      <rect width="120" height="120" fill="url(#${id}b)"/>`;
    const H = `url(#${id}h)`;
    // Haare hinten
    if (hair === 'long') s += `<path d="M37 48 C35 26 47 17 60 17 C73 17 85 26 83 48 C84 62 86 76 88 92 C80 97 71 95 68 89 L68 62 L52 62 L52 89 C49 95 40 97 32 92 C34 76 36 62 37 48Z" fill="${H}"/>`;
    if (hair === 'pony') s += `<path d="M74 30 C90 34 92 56 86 74 C84 82 80 84 78 80 C82 66 82 46 72 38Z" fill="${H}"/>`;
    if (hair === 'curly') s += [[38, 52, 9], [82, 52, 9], [36, 64, 8], [84, 64, 8], [40, 74, 7], [80, 74, 7]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${hd}"/>`).join('');
    // Hals & Oberkörper
    s += `<path d="M52 62 L52 84 Q60 90 68 84 L68 62Z" fill="url(#${id}n)"/>`;
    s += `<path d="M10 122 C12 100 28 89 50 84 Q60 92 70 84 C92 89 108 100 110 122Z" fill="url(#${id}t)"/>`;
    if (top === 'blazer') s += `<path d="M50 84 L60 106 L70 84 Q60 91 50 84Z" fill="#FFFFFF"/><path d="M53 85 L60 96 L67 85" fill="none" stroke="#E4DCDC" stroke-width="1.2"/>
      <path d="M48 85 L56 100 L52 104 L60 122 L44 122 L46 104 L42 98Z" fill="${td}" opacity="0.55"/><path d="M72 85 L64 100 L68 104 L60 122 L76 122 L74 104 L78 98Z" fill="${td}" opacity="0.55"/>
      <circle cx="58" cy="112" r="1.3" fill="${shade(tc, -0.5)}"/>`;
    if (top === 'hoodie') s += `<path d="M44 85 Q60 104 76 85 Q72 81 68 83 Q60 94 52 83 Q48 81 44 85Z" fill="${td}"/><path d="M55 94 Q54 102 55 108 M65 94 Q66 102 65 108" stroke="#F4EEEE" stroke-width="1.5" fill="none" stroke-linecap="round"/>`;
    if (top === 'kasack') s += `<path d="M50 84 L60 99 L70 84" fill="${td}" opacity="0.35"/><path d="M49 84 L60 100 L71 84" fill="none" stroke="${shade(tc, 0.35)}" stroke-width="1.6"/><rect x="72" y="104" width="13" height="10" rx="1.5" fill="none" stroke="${td}" stroke-width="1.2"/><path d="M76 104 v-5" stroke="#2C5AA0" stroke-width="1.6" stroke-linecap="round"/>`;
    if (top === 'shirt') s += `<path d="M50 84 Q60 93 70 84" fill="none" stroke="${td}" stroke-width="2.2"/>`;
    // Ohren & Gesicht
    s += `<ellipse cx="42.5" cy="50" rx="3.6" ry="6" fill="${sd}"/><ellipse cx="77.5" cy="50" rx="3.6" ry="6" fill="${sd}"/>`;
    s += `<path d="M43 44 C43 29 51 23 60 23 C69 23 77 29 77 44 C77 56 74 64 69 69 C66 72 63 74 60 74 C57 74 54 72 51 69 C46 64 43 56 43 44Z" fill="url(#${id}f)"/>`;
    if (ear) s += `<circle cx="42.5" cy="57.5" r="1.8" fill="#E0B44C"/><circle cx="77.5" cy="57.5" r="1.8" fill="#E0B44C"/>`;
    // Augenbrauen, Augen, Nase, Mund
    const bw = g === 'm' ? 2.2 : 1.6;
    s += `<path d="M47.5 42.2 Q52 39.6 56.5 41.6 M63.5 41.6 Q68 39.6 72.5 42.2" stroke="${hd}" stroke-width="${bw}" fill="none" stroke-linecap="round"/>`;
    for (const x of [52, 68]) s += `<ellipse cx="${x}" cy="48" rx="4.2" ry="2.5" fill="#FFFFFF"/><circle cx="${x}" cy="48" r="2.1" fill="${ec}"/><circle cx="${x}" cy="48" r="1" fill="#1A1212"/><circle cx="${x + 0.8}" cy="47.2" r="0.6" fill="#FFFFFF"/>
      <path d="M${x - 4.4} 47.6 Q${x} 44.6 ${x + 4.4} 47.6" stroke="#2A1A1A" stroke-width="${g === 'w' ? 1.4 : 0.9}" fill="none" stroke-linecap="round"/>`;
    s += `<path d="M60 49 Q58.6 56 57 58.4 Q60 60.4 63 58.4" stroke="${sdd}" stroke-width="1.1" fill="none" stroke-linecap="round" opacity="0.8"/>`;
    s += g === 'w' ? `<path d="M54.5 64.5 Q57 63 60 63.8 Q63 63 65.5 64.5 Q60 66 54.5 64.5Z" fill="#B85868"/><path d="M54.5 64.5 Q60 69.5 65.5 64.5 Q60 66 54.5 64.5Z" fill="#C96B7A"/>
      <ellipse cx="49" cy="57" rx="3.6" ry="2" fill="#E88A9A" opacity="0.28"/><ellipse cx="71" cy="57" rx="3.6" ry="2" fill="#E88A9A" opacity="0.28"/>`
      : `<path d="M55 64.6 Q60 67.6 65 64.6" stroke="${shade(skin, -0.42)}" stroke-width="1.5" fill="none" stroke-linecap="round"/>`;
    if (beard) s += `<path d="M43.5 50 C44 62 50 75 60 76 C70 75 76 62 76.5 50 C75 58 72 61 68 61.5 Q60 60 52 61.5 C48 61 45 58 43.5 50Z" fill="${H}" opacity="0.92"/><path d="M53 62.5 Q60 59.5 67 62.5 Q60 61.5 53 62.5Z" fill="${hd}"/><path d="M55.5 65 Q60 67 64.5 65" stroke="${shade(skin, -0.45)}" stroke-width="1.4" fill="none" stroke-linecap="round"/>`;
    // Haare vorne
    if (hair === 'long' || hair === 'bun' || hair === 'pony') s += `<path d="M42 47 C39 29 49 20 61 20 C73 20 81 29 78 47 C76 38 71 32 64 31 C57 35 50 37 44 40 C43 42 42.4 44.4 42 47Z" fill="${H}"/><path d="M50 26 C56 22 66 22 71 27" stroke="${shade(hc, 0.4)}" stroke-width="1.6" fill="none" opacity="0.45" stroke-linecap="round"/>`;
    if (hair === 'bun') s += `<ellipse cx="60" cy="16" rx="10" ry="8" fill="${H}"/><path d="M54 14 Q60 11 66 14" stroke="${shade(hc, 0.4)}" stroke-width="1.3" fill="none" opacity="0.45"/>`;
    if (hair === 'short') s += `<path d="M42.4 45 C41 29 50 21 60 21 C70 21 79 29 77.6 45 C76.6 39 75 35 72 33 C66 30.6 54 30.6 48 33 C45 35 43.4 39 42.4 45Z" fill="${H}"/><path d="M42.6 45 L44 52 L45 44Z M77.4 45 L76 52 L75 44Z" fill="${hd}"/><path d="M50 26 Q60 22 70 26" stroke="${shade(hc, 0.4)}" stroke-width="1.4" fill="none" opacity="0.4"/>`;
    if (hair === 'curly') s += [[44, 38, 7], [50, 30, 7.5], [60, 27, 8], [70, 30, 7.5], [76, 38, 7], [42, 47, 5.5], [78, 47, 5.5]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${H}"/><circle cx="${x - r * 0.3}" cy="${y - r * 0.35}" r="${r * 0.35}" fill="${shade(hc, 0.3)}" opacity="0.5"/>`).join('');
    if (hair === 'none') s += `<path d="M43 46 Q43 40 45 37 L44.5 50Z M77 46 Q77 40 75 37 L75.5 50Z" fill="${hc}" opacity="0.8"/><ellipse cx="54" cy="29" rx="6" ry="3" fill="#FFFFFF" opacity="0.18"/>`;
    if (glasses) s += `<circle cx="52" cy="48" r="5.8" fill="#FFFFFF" fill-opacity="0.12" stroke="#2E1E1E" stroke-width="1.5"/><circle cx="68" cy="48" r="5.8" fill="#FFFFFF" fill-opacity="0.12" stroke="#2E1E1E" stroke-width="1.5"/><path d="M57.8 47.4 Q60 46 62.2 47.4 M46.2 47 L43 45.5 M73.8 47 L77 45.5" stroke="#2E1E1E" stroke-width="1.4" fill="none"/>`;
    return `<svg width="${size}" height="${size}" viewBox="0 0 120 120" aria-hidden="true">${s}</g></svg>`;
  }
  const Avatar = ({ o, size }) => html`<span style="display:flex;flex-shrink:0" dangerouslySetInnerHTML=${{ __html: avatar(o, size) }}></span>`;
  C.avatar = avatar;
  function Dozierende({ st }) {
    const akt = st.profile?.settings?.semester || 1;
    const ms = st.modules.filter(m => m.semester <= akt + 1 && !m.code.startsWith('BMRD-14') && !m.code.startsWith('BMRD-11'));
    const teil = st.teil || [];
    const Karte = (x, titel, sub) => html`<a class="card row" style="text-decoration:none;color:var(--text)" href=${'#/dozent/' + x.id}><${Avatar} o=${x.dozent?.figur} size=${60} />
      <div class="col" style="gap:2px;flex:1"><span class="b" style="font-size:14px">${x.dozent?.name || 'Noch ohne Namen'}</span><span class="tiny">${titel} · ${sub}</span>${x.dozent?.spruch && html`<span class="small" style="font-style:italic;color:var(--text)">„${x.dozent.spruch}“</span>`}</div></a>`;
    return html`<${Hero} title="Dozierende" sub="Eine Figur pro Teilmodul, gestylt von dir" />
    <div class="content">${ms.map(m => { const ts = teil.filter(t => t.module_id === m.id).sort((a, b) => a.sort - b.sort);
      return ts.length ? html`<span class="h2" style="margin-top:4px">${m.name}</span>${ts.map(t => Karte(t, t.nr + ' ' + t.name, String(t.lp).replace('.', ',') + ' LP'))}` : Karte(m, m.name, m.code); })}</div>`;
    return html`<div class="content">${ms.map(m => html`<a class="card row" style="text-decoration:none;color:var(--text)" href=${'#/dozent/' + m.id}><${Avatar} o=${m.dozent?.figur} size=${60} />
      <div class="col" style="gap:2px;flex:1"><span class="b" style="font-size:14px">${m.dozent?.name || 'Noch ohne Namen'}</span><span class="tiny">${m.name} · ${m.code}</span>${m.dozent?.spruch && html`<span class="small" style="font-style:italic;color:var(--text)">„${m.dozent.spruch}“</span>`}</div></a>`)}</div>`;
  }
  function Kleiderschrank({ st, api, id }) {
    const tm = (st.teil || []).find(x => x.id === id);
    const m = tm ? { ...tm, name: tm.nr + ' ' + tm.name } : st.modules.find(x => x.id === id); const [fach, setFach] = useState('Frisur');
    const zurueck = tm ? '#/teil/' + tm.id : '#/dozierende';
    const [o, setO] = useState(() => ({ g: 'w', skin: '#E9B99A', hair: 'long', hc: '#5A3A2A', top: 'blazer', tc: '#B8323F', glasses: false, beard: false, ear: false, ...(m?.dozent?.figur || {}) }));
    const [name, setName] = useState(m?.dozent?.name || ''); const [spruch, setSpruch] = useState(m?.dozent?.spruch || '');
    if (!m) return html`<div class="content"><${Back} to="#/dozierende" label="Dozierende" /><div class="card">Nicht gefunden.</div></div>`;
    const Opt = ({ k, v, label, prev }) => html`<button class=${'card col'} style=${`align-items:center;gap:2px;padding:6px 2px;cursor:pointer;${o[k] === v ? 'border:2px solid var(--t-mehr)' : ''}`} onClick=${() => setO({ ...o, [k]: v })}><${Avatar} o=${{ ...o, ...prev, [k]: v }} size=${54} /><span class="tiny b">${label}</span></button>`;
    const Farben = ({ k, list }) => html`<div class="chips">${list.map(c => html`<button aria-label=${'Farbe ' + c} onClick=${() => setO({ ...o, [k]: c })} style=${`width:36px;height:36px;border-radius:18px;background:${c};border:${o[k] === c ? '3px solid var(--text)' : '2px solid #fff'};box-shadow:0 0 0 1px var(--line);cursor:pointer`}></button>`)}</div>`;
    const Tog = ({ k, label }) => html`<label class="field">${label}<input type="checkbox" checked=${o[k]} onChange=${e => setO({ ...o, [k]: e.target.checked })} /></label>`;
    const speichern = async () => { const tab = tm ? 'teilmodule' : 'modules'; await api.upsert(tab, { id: m.id, dozent: { ...(m.dozent || {}), name, spruch, figur: o } }, tm ? 'teil' : 'modules'); toast('Gespeichert'); go(zurueck); };
    return html`<div class="hero"><${Back} to=${zurueck} label=${tm ? 'Teilmodul' : 'Dozierende'} /><div class="row"><${Avatar} o=${o} size=${120} />
      <div class="col" style="flex:1;gap:6px"><div class="seg">${[['w', 'Weiblich'], ['m', 'Männlich']].map(([k, l]) => html`<button class=${o.g === k ? 'on' : ''} onClick=${() => setO({ ...o, g: k })}>${l}</button>`)}</div><span class="small b">${m.name}</span></div></div></div>
    <div class="content"><${Seg} opts=${['Frisur', 'Kleidung', 'Körper', 'Extras']} val=${fach} set=${setFach} />
      ${fach === 'Frisur' && html`<div class="tiles" style="grid-template-columns:repeat(3,minmax(0,1fr));gap:6px">${[['bun', 'Dutt'], ['pony', 'Zopf'], ['long', 'Lang'], ['short', 'Kurz'], ['curly', 'Locken'], ['none', 'Glatze']].map(([v, l]) => html`<${Opt} k="hair" v=${v} label=${l} />`)}</div><span class="b small">Haarfarbe</span><${Farben} k="hc" list=${['#2B1D18', '#5A3A2A', '#8A6A4A', '#C9A06A', '#C9C2B8', '#B8323F', '#E66A8A']} />`}
      ${fach === 'Kleidung' && html`<div class="tiles" style="grid-template-columns:repeat(4,minmax(0,1fr));gap:6px">${[['blazer', 'Sakko'], ['hoodie', 'Hoodie'], ['kasack', 'Kasack'], ['shirt', 'Shirt']].map(([v, l]) => html`<${Opt} k="top" v=${v} label=${l} />`)}</div><span class="b small">Farbe</span><${Farben} k="tc" list=${['#B8323F', '#5E3A4A', '#3D1418', '#008BA8', '#3E8E41', '#8152B5', '#E8590C', '#8A7F82']} />`}
      ${fach === 'Körper' && html`<span class="b small">Hautton</span><${Farben} k="skin" list=${['#F6D5BF', '#F1C7A8', '#E9B99A', '#C98E6A', '#A86B47', '#8D5A3B', '#5E3A26']} /><span class="b small">Augenfarbe</span><${Farben} k="ec" list=${['#5B4636', '#3A2A20', '#4A7A9C', '#5E8A5A', '#7A8A8C']} /><div class="card" style="padding:2px 14px"><${Tog} k="beard" label="Bart" /></div>`}
      ${fach === 'Extras' && html`<div class="card" style="padding:2px 14px"><${Tog} k="glasses" label="Brille" /><${Tog} k="ear" label="Ohrringe" /></div>`}
      <div class="card" style="padding:2px 14px"><label class="field">Name<input value=${name} placeholder="Name Dozent*in" onInput=${e => setName(e.target.value)} /></label><label class="field">Spruch<input value=${spruch} placeholder="z. B. Quellen, Quellen, Quellen!" onInput=${e => setSpruch(e.target.value)} /></label></div>
      <button class="btn" onClick=${speichern}>Speichern</button></div>`;
  }

  // ======================= BERND & OUTFITS =======================
  function stats(st) {
    const min = st.sessions.reduce((a, s) => a + (s.arbeit_min || 0), 0); const phasen = Math.floor(min / 45);
    const tage = new Set(st.sessions.filter(s => (s.arbeit_min || 0) > 0).map(s => isoDate(new Date(s.start_at))));
    let serie = 0; let d = dayStart(new Date()); if (!tage.has(isoDate(d))) d = addDays(d, -1);
    while (tage.has(isoDate(d))) { serie++; d = addDays(d, -1); }
    return { phasen, serie, note: st.modules.some(m => m.note != null) || st.tasks.some(t => t.note != null), urlaub: st.events.some(e => e.typ === 'urlaub') };
  }
  function Outfits({ st, api }) {
    const s = stats(st);
    const items = [['schal', 'Schal', true, 'Standard'], ['muetze', 'Mütze', s.phasen >= 5, `5 Arbeitsphasen · ${Math.min(s.phasen, 5)}/5`], ['kopfhoerer', 'Kopfhörer', s.serie >= 3, `3 Tage in Folge · ${Math.min(s.serie, 3)}/3`],
      ['sonne', 'Sonnenbrille', s.urlaub, 'Ersten Urlaub angelegt'], ['weste', 'Rettungsweste', s.phasen >= 20, `20 Arbeitsphasen · ${Math.min(s.phasen, 20)}/20`], ['hut', 'Doktorhut', s.note, 'Erste Note eingetragen']];
    const cur = st.profile?.bernd_outfit || 'schal';
    return html`<div class="hero"><${Back} to="#/mehr" label="Mehr" /><div class="row"><${Bernd} mood="zufrieden" size=${120} outfit=${cur} /><div class="col"><h1>Bernd</h1><span class="small b">${items.filter(i => i[2]).length} von ${items.length} freigeschaltet</span></div></div></div>
    <div class="content"><div class="row"><div class="stat"><span class="tiny b">Serie</span><b>${s.serie} Tage</b></div><div class="stat"><span class="tiny b">Arbeitsphasen</span><b>${s.phasen}</b></div></div>
      <div class="tiles" style="grid-template-columns:repeat(3,minmax(0,1fr));gap:8px">${items.map(([k, l, ok, cond]) => html`<button class="card col" disabled=${!ok} style=${`align-items:center;gap:2px;padding:8px 4px;cursor:${ok ? 'pointer' : 'default'};${cur === k ? 'border:2px solid var(--t-mehr)' : ''}`} onClick=${() => ok && api.saveProfile({ bernd_outfit: k })}>
        <span style=${`opacity:${ok ? 1 : 0.35}`}><${Bernd} mood="zufrieden" size=${68} outfit=${k} /></span><span class="small b" style="color:var(--text)">${ok ? '' : '🔒 '}${l}</span><span class="tiny" style="text-align:center">${cond}</span></button>`)}</div>
      <span class="tiny">Neue Outfits verdienst du dir mit Arbeitsphasen, Serien und Meilensteinen im Studium. Zählt die letzten 60 Tage.</span></div>`;
  }

  // ======================= BRAINSTORMING =======================
  const PICO = [['P', 'Population', 'z. B. Auszubildende NotSan'], ['I', 'Intervention', 'z. B. VR-Reanimationstraining'], ['C', 'Vergleich', 'z. B. Phantomtraining'], ['O', 'Outcome', 'z. B. Qualität der Thoraxkompressionen']];
  const ECLIPSE = [['E', 'Expectation (Ziel)', 'z. B. bessere Ausbildung'], ['C', 'Client group', 'z. B. Auszubildende NotSan'], ['L', 'Location', 'z. B. Rettungsdienstschulen'], ['I', 'Impact', 'z. B. Ausbildungsqualität'], ['P', 'Professionals', 'z. B. Lehrkräfte, Praxisanleitende'], ['SE', 'Service', 'z. B. Reanimationsunterricht']];
  const frage = (schema, b) => schema === 'PICO'
    ? `Führt ${b.I || '[Intervention]'} bei ${b.P || '[Population]'} im Vergleich zu ${b.C || '[Vergleich]'} zu ${b.O || '[Outcome]'}?`
    : `Wie beurteilen ${b.P || '[Professionals]'} die Auswirkungen von ${b.SE || '[Service]'}${b.L ? ' an/in ' + b.L : ''} auf ${b.I || '[Impact]'} bei ${b.C || '[Zielgruppe]'}${b.E ? ' im Hinblick auf ' + b.E : ''}?`;

  const claudePrompt = (idee, modul) => `Ich studiere Berufspädagogik und Management im Rettungsdienst (B.Sc., Schwerpunkt Pädagogik).${modul ? ` Die Idee gehört zum Modul „${modul}“.` : ''}
Bitte forme aus meiner Idee je eine wissenschaftliche Forschungsfrage nach dem PICO- und nach dem ECLIPSE-Schema. Schreib auf Deutsch, präzise und prüfbar formuliert.

Meine Idee: ${idee}

Antworte GENAU in diesem Format, ohne weiteren Text davor oder danach:
PICO
P: ...
I: ...
C: ...
O: ...
Frage: ...
ECLIPSE
E: ...
C: ...
L: ...
I: ...
P: ...
SE: ...
Frage: ...`;
  function parseClaude(txt) {
    const out = []; let cur = null;
    for (const raw of txt.split(/\r?\n/)) {
      const l = raw.replace(/^[\s*#>-]+/, '').replace(/\*\*/g, '').trim(); if (!l) continue;
      if (/^PICO\b/i.test(l) && !l.includes(':')) { cur = { schema: 'PICO', bausteine: {}, frage: '' }; out.push(cur); continue; }
      if (/^ECLIPSE\b/i.test(l) && !l.includes(':')) { cur = { schema: 'ECLIPSE', bausteine: {}, frage: '' }; out.push(cur); continue; }
      const m = l.match(/^([A-Za-zÄÖÜäöü]{1,8})\s*[:–-]\s*(.+)$/); if (!m || !cur) continue;
      const k = m[1].toUpperCase(); if (k === 'FRAGE' || k === 'FORSCHUNGSFRAGE') cur.frage = m[2].replace(/^[„"]|[“"]$/g, ''); else cur.bausteine[k] = m[2];
    }
    return out.filter(x => x.frage);
  }
  function Brainstorming({ st }) {
    const [ideas, save, del] = useTable('ideas', 'created_at'); const [rq] = useTable('research_questions', 'created_at'); const [txt, setTxt] = useState('');
    if (!ideas || !rq) return html`<${Hero} title="Brainstorming" /><${Loading} />`;
    const add = async e => { e.preventDefault(); if (!txt.trim()) return; const r = await save({ text: txt.trim() }); setTxt(''); if (r) go('#/idee/' + r.id); };
    return html`<div class="hero"><${Back} to="#/mehr" label="Mehr" /><div class="row" style="align-items:flex-end"><${Bernd} mood="zufrieden" size=${80} /><div class="bubble">Wirf deine Gedanken hier rein. Wir machen Forschungsfragen draus. Genial oder Quatsch, sortieren wir später.</div></div></div>
    <div class="content"><h1 style="margin:0;font-size:24px">Brainstorming</h1>
      <form class="row" onSubmit=${add}><input class="input" placeholder="Random Idee eintippen …" value=${txt} onInput=${e => setTxt(e.target.value)} aria-label="Neue Idee" /><button class="btn small" aria-label="Speichern">→</button></form>
      <span class="h2">Deine Ideen</span>
      ${ideas.slice().reverse().map(i => { const n = rq.filter(q => q.idea_id === i.id); const m = st.modules.find(x => x.id === i.module_id); return html`<a class="card col" style="text-decoration:none;color:var(--text)" href=${'#/idee/' + i.id}><span class="b" style="font-size:14px">${i.text}</span>
        <div class="chips"><span class="chip">${m ? m.name : 'keinem Modul zugeordnet'}</span><span class=${'chip' + (n.length ? ' dark' : '')}>${n.length ? n.length + ' Frage' + (n.length > 1 ? 'n' : '') + (n.some(q => q.favorit) ? ' · Favorit' : '') : 'neu'}</span></div></a>`; })}
      ${!ideas.length && html`<div class="card small">Noch keine Ideen. Einfach drauflos tippen!</div>`}</div>`;
  }
  function Idee({ st, id }) {
    const [ideas, saveI, delI] = useTable('ideas', 'created_at'); const [rq, saveQ, delQ] = useTable('research_questions', 'created_at');
    const [schema, setSchema] = useState('PICO'); const [b, setB] = useState({}); const [antwort, setAntwort] = useState('');
    if (!ideas || !rq) return html`<${Hero} title="Idee" back="#/brainstorming" backLabel="Brainstorming" /><${Loading} />`;
    const i = ideas.find(x => x.id === id); if (!i) return html`<div class="content"><${Back} to="#/brainstorming" label="Brainstorming" /><div class="card">Nicht gefunden.</div></div>`;
    const qs = rq.filter(q => q.idea_id === id); const felder = schema === 'PICO' ? PICO : ECLIPSE;
    const speichern = async () => { await saveQ({ idea_id: id, schema, bausteine: b, frage: frage(schema, b) }); setB({}); toast('Forschungsfrage gespeichert'); };
    return html`<div class="hero"><${Back} to="#/brainstorming" label="Brainstorming" /><span class="tiny b">DEINE IDEE</span><span style="font-size:18px;font-weight:900;line-height:1.25">${i.text}</span>
      <label class="field" style="border:0">Modul<select value=${i.module_id || ''} onChange=${e => saveI({ id, module_id: e.target.value || null })}><option value="">keines</option>${st.modules.map(m => html`<option value=${m.id}>${m.code} ${m.name}</option>`)}</select></label></div>
    <div class="content">
      ${qs.map(q => html`<div class="card col" style=${q.favorit ? 'border:2px solid var(--t-mehr)' : ''}><div class="between"><span class="b small" style="color:var(--text)">${q.schema}${q.ki_protokoll ? ' · mit Claude' : ''}</span>
        <div class="row"><button class="back" aria-label="Favorit" onClick=${() => saveQ({ id: q.id, favorit: !q.favorit })}>${q.favorit ? '★' : '☆'}</button><button class="back" aria-label="Kopieren" onClick=${() => { navigator.clipboard?.writeText(q.frage); toast('Kopiert'); }}>⧉</button><button class="back" aria-label="Löschen" onClick=${() => delQ(q.id)}>✕</button></div></div>
        <div class="chips">${Object.entries(q.bausteine || {}).filter(([, v]) => v).map(([k, v]) => html`<span class="chip">${k} ${v}</span>`)}</div>
        <span class="small b" style="color:var(--text);background:var(--bg);border-radius:10px;padding:8px 10px;line-height:1.4">„${q.frage}“</span></div>`)}
      <span class="h2">Neue Forschungsfrage</span>
      <${Seg} opts=${['PICO', 'ECLIPSE']} val=${schema} set=${v => { setSchema(v); setB({}); }} />
      <span class="tiny">${schema === 'PICO' ? 'PICO: für Fragen nach der Wirkung einer Intervention.' : 'ECLIPSE: für Fragen aus Versorgung, Organisation und Management.'}</span>
      <div class="card" style="padding:2px 14px">${felder.map(([k, l, ph]) => html`<label class="field"><span><b style="color:var(--accent)">${k}</b> ${l}</span><input value=${b[k] || ''} placeholder=${ph} onInput=${e => setB({ ...b, [k]: e.target.value })} /></label>`)}</div>
      <div class="card small" style="color:var(--text);line-height:1.4">„${frage(schema, b)}“</div>
      <button class="btn" onClick=${speichern}>Frage speichern</button>
      <span class="h2">Mit Claude formulieren</span>
      <div class="card col"><span class="small" style="color:var(--text)">1. Tippe auf den Button. Claude öffnet sich mit fertiger Anfrage zu deiner Idee – über dein normales Claude-Konto, ohne Zusatzkosten.</span>
        <a class="btn small" href=${'https://claude.ai/new?q=' + encodeURIComponent(claudePrompt(i.text, st.modules.find(m => m.id === i.module_id)?.name))} target="_blank" rel="noopener">Claude öffnen</a>
        <button class="back" style="justify-content:center;font-size:12px" onClick=${() => { navigator.clipboard?.writeText(claudePrompt(i.text, st.modules.find(m => m.id === i.module_id)?.name)); toast('Anfrage kopiert – in Claude einfügen'); }}>Falls die Anfrage nicht erscheint: hier kopieren und einfügen</button>
        <span class="small" style="color:var(--text)">2. Kopiere Claudes Antwort und füge sie hier ein:</span>
        <textarea class="input" placeholder="Antwort von Claude einfügen …" value=${antwort} onInput=${e => setAntwort(e.target.value)}></textarea>
        <button class="btn small" onClick=${uebernehmen}>Fragen übernehmen</button></div>
      <span class="tiny">Formulierungen bitte immer fachlich prüfen. Die App speichert Anfrage und Antwort, damit du die KI-Nutzung nach Leitfaden angeben kannst.</span>
      <button class="btn ghost small" onClick=${async () => { if (confirm('Idee mit allen Fragen löschen?')) { await delI(id); go('#/brainstorming'); } }}>Idee löschen</button></div>`;
  }


  // ======================= GESCHENKIDEEN =======================
  const nextBirthday = e => { const s = new Date(e.start_at); const t = dayStart(new Date()); let n = new Date(t.getFullYear(), s.getMonth(), s.getDate()); if (n < t) n = new Date(t.getFullYear() + 1, s.getMonth(), s.getDate()); return n; };
  const personOf = e => (e.titel || 'Geburtstag').replace(/^Geburtstag( von)?:?\s*/i, '').trim() || 'Geburtstag';
  const GST = [['idee', 'Idee'], ['gekauft', 'gekauft'], ['verpackt', 'verpackt'], ['verschenkt', 'verschenkt']];
  function Geschenke({ st }) {
    const [g] = useTable('gifts', 'created_at');
    const bds = st.events.filter(e => e.typ === 'geburtstag').map(e => ({ e, n: nextBirthday(e) })).sort((a, b) => a.n - b.n);
    return html`<${Hero} title="Geschenkideen" sub="Zu jedem Geburtstag im Kalender" />
    <div class="content">${bds.length ? bds.map(({ e, n }) => { const ideen = (g || []).filter(x => x.event_id === e.id); const d = daysUntil(n);
      return html`<a class="card between" style="text-decoration:none;color:var(--text)" href=${'#/geschenk/' + e.id}><div class="col" style="gap:1px"><span class="b">🎁 ${personOf(e)}</span><span class="tiny">${fmtDate(n)} · ${ideen.length} Idee${ideen.length === 1 ? '' : 'n'}${ideen.some(x => x.status !== 'idee') ? ' · Geschenk da ✓' : ''}</span></div>
        <span class=${'chip' + (d <= 14 && !ideen.some(x => x.status !== 'idee') ? ' dark' : '')}>${d === 0 ? 'heute!' : 'in ' + d + ' T.'}</span></a>`; })
      : html`<div class="card small">Noch keine Geburtstage. Trag einen im Kalender ein (Kategorie „Geburtstag“) – dann öffnet sich hier direkt die Geschenkliste.</div>`}
      <a class="btn ghost" href="#/eintrag">+ Geburtstag eintragen</a></div>`;
  }
  function Geschenk({ st, id }) {
    const [g, save, del] = useTable('gifts', 'created_at'); const [f, setF] = useState({ idee: '', budget: '', link: '' });
    const e = st.events.find(x => x.id === id);
    const [kontakt, setKontakt] = useState(null);
    useEffect(() => { sb.from('contacts').select('id').eq('event_id', id).maybeSingle().then(r => setKontakt(r.data)); }, [id]);
    if (!g) return html`<${Hero} title="Geschenk" back="#/geschenke" backLabel="Geschenkideen" /><${Loading} />`;
    if (!e) return html`<div class="content"><${Back} to="#/geschenke" label="Geschenkideen" /><div class="card">Geburtstag nicht gefunden.</div></div>`;
    const n = nextBirthday(e); const d = daysUntil(n); const ideen = g.filter(x => x.event_id === id); const person = personOf(e);
    const add = async ev => { ev.preventDefault(); if (!f.idee.trim()) return; await save({ event_id: id, person, status: 'idee', idee: f.idee.trim(), budget: f.budget ? Number(String(f.budget).replace(',', '.')) : null, link: f.link || null, jahr: n.getFullYear() }); setF({ idee: '', budget: '', link: '' }); };
    const weiter = x => { const i = GST.findIndex(s => s[0] === x.status); save({ id: x.id, status: GST[(i + 1) % GST.length][0] }); };
    const buchen = async x => { const betrag = prompt('Was hat das Geschenk gekostet? (€)', x.budget || ''); if (!betrag) return;
      const r = await sb.from('transactions').insert({ art: 'ausgabe', betrag: Number(String(betrag).replace(',', '.')), datum: isoDate(new Date()), kategorie: 'Geschenke', titel: `Geschenk für ${person}: ${x.idee}` });
      if (r.error) return toast('Fehler: ' + r.error.message); if (x.status === 'idee') save({ id: x.id, status: 'gekauft' }); toast('In Finanzen unter „Geschenke“ gebucht'); };
    const nichts = !ideen.some(x => x.status !== 'idee');
    return html`<${Hero} title=${'🎁 ' + person} back="#/geschenke" backLabel="Geschenkideen" sub=${`${fmtDate(n)} · ${d === 0 ? 'heute!' : 'noch ' + d + ' Tag' + (d === 1 ? '' : 'e')}`}>
      ${d <= 14 && nichts && html`<div class="row" style="align-items:flex-end"><${Bernd} mood=${d <= 3 ? 'wuetend' : 'zufrieden'} size=${64} /><div class="bubble">${d <= 3 ? 'Noch kein Geschenk und nur noch ' + d + ' Tage? Mutig.' : 'In ' + d + ' Tagen ist es so weit. Zeit, was zu besorgen!'}</div></div>`}</${Hero}>
    <div class="content">
      ${kontakt && html`<a class="chip" style="align-self:flex-start" href=${'#/kontakt/' + kontakt.id}>👤 Im Adressbuch öffnen</a>`}
      ${ideen.map(x => html`<div class="card col"><div class="between"><span class="b" style="color:var(--text)">${x.idee}</span><button class="back" aria-label="Löschen" onClick=${() => del(x.id)}>✕</button></div>
        <div class="chips"><button class=${'chip' + (x.status !== 'idee' ? ' ok' : '')} style="border:0;cursor:pointer" onClick=${() => weiter(x)}>${GST.find(s => s[0] === x.status)?.[1]} ›</button>${x.budget && html`<span class="chip">bis ${eur(x.budget)}</span>`}${x.link && html`<a class="chip" href=${x.link} target="_blank" rel="noopener">Link öffnen</a>`}
          <button class="chip" style="border:0;cursor:pointer" onClick=${() => buchen(x)}>als Ausgabe buchen</button></div></div>`)}
      ${!ideen.length && html`<div class="card small">Noch keine Idee. Was mag ${person} denn so?</div>`}
      <form class="card" style="padding:2px 14px" onSubmit=${add}><span class="tiny b" style="display:block;padding-top:10px">NEUE GESCHENKIDEE</span>
        <label class="field">Idee<input value=${f.idee} placeholder="z. B. Konzertkarten" onInput=${ev => setF({ ...f, idee: ev.target.value })} /></label>
        <label class="field">Budget (€)<input inputmode="decimal" value=${f.budget} onInput=${ev => setF({ ...f, budget: ev.target.value })} /></label>
        <label class="field">Link<input type="url" value=${f.link} placeholder="https://…" onInput=${ev => setF({ ...f, link: ev.target.value })} /></label>
        <div style="padding:10px 0"><button class="btn">Idee speichern</button></div></form></div>`;
  }

  return { useTable, upload, openFile, Hero, Seg, Loading, eur, Geschenke, Geschenk, seedVacation, Finanzen, Buchung, Stipendium, Steuern, Nachschlagen, Dokument, Urlaube, Urlaub, Dozierende, Kleiderschrank, Outfits, Brainstorming, Idee, avatar };
}
