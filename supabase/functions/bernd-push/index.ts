// Supabase Edge Function: Bernd schickt Push-Benachrichtigungen.
// Wird alle 15 Minuten per pg_cron aufgerufen. Geheimnisse liegen in der Tabelle app_secrets (nur service_role).
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const TZ = "Europe/Berlin";

const LINES: Record<string, string[][]> = {
  start: [["Gleich beginnt deine Arbeitsphase. Du schaffst das."], ["In 10 Minuten geht’s los. Laptop auf, Handy weg."], ["Arbeitsphase in 10 Minuten. Keine Ausreden, ich hab sie alle schon gehört."], ["10 Minuten. Dann wird gearbeitet. Ende der Diskussion."]],
  verpasst: [["Die geplante Arbeitsphase ist vorbei. Morgen klappt es bestimmt."], ["Ich bin nicht wütend. Nur enttäuscht."], ["Arbeitsphase verpasst. Ich trage das mal in dein Sündenregister ein."], ["Verpasst. Schon wieder. Ich schreib es auf deinen Grabstein."]],
  abgabe7: [["In einer Woche ist Abgabe: {t}. Du hast Zeit, nutz sie."], ["Noch 7 Tage bis „{t}“. Langsam wird’s ernst."], ["7 Tage bis „{t}“. Ich fang schon mal an, Kerzen zu kaufen."], ["7 Tage. „{t}“. Tick, tack."]],
  abgabe3: [["Noch 3 Tage bis „{t}“. Ein Schritt nach dem anderen."], ["3 Tage bis „{t}“. Wir müssen reden."], ["3 Tage bis „{t}“. Ich suche schon mal Blumen für dein Grab aus."], ["3 Tage. „{t}“. Panik ist jetzt angebracht."]],
  abgabe1: [["Morgen ist Abgabe: „{t}“. Du packst das!"], ["Morgen! „{t}“! Letzte Kurve."], ["Morgen ist „{t}“ fällig. Wenn nicht jetzt, reanimiert dich auch kein R24 mehr."], ["MORGEN. „{t}“. Los."]],
  alarm: [["Morgen ist „{t}“ fällig. Tipp mich an, damit ich weiß, dass du es gesehen hast."], ["„{t}“ ist morgen fällig! Antippen = gesehen, sonst melde ich mich wieder."], ["„{t}“ ist morgen fällig. Ich klingel so lange, bis du mich antippst. Versprochen."], ["MORGEN: „{t}“. Antippen. Sofort. Sonst komme ich wieder."]],
  gehalt: [["Neuer Monat! Trag dein Gehalt in Finanzen ein."], ["Monatsanfang: Gehalt eintragen, sonst rechne ich mit null."], ["Neuer Monat. Gehalt eintragen, bevor ich deine Finanzen schätze."], ["Gehalt. Eintragen. Jetzt."]],
};
const line = (k: string, frech: number, t = "") => { const l = LINES[k][Math.min(Math.max(frech, 1), 4) - 1]; return l[Math.floor(Math.random() * l.length)].replace("{t}", t); };

function local(d: Date) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(d).map(x => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, hour: +p.hour % 24, min: +p.minute, day: +p.day };
}
const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const hm = (d: string) => new Intl.DateTimeFormat("de-DE", { timeZone: TZ, hour: "2-digit", minute: "2-digit" }).format(new Date(d));
// Findet ein Termin (auch wiederholt) am lokalen Datum `tag` (YYYY-MM-DD) statt?
function amTag(e: any, tag: string) {
  const s = local(new Date(e.start_at)).date;
  if (!e.wiederholung) return s === tag;
  if (tag < s) return false;
  const p = Object.fromEntries(String(e.wiederholung).split(";").map((x: string) => x.split("=")));
  const iv = +(p.INTERVAL || 1); const diff = daysBetween(s, tag);
  if (p.UNTIL && tag > p.UNTIL) return false;
  if (p.FREQ === "DAILY") return diff % iv === 0;
  if (p.FREQ === "WEEKLY") return diff % 7 === 0 && (diff / 7) % iv === 0;
  if (p.FREQ === "MONTHLY") return s.slice(8) === tag.slice(8);
  if (p.FREQ === "YEARLY") return s.slice(5) === tag.slice(5);
  return false;
}

const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info" };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const { data: sec } = await sb.from("app_secrets").select("key,value");
  const S = Object.fromEntries((sec || []).map((r: any) => [r.key, r.value]));
  webpush.setVapidDetails("mailto:bernd@example.com", S.vapid_public, S.vapid_private);
  const body = await req.json().catch(() => ({}));

  // Arbeitsphase-Timer: fällige Phasenwechsel verschicken (Aufruf jede Minute per pg_cron, nur wenn etwas fällig ist)
  if (body.timer) {
    if (req.headers.get("x-bernd-secret") !== S.cron_secret) return new Response("forbidden", { status: 403 });
    const { data: due } = await sb.from("timer_pushes").delete().lte("due_at", new Date(Date.now() + 20e3).toISOString()).select("*");
    const frisch = (due || []).filter((d: any) => Date.now() - Date.parse(d.due_at) < 10 * 6e4); // Altes nicht nachträglich schicken
    let n = 0;
    for (const uid of [...new Set(frisch.map((d: any) => d.user_id))]) {
      const letzte = frisch.filter((d: any) => d.user_id === uid).sort((a: any, b: any) => Date.parse(b.due_at) - Date.parse(a.due_at))[0];
      const { data: ss } = await sb.from("push_subscriptions").select("*").eq("user_id", uid);
      const m = { title: letzte.title, body: letzte.body, url: "./#/timer", tag: "bernd-timer", timer: true };
      for (const s of ss || []) {
        try { await webpush.sendNotification({ endpoint: s.endpoint, keys: s.keys }, JSON.stringify(m), { urgency: "high", TTL: 300 }); n++; }
        catch (e: any) { if (e.statusCode === 404 || e.statusCode === 410) await sb.from("push_subscriptions").delete().eq("id", s.id); }
      }
    }
    return new Response(JSON.stringify({ ok: true, timer: true, sent: n }), { headers: { "content-type": "application/json" } });
  }

  // Testalarm: entweder vom Server (cron_secret) oder aus der App (angemeldete Person, nur an die eigenen Geräte)
  if (body.test) {
    let uid: string | null = null;
    if (req.headers.get("x-bernd-secret") === S.cron_secret) uid = body.user_id || null;
    else {
      const token = (req.headers.get("authorization") || "").replace(/^Bearer /i, "");
      const { data: u } = await sb.auth.getUser(token);
      if (!u?.user) return new Response("forbidden", { status: 403, headers: CORS });
      uid = u.user.id;
    }
    let q = sb.from("push_subscriptions").select("*"); if (uid) q = q.eq("user_id", uid);
    const { data: ts } = await q; let n = 0;
    const qk = `test:${Date.now()}`;
    const m = { title: "⏰ Testalarm von Bernd", body: "So sieht ein Alarm aus, wenn morgen etwas fällig ist. Tipp mich an, um ihn zu bestätigen.", url: "./#/aufgaben", alarm: true, quittung: qk, tag: qk };
    for (const s of ts || []) { try { await webpush.sendNotification({ endpoint: s.endpoint, keys: s.keys }, JSON.stringify(m), { urgency: "high" }); n++; } catch (_) { } }
    return new Response(JSON.stringify({ ok: true, test: true, sent: n }), { headers: { ...CORS, "content-type": "application/json" } });
  }
  if (req.headers.get("x-bernd-secret") !== S.cron_secret) return new Response("forbidden", { status: 403 });

  const now = new Date(); const L = local(now);
  const { data: subs } = await sb.from("push_subscriptions").select("*");
  const users = [...new Set((subs || []).map((s: any) => s.user_id))];
  let sent = 0;

  for (const uid of users) {
    const { data: prof } = await sb.from("profiles").select("settings").eq("id", uid).single();
    const set = prof?.settings || {}; const frech = set.schonmodus ? 1 : (set.bernd_frechheit || 3);
    const msgs: { key: string; title: string; body: string; url: string; alarm?: boolean; quittung?: string; tag?: string }[] = [];
    const alarmAn = set.alarm_morgen !== false;

    // Urlaub / Ruhezeit / Dienst gerade? Dann nur Abgabe-Erinnerungen, keine Arbeitsphasen-Meldungen
    const { data: evs } = await sb.from("events").select("typ,start_at,ende_at,von_bernd,titel,task_id,id")
      .eq("user_id", uid).gte("ende_at", new Date(now.getTime() - 864e5).toISOString()).lte("start_at", new Date(now.getTime() + 864e5).toISOString());
    const aktiv = (evs || []).filter((e: any) => Date.parse(e.start_at) <= now.getTime() && Date.parse(e.ende_at) > now.getTime());
    const still = aktiv.some((e: any) => ["urlaub", "ruhezeit", "dienst"].includes(e.typ));

    if (!still) {
      const { data: ses } = await sb.from("work_sessions").select("start_at,ende_at").eq("user_id", uid).gte("start_at", new Date(now.getTime() - 864e5).toISOString());
      // Läuft gerade ein Timer (Sitzung ohne Ende, höchstens 8 Stunden alt)? Dann keine Start-Erinnerung – sie arbeitet ja schon.
      const laeuft = (ses || []).some((s: any) => !s.ende_at && now.getTime() - Date.parse(s.start_at) < 8 * 36e5);
      // Start einer Arbeitsphase in 5–20 Minuten (nur erste Phase eines Blocks)
      const ap = (evs || []).filter((e: any) => e.typ === "arbeitsphase").sort((a: any, b: any) => Date.parse(a.start_at) - Date.parse(b.start_at));
      if (!laeuft) for (const e of ap) {
        const dt = (Date.parse(e.start_at) - now.getTime()) / 6e4;
        const vorher = ap.find((x: any) => Math.abs(Date.parse(x.ende_at) - Date.parse(e.start_at)) <= 25 * 6e4 && x.id !== e.id);
        if (dt > 5 && dt <= 20 && !vorher) msgs.push({ key: `start:${e.id}`, title: "Bernd", body: line("start", frech), url: "./#/timer" + (e.task_id ? "/" + e.task_id : "") });
      }
      // Verpasste Arbeitsphase (in den letzten 15–30 Minuten geendet, keine Sitzung)
      for (const e of ap) {
        const seit = (now.getTime() - Date.parse(e.ende_at)) / 6e4;
        if (seit < 0 || seit > 30) continue;
        const gearbeitet = (ses || []).some((s: any) => Date.parse(s.start_at) < Date.parse(e.ende_at) && (s.ende_at ? Date.parse(s.ende_at) : now.getTime()) > Date.parse(e.start_at));
        if (!gearbeitet) msgs.push({ key: `verpasst:${e.id}`, title: "Bernd ist enttäuscht", body: line("verpasst", frech), url: "./#/home" });
      }
    }

    // Abgabe-Erinnerungen um 9 Uhr (7, 3, 1 Tag vorher)
    if (L.hour === 9) {
      const { data: tasks } = await sb.from("tasks").select("id,titel,abgabe,status,erinnerungen_tage").eq("user_id", uid).eq("status", "offen").not("abgabe", "is", null);
      for (const t of tasks || []) {
        const d = daysBetween(L.date, local(new Date(t.abgabe)).date);
        const tage = t.erinnerungen_tage || set.erinnerungen_tage || [7, 3, 1];
        if (tage.includes(d) && [7, 3, 1].includes(d)) msgs.push({ key: `abgabe${d}:${t.id}`, title: d === 1 ? "Morgen ist Abgabe!" : `Abgabe in ${d} Tagen`, body: line(`abgabe${d}`, frech, t.titel), url: "./#/aufgaben" });
      }
      if (L.day === 1) msgs.push({ key: `gehalt:${L.date}`, title: "Bernd", body: line("gehalt", frech), url: "./#/buchung" });
    }

    // ALARM: Aufgabe, Abgabe oder To-do ist morgen fällig. Erst zur Alarm-Uhrzeit, dann alle 2 Stunden bis 22 Uhr,
    // bis der Alarm angetippt (quittiert) oder die Sache erledigt ist.
    const au = +(String(set.alarm_uhr || "10:00").split(":")[0]);
    const slot = L.hour === au || (set.alarm_nachhaken !== false && L.hour > au && L.hour <= 22 && (L.hour - au) % 2 === 0);
    if (alarmAn && slot) {
      const morgen = local(new Date(now.getTime() + 864e5)).date;
      const items: { id: string; titel: string; art: string; url: string }[] = [];
      const { data: ta } = await sb.from("tasks").select("id,titel,abgabe").eq("user_id", uid).eq("status", "offen").not("abgabe", "is", null)
        .gte("abgabe", new Date(now.getTime() - 864e5).toISOString()).lte("abgabe", new Date(now.getTime() + 3 * 864e5).toISOString());
      for (const t of ta || []) if (local(new Date(t.abgabe)).date === morgen) items.push({ id: t.id, titel: t.titel, art: "Abgabe", url: "./#/aufgaben" });
      const { data: td } = await sb.from("todos").select("id,titel").eq("user_id", uid).eq("erledigt", false).eq("faellig", morgen);
      for (const t of td || []) items.push({ id: t.id, titel: t.titel, art: "To-do", url: "./#/todos" });
      const { data: ab } = await sb.from("events").select("id,titel,start_at,wiederholung,task_id").eq("user_id", uid).eq("typ", "abgabe").is("task_id", null)
        .or(`wiederholung.not.is.null,and(start_at.gte.${new Date(now.getTime() - 2 * 864e5).toISOString()},start_at.lte.${new Date(now.getTime() + 3 * 864e5).toISOString()})`);
      for (const e of ab || []) if (amTag(e, morgen)) items.push({ id: e.id, titel: e.titel || "Abgabe", art: "Abgabe", url: "./#/kalender/" + morgen });
      const { data: qs } = await sb.from("alarm_quittungen").select("key").eq("user_id", uid).like("key", `alarm:%:${morgen}`);
      const ok = new Set((qs || []).map((x: any) => x.key));
      for (const it of items.slice(0, 6)) {
        const qk = `alarm:${it.id}:${morgen}`; if (ok.has(qk)) continue;
        msgs.push({ key: `${qk}:${L.hour}`, title: `⏰ Morgen fällig: ${it.art}`, body: line("alarm", frech, it.titel), url: it.url, alarm: true, quittung: qk, tag: qk });
      }
    }

    // Abend vor einem Dienst (20 Uhr): Packliste
    if (L.hour === 20) {
      const morgen = local(new Date(now.getTime() + 864e5)).date;
      const { data: ds } = await sb.from("events").select("id,titel,start_at").eq("user_id", uid).eq("typ", "dienst")
        .gte("start_at", new Date(now.getTime() + 2 * 36e5).toISOString()).lte("start_at", new Date(now.getTime() + 36 * 36e5).toISOString());
      for (const d of ds || []) if (local(new Date(d.start_at)).date === morgen)
        msgs.push({ key: `pack:${d.id}`, title: `Morgen ${d.titel || "Dienst"}`, body: frech >= 3 ? "Packliste checken! Ohne Ladekabel bist du morgen nur halb so lustig." : "Denk an deine Packliste für morgen.", url: "./#/packliste" });
    }
    // Erinnerung am Vorabend an alle Termine von morgen (Standard 20 Uhr, in den Einstellungen änderbar)
    const vh = +(String(set.vorabend_uhr || "20:00").split(":")[0]);
    if (set.vorabend !== false && L.hour === vh) {
      const morgen = local(new Date(now.getTime() + 864e5)).date;
      const { data: alle } = await sb.from("events").select("id,typ,titel,start_at,ganztags,wiederholung,ort").eq("user_id", uid)
        .or(`wiederholung.not.is.null,and(start_at.gte.${new Date(now.getTime() - 2 * 864e5).toISOString()},start_at.lte.${new Date(now.getTime() + 3 * 864e5).toISOString()})`);
      const morgenEv = (alle || []).filter((e: any) => !["arbeitsphase", "ruhezeit", "dienst", "abgabe"].includes(e.typ) && amTag(e, morgen));
      const geb = morgenEv.filter((e: any) => e.typ === "geburtstag"); const rest = morgenEv.filter((e: any) => e.typ !== "geburtstag")
        .sort((a: any, b: any) => (a.ganztags ? 0 : 1) - (b.ganztags ? 0 : 1) || Date.parse(a.start_at) - Date.parse(b.start_at));
      for (const g of geb) msgs.push({ key: `geb:${g.id}:${morgen}`, title: "Morgen ist Geburtstag 🎂", body: `${g.titel || "Jemand"} hat morgen Geburtstag. Geschenk schon da?`, url: "./#/geschenk/" + g.id });
      if (rest.length) {
        const txt = rest.slice(0, 4).map((e: any) => `${e.titel}${e.ganztags ? "" : " um " + hm(e.start_at)}${e.ort ? " (" + e.ort + ")" : ""}`).join(", ") + (rest.length > 4 ? ` und ${rest.length - 4} weitere` : "");
        msgs.push({ key: `vorabend:${morgen}`, title: rest.length === 1 ? "Morgen steht an" : `Morgen: ${rest.length} Termine`, body: txt, url: "./#/kalender/" + morgen });
      }
    }
    // Zertifikate: 90, 30, 7 Tage vor Ablauf (9 Uhr)
    if (L.hour === 9) {
      const { data: zs } = await sb.from("certificates").select("id,titel,gueltig_bis").eq("user_id", uid).not("gueltig_bis", "is", null);
      for (const z of zs || []) { const d = daysBetween(L.date, z.gueltig_bis);
        if ([90, 30, 7].includes(d)) msgs.push({ key: `zert${d}:${z.id}`, title: "Zertifikat läuft ab", body: `${z.titel} ist nur noch ${d} Tage gültig. ${d <= 7 ? "Jetzt aber schnell!" : "Rechtzeitig um die Verlängerung kümmern."}`, url: "./#/zertifikate" }); }
    }
    // Wochenrückblick: Sonntag 18 Uhr
    const wd = new Intl.DateTimeFormat("en-US", { timeZone: TZ, weekday: "short" }).format(now);
    if (wd === "Sun" && L.hour === 18) {
      const mo = new Date(now.getTime() - 6 * 864e5).toISOString();
      const { data: ws } = await sb.from("work_sessions").select("arbeit_min").eq("user_id", uid).gte("start_at", mo);
      const min = (ws || []).reduce((a: number, w: any) => a + (w.arbeit_min || 0), 0);
      msgs.push({ key: `woche:${L.date}`, title: "Dein Wochenrückblick", body: min >= 600 ? `${Math.round(min / 60)} Stunden gearbeitet. Ich bin beeindruckt!` : min > 0 ? `${Math.floor(min / 60)}:${String(min % 60).padStart(2, "0")} Stunden diese Woche. Da geht noch was.` : "Diese Woche keine einzige Arbeitsphase. Wir müssen reden.", url: "./#/rueckblick" });
    }

    for (const m of msgs) {
      const { error: dup } = await sb.from("notification_log").insert({ user_id: uid, key: m.key });
      if (dup) continue; // schon gesendet
      for (const s of (subs || []).filter((x: any) => x.user_id === uid)) {
        try { await webpush.sendNotification({ endpoint: s.endpoint, keys: s.keys }, JSON.stringify(m), m.alarm ? { urgency: "high" } : {}); sent++; }
        catch (e: any) { if (e.statusCode === 404 || e.statusCode === 410) await sb.from("push_subscriptions").delete().eq("id", s.id); }
      }
    }
  }
  return new Response(JSON.stringify({ ok: true, sent }), { headers: { "content-type": "application/json" } });
});
