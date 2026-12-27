/* Reprendre un planning tenu dans un tableur : Excel (.xlsx), CSV ou cellules collées. Rien n'est envoyé, rien n'est écrit avant l'accord.
   Deux formes : une ligne par réservation, ou une ligne par jour et une colonne par salle. Essais : tests/importer.test.js. */
(function (racine) {
  'use strict';
  const node = typeof require === 'function' && typeof module !== 'undefined', C = node ? require('./coeur.js') : racine.Coeur, Z = () => node ? require('./fflate.js') : racine.fflate;
  const plier = t => C.plier(String(t == null ? '' : t)).replace(/[^a-z0-9]+/g, ' ').trim(), p2 = n => String(n).padStart(2, '0'), blanc = v => v == null || String(v).trim() === '';

  /* ---------- Lire un fichier ---------- */
  const entites = t => t.replace(/&(lt|gt|amp|quot|apos|#x[0-9a-f]+|#\d+);/gi, (m, k) => ({ lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" }[k.toLowerCase()] || (k[0] === '#' ? String.fromCodePoint(k[1] === 'x' || k[1] === 'X' ? parseInt(k.slice(2), 16) : +k.slice(1)) : m)));
  const textes = x => (x.replace(/<rPh[\s\S]*?<\/rPh>/g, '').match(/<t(?:\s[^>]*)?>[\s\S]*?<\/t>/g) || []).map(q => entites(q.replace(/^<t[^>]*>|<\/t>$/g, ''))).join('');
  const colonne = ref => { let n = 0; for (const c of ref.replace(/\d+/g, '')) n = n * 26 + c.charCodeAt(0) - 64; return n - 1; };
  function lireXlsx(octets) {
    const F = Z(); let poids = 0; const f = F.unzipSync(octets, { filter: x => { if (!/^xl\/(workbook\.xml|sharedStrings\.xml|_rels\/workbook\.xml\.rels|worksheets\/[^/]+\.xml)$/.test(x.name)) return false; poids += x.originalSize; if (poids > 8e7) throw Error('trop lourd'); return true; } }), T = n => f[n] ? F.strFromU8(f[n]) : '';
    const wb = T('xl/workbook.xml'); if (!wb) throw Error('illisible'); const S = (T('xl/sharedStrings.xml').match(/<si>[\s\S]*?<\/si>|<si\s*\/>/g) || []).map(textes), rels = {}, mil4 = /date1904="(1|true)"/.test(wb) ? 1462 : 0;
    for (const m of T('xl/_rels/workbook.xml.rels').match(/<Relationship\s[^>]*>/g) || []) { const id = /\sId="([^"]+)"/.exec(m), c = /\sTarget="([^"]+)"/.exec(m); if (id && c) rels[id[1]] = c[1].replace(/^\/?(xl\/)?/, 'xl/'); }
    const L = []; for (const m of wb.match(/<sheet\s[^>]*>/g) || []) {
      if (/state="(hidden|veryHidden)"/.test(m)) continue; const nom = /\sname="([^"]*)"/.exec(m), id = /r:id="([^"]+)"/.exec(m), x = id && T(rels[id[1]]); if (!x) continue; const R = [];
      for (const r of x.match(/<row[\s>][\s\S]*?<\/row>/g) || []) { const ligne = [], num = /^<row[^>]*\sr="(\d+)"/.exec(r); for (const c of r.match(/<c\s[^>]*?(?:\/>|>[\s\S]*?<\/c>)/g) || []) { const ref = /\sr="([A-Z]+)\d+"/.exec(c), ty = (/\st="([^"]+)"/.exec(c) || [])[1], v = /<v[^>]*>([\s\S]*?)<\/v>/.exec(c), i = ref ? colonne(ref[1]) : ligne.length; if (i > 200) continue; ligne[i] = ty === 's' ? S[+(v || [])[1]] || '' : ty === 'inlineStr' ? textes(c) : ty === 'str' || ty === 'e' ? entites((v || ['', ''])[1]) : ty === 'b' ? (v && v[1] === '1' ? 'oui' : 'non') : v ? +v[1] : ''; } R[num ? +num[1] - 1 : R.length] = Array.from(ligne, q => q === undefined ? '' : q); if (R.length > 20000) throw Error('trop lourd'); }
      L.push({ nom: nom ? entites(nom[1]) : 'Feuille', lignes: Array.from(R, q => q || []), mil4 });
    }
    return L.filter(x => x.lignes.some(r => r.some(v => !blanc(v))));
  }
  function lireCsv(t) {
    t = t.replace(/^\ufeff/, ''); const tete = t.split('\n').slice(0, 5).join('\n'), n = c => tete.split(c).length, sep = ['\t', ';', ','].sort((a, b) => n(b) - n(a))[0], L = [[]]; let q = false, v = '';
    for (let i = 0; i < t.length; i++) { const c = t[i]; if (q) { if (c === '"') { if (t[i + 1] === '"') { v += '"'; i++; } else q = false; } else v += c; } else if (c === '"' && v.trim() === '') { q = true; v = ''; } else if (c === sep) { L[L.length - 1].push(v.trim()); v = ''; } else if (c === '\n') { L[L.length - 1].push(v.trim()); v = ''; L.push([]); } else if (c !== '\r') v += c; }
    L[L.length - 1].push(v.trim()); return [{ nom: '', lignes: L, mil4: 0 }];
  }
  const decoder = o => { try { return new TextDecoder('utf-8', { fatal: true }).decode(o); } catch { return new TextDecoder('windows-1252').decode(o); } }; // un CSV d'Excel français n'est pas toujours en UTF-8
  function lire(octets, nom) {
    if (octets[0] === 0x50 && octets[1] === 0x4b) { if (/\.ods$/i.test(nom || '')) throw Error('ods'); return lireXlsx(octets); }
    if (octets[0] === 0xd0 && octets[1] === 0xcf) throw Error('xls'); return lireCsv(decoder(octets));
  }

  /* ---------- Comprendre une case ---------- */
  const MOIS = ['janv', 'fev', 'mars', 'avr', 'mai', 'juin', 'juil', 'aou', 'sept', 'oct', 'nov', 'dec'], valide = (a, m, j) => { a = +a < 100 ? 2000 + +a : +a; const d = new Date(a, m - 1, j); return a > 1999 && a < 2100 && d.getMonth() === m - 1 && d.getDate() === +j ? a + '-' + p2(m) + '-' + p2(j) : ''; };
  // Rend { du, au } ou null. Excel compte les jours depuis 1900. Sans année, l'année vient de la personne.
  function dates(v, o = {}) {
    if (typeof v === 'number') { const n = Math.floor(v) + (o.mil4 || 0); if (n < 36526 || n > 73050) return null; const d = new Date(Date.UTC(1899, 11, 30) + n * 864e5), j = d.getUTCFullYear() + '-' + p2(d.getUTCMonth() + 1) + '-' + p2(d.getUTCDate()); return { du: j, au: j }; }
    const t = C.plier(String(v == null ? '' : v)).replace(/1er/g, '1'); if (/^\d{5}([.,]\d+)?$/.test(t.trim())) return dates(+t.trim().replace(',', '.'), o); let D = [];
    const iso = t.match(/\d{4}-\d{1,2}-\d{1,2}/g); if (iso) D = iso.map(x => valide(...x.split('-')));
    else { const q = t.match(/\d{1,2}\s*[\/.-]\s*\d{1,2}(\s*[\/.-]\s*(\d{4}|\d{2}))?(?![\d:h])/g) || []; if (q.length) { const P = q.map(x => x.split(/[\/.-]/).map(y => +y)), an = (P.find(x => x[2]) || [])[2] || o.annee; const duo = t.match(/^\D*(\d{1,2})\s*(?:et|au|-)\s*(\d{1,2})\s*[\/.]\s*(\d{1,2})\s*[\/.]\s*(\d{2,4})/); if (duo) D = [valide(duo[4], +duo[3], +duo[1]), valide(duo[4], +duo[3], +duo[2])]; else if (an) D = P.map(x => valide(x[2] || an, x[1], x[0])); }
      else { const m = MOIS.findIndex(x => new RegExp('\\b' + x).test(t)), an = (t.match(/\b20\d\d\b/) || [])[0] || o.annee, N = (t.replace(/\b20\d\d\b/, '').replace(/\d{1,2}\s*[h:]\s*\d{0,2}/g, '').match(/\b\d{1,2}\b/g) || []); if (m >= 0 && an) D = N.slice(0, 2).map(x => valide(an, m + 1, +x)); } }
    D = D.filter(Boolean); if (!D.length) return null; const a = D[0], z = D[1] && D[1] >= a && C.ecart(a, D[1]) < 60 ? D[1] : a; return { du: a, au: z };
  }
  function heures(v) {
    if (typeof v === 'number') { const f = v % 1, m = Math.round(f * 1440); return v < 1 && v > 0 ? [p2(Math.floor(m / 60)) + ':' + p2(m % 60)] : v >= 1 && v <= 24 && v % 1 === 0 ? [p2(v % 24) + ':00'] : f ? [p2(Math.floor(m / 60)) + ':' + p2(m % 60)] : []; }
    return (C.plier(String(v || '')).replace(/minuit/g, '0h').replace(/\bmidi\b/g, '12h').match(/\b\d{1,2}\s*(?:h|:)\s*\d{0,2}/g) || []).map(x => { const [a, b] = x.split(/[h:]/).map(y => +y || 0); return a < 24 && b < 60 ? p2(a) + ':' + p2(b) : a === 24 ? '00:00' : ''; }).filter(Boolean);
  }
  const nombre = v => { if (typeof v === 'number') return v; const m = String(v || '').replace(/[\s\u00a0\u202f]/g, '').replace(',', '.').match(/-?\d+(\.\d+)?/); return m ? +m[0] : null; };

  /* ---------- Reconnaître les colonnes ---------- */
  const CIBLES = { du: ['Date, ou début', ['date', 'du', 'le', 'debut', 'date debut', 'date de debut', 'jour', 'date de location', 'date location', 'date de reservation', 'date manifestation', 'date de la manifestation', 'arrivee', 'dates', 'date d occupation']], au: ['Date de fin', ['au', 'fin', 'date fin', 'date de fin', 'depart', 'jusqu au']], h1: ['Heure de début', ['heure', 'heures', 'horaire', 'horaires', 'heure debut', 'heure de debut', 'de', 'creneau']], h2: ['Heure de fin', ['heure fin', 'heure de fin', 'jusqu a', 'a']], salle: ['Salle', ['salle', 'salles', 'lieu', 'local', 'salle demandee', 'nom de la salle', 'equipement']], nom: ['Demandeur', ['nom', 'demandeur', 'locataire', 'occupant', 'utilisateur', 'beneficiaire', 'association', 'loueur', 'nom du demandeur', 'nom du locataire', 'nom prenom', 'nom et prenom', 'organisateur', 'client', 'qui', 'reserve par', 'famille']], contact: ['Représentant', ['contact', 'responsable', 'representant', 'president', 'referent', 'prenom']], tel: ['Téléphone', ['telephone', 'tel', 'portable', 'mobile', 'numero de telephone', 'n tel', 'tel portable', 'coordonnees']], mel: ['Courriel', ['mail', 'courriel', 'e mail', 'email', 'adresse mail', 'adresse electronique', 'mel']], adresse: ['Adresse', ['adresse', 'adresse postale', 'domicile']], type: ['Occasion', ['objet', 'motif', 'occasion', 'manifestation', 'evenement', 'type', 'nature', 'activite', 'type de manifestation', 'objet de la location', 'motif de la location']], effectif: ['Personnes prévues', ['effectif', 'personnes', 'nombre de personnes', 'nb personnes', 'nb pers', 'nbre personnes', 'nombre', 'participants', 'nb de personnes']], prix: ['Prix', ['prix', 'montant', 'tarif', 'cout', 'total', 'location', 'montant de la location', 'prix location', 'a payer', 'somme']], statut: ['État', ['etat', 'statut', 'situation', 'confirme', 'reservation']], public: ['Qui demande (catégorie)', ['categorie', 'type de demandeur', 'qualite', 'public', 'habitant', 'exterieur']] };
  function cible(titre) { const t = plier(titre); if (!t) return ''; for (const k in CIBLES) if (CIBLES[k][1].includes(t)) return k; if (t.length < 5 && !/^nb|^n /.test(t)) return ''; let r = '', n = 0; for (const k in CIBLES) for (const s of CIBLES[k][1]) if (s.length > 3 && s.length > n && (' ' + t + ' ').includes(' ' + s + ' ')) { r = k; n = s.length; } return r; }
  const salleDe = (e, v) => { const t = plier(v); if (!t) return null; return e.salles.find(s => plier(s.nom) === t) || (L => L.length === 1 ? L[0] : null)(e.salles.filter(s => { const q = plier(s.nom); return t.length > 4 && ((' ' + q + ' ').includes(' ' + t + ' ') || (' ' + t + ' ').includes(' ' + q + ' ')); })); };
  function analyser(F, e) {
    const L = F.lignes; let best = null;
    for (let i = 0; i < Math.min(L.length, 20); i++) {
      const pris = new Set(), cols = Array.from(L[i] || [], (t, k) => { let v = typeof t === 'string' && !(plier(t) !== 'salle' && salleDe(e, t)) ? cible(t) : ''; if (pris.has(v)) v = ''; if (v) pris.add(v); return { i: k, titre: String(t == null ? '' : t).trim(), vers: v }; }), n = pris.size + (pris.has('du') ? 1 : 0) + (pris.has('nom') ? 1 : 0); if (n > 2 && (!best || n > best.n)) best = { n, forme: pris.has('du') || !pris.has('nom') ? 'liste' : 'assos', titre: i, cols };
      const S = Array.from(L[i] || [], (t, k) => ({ i: k, titre: String(t || '').trim(), salle: typeof t === 'string' ? (salleDe(e, t) || {}).id : '' })), g = S.filter(x => x.salle), jours = L.slice(i + 1, i + 12).filter(r => (r || []).slice(0, 3).some(v => dates(v, { mil4: F.mil4, annee: 2000 })));
      if (g.length && jours.length > 1 && !pris.has('nom') && !(L[i] || []).some(v => dates(v, { mil4: F.mil4 })) && (!best || (best.n < 20 && !best.cols.some(c => c.vers === 'salle' || c.vers === 'nom')))) { const cj = [0, 1, 2].sort((a, b) => jours.filter(r => dates(r[b], { annee: 2000, mil4: F.mil4 })).length - jours.filter(r => dates(r[a], { annee: 2000, mil4: F.mil4 })).length)[0]; best = { n: 20, forme: 'grille', titre: i, jour: cj, cols: S.filter(x => x.i !== cj && x.titre) }; }
    }
    if (best) return best; const k = L.findIndex(r => r.filter(v => !blanc(v)).length > 1), i = Math.max(0, k); return { n: 0, forme: 'liste', titre: i, cols: Array.from(L[i] || [], (t, j) => ({ i: j, titre: String(t == null ? '' : t).trim(), vers: '' })) };
  }
  const STATUT = t => /annul/.test(t) ? 'annule' : /refus/.test(t) ? 'refuse' : /option|provisoire|a confirmer|bloqu/.test(t) ? 'option' : /demande|attente|etude/.test(t) ? 'demande' : 'confirme';
  const ASSO = /\b(association|asso|club|comite|amicale|amis|union|ecole|judo|gym|danse|theatre|chorale|harmonie|aines|chasse|petanque|foot|basket|tennis|yoga|loto|don du sang|parents|anciens|apel?|usep|ccas)\b/, ENT = /\b(sarl|sas|eurl|entreprise|societe|agence|notaire|syndic|banque|cabinet)\b/;

  /* ---------- Fabriquer les réservations ---------- */
  function convertir(F, plan, e, jour, o = {}) {
    const R = { neufs: [], deja: 0, soucis: [], chocs: [], salles: [], lues: 0 }, faux = { ...e, dossiers: e.dossiers.slice() }, cle = d => [d.salle, d.debut.slice(0, 10), plier(d.nom) || plier(d.type)].join('|'), vus = new Set(e.dossiers.map(cle)), noms = new Map(), famille = f => (e.publics.find(p => p.famille === f) || e.publics[0]).id;
    const dire = (i, pourquoi) => R.soucis.push({ ligne: i + 1, pourquoi });
    const salle = v => { const t = String(v || '').trim(); if (!t) return o.salle || ''; const k = plier(t); if (!noms.has(k)) { const s = salleDe(e, t); noms.set(k, { nom: t, vers: (o.salles || {})[k] !== undefined ? o.salles[k] : s ? s.id : '+', connue: !!s, k }); } return noms.get(k).vers === '+' ? '+' + k : noms.get(k).vers; };
    const garder = (i, d) => {
      if (!d.salle) return dire(i, 'salle absente'); if (d.salle === '-') return; if (d.fin <= d.debut) d.fin = d.fin.slice(0, 10) === d.debut.slice(0, 10) ? C.plus(d.fin, 1) + d.fin.slice(10) : d.debut.slice(0, 10) + 'T23:59';
      if (vus.has(cle(d))) { R.deja++; return; } vus.add(cle(d)); if (d.fin.slice(0, 10) < jour && d.statut === 'confirme') d.statut = 'clos'; else if (d.fin.slice(0, 10) < jour && ['option', 'demande'].includes(d.statut)) d.statut = 'annule';
      if (d.statut === 'option') d.optionJusqua = C.plus(jour, e.reglages.option); if (o.signees && d.statut === 'confirme') d.etapes.convention = jour;
      if (['confirme', 'option', 'clos'].includes(d.statut) && d.salle[0] !== '+') { const c = C.conflits(faux, d.salle, d.debut, d.fin, jour, null).filter(x => x.d); if (c.length) R.chocs.push({ d, avec: c[0].d }); } if (d.salle[0] !== '+') faux.dossiers.push(d); d.id = 'repris-' + R.neufs.length; R.neufs.push(d);
    };
    const base = x => ({ id: '', salle: x.salle, public: x.public || (ENT.test(plier(x.nom)) ? famille('entreprise') : ASSO.test(plier(x.nom)) ? famille('association') : famille('particulier')), type: x.type || 'Occupation', nom: x.nom || '', contact: x.contact || '', tel: x.tel || '', mel: x.mel || '', adresse: x.adresse || '', debut: x.debut, fin: x.fin, effectif: x.effectif || 0, options: [], offert: false, etapes: {}, statut: x.statut || 'confirme', cree: jour, notes: x.notes || '' });
    for (let i = plan.titre + 1; i < F.lignes.length; i++) {
      const L = F.lignes[i] || []; if (!L.some(v => !blanc(v))) continue;
      if (plan.forme === 'grille') {
        const j = dates(L[plan.jour], { annee: o.annee, mil4: F.mil4 }), pleines = plan.cols.filter(c => (c.salle || o.toutes) && !blanc(L[c.i])); if (!pleines.length) continue; if (!j) { dire(i, 'date non lue'); continue; }
        for (const c of pleines) { R.lues++; const t = String(L[c.i]).trim(), h = heures(typeof L[c.i] === 'number' ? '' : t), nom = t.replace(/\(?\b(de |a |à )?\d{1,2}\s*[h:]\s*\d{0,2}\)?/gi, ' ').replace(/^[\s,;:-]+|[\s,;:-]+$/g, '').replace(/\s+/g, ' ') || t; garder(i, base({ salle: c.salle, nom, statut: STATUT(plier(t)), debut: j.du + 'T' + (h[0] || '09:00'), fin: j.au + 'T' + (h[1] || '20:00') })); }
        continue;
      }
      const v = {}, reste = []; for (const c of plan.cols) { if (c.vers) v[c.vers] = L[c.i]; else if (c.titre && !blanc(L[c.i])) reste.push(c.titre + ' : ' + (typeof L[c.i] === 'number' && L[c.i] > 36526 && L[c.i] < 73050 && /date|le$|jour/i.test(c.titre) ? C.court(dates(L[c.i], F).du) : L[c.i])); }
      if (blanc(v.du) && blanc(v.nom)) continue; R.lues++; const a = dates(v.du, { annee: o.annee, mil4: F.mil4 }), z = blanc(v.au) ? null : dates(v.au, { annee: o.annee, mil4: F.mil4 }); if (!a) { dire(i, 'date non lue' + (blanc(v.du) ? '' : ' (« ' + String(v.du).slice(0, 30) + ' »)')); continue; }
      const h1 = heures(v.h1), h2 = heures(v.h2), h0 = typeof v.du === 'string' ? heures(v.du) : [], au = z && z.au >= a.du ? z.au : a.au, pub = plier(v.public), P = pub && (e.publics.find(p => plier(p.nom) === pub) || e.publics.find(p => plier(p.nom).includes(pub) || pub.includes(plier(p.famille)))), m = nombre(v.prix), txt = k => blanc(v[k]) ? '' : String(v[k]).trim();
      let tel = txt('tel'); if (/^[1-9]\d{8}$/.test(tel)) tel = '0' + tel; if (/^0\d{9}$/.test(tel)) tel = tel.replace(/(\d\d)(?=\d)/g, '$1 '); // Excel enlève le zéro de tête
      const d = base({ salle: salle(v.salle), nom: txt('nom'), contact: txt('contact'), tel, mel: txt('mel'), adresse: txt('adresse'), type: txt('type'), effectif: nombre(v.effectif) || 0, public: P && P.id, statut: STATUT(plier(v.statut)), notes: reste.join('\n'), debut: a.du + 'T' + (h1[0] || h0[0] || '09:00'), fin: au + 'T' + (h2[0] || h1[1] || h0[1] || '20:00') });
      // Le prix du tableur est repris tel quel : il a été annoncé à la personne.
      if (m !== null && !blanc(v.prix)) d.convenu = { le: jour, formule: '', lignes: [{ l: 'Prix repris du tableur', m }], brut: m, total: m }; garder(i, d);
    }
    R.salles = [...noms.values()]; return R;
  }
  function convertirAssos(F, plan, e) { const vus = new Set((e.assos || []).map(x => plier(x.nom))), R = { neufs: [], deja: 0, soucis: [], chocs: [], salles: [], lues: 0 }; for (const L of F.lignes.slice(plan.titre + 1)) { const v = {}; for (const c of plan.cols) if (c.vers && L) v[c.vers] = blanc(L[c.i]) ? '' : String(L[c.i]).trim(); if (!v.nom) continue; R.lues++; if (vus.has(plier(v.nom))) { R.deja++; continue; } vus.add(plier(v.nom)); R.neufs.push({ nom: v.nom, contact: v.contact || '', tel: v.tel || '', mel: v.mel || '' }); } return R; }
  const api = { CIBLES, lire, lireXlsx, lireCsv, dates, heures, nombre, cible, analyser, convertir, convertirAssos, salleDe, plier };
  racine.Importer = api; if (node) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);

