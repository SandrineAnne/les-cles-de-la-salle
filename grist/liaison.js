/* Entre les tables Grist et l'outil. Rien ici ne touche ni l'écran ni le réseau : tout est essayé dans tests/liaison.test.js.
   lire (tables → lignes) → construire (lignes → état de l'outil) → lignes (état → lignes) → fusion à trois → actions pour Grist. */
(function (racine) {
  'use strict';
  const node = typeof require === 'function' && typeof module !== 'undefined', S = node ? require('./schema.js') : racine.Schema, C = node ? require('../src/coeur.js') : racine.Coeur;
  const inv = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [v, k])), V = { STATUTS: inv(S.STATUTS), FAMILLES: inv(S.FAMILLES), AVIS: inv(S.AVIS), NATURES: inv(S.NATURES), FORMULES: inv(S.FORMULES), ERP: inv(S.ERP), INCIDENTS: inv(S.INCIDENTS), CONSTATS: inv(S.CONSTATS), MOMENTS: inv(S.MOMENTS) };
  const TABLE = Object.fromEntries(S.TABLES.map(t => [t.id, t])), PREFIXE = { Commune: 'c', Categories: 'p', Salles: 's', Tarifs: 't', Options: 'o', Inventaire: 'v', Dossiers: 'd', Etats_des_lieux: 'e', Fermetures: 'f', Incidents: 'i', Vacances: 'a', Equipe: 'q', Services_utiles: 'u', Defibrillateurs: 'b', Salles_voisines: 'w', Associations: 'g', Sources_publiques: 'x' };
  const ORDRE = ['Categories', 'Salles', 'Options', 'Inventaire', 'Tarifs', 'Commune', 'Vacances', 'Fermetures', 'Dossiers', 'Etats_des_lieux', 'Incidents', 'Services_utiles', 'Defibrillateurs', 'Salles_voisines', 'Associations'];
  const p2 = n => String(n).padStart(2, '0'), cible = c => c.type.replace(/^Ref(List)?:/, '');

  /* ---------- Une valeur de Grist, une valeur de l'outil ---------- */
  function decoder(c, v) {
    const ty = c.type;
    if (ty.startsWith('Ref:')) return typeof v === 'number' && v > 0 ? PREFIXE[cible(c)] + v : '';
    if (ty === 'Attachments') return Array.isArray(v) && v[0] === 'L' ? v.slice(1) : [];
    if (ty.startsWith('DateTime')) return typeof v === 'number' ? v : null;
    if (ty.startsWith('RefList:')) return Array.isArray(v) && v[0] === 'L' ? v.slice(1).map(x => PREFIXE[cible(c)] + x) : [];
    if (ty === 'ChoiceList') return Array.isArray(v) && v[0] === 'L' ? v.slice(1).map(String) : [];
    if (ty === 'Date') { if (typeof v !== 'number') return ''; const d = new Date(v * 1000); return d.getUTCFullYear() + '-' + p2(d.getUTCMonth() + 1) + '-' + p2(d.getUTCDate()); }
    if (ty === 'Bool') return v === true || v === 1;
    if (ty === 'Numeric' || ty === 'Int') return typeof v === 'number' && isFinite(v) ? v : null;
    return v == null || Array.isArray(v) ? '' : String(v);
  }
  function coder(c, v, id) {
    const ty = c.type;
    if (ty.startsWith('Ref:')) return v ? id(cible(c), v) || 0 : 0;
    if (ty.startsWith('RefList:')) { const L = (v || []).map(x => id(cible(c), x)).filter(Boolean); return L.length ? ['L', ...L] : null; }
    if (ty === 'ChoiceList') return v && v.length ? ['L', ...v] : null;
    if (ty === 'Date') return v ? Date.UTC(+v.slice(0, 4), +v.slice(5, 7) - 1, +v.slice(8, 10)) / 1000 : null;
    return v;
  }
  // Ce que renvoie Grist (une liste par colonne) devient une liste de lignes, dans l'ordre affiché.
  function lire(brut) {
    const T = {}; for (const t of S.TABLES) { const b = brut[t.id]; T[t.id] = []; if (!b || !b.id) continue; const vus = t.cols.filter(c => b[c.id]);
      T[t.id] = b.id.map((r, i) => ({ r, m: b.manualSort ? b.manualSort[i] : r, ...Object.fromEntries(vus.map(c => [c.id, decoder(c, b[c.id][i])])) })).sort((x, y) => x.m - y.m || x.r - y.r); }
    return T;
  }
  const colonnes = brut => Object.fromEntries(S.TABLES.map(t => [t.id, brut[t.id] && brut[t.id].id ? t.cols.filter(c => brut[t.id][c.id]).map(c => c.id) : null]));
  // Une heure tapée à la main dans la table : « 9h », « 9 h 30 », « 09:00 ».
  const heure = t => { const m = String(t || '').match(/^\s*(\d{1,2})\s*(?:[h:.]\s*(\d{2})?)?\s*$/i); return m && +m[1] < 24 && +(m[2] || 0) < 60 ? p2(+m[1]) + ':' + (m[2] || '00') : ''; };
  const mj = t => /^\d\d-\d\d$/.test(t || '') ? t : '';

  /* ---------- Des lignes à l'état de l'outil ---------- */
  const nomDe = (t, x) => x._k || PREFIXE[t] + x.r;
  function construire(T) {
    const g = T.Commune[0] || {}, ignores = [], val = (o, k) => o[k] || '', nb = v => typeof v === 'number' ? v : null, ou = (v, d) => typeof v === 'number' ? v : d;
    const e = { v: 1, exemple: !!g.Exemple, commune: T.Commune.length ? { code: g.Code_Insee || '', nom: g.Nom || '', cp: g.Code_postal || '', adresse: g.Adresse || '', tel: g.Telephone || '', mel: g.Courriel || '', population: g.Population || 0, dep: g.Departement || '', tribunal: g.Tribunal || '', siret: g.Siret || '', site: g.Site || '', horaires: g.Horaires || '', epci: g.Intercommunalite || '', lat: nb(g.Latitude), lon: nb(g.Longitude) } : null, publiques: g.Donnees_publiques_du || '',
      reglages: { acompte: ou(g.Acompte_pour_cent, 0), option: Math.max(1, ou(g.Option_jours, 15)), pieces: ou(g.Pieces_jours, 30), solde: ou(g.Paiement_jours, 15), garantie: g.Garantie === 'Facture des dégâts' ? 'facture' : 'cheque', regie: !!g.Regie, chauffeDu: mj(g.Chauffage_du), chauffeAu: mj(g.Chauffage_au), finMusique: g.Fin_musique || '', annulation: g.Annulation || '', maire: g.Maire || '', astreinte: g.Astreinte || '', deliberation: g.Deliberation_du || '', conservation: g.Conservation || '', dpo: g.Delegue_donnees || '' },
      publics: T.Categories.map(p => ({ id: nomDe('Categories', p), nom: p.Nom || 'Sans nom', famille: V.FAMILLES[p.Famille] || 'particulier' })), salles: [], dossiers: [], fermetures: [], vacances: T.Vacances.filter(x => x.Du && x.Reprise).map(x => [x.Nom, x.Du, x.Reprise, nomDe('Vacances', x)]), incidents: [],
      services: T.Services_utiles.filter(x => x.Nom || x.Telephone).map(x => ({ id: nomDe('Services_utiles', x), nature: x.Nature || 'Autre', nom: val(x, 'Nom'), tel: val(x, 'Telephone'), mel: val(x, 'Courriel'), horaires: val(x, 'Horaires'), adresse: val(x, 'Adresse'), pour: val(x, 'Utile_pour'), site: val(x, 'Site'), source: val(x, 'Source') })),
      dae: T.Defibrillateurs.filter(x => x.Lieu || x.Adresse).map(x => ({ id: nomDe('Defibrillateurs', x), lieu: val(x, 'Lieu'), adresse: val(x, 'Adresse'), precision: val(x, 'Precision'), disponible: val(x, 'Disponible'), salle: x.Salle || '', lat: nb(x.Latitude), lon: nb(x.Longitude), source: val(x, 'Source') })),
      voisines: T.Salles_voisines.filter(x => x.Nom || x.Commune).map(x => ({ id: nomDe('Salles_voisines', x), nom: val(x, 'Nom'), commune: val(x, 'Commune'), km: nb(x.Kilometres), surface: nb(x.Surface), tel: val(x, 'Telephone'), mel: val(x, 'Courriel'), adresse: val(x, 'Adresse'), source: val(x, 'Source') })),
      assos: T.Associations.filter(x => x.Nom).map(x => ({ id: nomDe('Associations', x), nom: x.Nom, contact: val(x, 'Representant'), tel: val(x, 'Telephone'), mel: val(x, 'Courriel') })) };
    const S_ = {}, D_ = {}, P_ = new Set(e.publics.map(p => p.id));
    for (const s of T.Salles) e.salles.push(S_[nomDe('Salles', s)] = { id: nomDe('Salles', s), nom: s.Nom || 'Salle sans nom', adresse: val(s, 'Adresse'), surface: nb(s.Surface), capacite: nb(s.Effectif_maximal), erpCat: V.ERP[s.Categorie_securite] || '', avis: V.AVIS[s.Avis_commission] || '', battement: ou(s.Minutes_entre_deux, 0), vote: !!s.Bureau_de_vote, limiteur: !!s.Limiteur_de_son, etudeBruit: !!s.Etude_de_bruit, secours: val(s, 'Secours'), caution: nb(s.Garantie_salle), cautionMenage: nb(s.Garantie_menage), cout: { energie: nb(s.Cout_energie), menage: nb(s.Cout_menage), entretien: nb(s.Cout_entretien), assurance: nb(s.Cout_assurance) }, acces: val(s, 'Accessibilite'), prixAVerifier: !!s.Prix_a_verifier, source: val(s, 'Source'), page: val(s, 'Page_mairie'), annee: val(s, 'Annee'), chauffage: val(s, 'Chauffage'), lat: nb(s.Latitude), lon: nb(s.Longitude), tarifs: {}, options: [], inventaire: [] });
    for (const t of T.Tarifs) if (S_[t.Salle] && P_.has(t.Categorie)) S_[t.Salle].tarifs[t.Categorie] = { cle: nomDe('Tarifs', t), heure: nb(t.Heure), demi: nb(t.Demi_journee), soiree: nb(t.Soiree), jour: nb(t.Journee), we: nb(t.Week_end) };
    for (const o of T.Options) if (S_[o.Salle]) S_[o.Salle].options.push({ id: nomDe('Options', o), nom: o.Nom || 'Option', prix: nb(o.Prix) || 0, parJour: !!o.Par_jour, chauffe: !!o.Selon_la_saison });
    for (const o of T.Inventaire) if (S_[o.Salle]) S_[o.Salle].inventaire.push({ id: nomDe('Inventaire', o), n: o.Objet || 'Objet', q: nb(o.Quantite) || 0, p: nb(o.Prix_remplacement) });
    const vus = new Set();
    for (const x of T.Dossiers) {
      const h1 = heure(x.Heure_debut) || '09:00', h2 = heure(x.Heure_fin) || '20:00', au = x.Au || x.Du;
      // Une ligne tapée à la main sans date ni salle ne peut pas entrer au planning : elle reste dans la table et l'outil le dit.
      if (!x.Du || !S_[x.Salle] || !(x.Du + 'T' + h1 < au + 'T' + h2)) { ignores.push({ r: x.r, numero: x.Numero || 'ligne ' + x.r, pourquoi: !x.Du ? 'date absente' : !S_[x.Salle] ? 'salle absente' : 'fin avant le début' }); continue; }
      let id = /^[\w-]+$/.test(x.Numero || '') ? x.Numero : 'ligne-' + x.r; const sansNumero = !x.Numero; if (vus.has(id)) id += '-bis' + x.r; vus.add(id);
      const d = { id, cle: nomDe('Dossiers', x), statut: V.STATUTS[x.Statut] || 'demande', salle: x.Salle, public: P_.has(x.Categorie) ? x.Categorie : (e.publics[0] || {}).id || '', type: x.Occasion || 'Occupation', nom: val(x, 'Nom'), contact: val(x, 'Representant'), tel: val(x, 'Telephone'), mel: val(x, 'Courriel'), adresse: val(x, 'Adresse'), debut: x.Du + 'T' + h1, fin: au + 'T' + h2, effectif: nb(x.Personnes) || 0, options: x.Options || [], offert: !!x.Gratuit, buvette: !!x.Buvette, etapes: {}, cree: x.Demande_du || x.Du }; if (sansNumero) d.provisoire = true;
      if ((x.Options_retirees || []).length) d.sans = x.Options_retirees; if (V.FORMULES[x.Formule]) d.formule = V.FORMULES[x.Formule]; if (V.NATURES[x.Cas_particulier]) d.nature = V.NATURES[x.Cas_particulier];
      if (x.Motif_gratuite) d.motifOffert = x.Motif_gratuite; if (x.Surveillance) d.surveillant = x.Surveillance; if (x.Notes) d.notes = x.Notes; if (x.Option_jusquau) d.optionJusqua = x.Option_jusquau; if (x.Noms_effaces) d.efface = true;
      for (const k in S.ETAPES) if (x[S.ETAPES[k][0]]) d.etapes[k] = x[S.ETAPES[k][0]]; if (typeof x.Garantie_montant === 'number') d.garantieMontant = x.Garantie_montant;
      if (x.Cree_par || x.Modifie_par) d.trace = { cree: x.Cree_par || '', modif: x.Modifie_par || '', le: x.Modifie_le || null };
      const j = (x.Chaque_semaine || []).map(q => (S.JOURS.indexOf(q) + 1) % 7).filter((q, i, L) => L.indexOf(q) === i); if (j.length) d.regulier = { jours: j, jusqua: x.Jusquau || au, horsVacances: !!x.Sauf_vacances, sauf: String(x.Dates_retirees || '').match(/\d{4}-\d\d-\d\d/g) || [] };
      if (typeof x.Prix_convenu === 'number' && (x.Detail_du_prix || x.Prix_convenu > 0)) { let L = []; try { L = JSON.parse(x.Detail_du_prix).filter(q => typeof q.l === 'string' && typeof q.m === 'number').map(q => ({ l: q.l, m: q.m })); } catch { /* détail absent : le total suffit */ } d.convenu = { le: d.etapes.convention || d.cree, formule: d.formule || C.formule(S_[d.salle], d.public, d.debut, d.fin), lignes: L, brut: typeof x.Valeur_au_tarif === 'number' ? x.Valeur_au_tarif : x.Prix_convenu, total: x.Prix_convenu }; }
      e.dossiers.push(D_[d.cle] = d);
    }
    for (const x of T.Etats_des_lieux) { const d = D_[x.Dossier], q = V.MOMENTS[x.Moment], c = V.CONSTATS[x.Constat], i = C.POINTS.indexOf(x.Point); if (!d || !q || !c) continue; const k = i >= 0 ? String(i) : x.Objet || 'z' + x.r; d.edl = d.edl || {}; const m = d.edl[q] = d.edl[q] || { le: '', points: {} }; if (x.Fait_le && (!m.le || x.Fait_le < m.le)) m.le = x.Fait_le; m.points[k] = { cle: nomDe('Etats_des_lieux', x), etat: c, ...(i >= 0 ? {} : { nom: x.Point || 'Objet' }), ...(x.Precision ? { note: x.Precision } : {}) }; }
    for (const f of T.Fermetures) if (f.Du && (!f.Salle || S_[f.Salle])) e.fermetures.push({ cle: nomDe('Fermetures', f), salle: f.Salle || '*', du: f.Du, au: f.Au && f.Au >= f.Du ? f.Au : f.Du, motif: f.Motif || 'fermeture' });
    for (const i of T.Incidents) if (i.Le) e.incidents.push({ id: nomDe('Incidents', i), le: i.Le, heure: heure(i.Heure), salle: S_[i.Salle] ? i.Salle : '', nature: V.INCIDENTS[i.Nature] || 'autre', faits: val(i, 'Faits'), suite: val(i, 'Suite') });
    return { e, ignores };
  }

  /* ---------- De l'état de l'outil aux lignes ---------- */
  let compteur = 0; const neuve = o => o.cle || (o.cle = 'n_' + (++compteur));
  function lignes(e) {
    const L = {}; for (const t of ORDRE) L[t] = {}; const t = x => x == null ? '' : String(x), n = v => typeof v === 'number' && isFinite(v) ? v : null, c = e.commune, g = e.reglages;
    if (c) L.Commune.c = { Nom: t(c.nom), Exemple: !!e.exemple, Code_Insee: t(c.code), Code_postal: t(c.cp), Adresse: t(c.adresse), Telephone: t(c.tel), Courriel: t(c.mel), Population: n(c.population) || 0, Departement: t(c.dep), Tribunal: t(c.tribunal), Maire: t(g.maire), Astreinte: t(g.astreinte), Deliberation_du: t(g.deliberation), Regie: !!g.regie, Garantie: g.garantie === 'facture' ? 'Facture des dégâts' : 'Chèque', Acompte_pour_cent: n(g.acompte) || 0, Option_jours: n(g.option), Pieces_jours: n(g.pieces), Paiement_jours: n(g.solde), Chauffage_du: t(g.chauffeDu), Chauffage_au: t(g.chauffeAu), Fin_musique: t(g.finMusique), Annulation: t(g.annulation), Conservation: t(g.conservation), Delegue_donnees: t(g.dpo), Siret: t(c.siret), Site: t(c.site), Horaires: t(c.horaires), Intercommunalite: t(c.epci), Latitude: n(c.lat), Longitude: n(c.lon), Donnees_publiques_du: t(e.publiques) };
    for (const p of e.publics) L.Categories[p.id] = { Nom: t(p.nom), Famille: S.FAMILLES[p.famille] || 'Particulier' };
    for (const s of e.salles) {
      const k = s.cout || {}; L.Salles[s.id] = { Nom: t(s.nom), Adresse: t(s.adresse), Surface: n(s.surface), Effectif_maximal: n(s.capacite), Categorie_securite: S.ERP[s.erpCat] || '', Avis_commission: S.AVIS[s.avis] || '', Minutes_entre_deux: n(s.battement) || 0, Bureau_de_vote: !!s.vote, Limiteur_de_son: !!s.limiteur, Etude_de_bruit: !!s.etudeBruit, Secours: t(s.secours), Garantie_salle: n(s.caution), Garantie_menage: n(s.cautionMenage), Cout_energie: n(k.energie), Cout_menage: n(k.menage), Cout_entretien: n(k.entretien), Cout_assurance: n(k.assurance), Accessibilite: t(s.acces), Prix_a_verifier: !!s.prixAVerifier, Source: t(s.source), Page_mairie: t(s.page), Annee: t(s.annee), Chauffage: t(s.chauffage), Latitude: n(s.lat), Longitude: n(s.lon) };
      for (const p in s.tarifs || {}) { const x = s.tarifs[p]; if (!e.publics.some(q => q.id === p) || (!x.cle && !['heure', 'demi', 'soiree', 'jour', 'we'].some(q => n(x[q]) !== null))) continue; L.Tarifs[neuve(x)] = { Salle: s.id, Categorie: p, Heure: n(x.heure), Demi_journee: n(x.demi), Soiree: n(x.soiree), Journee: n(x.jour), Week_end: n(x.we) }; }
      for (const o of s.options || []) L.Options[o.id] = { Salle: s.id, Nom: t(o.nom), Prix: n(o.prix) || 0, Par_jour: !!o.parJour, Selon_la_saison: !!o.chauffe };
      for (const o of s.inventaire || []) L.Inventaire[o.id] = { Salle: s.id, Objet: t(o.n), Quantite: n(o.q) || 0, Prix_remplacement: n(o.p) };
    }
    for (const d of e.dossiers) {
      const k = neuve(d), R = d.regulier, x = d.etapes || {}, q = d.convenu;
      L.Dossiers[k] = { Numero: d.provisoire ? '' : t(d.id), Statut: S.STATUTS[d.statut], Salle: d.salle, Categorie: t(d.public), Occasion: t(d.type), Nom: t(d.nom), Representant: t(d.contact), Telephone: t(d.tel), Courriel: t(d.mel), Adresse: t(d.adresse), Du: d.debut.slice(0, 10), Heure_debut: d.debut.slice(11, 16), Au: d.fin.slice(0, 10), Heure_fin: d.fin.slice(11, 16), Personnes: n(d.effectif) || 0, Options: (d.options || []).slice(), Options_retirees: (d.sans || []).slice(), Formule: S.FORMULES[d.formule] || '', Cas_particulier: S.NATURES[d.nature] || '', Buvette: !!d.buvette, Gratuit: !!d.offert, Motif_gratuite: t(d.motifOffert), Chaque_semaine: R ? R.jours.map(j => S.JOURS[(j + 6) % 7]) : [], Jusquau: R ? t(R.jusqua) : '', Sauf_vacances: !!(R && R.horsVacances), Dates_retirees: R ? (R.sauf || []).join(', ') : '', Surveillance: t(d.surveillant), Notes: t(d.notes), Demande_du: t(d.cree), Option_jusquau: t(d.optionJusqua), ...Object.fromEntries(Object.entries(S.ETAPES).map(([i, [col]]) => [col, t(x[i])])), Garantie_montant: n(d.garantieMontant), Prix_convenu: q ? n(q.total) : null, Valeur_au_tarif: q ? n(q.brut) : null, Detail_du_prix: q ? JSON.stringify(q.lignes) : '', Noms_effaces: !!d.efface };
      for (const m of ['entree', 'sortie']) { const y = (d.edl || {})[m]; if (y) for (const i in y.points || {}) { const v = y.points[i], lieu = /^[0-4]$/.test(i); if (S.CONSTATS[v.etat]) L.Etats_des_lieux[neuve(v)] = { Dossier: k, Moment: S.MOMENTS[m], Fait_le: t(y.le), Objet: lieu || /^z/.test(i) ? '' : i, Point: lieu ? C.POINTS[+i] : t(v.nom), Constat: S.CONSTATS[v.etat], Precision: t(v.note) }; } }
    }
    for (const f of e.fermetures || []) L.Fermetures[neuve(f)] = { Salle: f.salle === '*' ? '' : f.salle, Du: f.du, Au: f.au, Motif: t(f.motif) };
    for (const i of e.incidents || []) L.Incidents[i.id] = { Le: i.le, Heure: t(i.heure), Salle: t(i.salle), Nature: S.INCIDENTS[i.nature], Faits: t(i.faits), Suite: t(i.suite) };
    for (const v of e.vacances || []) L.Vacances[v[3] || (v[3] = 'n_' + (++compteur))] = { Nom: t(v[0]), Du: v[1], Reprise: v[2] };
    for (const x of e.services || []) L.Services_utiles[x.id] = { Nature: t(x.nature), Nom: t(x.nom), Telephone: t(x.tel), Courriel: t(x.mel), Horaires: t(x.horaires), Adresse: t(x.adresse), Utile_pour: t(x.pour), Site: t(x.site), Source: t(x.source) };
    for (const x of e.dae || []) L.Defibrillateurs[x.id] = { Lieu: t(x.lieu), Adresse: t(x.adresse), Precision: t(x.precision), Disponible: t(x.disponible), Salle: t(x.salle), Latitude: n(x.lat), Longitude: n(x.lon), Source: t(x.source) };
    for (const x of e.voisines || []) L.Salles_voisines[x.id] = { Commune: t(x.commune), Nom: t(x.nom), Kilometres: n(x.km), Surface: n(x.surface), Telephone: t(x.tel), Courriel: t(x.mel), Adresse: t(x.adresse), Source: t(x.source) };
    for (const x of e.assos || []) L.Associations[x.id] = { Nom: t(x.nom), Representant: t(x.contact), Telephone: t(x.tel), Courriel: t(x.mel) };
    return L;
  }

  /* ---------- Deux personnes en même temps ---------- */
  const pareil = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b);
  // base : ce qu'on avait lu ; moi : ce qu'on veut écrire ; eux : ce qui est dans Grist à l'instant.
  // Deux cases différentes du même dossier : les deux changements passent. La même case : celui qui est déjà écrit reste, et c'est dit.
  function fusion(base, moi, eux) {
    const M = {}, conflits = []; for (const t of ORDRE) {
      const b = base[t] || {}, m = moi[t] || {}, x = eux[t] || {}, r = M[t] = {}; for (const k in x) r[k] = { ...x[k] };
      for (const k in m) {
        if (!b[k]) { if (!r[k]) r[k] = { ...m[k] }; else Object.assign(r[k], m[k]); continue; }
        const ch = Object.keys(m[k]).filter(c => !pareil(m[k][c], b[k][c])); if (!ch.length) continue;
        if (!r[k]) { conflits.push({ t, k, c: '', quoi: 'supprime', nom: nommer(t, m[k]) }); continue; }
        for (const c of ch) { if (!pareil(r[k][c], b[k][c]) && !pareil(r[k][c], m[k][c])) conflits.push({ t, k, c, quoi: 'change', nom: nommer(t, r[k]), garde: r[k][c], voulu: m[k][c] }); else r[k][c] = m[k][c]; }
      }
      for (const k in b) if (!m[k] && r[k]) { if (Object.keys(r[k]).some(c => !pareil(r[k][c], b[k][c]))) conflits.push({ t, k, c: '', quoi: 'garde', nom: nommer(t, r[k]) }); else delete r[k]; }
    }
    return { M, conflits };
  }
  const nommer = (t, f) => t === 'Dossiers' ? ['Dossier ' + (f.Numero || 'nouveau'), f.Nom].filter(Boolean).join(', ') : t === 'Commune' ? 'Réglages' : f.Nom || f.Objet || f.Point || TABLE[t].l;
  const libelle = (t, c) => ((TABLE[t].cols.find(x => x.id === c) || {}).l || '').toLowerCase();

  /* ---------- Les actions envoyées à Grist : tout passe, ou rien ---------- */
  function actions(eux, M, vues, rang) {
    const A = [], NEUF = {}, faux = {}, id = (t, k) => (rang[t] || {})[k] || (NEUF[t] || {})[k] || 0, ok = (t, c) => !vues || (vues[t] && vues[t].includes(c));
    for (const t of ORDRE) { let i = 0; NEUF[t] = {}; for (const k in M[t]) if (!(eux[t] || {})[k]) NEUF[t][k] = -(++i); faux[t] = Object.keys(NEUF[t]); }
    const col = (t, c) => TABLE[t].cols.find(x => x.id === c), ajouts = [];
    for (const t of ORDRE) {
      if (vues && !vues[t]) continue;
      // Un dossier neuf laisse son numéro à Grist : deux personnes ne peuvent pas recevoir le même.
      for (const sans of [false, true]) { const K = faux[t].filter(k => sans === (t === 'Dossiers' && !M[t][k].Numero)); if (!K.length) continue; const cols = Object.keys(M[t][K[0]]).filter(c => ok(t, c) && !(sans && c === 'Numero')); A.push(['BulkAddRecord', t, K.map(k => NEUF[t][k]), Object.fromEntries(cols.map(c => [c, K.map(k => coder(col(t, c), M[t][k][c], id))]))]); ajouts.push({ t, K, i: A.length - 1 }); }
    }
    for (const t of ORDRE) for (const k in M[t]) { const x = (eux[t] || {})[k]; if (!x) continue; const ch = Object.keys(M[t][k]).filter(c => ok(t, c) && !pareil(M[t][k][c], x[c])); if (ch.length) A.push(['UpdateRecord', t, id(t, k), Object.fromEntries(ch.map(c => [c, coder(col(t, c), M[t][k][c], id)]))]); }
    for (const t of ORDRE.slice().reverse()) { const K = Object.keys(eux[t] || {}).filter(k => !M[t][k]).map(k => id(t, k)).filter(Boolean); if (K.length) A.push(['BulkRemoveRecord', t, K]); }
    return { A, ajouts };
  }
  // Après l'écriture : le nom provisoire de chaque ligne neuve et son vrai nom.
  function renommer(ajouts, retours) { const r = {}; for (const { t, K, i } of ajouts) { const v = retours[i]; K.forEach((k, j) => { if (v && v[j]) r[k] = t === 'Commune' ? 'c' : PREFIXE[t] + v[j]; }); } return r; }
  const rangs = T => Object.fromEntries(ORDRE.map(t => [t, Object.fromEntries(T[t].map(x => [t === 'Commune' ? 'c' : PREFIXE[t] + x.r, x.r]))]));
  // Les noms provisoires contenus dans des lignes, des liens ou des listes sont remplacés d'un coup.
  function traduire(L, noms) { const q = k => noms[k] || k, r = {}; for (const t in L) { r[t] = {}; for (const k in L[t]) { const f = r[t][q(k)] = { ...L[t][k] }; for (const c of TABLE[t].cols) if (/^Ref/.test(c.type) && c.id in f) f[c.id] = Array.isArray(f[c.id]) ? f[c.id].map(q) : q(f[c.id]); } } return r; }
  const versT = L => Object.fromEntries(S.TABLES.map(t => [t.id, Object.entries(L[t.id] || {}).map(([k, f], i) => ({ ...f, r: k, m: i, _k: k }))]));

  /* ---------- Reprendre une copie faite dans le fichier ---------- */
  // Tous les noms internes sont changés : rien ne peut se confondre avec une ligne déjà dans la base.
  function neuf(x) {
    const e = C.normaliser(JSON.parse(JSON.stringify(x))), m = {}, q = (g, k) => m[g + k] || (m[g + k] = 'n_' + (++compteur));
    for (const p of e.publics) p.id = q('p', p.id); e.vacances = (e.vacances || []).map(v => [v[0], v[1], v[2]]);
    for (const s of e.salles) { const id = s.id; s.id = q('s', id); s.tarifs = Object.fromEntries(Object.entries(s.tarifs || {}).filter(([p]) => m['p' + p]).map(([p, y]) => { const z = { ...y }; delete z.cle; return [m['p' + p], z]; })); for (const o of s.options || []) o.id = q('o' + id + '/', o.id); for (const o of s.inventaire || []) o.id = q('v' + id + '/', o.id); s.ancien = id; }
    e.dossiers = e.dossiers.filter(d => m['s' + d.salle]); for (const d of e.dossiers) { delete d.cle; delete d.provisoire; const s = d.salle; d.salle = m['s' + s]; d.public = m['p' + d.public] || e.publics[0].id; d.options = (d.options || []).map(o => m['o' + s + '/' + o]).filter(Boolean); if (d.sans) d.sans = d.sans.map(o => m['o' + s + '/' + o]).filter(Boolean); for (const k of ['entree', 'sortie']) { const y = (d.edl || {})[k]; if (y) y.points = Object.fromEntries(Object.entries(y.points || {}).map(([i, v]) => { const z = { ...v }; delete z.cle; return [/^[0-4]$/.test(i) ? i : m['v' + s + '/' + i] || 'z' + i, z]; })); } }
    e.fermetures = (e.fermetures || []).map(f => ({ salle: f.salle === '*' ? '*' : m['s' + f.salle], du: f.du, au: f.au, motif: f.motif })).filter(f => f.salle); for (const i of e.incidents || []) { i.id = q('i', i.id); i.salle = m['s' + i.salle] || ''; } for (const g of ['services', 'dae', 'voisines', 'assos']) for (const x of e[g] = e[g] || []) x.id = q(g, x.id); for (const x of e.dae) x.salle = m['s' + x.salle] || ''; for (const s of e.salles) delete s.ancien;
    return e;
  }

  const api = { ORDRE, PREFIXE, TABLE, decoder, coder, lire, colonnes, heure, construire, lignes, fusion, actions, renommer, rangs, traduire, versT, neuf, pareil, libelle };
  racine.Liaison = api; if (node) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);

