/* Ce que les fichiers publics disent d'une commune : ses salles, les services à appeler, les défibrillateurs, les salles voisines.
   Lecture et règles seulement, ni écran ni réseau. Une information absente reste absente. Essais : tests/reference.test.js. */
(function (racine) {
  'use strict';
  const node = typeof require === 'function' && typeof module !== 'undefined', C = node ? require('./coeur.js') : racine.Coeur;
  const SPORT = /gym|échauffement|dojo|danse|judo|muscu|tribune|vestiaire|tennis|escrime|arts martiaux/i;
  const NATURES = { f: 'Gendarmerie ou police', m: 'Police municipale', c: 'Comptable public', C: 'Comptable public', s: 'Pompiers, prévention', p: 'Préfecture', d: 'Accessibilité, construction', t: 'Tribunal administratif', g: 'Greffe des associations', b: 'Aide aux associations', e: 'Intercommunalité' };
  // Quand appeler : c'est ce que cherche la personne au téléphone, avant le nom du service.
  const POUR = { f: 'Bruit la nuit, bagarre, effraction, vol. En urgence : le 17.', m: 'Bruit, stationnement, tranquillité autour de la salle.', c: 'Titres de recettes, impayés, régie, garanties.', C: 'Titres de recettes, impayés, régie, garanties. Plusieurs services dans le secteur : le bon figure sur les avis des sommes à payer.', s: 'Commission de sécurité, prévention incendie. En urgence : le 18 ou le 112.', p: 'Fermeture d’une salle, débit de boissons, grand rassemblement.', d: 'Accessibilité de la salle, autorisation de travaux.', t: 'Contestation d’un refus ou d’une convention.', g: 'Statuts, création, changement de dirigeants d’une association.', b: 'Conseils gratuits aux bénévoles : assurance, buvette, comptes.', e: 'Autres salles et équipements de l’intercommunalité.' };
  const ACCES = { k: 'place de stationnement adaptée', p: 'entrée de plain-pied', m: 'marche à l’entrée', r: 'rampe', a: 'salle accessible en fauteuil', c: 'cheminement accessible', s: 'sanitaires adaptés', b: 'aide à l’écoute' };
  // Chaque salle dit d'où elle vient : [nom affiché, début du nom dans la liste des sources].
  const ORIGINES = { e: ['Data ES, ministère des Sports', 'Recensement des équipements'], v: ['Lieux de vote, Insee', 'Bureaux de vote'], w: ['Acceslibre', 'Acceslibre'], p: ['Préfecture', 'Liste départementale'], m: ['Site de la mairie', 'Sites officiels'], i: ['BD Topo, IGN', 'BD Topo'] };
  // Dans le fichier national, la source se lit à ce que la fiche contient ; dans le Loiret, elle est écrite. « n » : fichiers d'avant la version 0.6.
  const origine = x => { const s = (/v/.test(x.f) ? 'v' : '') + (/w/.test(x.f) ? 'w' : ''); return (/g/.test(x.f) || x.surface || x.cat || x.type || x.an || x.nrj || !s ? 'e' : '') + s; };
  // Le lien et la date d'une source, à partir de son nom affiché ou du début de son vrai nom.
  function source(R, nom) { const o = Object.values(ORIGINES).find(x => x[0] === nom), x = (R.sources || []).find(q => q[0].startsWith(o ? o[1] : nom)); return x ? { nom: o ? nom : x[0], producteur: x[1], du: x[3], lien: x[5] } : { nom, producteur: '', du: '', lien: '' }; }
  const sportive = s => s.sport || (SPORT.test(s.nom) && !/polyvalente|f[eê]tes/i.test(s.nom));
  const plier = t => C.plier(t).replace(/[^a-z0-9]+/g, ' ').trim();

  function lire(texte) {
    const [k, l, a, s, d] = texte.split('\n\n'), R = JSON.parse(k);
    R.lignes = l ? l.split('\n').map(x => x.split('\t')) : []; R.cles = R.lignes.map(x => C.plier(x[1]).replace(/-/g, ' '));
    R.assos = a ? Object.fromEntries(a.split('\n').map(x => x.split('\t'))) : {}; R.svc = s ? s.split('\n') : []; R.def = d ? d.split('\n') : []; return R;
  }
  // Un nom tout en capitales se lit mal.
  const propre = t => t === t.toUpperCase() ? t.toLowerCase().replace(/(^|[\s'’(\/-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()).replace(/ (De|Du|Des|La|Le|Les|Et|En|A|Au|Aux|Pour|Sur) /g, x => x.toLowerCase()) : t;
  const nb = x => x === '' || x == null || isNaN(+x) ? null : +x, codeErp = c => /^[1-5]$/.test(c) ? c : '';
  function acces(codes) {
    const l = (codes || '').match(/l(\d+)/), P = (codes || '').replace(/l\d+/, '').split('').filter(c => ACCES[c]), t = ['k', 'c', 'p', 'm', 'r', 'a', 's', 'b'].filter(c => P.includes(c)).map(c => ACCES[c] + (l && (c === 'p' || c === 'm') ? ', porte de ' + l[1] + ' cm' : ''));
    const x = t.join(' ; '); return x ? x.charAt(0).toUpperCase() + x.slice(1) : '';
  }
  const salles = l => l[8] ? l[8].split('~').map(x => { const [nom, surface, cat, type, adresse, f, lat, lon, a, an, nrj, dae, places, src] = x.split('|'); return { nom, surface: nb(surface), cat: codeErp(cat), type, adresse, vote: /v/.test(f), sport: /g/.test(f), lat: nb(lat), lon: nb(lon), acces: acces(a), annee: an || '', chauffage: nrj || '', places: nb(places), sources: (src || 'n').replace('n', origine({ f, surface, cat, type, an, nrj })).split('').map(c => ORIGINES[c] && ORIGINES[c][0]).filter(Boolean), dae: (dae || '').split('+').filter(Boolean).map(q => q.split(':').map(Number)) }; }) : [];
  const services = (R, l) => (l[13] || '').split(',').filter(Boolean).map(i => { const [n, nom, adresse, tel, mel, horaires, site] = R.svc[+i].split('|'); return { nature: NATURES[n], nom, adresse, tel, mel, horaires, site, pour: POUR[n], source: 'Annuaire de l’administration' }; });
  // L'horaire vient d'un fichier : une version précise se contrôle sur place, et c'est écrit.
  function defibrillateur(R, i) { const [lat, lon, nom, adresse, ou, libre, detail, dispo] = R.def[i].split('|'); return { lat: +lat, lon: +lon, lieu: nom, adresse, precision: [ou === 'extérieur' ? 'à l’extérieur' : 'à l’intérieur', propre(detail || '')].filter(Boolean).join(', '), disponible: dispo || (ou === 'extérieur' && libre === 't' ? 'à toute heure, à vérifier' : 'horaires inconnus'), source: 'Géo’DAE' }; }
  function defibrillateurs(R, l) {
    const vus = new Map(); for (const s of salles(l)) for (const [k, m] of s.dae) vus.set(k, Math.min(m, vus.has(k) ? vus.get(k) : 1e9)); for (const k of (l[14] || '').split(',').filter(Boolean).map(Number)) if (!vus.has(k)) vus.set(k, 1e9);
    return [...vus].sort((a, b) => a[1] - b[1]).slice(0, 15).map(([k]) => defibrillateur(R, k));
  }
  function km(a, b) { if (a[0] == null || b[0] == null) return Infinity; const r = Math.PI / 180, x = (b[1] - a[1]) * r * Math.cos((a[0] + b[0]) / 2 * r), y = (b[0] - a[0]) * r; return Math.sqrt(x * x + y * y) * 6371; }
  const centre = l => { const [a, b] = (l[11] || '|').split('|'); return [nb(a), nb(b)]; };
  // Salles des communes autour, à proposer quand la date est prise. Les équipements sportifs restent de côté. À vol d'oiseau.
  function voisines(R, l, rayon = 15, maxi = 30) {
    const c = centre(l), r = []; if (c[0] === null) return r;
    for (const x of R.lignes) { if (x === l || !x[8]) continue; const p = centre(x); if (p[0] === null || Math.abs(p[0] - c[0]) > rayon / 100) continue; const d = km(c, p); if (d > rayon) continue; const S = salles(x).filter(s => !sportive(s)); for (const s of S.slice(0, 3)) r.push({ nom: s.nom, commune: x[1], km: Math.max(1, Math.round(d)), surface: s.surface, tel: x[6], mel: x[7], adresse: s.adresse, source: 'Fichiers publics' }); }
    return r.sort((a, b) => a.km - b.km || a.commune.localeCompare(b.commune)).slice(0, maxi);
  }
  const ASSOS_MAX = 600; // au-delà, une liste déroulante et une table deviennent lourdes
  const associations = (R, l) => { const x = R.assos[l[0]]; return x ? x.split('~').map(propre) : []; };
  const trouver = (R, c) => c && R.lignes.find(l => c.code ? l[0] === c.code : plier(l[1]) === plier(c.nom || '') && l[2].split(' ').includes(c.cp)) || null;

  const tarifs = (R, code) => (R.tarifs || []).filter(t => t.code === code);
  // Un prix de plus de deux ans ne se montre plus : il ne reste que le lien vers la page. « jour » : aujourd'hui.
  const AGE_PRIX = 731, recent = (du, jour) => !!du && C.ecart(du, jour) <= AGE_PRIX;
  function fraicheur(R, jour) { for (const t of R.tarifs || []) if (!t.vieux && [t.hj, t.hw, t.xj, t.xw, t.asso, t.g].some(Boolean) && !recent(t.du, jour)) Object.assign(t, { hj: '', hw: '', xj: '', xw: '', asso: '', g: '', note: '', an: '', vieux: 1 }); return R; }
  // La page du site de la mairie où cette salle a été lue.
  const page = (R, code, nom) => (tarifs(R, code).find(t => t.salle === nom) || {}).lien || '';
  // « du Loiret », « de l’Ain », « des Landes » : le nom seul ne suffit pas à écrire une phrase.
  const DE = { 'de l’': '01 02 03 07 09 10 11 12 27 34 36 38 60 61 89 91', 'd’': '28 35 37', 'des ': '04 05 06 08 13 22 40 64 65 66 78 79 88 92', 'de la ': '16 17 19 21 23 24 26 31 33 42 43 44 48 50 51 52 53 55 57 58 70 72 73 74 76 80 85 86 87 971 972 973 2B', 'de ': '54 71 75 77 2A 974 976 93 41 47 49 82' };
  const deDep = (R, dep) => { const n = (R.dep[dep] || [])[0]; if (!n) return 'du département'; const k = Object.keys(DE).find(x => DE[x].split(' ').includes(dep)); return (k || 'du ') + n; };
  /* Les salles d'un département, commune par commune, pour l'écran « Salles du département ». */
  function annuaire(R, dep) {
    const e = x => x === '' || x == null ? null : +x, T = new Map(); for (const t of R.tarifs || []) T.set(t.code + '|' + t.salle, t);
    return R.lignes.filter(l => depDe(l[0]) === dep).map(l => { const [lat, lon] = centre(l), c = { code: l[0], nom: l[1], cp: l[2].split(' ')[0], hab: +l[4] || 0, tel: l[6], mel: l[7], site: l[9] || '', lat, lon };
      c.salles = salles(l).map(s => { const t = T.get(l[0] + '|' + s.nom), p = t && [t.hj, t.hw, t.xj, t.xw, t.asso, t.g].some(Boolean); return { nom: s.nom, adresse: s.adresse, places: s.places, surface: s.surface, cat: s.cat, acces: s.acces, vote: s.vote, sport: sportive(s), lat: s.lat, lon: s.lon, sources: s.sources, page: t ? t.lien : '', tarif: p ? { hj: e(t.hj), hw: e(t.hw), xj: e(t.xj), xw: e(t.xw), asso: t.asso, garantie: t.g, an: t.an, note: t.note } : null }; }); return c; });
  }
  const depDe = c => /^97|^98/.test(c) ? c.slice(0, 3) : c.slice(0, 2);
  // L'effectif que permet chaque catégorie de sécurité (guide de la préfecture du Loiret pour les maires, juillet 2026, fiche 1.3).
  const EFFECTIF = { 1: 'plus de 1 500', 2: '701 à 1 500', 3: '301 à 700', 4: '300 au plus', 5: '' }, ORDINAL = { 1: '1re', 2: '2e', 3: '3e', 4: '4e', 5: '5e' };

  /* Tout un département, prêt à écrire dans les tables : { table: { colonne: [valeurs] } }. Les lignes sont numérotées à partir de 1, les liens entre tables aussi. */
  function departement(R, dep) {
    const D = R.lignes.filter(l => depDe(l[0]) === dep).sort((a, b) => a[1].localeCompare(b[1], 'fr')), rang = new Map(D.map((l, i) => [l[0], i + 1])), T = {}, C_ = R.contours || {}, S = [], A = new Map(), V = new Map(), n = k => R.assos[k] ? R.assos[k].split('~').length : null;
    const table = (id, L, cols) => { T[id] = Object.fromEntries(Object.entries(cols).map(([c, f]) => [c, L.map(f)])); };
    for (const l of D) { for (const s of salles(l)) S.push({ ...s, code: l[0] }); for (const i of (l[13] || '').split(',').filter(Boolean)) { if (!V.has(i)) V.set(i, []); V.get(i).push(rang.get(l[0])); } }
    for (const s of S) if (s.dae.length && !A.has(s.dae[0][0])) A.set(s.dae[0][0], { ...defibrillateur(R, s.dae[0][0]), code: s.code });
    const cleA = [...A.keys()], rangA = new Map(cleA.map((k, i) => [k, i + 1])), ordreV = Object.keys(NATURES), cleV = [...V.keys()].sort((a, b) => ordreV.indexOf(R.svc[a][0]) - ordreV.indexOf(R.svc[b][0]) || R.svc[a].localeCompare(R.svc[b], 'fr'));
    table('Communes_du_departement', D, { Nom: l => l[1], Code_Insee: l => l[0], Code_postal: l => l[2].split(' ')[0], Intercommunalite: l => l[12] || '', Habitants: l => +l[4] || null, Adresse: l => l[5], Telephone: l => l[6], Courriel: l => l[7], Site: l => l[9] || '', Horaires: l => l[10] || '', Associations: l => n(l[0]), Siret: l => l[3], Latitude: l => centre(l)[0], Longitude: l => centre(l)[1], Contour: l => C_[l[0]] || '' });
    table('Salles_du_departement', S, { Commune: s => rang.get(s.code), Nom: s => s.nom, Adresse: s => s.adresse, Personnes: s => s.places, Surface: s => s.surface, Categorie_securite: s => ORDINAL[s.cat] || '', Accessibilite: s => s.acces, Annee: s => s.annee, Chauffage: s => s.chauffage, Bureau_de_vote: s => s.vote, Equipement_sportif: s => sportive(s), Defibrillateur: s => s.dae.length ? rangA.get(s.dae[0][0]) : 0, Metres: s => s.dae.length ? s.dae[0][1] : null, Latitude: s => s.lat, Longitude: s => s.lon, Sources: s => s.sources.join(' ; '), Page_mairie: s => (page(R, s.code, s.nom) || '') });
    const P = (R.tarifs || []).filter(t => rang.has(t.code) && [t.hj, t.hw, t.xj, t.xw, t.asso, t.g].some(Boolean)), e = x => x === '' || x == null ? null : +x;
    table('Tarifs_publies', P, { Commune: t => rang.get(t.code), Salle: t => S.findIndex(s => s.code === t.code && s.nom === t.salle) + 1, Habitant_jour: t => e(t.hj), Habitant_week_end: t => e(t.hw), Exterieur_jour: t => e(t.xj), Exterieur_week_end: t => e(t.xw), Associations: t => t.asso, Garantie: t => t.g, Valable: t => t.an, Prix_du: t => t.du ? Date.parse(t.du) / 1000 : null, A_savoir: t => t.note, Page: t => t.lien });
    table('Defibrillateurs_du_departement', cleA.map(k => A.get(k)), { Commune: d => rang.get(d.code), Lieu: d => d.lieu, Adresse: d => d.adresse, Precision: d => d.precision, Disponible: d => d.disponible, Latitude: d => d.lat, Longitude: d => d.lon });
    const svc = i => { const [k, nom, adresse, tel, mel, horaires, site] = R.svc[i].split('|'); return { k, nom, adresse, tel, mel, horaires, site }; };
    table('Services_du_departement', cleV.map(i => ({ ...svc(i), c: V.get(i) })), { Nature: x => NATURES[x.k], Nom: x => x.nom, Telephone: x => x.tel, Courriel: x => x.mel, Horaires: x => x.horaires, Adresse: x => x.adresse, Utile_pour: x => POUR[x.k], Site: x => x.site || '', Communes: x => ['L', ...x.c] });
    table('Regles_locales', (R.regles || []).filter(r => r.dep === dep), { Sujet: r => r.sujet, Regle: r => r.regle, A_faire: r => r.faire, Texte: r => r.texte, Lien: r => r.lien });
    return T;
  }

  /* Verser ces informations dans les données de la commune : seules les cases vides se remplissent, rien d'écrit par la mairie n'est remplacé. */
  function completer(e, R, l) {
    const n = { salles: 0, services: 0, dae: 0, voisines: 0, assos: 0 }, vide = v => v === '' || v == null, id = () => 'r' + (++compteur).toString(36) + Date.now().toString(36);
    const poser = (o, x) => { let q = 0; for (const k in x) if (vide(o[k]) && !vide(x[k])) { o[k] = x[k]; q = 1; } return q; }, [lat, lon] = centre(l);
    poser(e.commune, { code: l[0], siret: l[3], adresse: l[5], tel: l[6], mel: l[7], site: l[9], horaires: l[10], epci: l[12], lat, lon }); if (!e.commune.population) e.commune.population = +l[4] || 0;
    const P = salles(l); for (const s of e.salles) { const x = P.find(p => plier(p.nom) === plier(s.nom)); if (x) n.salles += poser(s, { surface: x.surface, erpCat: x.cat, lat: x.lat, lon: x.lon, acces: x.acces, annee: x.annee, chauffage: x.chauffage, source: x.sources.join(' ; '), page: page(R, l[0], x.nom) }); }
    const ajout = (liste, L, cle) => { const vus = new Set((e[liste] = e[liste] || []).map(cle)); for (const x of L) if (!vus.has(cle(x))) { vus.add(cle(x)); e[liste].push({ id: id(), ...x }); n[liste]++; } };
    ajout('services', services(R, l), x => x.nature + '|' + plier(x.nom)); ajout('dae', defibrillateurs(R, l), x => plier(x.lieu + ' ' + x.adresse) || x.lat + ',' + x.lon);
    ajout('voisines', voisines(R, l), x => plier(x.commune + ' ' + x.nom)); ajout('assos', (L => L.length > ASSOS_MAX ? [] : L)(associations(R, l)).map(nom => ({ nom, contact: '', tel: '', mel: '' })), x => plier(x.nom)); e.publiques = R.lu; return n;
  }
  let compteur = 0;
  // Du plus proche au plus loin. Un appareil posé dans la salle passe devant. Sans coordonnées, rien n'est supposé.
  const proches = (e, id) => { const s = e.salles.find(x => x.id === id) || {}; return (e.dae || []).map(d => ({ ...d, metres: d.salle === id ? 0 : s.lat == null || d.lat == null ? null : Math.round(km([s.lat, s.lon], [d.lat, d.lon]) * 1000) })).filter(d => d.metres !== null && d.metres <= 1500).sort((a, b) => a.metres - b.metres); };
  const enClair = d => [d.lieu, d.adresse].filter(Boolean).join(', ') + (d.precision ? ' (' + d.precision + ')' : '') + (d.metres === 0 ? ', dans la salle' : typeof d.metres === 'number' ? ', à environ ' + d.metres + ' m' : '');
  const api = { AGE_PRIX, recent, fraicheur, source, page, deDep, annuaire, tarifs, departement, depDe, EFFECTIF, ORDINAL, ORIGINES, sportive, ASSOS_MAX, NATURES, POUR, ACCES, lire, propre, acces, salles, services, defibrillateurs, voisines, associations, trouver, completer, centre, km, proches, enClair, plier };
  racine.Reference = api; if (node) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);

