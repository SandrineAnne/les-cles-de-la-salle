/* L'écran « Salles du département » : toutes les salles connues, commune par commune, avec leurs prix publiés et leurs sources.
   Il sert au téléphone (« la salle est prise, où aller ? ») et pour comparer. Il lit les tables de la base partagée quand elles portent
   le bon département ; sinon, le fichier public que l'outil contient déjà. Tout texte passe par h(). */
window.Annuaire = o => {
  'use strict';
  const C = Coeur, R = Reference, { h, btn, vig, pl } = o, $ = id => document.getElementById(id), E = () => o.E(), nb = n => (+n).toLocaleString('fr-FR'), PAS = 12;
  const F = { texte: '', autour: null, n: '', rayon: '0', pmr: false, prix: false, sport: false, plus: 1 };
  let D = null, etat = '', lecture = 0;

  /* ---------- Lire ---------- */
  const depVoulu = () => { const c = E().commune || {}; return c.dep || (c.cp ? R.depDe(String(c.cp)) : '45'); };
  const nom = () => R.deDep(o.reference(), depVoulu()), titre = () => 'Salles ' + nom();
  // Les tables « du département » de la base, ramenées à la même forme que le fichier public.
  function deTables(T) {
    const s = T.Salles_du_departement, c = T.Communes_du_departement, t = T.Tarifs_publies, L = b => (b.id || []).map((id, i) => Object.fromEntries(Object.keys(b).map(k => [k, b[k][i]]))), P = new Map(L(t).map(x => [x.Salle, x])), M = new Map();
    for (const x of L(c)) M.set(x.id, { code: x.Code_Insee, nom: x.Nom, cp: x.Code_postal, hab: x.Habitants || 0, tel: x.Telephone, mel: x.Courriel, site: x.Site, lat: x.Latitude, lon: x.Longitude, salles: [] });
    for (const x of L(s)) { const m = M.get(x.Commune), p = P.get(x.id); if (m) m.salles.push({ nom: x.Nom, adresse: x.Adresse, places: x.Personnes, surface: x.Surface, cat: (x.Categorie_securite || '').charAt(0), acces: x.Accessibilite, vote: x.Bureau_de_vote, sport: x.Equipement_sportif, lat: x.Latitude, lon: x.Longitude, sources: String(x.Sources || '').split(' ; ').filter(Boolean), page: x.Page_mairie || (p && p.Page) || '', tarif: p ? { hj: p.Habitant_jour, hw: p.Habitant_week_end, xj: p.Exterieur_jour, xw: p.Exterieur_week_end, asso: p.Associations, garantie: p.Garantie, an: p.Valable, note: p.A_savoir } : null }); if (p && !R.recent(p.Prix_du ? new Date(p.Prix_du * 1000).toISOString().slice(0, 10) : '', o.auj())) Object.assign(m.salles[m.salles.length - 1], { tarif: null }); }
    return [...M.values()];
  }
  async function lire(dep) {
    const X = o.X();
    if (X) { const T = await o.B.departement().catch(() => null); if (T && (T.Communes_du_departement.Code_Insee || []).some(c => R.depDe(c) === dep)) return deTables(T); if (!await X.assurerNational()) return null; } else if (!o.national()) return null;
    return R.annuaire(o.reference(), dep);
  }
  async function charger() {
    const dep = depVoulu(), n = ++lecture; etat = 'lecture'; await new Promise(r => setTimeout(r, 30)); // l'écran d'attente s'affiche d'abord
    let L = null; try { L = await lire(dep); } catch (x) { console.error(x); } if (n !== lecture) return;
    if (!L || !L.length) { etat = 'absent'; D = null; } else { L.sort((a, b) => a.nom.localeCompare(b.nom, 'fr')); D = { dep, L, cle: new Map(L.map(c => [R.plier(c.nom), c])) }; etat = 'pret'; }
    if (o.U().vue === 'annuaire') o.rendre();
  }

  /* ---------- Chercher ---------- */
  const ici = () => { const c = E().commune || {}; return E().exemple ? null : D.L.find(x => x.code === c.code) || null; };
  const centre = () => F.autour === null ? ici() : D.cle.get(R.plier(F.autour)) || null;
  const BORNES = { 1: [1501, 1e9], 2: [701, 1500], 3: [301, 700], 4: [0, 300] };
  // 2 : la capacité annoncée suffit ; 1 : à demander ; 0 : trop petite, on ne la propose pas.
  const convient = (s, n) => !n ? 2 : s.places ? (s.places >= n ? 2 : 0) : BORNES[s.cat] && BORNES[s.cat][1] < n ? 0 : 1;
  const enFauteuil = s => /entrée de plain-pied|rampe|accessible en fauteuil/i.test(s.acces || ''), aPrix = s => s.tarif && [s.tarif.hj, s.tarif.hw, s.tarif.xj, s.tarif.xw].some(x => x != null);
  function resultats() {
    const mots = R.plier(F.texte).split(' ').filter(Boolean), n = Math.max(0, parseInt(F.n, 10) || 0), a = centre(), max = +F.rayon || Infinity, r = [];
    for (const c of D.L) {
      const d = a ? R.km([a.lat, a.lon], [c.lat, c.lon]) : null; if (!mots.length && d !== null && d > max) continue;
      const nc = ' ' + R.plier(c.nom), S = c.salles.filter(s => (F.sport || !s.sport) && convient(s, n) && (!F.pmr || enFauteuil(s)) && (!F.prix || aPrix(s)) && mots.every(m => nc.includes(' ' + m) || (' ' + R.plier(s.nom)).includes(' ' + m)));
      const nue = !S.length && mots.length && mots.every(m => nc.includes(' ' + m)) && !n && !F.pmr && !F.prix; if (S.length || nue) r.push({ c, d, S: S.sort((x, y) => convient(y, n) - convient(x, n)) });
    }
    return a ? r.sort((x, y) => x.d - y.d) : r;
  }

  /* ---------- Afficher ---------- */
  const lien = (u, t) => /^https?:\/\//i.test(u || '') ? `<a href="${h(u)}" target="_blank" rel="noopener">${h(t)}</a>` : h(t);
  const tel = t => t ? `<a class="tel" href="tel:${h(String(t).replace(/[^\d+]/g, ''))}">${h(t)}</a>` : '';
  const prix = t => !t ? [] : [['Habitant', t.hj, t.hw], ['Extérieur', t.xj, t.xw]].filter(x => x[1] != null || x[2] != null).map(([q, j, w]) => [q, [j != null && C.euros(j) + ' un jour', w != null && C.euros(w) + ' deux jours'].filter(Boolean).join(', ')]);
  // La source de chaque salle, avec son lien : la page de la mairie quand elle a été lue, sinon le fichier public.
  const sources = s => s.sources.map(x => { const q = R.source(o.reference(), x); return lien(x === 'Site de la mairie' ? s.page : q.lien, x); }).join(', ');
  const faits = (s, n) => [s.places ? pl(s.places, 'personne') + ' annoncées' : s.cat ? (s.cat === '1' ? '1re' : s.cat + 'e') + ' catégorie de sécurité' + (R.EFFECTIF[s.cat] ? ' (établissement de ' + R.EFFECTIF[s.cat] + ' personnes)' : '') : '', s.surface ? nb(Math.round(s.surface)) + ' m²' : '', n && !s.places ? 'capacité à demander' : '', enFauteuil(s) ? 'accès en fauteuil' : '', s.vote ? 'bureau de vote' : '', s.sport ? 'équipement sportif' : ''].filter(Boolean);
  // Dans la commune de la base, ce sont les prix saisis par la mairie qui comptent, pas ceux lus en ligne.
  const dansOutil = (c, s) => c === ici() ? E().salles.find(x => R.plier(x.nom) === R.plier(s.nom)) || null : null;
  const prixSaisis = x => E().publics.filter(p => p.famille === 'particulier').map(p => [p.nom, C.tarif(x, p.id, 'jour'), C.tarif(x, p.id, 'we')]).filter(q => q[1] !== null || q[2] !== null).map(([q, j, w]) => [q, [j !== null && C.euros(j) + ' un jour', w !== null && C.euros(w) + ' deux jours'].filter(Boolean).join(', ')]);
  function prixCommune(x) {
    const P = prixSaisis(x), b = o.peutReserver() ? btn('salle', P.length ? 'Modifier les prix' : 'Saisir les prix', 's p', `data-id="${h(x.id)}"`) : '';
    return `${P.map(([q, t]) => `<p>${h(q)} : <strong>${t}</strong></p>`).join('')}<p class="${x.prixAVerifier ? 'averif' : 'sec'}">${!P.length ? 'Aucun prix saisi par la commune.' : x.prixAVerifier ? 'Repris du site de la mairie, à vérifier.' : 'Prix saisis par la commune.'}</p>${b ? `<p>${b}</p>` : ''}`;
  }
  const prixPublie = (s, P, t) => (P.length ? P.map(([q, v]) => `<p>${q} : <strong>${v}</strong></p>`).join('') : `<p class="sec">Prix à demander à la mairie${s.page ? '. ' + lien(s.page, 'Sa page') : ''}</p>`) + (t ? `<p class="sec">${[t.garantie && 'Garantie : ' + t.garantie, t.asso && 'Associations : ' + t.asso, t.note, t.an].filter(Boolean).map(h).join('. ')}</p><p class="averif">À vérifier auprès de la mairie. Source : ${lien(s.page, 'sa page')}</p>` : '');
  function ligne(c, s, i, n) {
    const P = prix(s.tarif), t = s.tarif, x = dansOutil(c, s);
    return `<li class="an-s"><div><strong>${h(s.nom)}</strong>${s.adresse ? `<span class="sec">${h(s.adresse)}</span>` : ''}${faits(s, n).length ? `<p>${faits(s, n).map(h).join(' ; ')}</p>` : ''}<p class="sec">Source : ${sources(s)}</p></div>
      <div>${x ? prixCommune(x) : prixPublie(s, P, t)}</div>
      <div class="ligne">${btn('an-copie', 'Copier', 's p', `data-c="${h(c.code)}" data-i="${i}" aria-label="Copier : ${h(s.nom + ', ' + c.nom)}"`)}${c === ici() && o.peutReserver() ? x ? '<span class="sec">Déjà dans l’outil</span>' : btn('an-ajout', 'Ajouter', 's p', `data-c="${h(c.code)}" data-i="${i}" aria-label="Ajouter : ${h(s.nom)}"`) : ''}</div></li>`;
  }
  const choisir = () => E().exemple && (!o.X() || o.B.proprietaire);
  function liste() {
    const L = resultats(), n = Math.max(0, parseInt(F.n, 10) || 0), S = L.reduce((k, x) => k + x.S.length, 0), a = centre(), vus = L.slice(0, PAS * F.plus);
    return `<p id="an-n" class="an-n"><strong>${S ? pl(S, 'salle') + ' dans ' + pl(L.filter(x => x.S.length).length, 'commune') : 'Aucune salle connue avec ces critères'}</strong>${a ? `, de la plus proche à la plus lointaine de ${h(a.nom)}` : ''}</p>
      ${vus.map(({ c, d, S }) => `<section class="an-c"><header class="ligne e"><h2>${h(c.nom)} <span class="sec">${[c.cp, d !== null && (d < 1 ? 'sur place' : 'à ' + Math.round(d) + '\u00a0km')].filter(Boolean).map(h).join(', ')}</span></h2><div class="ligne">${c.tel ? `<span>Mairie : ${tel(c.tel)}</span>` : ''}${c.site ? lien(c.site, 'Site') : ''}${choisir() ? btn('an-commune', 'Gérer cette commune', 's p', `data-c="${h(c.code)}" aria-label="Gérer les salles de ${h(c.nom)}"`) : ''}</div></header>${S.length ? `<ul>${S.map(s => ligne(c, s, c.salles.indexOf(s), n)).join('')}</ul>` : '<p>Aucune salle dans les fichiers publics lus. Demander à la mairie.</p>'}</section>`).join('')}
      ${L.length > vus.length ? `<p>${btn('an-plus', `Voir ${Math.min(PAS, L.length - vus.length)} communes de plus`, 's')} <span class="sec">${vus.length} communes affichées sur ${L.length}</span></p>` : ''}`;
  }
  const secours = () => { const V = (E().voisines || []).slice().sort((a, b) => (a.km || 99) - (b.km || 99)); return `<ul class="vig"><li class="alerte">Le fichier des données publiques n’a pas pu être lu dans cette base.</li></ul>${V.length ? `<h2 style="margin-top:22px">Salles voisines déjà enregistrées</h2><table class="liste"><thead><tr><th>Commune</th><th>Salle</th><th>Mairie</th><th>Source</th></tr></thead><tbody>${V.map(v => `<tr><td><strong>${h(v.commune)}</strong>${v.km ? `<br><span class="sec">${v.km} km</span>` : ''}</td><td>${h(v.nom)}</td><td>${tel(v.tel)}</td><td>${h(v.source || 'Mairie')}</td></tr>`).join('')}</tbody></table>` : ''}<p>${btn('an-relire', 'Réessayer', 's')}</p>`; };
  // D'où viennent les données de cet écran : nom, producteur, date, lien.
  function origines() {
    const K = Object.values(R.ORIGINES).map(x => x[0]).filter(n => D.L.some(c => c.salles.some(s => s.sources.includes(n)))), N = ['Annuaire de l’administration'];
    return `<details><summary>D’où viennent ces données</summary><ul class="textes">${K.concat(N).map(n => { const q = R.source(o.reference(), n), k = n === N[0] ? 'téléphone et site des mairies' : pl(D.L.reduce((a, c) => a + c.salles.filter(s => s.sources.includes(n)).length, 0), 'salle'); return `<li><strong>${lien(q.lien, n)}</strong>${q.producteur && !n.includes(q.producteur) ? ', ' + h(q.producteur) : ''} : ${h(k)}. ${q.du ? 'Lu le ' + C.court(q.du) + '.' : ''}</li>`; }).join('')}</ul><p class="sec">Une salle citée par plusieurs sources n’apparaît qu’une fois. Il en manque : ${D.L.filter(c => !c.salles.some(s => !s.sport)).length} communes sur ${D.L.length} n’en ont aucune ici, hors sport. Les distances sont à vol d’oiseau. Un prix de plus de deux ans, ou sans date, n’est pas repris. Tous sont à vérifier : la délibération de la commune fait foi.</p></details>`;
  }
  function vue() {
    if (!D || D.dep !== depVoulu()) { if (etat !== 'lecture' && etat !== 'absent') charger(); return `<h1>${h(titre())}</h1>${etat === 'absent' ? secours() : '<p role="status">Lecture des salles…</p>'}`; }
    const U = o.U(), S = D.L.flatMap(c => c.salles).filter(s => !s.sport), a = centre(), d = U.brouillon && !U.brouillon.sansDate ? U.brouillon : null, avec = D.L.filter(c => c.salles.some(aPrix)).length, K = (id, t, v) => `<label class="case"><input type="checkbox" id="${id}" data-an="${id.slice(3)}"${v ? ' checked' : ''}>${t}</label>`;
    return `<h1>${h(titre())}</h1><p>${nb(S.length)} salles connues hors sport, dans ${nb(D.L.filter(c => c.salles.some(s => !s.sport)).length)} communes sur ${nb(D.L.length)}. ${avec ? `${avec} communes publient des prix de moins de deux ans : tous sont à vérifier.` : 'Les prix publiés n’ont pas été relevés dans ce département.'} L’outil ne sait pas si une salle est libre\u00a0: appeler la mairie.</p>
      ${d ? `<ul class="vig" style="margin:12px 0"><li class="info">Demande en cours : ${h([C.periode(d.debut, d.fin), d.effectif && pl(d.effectif, 'personne'), d.type].filter(Boolean).join(', '))}. ${btn('an-retour', 'Revenir à la demande', 's p')}</li></ul>` : ''}
      <div class="champs an-f"><label for="an-texte">Commune ou salle<input id="an-texte" type="search" data-an="texte" autocomplete="off" value="${h(F.texte)}" placeholder="Beaugency, foyer rural…"></label><label for="an-autour">Autour de<input id="an-autour" data-an="autour" list="an-coms" autocomplete="off" value="${h(F.autour === null ? (a ? a.nom : '') : F.autour)}" placeholder="Nom d’une commune"></label><label for="an-rayon">Distance<select id="an-rayon" data-an="rayon"${a ? '' : ' disabled'}>${o.opt([['0', 'Sans limite'], ['10', '10 km'], ['20', '20 km'], ['40', '40 km']], F.rayon)}</select></label><label for="an-n-p">Personnes<input id="an-n-p" type="number" min="1" inputmode="numeric" data-an="n" value="${h(F.n)}"></label></div><datalist id="an-coms">${D.L.map(c => `<option value="${h(c.nom)}">`).join('')}</datalist>
      <div class="ligne" style="gap:6px 26px;margin-top:10px">${K('an-prix', 'Prix publié', F.prix)}${K('an-pmr', 'Accès en fauteuil connu', F.pmr)}${K('an-sport', 'Avec les équipements sportifs', F.sport)}</div>
      <div id="an-res">${liste()}</div>${origines()}`;
  }
  const redessiner = () => { const x = $('an-res'); if (x) x.innerHTML = liste(); };

  /* ---------- Gestes ---------- */
  const trouver = b => { const c = D.L.find(x => x.code === b.dataset.c); return [c, c && c.salles[+b.dataset.i]]; };
  const enTexte = (c, s) => { const x = dansOutil(c, s), t = x ? null : s.tarif, P = x ? prixSaisis(x) : prix(t); return [s.nom + ', ' + c.nom, [s.adresse, c.cp + ' ' + c.nom].filter(Boolean).join(', '), faits(s).join(' ; '), ...P.map(([q, x]) => q + ' : ' + x), t && t.garantie ? 'Garantie : ' + t.garantie : '', t && P.length ? 'Prix à vérifier auprès de la mairie' + (t.an ? ' (' + t.an + ')' : '') : '', 'Mairie : ' + [c.tel, c.mel].filter(Boolean).join(', '), 'Date libre : à demander à la mairie.', 'Source : ' + s.sources.map(x => { const u = x === 'Site de la mairie' ? s.page : R.source(o.reference(), x).lien; return x + (u ? ' (' + u + ')' : ''); }).join(', ')].filter(Boolean).join('\n').replace(/\u00a0/g, ' '); };
  const ACTES = {
    'an-plus'() { F.plus++; redessiner(); }, 'an-relire'() { etat = ''; o.rendre(); }, 'an-retour'() { o.aller('planning'); const x = $('reponse'); if (x) x.scrollIntoView({ block: 'start' }); },
    'an-copie': b => { const [c, s] = trouver(b); if (s) o.copier(enTexte(c, s), 'Copié : nom, adresse, prix, téléphone et source.'); },
    // Seulement pour une salle de la commune : ce que disent les fichiers, sans effectif ni tarif inventés.
    'an-ajout': b => { const [c, s] = trouver(b); if (!s) return; o.changer(() => { E().salles.push({ ...o.salleNeuve(s.nom), adresse: s.adresse ? s.adresse + ', ' + c.cp + ' ' + c.nom : '', surface: s.surface || null, vote: !!s.vote, erpCat: s.cat || '', acces: s.acces || '', lat: s.lat, lon: s.lon, source: s.sources.join(' ; '), page: s.page || '' }); o.U().salle = E().salles[E().salles.length - 1].id; }, s.nom + ' est dans les salles. Saisir l’effectif maximal et les prix.', true); o.aller('salles'); },
    'an-commune': async b => { const X = o.X(); if (X && !o.national()) { o.annoncer('Lecture des données publiques…'); if (!await X.assurerNational().catch(() => false)) return o.annoncer('Le fichier des données publiques n’a pas pu être lu.'); } const i = o.national() ? o.reference().lignes.findIndex(l => l[0] === b.dataset.c) : -1; if (i >= 0) o.communeChoisie(i); }
  };
  // Vrai si la saisie concerne cet écran. Seule la liste se redessine : le curseur ne bouge pas.
  let attente; function saisie(t) {
    const k = t.dataset && t.dataset.an, v = t.type === 'checkbox' ? t.checked : t.value; if (!k) return false; if (F[k] === v) return true; F[k] = v; F.plus = 1;
    if (k === 'autour') { const s = $('an-rayon'); if (s) s.disabled = !centre(); } clearTimeout(attente); attente = setTimeout(redessiner, t.type === 'search' || t.type === 'number' || k === 'autour' ? 160 : 0); return true;
  }
  // Ouvrir l'écran depuis une demande : le nombre de personnes suit.
  function ouvrir() { const d = o.U().brouillon; Object.assign(F, { texte: '', n: d && d.effectif ? String(d.effectif) : '', plus: 1 }); o.aller('annuaire'); }
  return { titre, vue, saisie, ouvrir, ACTES, relire: () => { if (o.X() && etat === 'pret') { D = null; etat = ''; } }, essai: () => ({ D, F, resultats }) };
};
