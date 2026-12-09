export const APP_VERSION = 21;
// Startdaten aus Studienverlaufsplan (Modulhandbuch 02/2026) und BPO Anlage 4 (inkl. Änderung 41/2025)
// Schwerpunkt Pädagogik. gewicht = Gewicht für die Gesamtnote; benotet=false -> "bestanden/nicht bestanden".
export const MODULE_SEED = [
  // 1. Semester
  { code: 'BMRD-01', name: 'Berufliches Selbstverständnis im Rettungsdienst', semester: 1, cp: 5, gewicht: 0, benotet: false, pruefungsform: 'EP + B' },
  { code: 'BMRD-02', name: 'Medizin- und Rettungswissenschaften', semester: 1, cp: 7, gewicht: 0, benotet: false, pruefungsform: 'EP', zulassungsrelevant: true },
  { code: 'BMRD-09', name: 'Evidence Based Medicine', semester: 1, cp: 5, gewicht: 5, benotet: true, pruefungsform: 'KO' },
  { code: 'BMRD-03.1', name: 'Wissenschaftliches Arbeiten (Teil 1+2)', semester: 1, cp: 4, gewicht: 4, benotet: true, pruefungsform: 'H', zulassungsrelevant: true },
  { code: 'BMRD-12', name: 'Medizinische Grundlagen', semester: 1, cp: 10, gewicht: 0, benotet: false, pruefungsform: 'M', pauschal_angerechnet: true },
  // 2. Semester
  { code: 'BMRD-03.3', name: 'Wissenschaftliches Arbeiten (Teil 3)', semester: 2, cp: 3, gewicht: 3, benotet: true, pruefungsform: 'KO', zulassungsrelevant: true },
  { code: 'BMRD-04', name: 'Recht im Rettungsdienst', semester: 2, cp: 5, gewicht: 5, benotet: true, pruefungsform: 'ES' },
  { code: 'BMRD-10', name: 'Heilkundliche Maßnahmen', semester: 2, cp: 5, gewicht: 5, benotet: true, pruefungsform: 'KO' },
  { code: 'BMRD-11.1', name: 'Wahlpflichtbereich (Teil 1)', semester: 2, cp: 2, gewicht: 0, benotet: false, pruefungsform: '' },
  { code: 'BMRDB-15', name: 'Einführung in die Berufspädagogik', semester: 2, cp: 5, gewicht: 5, benotet: true, pruefungsform: 'ES' },
  { code: 'BMRD-13', name: 'Grundlagen der Notfallversorgung', semester: 2, cp: 10, gewicht: 0, benotet: false, pruefungsform: 'M', pauschal_angerechnet: true },
  // 3. Semester
  { code: 'BMRD-05', name: 'Digitalisierung im Rettungsdienst', semester: 3, cp: 5, gewicht: 5, benotet: true, pruefungsform: 'K90' },
  { code: 'BMRD-06', name: 'Diversity Management', semester: 3, cp: 5, gewicht: 0, benotet: false, pruefungsform: 'KO' },
  { code: 'BMRD-11.2', name: 'Wahlpflichtbereich (Teil 2)', semester: 3, cp: 4, gewicht: 0, benotet: false, pruefungsform: '' },
  { code: 'BMRDB-16', name: 'Einführung in die Didaktik und Methodik in der beruflichen Bildung', semester: 3, cp: 5, gewicht: 5, benotet: true, pruefungsform: 'ES' },
  { code: 'BMRD-14.1', name: 'Praxisphasen', semester: 3, cp: 10, gewicht: 0, benotet: false, pruefungsform: '', pauschal_angerechnet: true },
  // 4. Semester
  { code: 'BMRD-07', name: 'Forschungsmethodik', semester: 4, cp: 5, gewicht: 5, benotet: true, pruefungsform: 'H' },
  { code: 'BMRD-08', name: 'Qualitätsmanagement', semester: 4, cp: 5, gewicht: 5, benotet: true, pruefungsform: 'KO' },
  { code: 'BMRDB-17', name: 'Einführung in die Curriculaentwicklung und Lernortgestaltung', semester: 4, cp: 5, gewicht: 5, benotet: true, pruefungsform: 'KN' },
  { code: 'BMRDB-18', name: 'Berufspädagogik und Fachdidaktik Rettungsdienst', semester: 4, cp: 5, gewicht: 5, benotet: true, pruefungsform: 'H' },
  { code: 'BMRD-14.2', name: 'Praxisphasen', semester: 4, cp: 10, gewicht: 0, benotet: false, pruefungsform: '', pauschal_angerechnet: true },
  // 5. Semester
  { code: 'BMRDB-19.1', name: 'Theorie-Praxis-Transfer (Projektmanagement)', semester: 5, cp: 4, gewicht: 0, benotet: false, pruefungsform: 'EP' },
  { code: 'BMRDB-20', name: 'Reflexion und Beurteilung', semester: 5, cp: 5, gewicht: 5, benotet: true, pruefungsform: 'KO' },
  { code: 'BMRDB-21', name: 'Lehr-/Lernsituationen am Lernort Praxis', semester: 5, cp: 5, gewicht: 5, benotet: true, pruefungsform: 'KO' },
  { code: 'BMRDB-22', name: 'Lehr-/Lernsituationen in Bildungseinrichtungen', semester: 5, cp: 5, gewicht: 5, benotet: true, pruefungsform: 'KO' },
  { code: 'BMRD-14.3', name: 'Praxisphasen', semester: 5, cp: 10, gewicht: 0, benotet: false, pruefungsform: '', pauschal_angerechnet: true },
  // 6. Semester
  { code: 'BMRDB-19.2', name: 'Theorie-Praxis-Transfer (Innovations- und Transferprojekt)', semester: 6, cp: 4, gewicht: 4, benotet: true, pruefungsform: 'PA' },
  { code: 'BMRDB-23', name: 'Digitalisierung in der gesundheitsberuflichen Bildung', semester: 6, cp: 5, gewicht: 5, benotet: true, pruefungsform: 'KO' },
  { code: 'BMRD-24', name: 'Bachelorarbeit mit abschließendem Kolloquium', semester: 6, cp: 12, gewicht: 25, benotet: true, pruefungsform: 'BA' },
  { code: 'BMRD-14.4', name: 'Praxisphasen', semester: 6, cp: 10, gewicht: 0, benotet: false, pruefungsform: '', pauschal_angerechnet: true },
];

export const PRUEFUNGSFORM = {
  H: 'Hausarbeit', KO: 'Komplexe Aufgabe', ES: 'Einsendeaufgabe', EP: 'E-Portfolio', 'EP + B': 'E-Portfolio + Beratung',
  K90: 'Klausur 90 Min.', KN: 'Konzept', PA: 'Projektarbeit', M: 'Mündliche Prüfung', B: 'Beratung', BA: 'Bachelorarbeit',
};

// Dienstvorlagen
export const SHIFT_SEED = [
  { kuerzel: 'R24', start_zeit: '08:30', ende_zeit: '08:30', ruhezeit_danach: true },
  { kuerzel: 'R24-2', start_zeit: '08:00', ende_zeit: '08:00', ruhezeit_danach: true },
  { kuerzel: 'R12 Tag', start_zeit: '08:00', ende_zeit: '20:00', ruhezeit_danach: false },
  { kuerzel: 'R12 Nacht', start_zeit: '20:00', ende_zeit: '08:00', ruhezeit_danach: true },
  { kuerzel: 'R8', start_zeit: '07:00', ende_zeit: '15:30', ruhezeit_danach: false },
  { kuerzel: 'KTW 2', start_zeit: '06:30', ende_zeit: '17:30', ruhezeit_danach: false },
  { kuerzel: 'KTW 3 Tag', start_zeit: '08:00', ende_zeit: '19:00', ruhezeit_danach: false },
  { kuerzel: 'KTW 3 Nacht', start_zeit: '20:00', ende_zeit: '07:00', ruhezeit_danach: true },
  { kuerzel: 'KTW 4', start_zeit: '09:00', ende_zeit: '20:00', ruhezeit_danach: false },
  { kuerzel: 'R12-2 Nacht', start_zeit: '19:00', ende_zeit: '07:00', ruhezeit_danach: true },
  { kuerzel: 'Verfüger Tag', start_zeit: '07:00', ende_zeit: '19:00', ruhezeit_danach: false },
  { kuerzel: 'Verfüger Nacht', start_zeit: '19:00', ende_zeit: '07:00', ruhezeit_danach: true },
  { kuerzel: 'Praxistag', start_zeit: '08:00', ende_zeit: '16:00', ruhezeit_danach: false },
  { kuerzel: 'Besprechung', start_zeit: '09:00', ende_zeit: '11:00', ruhezeit_danach: false },
];

// Teilschritt-Vorlagen je Prüfungsart (Leitfaden Ostfalia: Format-Check vor Abgabe)
export const SCHRITTE = {
  H: ['Thema festlegen', 'Literatur recherchieren', 'Gliederung', 'Schreiben', 'Korrektur lesen', 'Format-Check nach Leitfaden', 'Abgabe'],
  KO: ['Aufgabenstellung verstehen', 'Material sammeln', 'Bearbeiten', 'Überarbeiten', 'Abgabe'],
  ES: ['Aufgabe lesen', 'Recherche', 'Ausarbeiten', 'Korrektur', 'Einsenden'],
  EP: ['Struktur anlegen', 'Einträge schreiben', 'Reflexion', 'Prüfen', 'Abgabe'],
  KN: ['Ausgangslage klären', 'Konzept entwerfen', 'Ausarbeiten', 'Korrektur', 'Abgabe'],
  PA: ['Projektplan', 'Durchführung', 'Dokumentation', 'Präsentation', 'Abgabe'],
  K90: ['Stoff sammeln', 'Zusammenfassung', 'Lernen', 'Probeklausur', 'Klausur'],
  M: ['Stoff sammeln', 'Lernen', 'Probe-Abfrage', 'Prüfung'],
  BA: ['Exposé', 'Literatur', 'Methodik', 'Schreiben', 'Korrektur', 'Format-Check nach Leitfaden', 'Abgabe', 'Kolloquium'],
  _: ['Planen', 'Bearbeiten', 'Prüfen', 'Abgabe'],
};

export const FORMAT_CHECK = [
  'Schrift 12 pt, 1,5-zeilig, Blocksatz mit Silbentrennung',
  'Fußnoten 10 pt, einzeilig',
  'Ränder: links 3,5 cm, sonst 2,5 cm',
  'Times New Roman, Calibri oder Arial',
  'Seitenzahlen 10 pt: vor dem Text römisch, ab Text arabisch',
  'Reihenfolge: Deckblatt, Verzeichnisse, Text, Literatur, ggf. Anhang, Ehrenwörtliche Erklärung',
  'Zitierweise mit Prüfenden abgestimmt',
  'KI-Nutzung mit Prompts angegeben (falls genutzt)',
];

export const TODO_LISTEN = [
  ['studium', 'Studium'], ['arbeit', 'Arbeit'], ['praxisanleiter', 'Arbeit › Praxisanleiter'], ['privat', 'Privat'], ['dlrg', 'DLRG'],
];

export const EVENT_TYPEN = {
  // Pastellfarben, Schrift überall dunkel für gute Lesbarkeit
  privat: { label: 'Privat', farbe: '#F4A7A7', text: '#3D1418' },          // Rot
  dienst: { label: 'Dienst', farbe: '#F7B8D4', text: '#3D1418' },          // Rosa/Pink
  dlrg: { label: 'DLRG', farbe: '#FBE38E', text: '#3D1418' },              // Gelb
  geburtstag: { label: 'Geburtstag', farbe: '#A9CBF2', text: '#3D1418' },  // Blau
  abgabe: { label: 'Abgabe', farbe: '#FBC28C', text: '#3D1418' },          // Orange
  urlaub: { label: 'Urlaub', farbe: '#CDB6EE', text: '#3D1418' },          // Lila
  arbeitsphase: { label: 'Arbeitsphase', farbe: '#B8E6D0', text: '#3D1418' }, // Mint
  schule: { label: 'Schule', farbe: '#6FA7AE', text: '#1F2A2C' },          // Petrol
  uni: { label: 'Uni-Präsenz', farbe: '#E7D3B3', text: '#3D1418' },        // Sand
  online: { label: 'Online-Termin', farbe: '#9AA8BC', text: '#1F2530' },   // Schiefer
  erste_hilfe: { label: 'Erste-Hilfe-Kurs', farbe: '#D9967A', text: '#3D1418' }, // Terrakotta
  sport: { label: 'Sport', farbe: '#8DBF7E', text: '#1F2E1B' },            // Grün
  ruhezeit: { label: 'Ruhezeit', farbe: '#ECE6E8', text: '#7A5C61' },      // Hellgrau
};

// Bernds Sprüche: [Stimmung][Frechheitsstufe 1-4]
export const BERND = {
  zufrieden: [
    ['Schön, dass du da bist. Heute wird gut.', 'Alles im Griff. Ich bin fast ein bisschen stolz.'],
    ['Läuft bei dir. Ich hab nichts zu meckern, und das ärgert mich.', 'Du bist im Plan. Wer bist du und was hast du mit Arlene gemacht?'],
    ['Alles erledigt? Dann darfst du heute ausnahmsweise leben.', 'Im Plan. Ich muss meinen Nachruf auf dich wohl verschieben.'],
    ['Gut gemacht. Gewöhn dich nicht dran.', 'Keine Ausreden heute. Respekt. Widerwillig.'],
  ],
  enttaeuscht: [
    ['Die geplante Arbeitsphase ist vorbei. Morgen klappt es bestimmt.', 'Heute war wohl nicht dein Tag. Ist okay.'],
    ['Ich bin nicht wütend. Nur enttäuscht.', 'Die Arbeitsphase hat auf dich gewartet. Sie wartet immer noch.'],
    ['Geplante Arbeitsphase verpasst. Ich trage das mal in dein Sündenregister ein.', 'Ich hab den Laptop schon warmgehalten. Umsonst.'],
    ['Verpasst. Schon wieder. Ich schreib es auf deinen Grabstein.', 'Wenn Ausreden ECTS gäben, wärst du schon fertig.'],
  ],
  wuetend: [
    ['Die Abgabe kommt näher. Lass uns heute ein Stück schaffen.', 'Nur noch wenige Tage. Kleine Schritte helfen.'],
    ['Abgabe in Sichtweite und du bei unter der Hälfte. Wir müssen reden.', 'Die Deadline rennt. Du gehst spazieren.'],
    ['Abgabe bald. Ich suche schon mal Blumen für dein Grab aus.', 'Deine Hausarbeit schreibt sich nicht von allein. Ich hab es getestet.'],
    ['Wenn du jetzt nicht anfängst, reanimiert dich auch kein R24 mehr.', 'Deadline. Panik. Los.'],
  ],
  dienst: [['Ich fahr heute mit. Pass auf dich und die anderen auf!', 'Dienst! Die Hausarbeit wartet, die Patienten nicht.', 'Blaulicht an, Uni aus. Komm gut durch den Dienst.']],
  ruhe: [['Ruhezeit. Schlaf dich aus, ich halte die Stellung.', 'Nach dem Dienst wird erst geschlafen. Ich bin heute leise.']],
  urlaub: [['Urlaubsmodus. Bitte nicht wecken.', 'Zzz … ich bin im Urlaub. Du auch.']],
  schonmodus: [['Heute ist Schonmodus. Pass auf dich auf.', 'Kein Druck heute. Ich bin da, wenn du mich brauchst.']],
};

// Kontaktstudienzeiten (Präsenz) für Kohorte BMRD 2026 W – aus den Kontaktstudienzeitplänen der Ostfalia
// (WiSe 2026/27 Stand 23.07.2025, SoSe 2027 Stand 03.08.2026, WiSe 2027/28 Stand 31.07.2026). Änderungen vorbehalten.
export const PRAESENZ_SEED = [
  ['2026-09-21', '2026-09-22', 'Ersti-Begrüßungstage'],
  ['2026-09-23', '2026-09-26', 'Uni-Präsenz 1. Semester'],
  ['2026-10-12', '2026-10-17', 'Uni-Präsenz 1. Semester'],
  ['2026-11-23', '2026-11-28', 'Uni-Präsenz 1. Semester'],
  ['2027-01-04', '2027-01-04', 'Start Prüfungszeitraum WiSe 26/27'],
  ['2027-03-08', '2027-03-13', 'Uni-Präsenz 2. Semester'],
  ['2027-04-05', '2027-04-10', 'Uni-Präsenz 2. Semester'],
  ['2027-05-10', '2027-05-14', 'Uni-Präsenz 2. Semester'],
  ['2027-06-07', '2027-06-12', 'Uni-Präsenz 2. Semester'],
  ['2027-06-14', '2027-06-14', 'Start Prüfungszeitraum SoSe 27'],
  ['2027-09-27', '2027-10-01', 'Uni-Präsenz 3. Semester'],
  ['2027-11-01', '2027-11-06', 'Uni-Präsenz 3. Semester'],
  ['2027-11-29', '2027-12-04', 'Uni-Präsenz 3. Semester (ggf. Teilgruppen)'],
  ['2028-01-03', '2028-01-03', 'Start Prüfungszeitraum WiSe 27/28'],
  ['2028-01-05', '2028-01-05', 'Uni-Termin 3. Semester'],
];

// Teilmodule (Lehr-/Lerngebiete) laut Modulhandbuch 02/2026
export const TEIL_SEED = {"BMRD-01": [{"nr": "1.1", "name": "Berufliche Selbstreflexion", "lp": 3, "pruefungsform": "EP"}, {"nr": "1.2", "name": "Studien- und Karriereberatung", "lp": 2, "pruefungsform": "B"}], "BMRD-02": [{"nr": "2.1", "name": "Einführung in die (notfall-)medizinische Wissenschaft", "lp": 3}, {"nr": "2.2", "name": "Einführung in die Rettungswissenschaften", "lp": 4}], "BMRD-03.1": [{"nr": "3.1", "name": "Erstellung wissenschaftlicher Arbeiten", "lp": 3}, {"nr": "3.2", "name": "Literatur- und Datenbankrecherche", "lp": 1}], "BMRD-03.3": [{"nr": "3.3", "name": "Einführung in die Forschungstheorien", "lp": 3}], "BMRD-04": [{"nr": "4.1", "name": "Privatrechtliche Rahmenbedingungen", "lp": 2}, {"nr": "4.2", "name": "Öffentlich-rechtliche und strafrechtliche Rahmenbedingungen", "lp": 3}], "BMRD-05": [{"nr": "5.1", "name": "Angewandte Nachrichtentechnik", "lp": 2.5}, {"nr": "5.2", "name": "Medizininformatik", "lp": 2.5}], "BMRD-06": [{"nr": "6.1", "name": "Interkulturelle Kompetenzen", "lp": 2.5}, {"nr": "6.2", "name": "Kommunikation und Konfliktlösung", "lp": 2.5}], "BMRD-07": [{"nr": "7.1", "name": "Qualitative Sozialforschung", "lp": 2}, {"nr": "7.2", "name": "Quantitative Sozialforschung", "lp": 3}], "BMRD-08": [{"nr": "8.1", "name": "Qualitäts- und klinisches Risikomanagement", "lp": 3}, {"nr": "8.2", "name": "Patient*innensicherheit", "lp": 2}], "BMRD-09": [{"nr": "9.1", "name": "Evidenzbasierte Notfallversorgung", "lp": 2}, {"nr": "9.2", "name": "Leitlinien, Richtlinien, Algorithmen", "lp": 3}], "BMRD-10": [{"nr": "10.1", "name": "Nichtpharmakologische Therapien", "lp": 2.5}, {"nr": "10.2", "name": "Pharmakologische Therapien", "lp": 2.5}], "BMRD-12": [{"nr": "12.1", "name": "Anatomie und Physiologie", "lp": 5}, {"nr": "12.2", "name": "Pathophysiologie", "lp": 5}], "BMRD-13": [{"nr": "13.1", "name": "Erkennung, Erfassung und Bewertung von Notfallsituationen", "lp": 5}, {"nr": "13.2", "name": "Auswahl, Durchführung und Auswertung rettungsdienstlicher Maßnahmen", "lp": 5}], "BMRDB-15": [{"nr": "15.1", "name": "Grundlagen und Grundbegriffe der Berufspädagogik", "lp": 2}, {"nr": "15.2", "name": "Theorien und Bedingungen des Lernens in der beruflichen Bildung", "lp": 3}], "BMRDB-16": [{"nr": "16.1", "name": "Didaktik", "lp": 2}, {"nr": "16.2", "name": "Methodik", "lp": 3}], "BMRDB-17": [{"nr": "17.1", "name": "Akteur*innen, Lernorte und Lernortkooperation", "lp": 3}, {"nr": "17.2", "name": "Curriculaentwicklung", "lp": 2}], "BMRDB-18": [{"nr": "18.1", "name": "Berufspädagogik Rettungsdienst", "lp": 2}, {"nr": "18.2", "name": "Fachdidaktik im Rettungsdienst", "lp": 3}], "BMRDB-19.1": [{"nr": "19.1", "name": "Projektmanagement", "lp": 4}], "BMRDB-19.2": [{"nr": "19.2", "name": "Innovations- und Transferprojekt", "lp": 4}], "BMRDB-20": [{"nr": "20.1", "name": "Reflexive pädagogische Professionalität", "lp": 3}, {"nr": "20.2", "name": "Lernprozessevaluation, Leistungsbeurteilung und Lernberatung", "lp": 2}], "BMRDB-21": [{"nr": "21.1", "name": "Theoriegeleitete Vorbereitung, Durchführung und Nachbereitung von Lehr-/Lernsituationen", "lp": 3}, {"nr": "21.2", "name": "Simulation", "lp": 2}], "BMRDB-22": [{"nr": "22.1", "name": "Theoriegeleitete Vorbereitung, Durchführung und Nachbereitung von Lehr-/Lernsituationen", "lp": 2}, {"nr": "22.2", "name": "Microteaching", "lp": 3}], "BMRDB-23": [{"nr": "23.1", "name": "Grundlagen und Voraussetzungen digitalen Lehrens und Lernens", "lp": 2}, {"nr": "23.2", "name": "Gestaltung digitaler Lehr- und Lernformate", "lp": 3}]};
