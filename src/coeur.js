/* Les clés de la salle — cœur métier, sans écran ni réseau. Chaque règle (RG) est essayée dans tests/coeur.test.js. */
(function (racine) {
  'use strict';
  const PUB = typeof require === 'function' && typeof module !== 'undefined' ? require('./public.js') : racine.Public;
  /* ---------- Dates : toujours en heure locale, jamais par conversion UTC ---------- */
  const p2 = n => String(n).padStart(2, '0');
  const lire = s => { const [d, h] = String(s).split('T'), [a, m, j] = d.split('-').map(Number), [hh, mm] = (h || '12:00').split(':').map(Number); return new Date(a, m - 1, j, hh, mm || 0); };
  const jourDe = d => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
  const momentDe = d => jourDe(d) + 'T' + p2(d.getHours()) + ':' + p2(d.getMinutes());
  const plus = (iso, n) => { const d = lire(iso.slice(0, 10)); d.setDate(d.getDate() + n); return jourDe(d); };
  const ecart = (a, b) => Math.round((lire(b.slice(0, 10)) - lire(a.slice(0, 10))) / 864e5);
  const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
  const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  const semaine = iso => lire(iso.slice(0, 10)).getDay();
  const nomJour = (iso, an) => { const d = lire(iso.slice(0, 10)), j = d.getDate(); return JOURS[d.getDay()] + ' ' + (j === 1 ? '1er' : j) + ' ' + MOIS[d.getMonth()] + (an === false ? '' : ' ' + d.getFullYear()); };
  const court = iso => iso ? p2(+iso.slice(8, 10)) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4) : '';
  const heure = iso => { const [h, m] = iso.slice(11, 16).split(':'); return +h + ' h' + (m === '00' ? '' : ' ' + m); };
  function periode(a, b) {
    const ja = a.slice(0, 10), jb = b.slice(0, 10), nuit = +b.slice(11, 13) < 8;
    if (ja === jb || (nuit && plus(ja, 1) === jb)) return nomJour(a) + ', de ' + heure(a) + ' à ' + heure(b) + (ja === jb ? '' : ' le lendemain');
    return 'du ' + nomJour(a) + ' à ' + heure(a) + ' au ' + nomJour(b) + ' à ' + heure(b);
  }
  function paques(a) { const g = a % 19, c = Math.floor(a / 100), h = (c - Math.floor(c / 4) - Math.floor((8 * c + 13) / 25) + 19 * g + 15) % 30, i = h - Math.floor(h / 28) * (1 - Math.floor(29 / (h + 1)) * Math.floor((21 - g) / 11)), j = (a + Math.floor(a / 4) + i + 2 - c + Math.floor(c / 4)) % 7, l = i - j, m = 3 + Math.floor((l + 40) / 44); return a + '-' + p2(m) + '-' + p2(l + 28 - 31 * Math.floor(m / 4)); }
  const memoF = {};
  function feries(a) { if (memoF[a]) return memoF[a]; const p = paques(a); return (memoF[a] = { [a + '-01-01']: 'Jour de l’An', [plus(p, 1)]: 'Lundi de Pâques', [a + '-05-01']: 'Fête du Travail', [a + '-05-08']: 'Victoire de 1945', [plus(p, 39)]: 'Ascension', [plus(p, 50)]: 'Lundi de Pentecôte', [a + '-07-14']: 'Fête nationale', [a + '-08-15']: 'Assomption', [a + '-11-01']: 'Toussaint', [a + '-11-11']: 'Armistice de 1918', [a + '-12-25']: 'Noël' }); }
  const ferie = iso => feries(+iso.slice(0, 4))[iso.slice(0, 10)] || '';
  const vacances = (liste, iso) => { const j = iso.slice(0, 10), v = (liste || []).find(x => j >= x[1] && j < x[2]); return v ? v[0] : ''; };
  const ouvre = iso => { let j = iso; while (semaine(j) % 6 === 0 || ferie(j)) j = plus(j, 1); return j; }; // premier jour ouvré, week-ends et fériés passés
  const euros = n => (Math.round(n * 100) / 100).toLocaleString('fr-FR', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }).replace(/[\u202f\u00a0]/g, '\u00a0').replace('-', '−') + '\u00a0€';

  /* ---------- Occupation ---------- */
  const FORMULES = [['heure', 'À l’heure'], ['demi', 'Demi-journée'], ['soiree', 'Soirée'], ['jour', 'Journée'], ['we', 'Week-end']];
  const nomFormule = f => (FORMULES.find(x => x[0] === f) || ['', ''])[1];
  const salle = (e, id) => e.salles.find(s => s.id === id);
  const public_ = (e, id) => e.publics.find(p => p.id === id) || { id, nom: '', famille: 'particulier' };
  const VIVANTS = ['option', 'confirme', 'clos'];
  // RG-01 : une option bloque la salle jusqu'à sa date limite, puis la libère.
  const optionFinie = (d, jour) => d.statut === 'option' && !!d.optionJusqua && d.optionJusqua < jour;
  // RG-02 : une occupation régulière saute les vacances (si demandé), les jours fériés et les dates retirées.
  function occurrences(e, d, du, au) {
    if (!d.regulier) return d.fin.slice(0, 10) >= du && d.debut.slice(0, 10) <= au ? [{ d, debut: d.debut, fin: d.fin }] : [];
    const r = [], R = d.regulier; let j = d.debut.slice(0, 10) > du ? d.debut.slice(0, 10) : du; const stop = R.jusqua < au ? R.jusqua : au;
    for (; j <= stop; j = plus(j, 1)) if (R.jours.includes(semaine(j)) && !(R.sauf || []).includes(j) && !ferie(j) && !(R.horsVacances && vacances(e.vacances, j))) r.push({ d, debut: j + 'T' + d.debut.slice(11), fin: (d.fin.slice(11) <= d.debut.slice(11) ? plus(j, 1) : j) + 'T' + d.fin.slice(11) });
    return r;
  }
  function occupations(e, du, au, jour) { return e.dossiers.filter(d => VIVANTS.includes(d.statut) && !optionFinie(d, jour)).flatMap(d => occurrences(e, d, du, au)); }
  // RG-15 : une salle de vote est fermée les jours d'élection. Une fête de la veille qui finit après minuit gêne aussi.
  function scrutins(e) { const v = e.commune && PUB.VEILLE.includes(e.commune.dep); return PUB.SCRUTINS.map(x => ({ j: v ? plus(x.j, -1) : x.j, nom: x.nom })); }
  const fermees = e => (e.fermetures || []).concat(e.salles.filter(s => s.vote).flatMap(s => scrutins(e).map(x => ({ salle: s.id, du: x.j, au: x.j, motif: 'bureau de vote, ' + x.nom, vote: true }))));
  // RG-03 : deux occupations se gênent si elles se chevauchent, temps de remise en état compris.
  function conflits(e, id, debut, fin, jour, sauf) {
    const s = salle(e, id), m = ((s && s.battement) || 0) * 6e4, a = lire(debut).getTime(), b = lire(fin).getTime();
    const r = occupations(e, plus(debut, -2), plus(fin, 2), jour).filter(o => o.d.salle === id && o.d.id !== sauf && lire(o.debut) < b + m && lire(o.fin).getTime() + m > a);
    const f = fermees(e).filter(x => (x.salle === id || x.salle === '*') && x.du <= fin.slice(0, 10) && x.au >= debut.slice(0, 10)).map(x => ({ fermeture: x, debut: x.du + 'T00:00', fin: x.au + 'T23:59' }));
    return r.concat(f);
  }
  const libre = (e, id, a, b, jour, sauf) => !conflits(e, id, a, b, jour, sauf).length;
  // Jours occupés : une fin avant 8 h du matin ne compte pas un jour de plus.
  function joursOccupes(debut, fin) { const r = []; let j = debut.slice(0, 10); const z = +fin.slice(11, 13) < 8 && fin.slice(0, 10) > j ? plus(fin, -1) : fin.slice(0, 10); while (j <= z && r.length < 400) { r.push(j); j = plus(j, 1); } return r; }

  /* ---------- Prix ---------- */
  const tarif = (s, pub, f) => { const v = ((s.tarifs || {})[pub] || {})[f]; return typeof v === 'number' ? v : null; };
  // RG-04 : la formule proposée vient des dates ; la personne peut en choisir une autre.
  function formule(s, pub, debut, fin) {
    const j = joursOccupes(debut, fin), h = (lire(fin) - lire(debut)) / 36e5, a = f => tarif(s, pub, f) !== null;
    if (j.some((x, i) => semaine(x) === 6 && semaine(j[i + 1] || x) === 0)) return a('we') ? 'we' : 'jour';
    if (j.length === 1) { if (+debut.slice(11, 13) >= 17 && a('soiree')) return 'soiree'; if (h <= 3 && a('heure')) return 'heure'; if (h <= 5 && a('demi')) return 'demi'; }
    return 'jour';
  }
  const enChauffe = (g, iso) => { const j = iso.slice(5, 10); return !!g.chauffeDu && !!g.chauffeAu && (g.chauffeDu <= g.chauffeAu ? j >= g.chauffeDu && j <= g.chauffeAu : j >= g.chauffeDu || j <= g.chauffeAu); };
  // RG-05 : un tarif absent se dit ; il n'est jamais remplacé par zéro. RG-06 : la gratuité garde la valeur du tarif voté.
  // RG-23 : une fois la réservation confirmée, le prix convenu ne bouge plus, même si le conseil vote d'autres tarifs.
  function figer(e, d) { if (d.convenu) return d; const P = prix(e, d); if (!P.manque.length && !d.efface) d.convenu = { le: d.etapes && d.etapes.convention || d.cree || '', formule: P.formule, lignes: P.lignes, brut: P.brut, total: P.total }; return d; }
  const figerTout = e => { for (const d of e.dossiers) if (['confirme', 'clos'].includes(d.statut)) figer(e, d); };
  function prix(e, d) {
    if (d.convenu) { const c = d.convenu, a = Math.round(c.total * (e.reglages.acompte || 0)) / 100; return { formule: c.formule, lignes: c.lignes, brut: c.brut, total: c.total, acompte: a, solde: c.total - a, manque: [], convenu: true }; }
    const s = salle(e, d.salle), l = [], manque = []; if (!s) return { lignes: l, brut: 0, total: 0, acompte: 0, solde: 0, manque: ['Salle à choisir'] };
    const f = d.formule || formule(s, d.public, d.debut, d.fin), t = tarif(s, d.public, f), j = joursOccupes(d.debut, d.fin);
    let n = 1, u = nomFormule(f);
    if (f === 'heure') { n = Math.ceil((lire(d.fin) - lire(d.debut)) / 36e5); u = n + ' h'; } else if (f === 'jour') { n = j.length; u = n > 1 ? n + ' journées' : 'Journée'; }
    const pub = public_(e, d.public).nom, fois = d.regulier ? occurrences(e, d, d.debut.slice(0, 10), d.regulier.jusqua).length : 1;
    if (t === null) manque.push('Tarif « ' + nomFormule(f) + ' » pour « ' + pub + ' »');
    else l.push({ l: u + ', ' + pub.toLowerCase() + (fois > 1 ? ' × ' + fois + ' séances' : ''), m: t * n * fois });
    if (f === 'we' && j.length > 2) { const x = tarif(s, d.public, 'jour'), k = j.length - 2; if (x === null) manque.push('Tarif « Journée » pour ' + k + ' jour' + (k > 1 ? 's' : '') + ' en plus'); else l.push({ l: k + (k > 1 ? ' jours' : ' jour') + ' en plus', m: x * k }); }
    for (const o of s.options || []) { if (o.chauffe ? enChauffe(e.reglages, d.debut) && !d.regulier && !(d.sans || []).includes(o.id) : (d.options || []).includes(o.id)) l.push({ l: o.nom, m: o.prix * (o.parJour ? j.length : 1) * fois }); }
    const brut = l.reduce((a, x) => a + x.m, 0); if (d.offert) l.push({ l: 'Mise à disposition gratuite', m: -brut });
    const total = d.offert ? 0 : brut, acompte = Math.round(total * (e.reglages.acompte || 0)) / 100;
    return { formule: f, lignes: l, brut, total, acompte, solde: total - acompte, manque };
  }
  const garantie = (e, d) => { const s = salle(e, d.salle); return e.reglages.garantie === 'cheque' && s ? (s.caution || 0) + (s.cautionMenage || 0) : 0; };

  /* ---------- Étapes et rappels ---------- */
  // RG-07 : chaque étape a une date limite calculée depuis l'occupation. Une étape sans objet n'apparaît pas.
  // RG-16 : gratuité, réunion politique, culte ou vente : l'accord écrit du maire est gardé tant que la convention signée n'est pas revenue.
  const accordUtile = d => (d.offert && !d.regulier) || ['politique', 'culte', 'vente'].includes(d.nature);
  // RG-17 : musique amplifiée habituelle = 12 jours sur 12 mois, ou plus de 3 jours sur 30 (arrêté du 17 avril 2023).
  const MUSIQUE = /\bbal\b|concert|mariage|anniversaire|spectacle|fête|soirée/i;
  function musique(e, id, jour) {
    const J = [...new Set(e.dossiers.filter(d => d.salle === id && !d.regulier && MUSIQUE.test(d.type) && !['refuse', 'annule', 'demande'].includes(d.statut) && d.debut.slice(0, 10) > plus(jour, -365)).map(d => d.debut.slice(0, 10)))].sort();
    const max = n => J.reduce((m, a, i) => { let k = i; while (k < J.length && ecart(a, J[k]) < n) k++; return Math.max(m, k - i); }, 0), an = max(365), mois = max(30);
    return { an, mois, habituel: an >= 12 || mois > 3 };
  }
  function etapes(e, d) {
    const g = e.reglages, s = salle(e, d.salle) || {}, a = d.debut.slice(0, 10), z = d.fin.slice(0, 10), P = prix(e, d), r = [], reg = !!d.regulier;
    const et = (id, nom, le, quoi) => r.push({ id, nom, le, quoi, fait: (d.etapes || {})[id] || '' });
    if (accordUtile(d) && (!(d.etapes || {}).convention || (d.etapes || {}).accord)) et('accord', 'Accord écrit du maire', plus(d.cree || a, 5) < plus(a, -g.pieces) ? plus(d.cree || a, 5) : plus(a, -g.pieces), 'Obtenir l’accord écrit du maire');
    et('convention', 'Convention signée reçue', plus(a, -g.pieces), 'Obtenir la convention signée');
    et('assurance', 'Attestation d’assurance reçue', plus(a, -g.pieces), 'Demander l’attestation d’assurance');
    if (P.total > 0) et('paiement', g.regie ? 'Paiement encaissé par la régie' : 'Titre de recettes demandé', plus(a, -g.solde), g.regie ? 'Encaisser le paiement' : 'Demander le titre de recettes');
    if (d.buvette) et('buvette', 'Autorisation de buvette signée', plus(a, -g.solde), 'Faire signer l’autorisation de buvette');
    if (garantie(e, d) && !reg) et('garantie', 'Chèque de garantie reçu', plus(a, -7), 'Recevoir le chèque de garantie (' + euros(garantie(e, d)) + ')');
    et('cles', 'Clés remises, état des lieux d’entrée fait', a, 'Remettre les clés et faire l’état des lieux');
    if (!reg) { const rv = ouvre(+d.fin.slice(11, 13) < 12 && z === plus(a, 1) ? z : plus(z, 1)); et('retour', 'Clés rendues, état des lieux de sortie fait', rv, 'Récupérer les clés et faire l’état des lieux de sortie'); if (garantie(e, d)) et('rendu', 'Chèque de garantie rendu', plus(rv, 7), 'Rendre le chèque de garantie'); }
    else et('retour', 'Clés rendues en fin de saison', ouvre(plus(d.regulier.jusqua, 1)), 'Récupérer les clés');
    return r;
  }
  const prochaine = (e, d) => etapes(e, d).find(x => !x.fait);
  const titre = d => d.type + (d.nom ? ', ' + d.nom : '');
  // RG-08 : la liste du jour montre le retard d'abord, puis ce qui arrive dans les dix jours.
  const INCIDENTS = { bruit: ['Bruit', 'tardif'], accident: ['Accident', 'assurance'], degats: ['Dégâts', 'degats'], menace: ['Menace ou insulte', 'protection'], autre: ['Autre fait', 'maire'] };
  function taches(e, jour, horizon) {
    const r = [], fin = plus(jour, horizon || 10);
    for (const d of e.dossiers) {
      if (d.statut === 'demande') { r.push({ d, le: plus(d.cree || jour, 5), quoi: 'Répondre à la demande', id: 'reponse' }); continue; }
      if (d.statut === 'option') { if (optionFinie(d, jour)) r.push({ d, le: d.optionJusqua, quoi: 'Option terminée : relancer ou libérer la salle', id: 'option' }); else { const x = etapes(e, d).find(y => !y.fait); if (x && ['accord', 'convention'].includes(x.id)) r.push({ d, le: d.optionJusqua < x.le ? d.optionJusqua : x.le, quoi: x.quoi, id: x.id }); } continue; }
      if (d.statut !== 'confirme') continue;
      const L = etapes(e, d).filter(x => !x.fait); for (const x of L) if (x.le <= fin) r.push({ d, le: x.le, quoi: x.quoi, id: x.id }); if (!L.length) r.push({ d, le: jour, quoi: 'Tout est fait : clore le dossier', id: 'clore' });
    }
    for (const f of fermees(e)) if (f.vote && f.du >= jour && ecart(jour, f.du) < 180) for (const o of occupations(e, plus(f.du, -1), f.du, jour)) if (o.d.salle === f.salle && o.fin.slice(0, 10) >= f.du && !r.some(t => t.id === 'vote' && t.d === o.d)) r.push({ d: o.d, le: jour, quoi: 'À déplacer : la salle sert de bureau de vote le ' + nomJour(f.du, false), id: 'vote' });
    for (const i of e.incidents || []) if (!i.suite) r.push({ i, le: plus(i.le, 2), quoi: 'Noter la suite donnée : ' + (INCIDENTS[i.nature] || INCIDENTS.autre)[0].toLowerCase(), id: 'incident' });
    return r.filter(t => t.le <= fin).map(t => ({ ...t, retard: t.le < jour ? ecart(t.le, jour) : 0 })).sort((a, b) => a.le < b.le ? -1 : a.le > b.le ? 1 : 0);
  }
  // Où sont les clés aujourd'hui ?
  function clesDehors(e, jour) { const r = {}; for (const d of e.dossiers) { const x = d.etapes || {}; if (x.cles && x.cles <= jour && !x.retour && d.statut === 'confirme') { const t = etapes(e, d).find(y => y.id === 'retour'); (r[d.salle] = r[d.salle] || []).push({ d, retour: t.le, retard: t.le < jour ? ecart(t.le, jour) : 0 }); } } return r; }

  /* ---------- Vigilances : l'outil signale, la mairie décide ---------- */
  function vigilances(e, d, jour) {
    const r = [], s = salle(e, d.salle), v = (n, t, ref) => r.push({ n, t, ref }), P = public_(e, d.public), g = e.reglages; if (!s) return r;
    if (s.capacite && d.effectif > s.capacite) v('stop', d.effectif + ' personnes prévues, ' + s.capacite + ' au plus dans la salle. À ne pas accorder en l’état.');
    for (const f of fermees(e)) if (f.vote && f.salle === d.salle && !d.regulier && f.du <= d.fin.slice(0, 10) && f.du >= d.debut.slice(0, 10)) v('stop', 'Bureau de vote le ' + nomJour(f.du) + ' (' + f.motif.replace('bureau de vote, ', '') + '). Les dates de la présidentielle ont été avancées le 23 décembre 2026.', 'scrutin');
    if (s.avis === 'defavorable') v('stop', 'Avis défavorable de la commission de sécurité pour cette salle. Ne rien accorder sans décision écrite du maire.', 'fermer');
    if (s.prixAVerifier && !d.offert) v('alerte', 'Prix repris du site de la mairie, pas encore vérifié avec la délibération : le confirmer dans « Salles et tarifs ».');
    if (!s.capacite) v('info', 'Capacité de la salle non renseignée : elle figure sur l’avis de la commission de sécurité ou dans le registre de sécurité.');
    if (d.effectif && !d.regulier) {
      if (s.erpCat === '5') v('info', 'La mairie n’est pas sur place ? Une convention de surveillance est possible (salle de 5e catégorie, sans couchage, avec alarme générale). Elle est jointe aux documents.', 'pe27');
      else if (['2', '3', '4'].includes(s.erpCat)) (s.capacite && s.capacite <= 300 ? v('info', 'La mairie n’est pas sur place ? Une convention de sécurité est possible, sous conditions : effectif total de l’établissement de 300 personnes au plus, alarme sans surveillance humaine. Elle est jointe aux documents.', 'ms46') : v('alerte', 'Au-delà de 300 personnes dans l’établissement, le service de sécurité incendie ne peut pas être confié à l’organisateur par une simple convention.', 'ms46'));
      else if (s.erpCat === '1') v('alerte', 'Salle de 1re catégorie : la convention de sécurité simplifiée ne s’applique pas.', 'ms46');
    }
    if (d.buvette && P.famille === 'association') { const an = d.debut.slice(0, 4), n = e.dossiers.filter(x => x.id !== d.id && x.buvette && x.nom === d.nom && VIVANTS.includes(x.statut) && x.debut.slice(0, 4) === an).length + 1; v(n > 5 ? 'stop' : 'info', 'Buvette : ' + (n === 1 ? '1re' : n + 'e') + ' autorisation de ' + an + ' pour cette association, sur 5 possibles. Boissons des groupes 1 et 3 seulement.', 'buvette'); }
    if (d.buvette && P.famille !== 'association') v('info', 'Une vente de boissons au public demande une autorisation de la mairie.', 'buvette');
    { const t = prix(e, d).total; if (t > 0 && t < 15 && !g.regie) v('alerte', 'Moins de 15 € : aucun titre de recettes ne peut être mis en recouvrement. Un forfait plus élevé ou une régie évite ce blocage.', 'quinze'); }
    if (d.nature === 'politique') { v('alerte', 'Réunion d’un candidat ou d’un parti : mêmes conditions et même prix pour tous. La gratuité est admise si chacun y a droit.', 'candidats'); if (['demande', 'option', 'refuse'].includes(d.statut || 'demande')) v('info', 'Répondre par écrit à chaque demande. Un refus doit pouvoir se prouver : le relevé des salles du jour est dans les documents.', 'preuve'); }
    if (d.nature === 'culte') { v('info', 'Le motif religieux ne suffit pas à refuser. La salle ne peut pas être laissée de façon exclusive et durable pour un culte.', 'culte'); if (d.offert) v('stop', 'Gratuité pour un culte : les conditions financières doivent exclure toute aide.', 'culte'); }
    // Le calendrier officiel n'est pas publié aussi loin dans toutes les académies (Corse, outre-mer) : le dire plutôt que d'occuper la salle sans prévenir.
    if (d.regulier && d.regulier.horsVacances) { const su = (e.vacances || []).map(x => x[2]).sort().pop(); if (!su || d.regulier.jusqua > su) v('alerte', su ? 'Le calendrier des vacances connu s’arrête au ' + court(su) + '. Après cette date, le créneau reste posé chaque semaine : compléter les vacances dans « Copie et réglages ».' : 'Aucune vacance scolaire enregistrée : le créneau est posé chaque semaine. Les ajouter dans « Copie et réglages ».'); }
    if (d.nature === 'vente') v('info', 'Activité commerciale : une publicité préalable est due, même pour une courte durée. Une page permanente « salles à louer » sur le site de la commune peut y aider ; à faire confirmer.', 'publicite');
    if (d.offert && P.famille === 'association') { v('info', 'La gratuité est possible pour une association sans but lucratif qui concourt à l’intérêt général. Sa valeur entre dans le bilan des aides en nature.', 'redevance'); if (!g.deliberation) v('alerte', 'Date de la délibération sur les tarifs non renseignée. Une gratuité sans vote du conseil expose le maire.', 'concussion'); }
    if (d.offert && P.famille !== 'association' && P.famille !== 'commune') v('alerte', 'La gratuité est prévue pour les associations d’intérêt général. Pour un particulier ou une entreprise, elle expose le maire si le conseil ne l’a pas votée.', 'concussion');
    if (g.garantie === 'cheque' && !d.regulier && garantie(e, d)) { const x = (d.etapes || {}).garantie, rv = etapes(e, d).find(y => y.id === 'retour').le; if (x && !(d.etapes || {}).rendu && ecart(x, rv) > 30) v('alerte', 'Chèque de garantie gardé plus d’un mois : le régisseur doit alors le faire encaisser.', 'caution'); if (d.fin.slice(0, 10) > '2027-05-31') v('alerte', 'Après le 31 mai 2027, l’encaissement d’un chèque de garantie par le Trésor devient plus lent. Une garantie sans chèque est possible : réglage « Garantie ».', 'cheque'); }
    if (/bal|concert|loto|mariage|anniversaire|spectacle|fête/i.test(d.type)) v('info', 'Musique : l’heure de fin (' + (g.finMusique || 'à fixer') + ') et la tranquillité du voisinage sont rappelées dans la convention.', 'bruit');
    return r;
  }

  /* ---------- Une phrase, au téléphone ---------- */
  const plier = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, ' ').replace(/\s+/g, ' ').trim();
  const TYPES = [['Mariage', /\b(mariage|noces?|se marie)/, 'we'], ['Anniversaire', /\banniv/, 'soir'], ['Baptême ou communion', /\b(bapteme|communion)/, 'jour'], ['Assemblée générale', /\b(assemblee generale|ag)\b/, 'soir'], ['Loto', /\bloto\b/, 'soir'], ['Bal', /\b(bal|soiree dansante|the dansant)\b/, 'soir'], ['Concert ou spectacle', /\b(concert|spectacle|theatre|gala)\b/, 'soir'], ['Repas', /\b(repas|banquet|diner|dejeuner|choucroute|cousinade|reveillon)/, 'jour'], ['Vin d’honneur', /\bvin d honneur|\bpot\b/, 'court'], ['Obsèques', /\b(obseques|enterrement|deces|collation)/, 'court'], ['Vente ou exposition', /\b(vente|bourse|salon|exposition|expo|brocante|marche)\b/, 'jour'], ['Cours ou stage', /\b(cours|stage|atelier|repetition|entrainement|gym|yoga|danse)\b/, 'court'], ['Réunion publique électorale', /\b(candidate?|electorale?|campagne)\b/, 'soir'], ['Office religieux', /\b(culte|messe|priere|office religieux|paroisse)\b/, 'jour'], ['Réunion', /\b(reunion|conference|formation|rencontre)\b/, 'court'], ['Fête', /\bfete\b(?! nationale)/, 'soir']];
  const NOMBRES = { douzaine: 12, quinzaine: 15, vingtaine: 20, trentaine: 30, quarantaine: 40, cinquantaine: 50, soixantaine: 60, centaine: 100 };
  // RG-09 : ce qui n'est pas dit n'est pas inventé. Chaque élément compris est montré avec les mots qui l'ont donné.
  function comprendre(phrase, e, jour) {
    const lu = [], r = {}; let t = ' ' + plier(phrase) + ' '; const dit = (k, m) => lu.push({ k, m: m.trim() });
    // La salle : le nom entier d'abord, puis un mot qui n'appartient qu'à elle.
    const noms = e.salles.map(s => ({ s, n: plier(s.nom) })); let x = noms.filter(o => t.includes(' ' + o.n + ' ')).sort((a, b) => b.n.length - a.n.length)[0];
    if (!x) { const mots = o => o.n.split(/[^a-z0-9]+/).filter(m => m.length > 3 && m !== 'salle'); x = noms.find(o => mots(o).some(m => t.includes(' ' + m) && noms.filter(q => q.n.includes(m)).length === 1)); }
    if (x) { r.salle = x.s.id; dit('Salle', x.s.nom); t = t.replace(x.n, ' '); }
    const ty = TYPES.find(y => y[1].test(t)); if (ty) { r.type = ty[0]; dit('Occasion', t.match(ty[1])[0]); if (ty[0] === 'Réunion publique électorale') r.nature = 'politique'; if (ty[0] === 'Office religieux') r.nature = 'culte'; }
    // Effectif
    let m = t.match(/\b(\d{1,4}) ?(personnes?|invites?|convives|pers\b|places|adherents|participants)/) || t.match(/\b(?:pour|environ|a) (\d{2,4})(?! ?(?:h|heures|euros|€|\/|janv|fevr|mars|avr|mai|juin|juil|aout|sept|oct|nov|dec))\b/);
    if (m) { r.effectif = +m[1]; dit('Personnes', m[0]); t = t.replace(m[0], ' '); } else if ((m = t.match(/\b(douzaine|quinzaine|vingtaine|trentaine|quarantaine|cinquantaine|soixantaine|centaine)\b/))) { r.effectif = NOMBRES[m[1]]; dit('Personnes', 'une ' + m[1]); }
    // Dates
    const MO = 'janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre', im = n => MOIS.findIndex(q => plier(q) === n) + 1;
    const an = (mm, jj, a) => { if (a) return +(a.length === 2 ? '20' + a : a); const A = +jour.slice(0, 4); return A + '-' + p2(mm) + '-' + p2(jj) < jour ? A + 1 : A; };
    const bon = (a, mm, jj) => { const d = new Date(a, mm - 1, jj, 12); return d.getMonth() === mm - 1 && d.getDate() === jj ? jourDe(d) : ''; };
    let a = '', z = '', mots = '';
    if ((m = t.match(new RegExp('\\b(?:du |les? )?(?:' + JOURS.join('|') + ')? ?(\\d{1,2})(?:er)? (?:au|et|a) (?:(?:' + JOURS.join('|') + ') )?(\\d{1,2})(?:er)? (' + MO + ')(?: (\\d{4}))?')))) { a = bon(an(im(m[3]), +m[1], m[4]), im(m[3]), +m[1]); z = bon(an(im(m[3]), +m[2], m[4]), im(m[3]), +m[2]); mots = m[0]; }
    else if ((m = t.match(new RegExp('\\b(\\d{1,2})(?:er)? (' + MO + ')(?: (\\d{4}))?')))) { a = bon(an(im(m[2]), +m[1], m[3]), im(m[2]), +m[1]); mots = m[0]; }
    else if ((m = t.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/))) { a = bon(an(+m[2], +m[1], m[3]), +m[2], +m[1]); mots = m[0]; }
    else if ((m = t.match(/\b(apres[- ]demain|demain|aujourd hui)\b/))) { a = plus(jour, m[1] === 'demain' ? 1 : m[1] === 'aujourd hui' ? 0 : 2); mots = m[0]; }
    else if ((m = t.match(new RegExp('\\b(' + JOURS.join('|') + ')\\b( prochain| en huit)?')))) { let k = (JOURS.indexOf(m[1]) - semaine(jour) + 7) % 7 || 7; if (m[2] === ' en huit') k += 7; a = plus(jour, k); mots = m[0]; }
    else if ((m = t.match(/\bweek[- ]?end prochain\b|\bce week[- ]?end\b/))) { a = plus(jour, (6 - semaine(jour) + 7) % 7); mots = m[0]; }
    const we = /\bweek[- ]?end\b/.test(t);
    if (a) { dit('Date', we && !/week/.test(mots) ? 'week-end, ' + mots : mots); t = t.replace(mots, ' '); if (we && !z) { const k = semaine(a); a = k === 0 ? plus(a, -1) : k === 5 || k === 6 ? a : plus(a, 6 - k); z = plus(a, semaine(a) === 5 ? 2 : 1); }
      const jd = t.match(new RegExp('\\b(' + JOURS.join('|') + ')\\b')); if (jd && !we && !z && JOURS.indexOf(jd[1]) !== semaine(a) && /\d/.test(mots)) r.doute = 'Le ' + nomJour(a).replace(/^\S+ /, '') + ' est un ' + JOURS[semaine(a)] + ', pas un ' + jd[1] + '.'; }
    // Heures
    const H = '(\\d{1,2}) ?(?:h|heures?) ?(\\d{2})?'; let ha = '', hz = '';
    if ((m = t.match(new RegExp('\\bde ' + H + ' (?:a|jusqu a) ' + H)) || t.match(new RegExp('\\b' + H + ' ?[-–] ?' + H)))) { ha = p2(+m[1]) + ':' + (m[2] || '00'); hz = p2(+m[3] % 24) + ':' + (m[4] || '00'); dit('Heures', m[0]); }
    else if ((m = t.match(new RegExp('\\b(?:a partir de |des |a |vers )?' + H)))) { ha = p2(+m[1]) + ':' + (m[2] || '00'); dit('Heure', m[0]); }
    else if ((m = t.match(/\b(matin|apres[- ]midi|soir(?:ee)?)\b/)) && !(ty && ty[0] === 'Bal')) { [ha, hz] = m[1] === 'matin' ? ['08:00', '12:00'] : /^apres/.test(m[1]) ? ['14:00', '18:00'] : ['18:00', '01:00']; dit('Moment', m[0]); }
    if (a) {
      const g = z ? 'we' : ty ? ty[2] : 'jour'; if (ty && ty[2] === 'we' && !z) { z = semaine(a) === 0 ? a : plus(a, 1); }
      const D = { we: ['09:00', '20:00'], soir: ['18:00', '01:00'], jour: ['09:00', '20:00'], court: ['14:00', '18:00'] }[z ? 'we' : g]; ha = ha || D[0]; if (!hz) hz = z ? D[1] : ha >= '17:00' ? '01:00' : ha > D[1] ? '23:00' : D[1]; if (ha === hz) hz = '23:00';
      z = z || a; if (z === a && hz <= ha) z = plus(a, 1); r.debut = a + 'T' + ha; r.fin = z + 'T' + hz;
    }
    // Qui demande
    const f = n => (e.publics.find(q => q.famille === n) || {}).id;
    const brut = String(phrase), mot = re => { const m = brut.match(re); return m && [m[0].slice(m[1].length)]; }; let q = mot(/(^|[^\p{L}])(?:association|comité|club|amicale|union|société de chasse|ape|les amis)(?!\p{L})[^,.;]*/iu);
    if (q) { r.public = f('association'); r.nom = q[0].replace(/\s+(?:veut|voudrait|souhaite|demande|réserve|aimerait|pour|le \d|du \d|samedi|dimanche|vendredi).*$/i, '').trim(); r.nom = r.nom.charAt(0).toUpperCase() + r.nom.slice(1); dit('Demandeur', r.nom); }
    else if ((q = mot(/(^|[^\p{L}])(?:entreprise|société|sarl|sas|agence|notaire|syndic)(?!\p{L})[^,.;]*/iu))) { r.public = f('entreprise'); r.nom = q[0].replace(/\s+(?:veut|voudrait|souhaite|demande|pour|le \d).*$/i, '').trim(); dit('Demandeur', r.nom); }
    else if (/\b(ecole|conseil municipal|mairie|ccas|don du sang|bureau de vote)\b/.test(t) && f('commune')) { r.public = f('commune'); dit('Demandeur', t.match(/\b(ecole|conseil municipal|mairie|ccas|don du sang|bureau de vote)\b/)[0]); }
    else if ((q = brut.match(/\b(M(?:me|\.|onsieur|adame)?|famille)\s+(?:et\s+Mme\s+)?([A-ZÉÈÀ][\p{L}-]+(?:\s[A-ZÉÈÀ][\p{L}-]+)?)/u))) { r.nom = q[0]; dit('Demandeur', q[0]); }
    const P = e.publics.filter(y => y.famille === 'particulier');
    if (!r.public && P.length > 1) { if (/\b(exterieure?|n habite pas|hors commune|pas de la commune)\b/.test(t)) { r.public = P[1].id; dit('Situation', 'hors de la commune'); } else if (/\bhabitante?s?\b|\bhabite\b|de la commune/.test(t)) { r.public = P[0].id; dit('Situation', 'habite la commune'); } }
    if (/\b(buvette|bar)\b/.test(t)) { r.buvette = true; dit('Buvette', 'buvette'); }
    if (/\b(vente|commercial|deballage)\b/.test(t) && r.public === f('entreprise')) r.nature = 'vente';
    return { r, lu };
  }
  // RG-10 : sans salle citée, la plus petite salle libre et assez grande est proposée.
  function proposer(e, r, jour) { const c = e.salles.filter(s => !r.effectif || !s.capacite || s.capacite >= r.effectif).sort((a, b) => (a.capacite || 1e6) - (b.capacite || 1e6)); return c.find(s => r.debut && libre(e, s.id, r.debut, r.fin, jour)) || c[0] || e.salles[0]; }
  // RG-11 : salle prise ? Une autre salle le même jour, ou la même salle un autre week-end.
  function autres(e, d, jour) {
    const r = []; for (const s of e.salles) if (s.id !== d.salle && !(s.capacite && d.effectif > s.capacite) && libre(e, s.id, d.debut, d.fin, jour, d.id)) r.push({ salle: s.id, debut: d.debut, fin: d.fin });
    for (let k = 7, n = 0; k <= 84 && n < 3; k += 7) for (const q of [k, -k]) { const a = plus(d.debut, q), z = plus(d.fin, q); if (a > jour && n < 3 && libre(e, d.salle, a + d.debut.slice(10), z + d.fin.slice(10), jour, d.id)) { r.push({ salle: d.salle, debut: a + d.debut.slice(10), fin: z + d.fin.slice(10) }); n++; } }
    return r;
  }
  function weekendsLibres(e, id, jour, n) { const r = []; let s = plus(jour, (6 - semaine(jour) + 7) % 7 || 7); for (let k = 0; k < 60 && r.length < n; k++, s = plus(s, 7)) if (libre(e, id, s + 'T09:00', plus(s, 1) + 'T20:00', jour)) r.push(s); return r; }

  /* ---------- État des lieux ---------- */
  const POINTS = ['Propreté des sols', 'Sanitaires', 'Murs, portes et vitres', 'Éclairage et prises', 'Extérieurs et abords'];
  // RG-24 : chaque constat reste attaché à son objet, même si l'inventaire change ensuite.
  function pointsDe(e, d) {
    const s = salle(e, d.salle) || {}, r = POINTS.map((nom, i) => ({ k: String(i), nom, lieu: true })).concat((s.inventaire || []).map(o => ({ k: o.id, nom: o.n + ' (' + o.q + ')', court: o.n, prix: o.p })));
    for (const q of ['entree', 'sortie']) for (const [k, v] of Object.entries(((d.edl || {})[q] || {}).points || {})) if (!r.some(x => x.k === k)) r.push({ k, nom: (v.nom || 'Objet') + ', retiré de l’inventaire', court: v.nom || 'Objet', prix: null });
    return r;
  }
  // Les copies des versions 0.1 et 0.2 désignaient les objets par leur rang : chacun reçoit un nom stable.
  function normaliser(e) {
    for (const k of ['services', 'dae', 'voisines', 'assos', 'fermetures', 'incidents']) e[k] = e[k] || []; // copies faites avant la version 0.4
    for (const s of e.salles) (s.inventaire || []).forEach((o, i) => { if (!o.id) o.id = 'k' + (i + POINTS.length); });
    for (const d of e.dossiers) for (const q of ['entree', 'sortie']) { const x = (d.edl || {})[q]; if (!x) continue; const s = salle(e, d.salle) || {}; for (const k of Object.keys(x.points || {})) if (/^\d+$/.test(k) && +k >= POINTS.length) { const o = (s.inventaire || [])[+k - POINTS.length]; x.points[o ? o.id : 'k' + k] = { ...x.points[k], nom: o ? o.n : 'Objet' }; delete x.points[k]; } }
    return e;
  }

  /* ---------- Bilan, tarifs, registres ---------- */
  function bilan(e, an, jour) {
    const du = an + '-01-01', au = an + '-12-31', S = {}, A = {}; let recettes = 0, offert = 0; const parFamille = {};
    for (const s of e.salles) { const c = s.cout || {}, connus = Object.values(c).filter(x => typeof x === 'number'); S[s.id] = { s, jours: new Set(), we: new Set(), recettes: 0, offert: 0, dossiers: 0, cout: connus.length ? connus.reduce((x, y) => x + y, 0) : null }; }
    for (const d of e.dossiers) {
      if (!['confirme', 'clos'].includes(d.statut) || !S[d.salle]) continue; const O = occurrences(e, d, du, au); if (!O.length) continue; const L = S[d.salle], P = prix(e, d); L.dossiers++;
      const fam = public_(e, d.public).famille; for (const o of O) for (const j of joursOccupes(o.debut, o.fin)) if (j.slice(0, 4) === String(an)) { L.jours.add(j); (parFamille[fam] = parFamille[fam] || new Set()).add(d.salle + j); const k = semaine(j); if (k === 6) L.we.add(j); if (k === 0) L.we.add(plus(j, -1)); }
      const part = d.regulier ? O.length / (occurrences(e, d, d.debut.slice(0, 10), d.regulier.jusqua).length || 1) : d.debut.slice(0, 4) === String(an) ? 1 : 0; // une saison à cheval compte au prorata des séances
      const v = Math.round((d.offert ? P.brut : 0) * part * 100) / 100, m = Math.round(P.total * part * 100) / 100; L.recettes += m; recettes += m; L.offert += v; offert += v;
      if (v && fam === 'association') { const q = A[d.nom] = A[d.nom] || { nom: d.nom, salles: new Set(), seances: 0, valeur: 0 }; q.salles.add(L.s.nom); q.seances += O.length; q.valeur += v; }
    }
    const jours = +an % 4 === 0 && (+an % 100 || +an % 400 === 0) ? 366 : 365, lignes = Object.values(S).map(x => ({ ...x, jours: x.jours.size, we: x.we.size, taux: x.jours.size / jours })), couts = lignes.filter(x => x.cout !== null);
    return { an, lignes, recettes, offert, cout: couts.length ? couts.reduce((a, x) => a + x.cout, 0) : null, coutPartiel: couts.length > 0 && couts.length < lignes.length, associations: Object.values(A).map(x => ({ ...x, salles: [...x.salles] })).sort((a, b) => b.valeur - a.valeur), familles: Object.fromEntries(Object.entries(parFamille).map(([k, v]) => [k, v.size])) };
  }
  // RG-12 : la simulation rejoue les douze derniers mois avec les nouveaux tarifs ; elle ne prédit pas la demande.
  function simuler(e, pct, arrondi, jour) {
    const n = v => typeof v !== 'number' ? v : Math.round(v * (1 + pct / 100) / arrondi) * arrondi, f = JSON.parse(JSON.stringify(e)); for (const s of f.salles) for (const p of Object.values(s.tarifs || {})) for (const k of Object.keys(p)) p[k] = n(p[k]);
    const du = plus(jour, -365), D = e.dossiers.filter(d => ['confirme', 'clos'].includes(d.statut) && !d.offert && d.debut.slice(0, 10) >= du && d.debut.slice(0, 10) <= jour), T = g => D.reduce((a, d) => a + prix(g, { ...d, convenu: null }).total, 0);
    return { salles: f.salles, avant: T(e), apres: T(f), n: D.length };
  }
  function registre(e) { return e.dossiers.filter(d => (d.etapes || {}).garantie).map(d => ({ id: d.id, nom: d.nom, adresse: d.adresse || '', tel: d.tel || '', salle: salle(e, d.salle).nom, recu: d.etapes.garantie, montant: d.garantieMontant || garantie(e, d), rendu: d.etapes.rendu || '' })); }
  const cellule = v => { const s = String(v == null ? '' : v); return '"' + (/^[=+\-@\t\r]/.test(s) && !/^-?\d+([.,]\d+)?$/.test(s) ? "'" + s : s).replace(/"/g, '""') + '"'; }; // RG-13 : aucune formule dans un export
  const csv = L => '\ufeff' + L.map(r => r.map(cellule).join(';')).join('\r\n');
  function numero(e, an) { const n = e.dossiers.map(d => d.id).filter(i => i.startsWith(an + '-')).map(i => +i.slice(5)); return an + '-' + String(Math.max(0, ...n) + 1).padStart(3, '0'); }
  // RG-14 : effacer les noms des dossiers clos anciens garde les chiffres du bilan. Les associations restent nommées.
  function effacerNoms(e, avant) { let n = 0; for (const d of e.dossiers) if (['clos', 'annule', 'refuse'].includes(d.statut) && d.fin.slice(0, 10) < avant && !d.efface) { const as = public_(e, d.public).famille === 'association'; if (!as) d.nom = ''; d.contact = d.adresse = d.tel = d.mel = d.notes = ''; d.edl = null; d.efface = true; n++; } e.incidents = (e.incidents || []).filter(i => i.le >= avant); return n; }
  const icsTexte = s => String(s).replace(/\\/g, '\\\\').replace(/([,;])/g, '\\$1').replace(/\n/g, '\\n');
  function ics(e, du, au, jour, noms) { const f = s => s.replace(/[-:]/g, '') + '00'; return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Les cles de la salle//FR', ...occupations(e, du, au, jour).flatMap((o, i) => ['BEGIN:VEVENT', 'UID:' + o.d.id + '-' + o.debut.slice(0, 10) + '-' + i + '@cles', 'DTSTAMP:' + jour.replace(/-/g, '') + 'T000000', 'DTSTART:' + f(o.debut), 'DTEND:' + f(o.fin), 'SUMMARY:' + icsTexte(salle(e, o.d.salle).nom + ' : ' + (noms ? titre(o.d) : 'occupée')), 'END:VEVENT']), 'END:VCALENDAR'].join('\r\n'); }

  const api = { lire, jourDe, momentDe, plus, ecart, semaine, nomJour, court, heure, periode, paques, feries, ferie, vacances, ouvre, euros, JOURS, MOIS, FORMULES, nomFormule, salle, public_, optionFinie, occurrences, occupations, scrutins, fermees, conflits, libre, joursOccupes, tarif, formule, enChauffe, prix, figer, figerTout, POINTS, pointsDe, normaliser, garantie, etapes, prochaine, titre, taches, clesDehors, vigilances, musique, accordUtile, INCIDENTS, plier, TYPES: TYPES.map(t => t[0]), comprendre, proposer, autres, weekendsLibres, bilan, simuler, registre, csv, numero, effacerNoms, ics };
  racine.Coeur = api; if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);

