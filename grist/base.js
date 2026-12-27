/* Le dialogue avec Grist : ouvrir la base, la préparer, enregistrer, recevoir ce que font les collègues.
   Aucune adresse extérieure n'est appelée : tout passe par le document Grist où le widget est posé. */
window.BaseGrist = (() => {
  'use strict';
  const L = Liaison, S = Schema, B = { etat: 'attente', profil: '', proprietaire: false, essai: false, lecture: false, envoi: 'ok', ignores: [], equipe: [], sources: [], ouvert: true, ancienne: false };
  let api, ui, base = null, visibles = null, noms = {}, enCours = false, encore = false, attente = null;
  let pret = false;
  const agir = A => api.applyUserActions(A, { desc: 'Les clés de la salle' });

  /* ---------- Lire ---------- */
  async function lireTout() {
    const R = await Promise.all(S.TABLES.map(t => visibles && !visibles.has(t.id) ? null : api.fetchTable(t.id).catch(x => { if (visibles) throw x; return null; })));
    const brut = Object.fromEntries(S.TABLES.map((t, i) => [t.id, R[i]])); if (!visibles) visibles = new Set(S.TABLES.filter(t => brut[t.id]).map(t => t.id));
    const T = L.lire(brut), k = L.construire(T); return { T, e: k.e, ignores: k.ignores, L: L.lignes(k.e), rang: L.rangs(T), vues: L.colonnes(brut) };
  }
  const colonnesDe = b => b.id.map((id, i) => Object.fromEntries(Object.keys(b).map(k => [k, b[k][i]])));
  const meta = async () => ({ tables: colonnesDe(await api.fetchTable('_grist_Tables')), cols: colonnesDe(await api.fetchTable('_grist_Tables_column')), vues: colonnesDe(await api.fetchTable('_grist_Views')) });
  const FERME = S.droits(false).find(q => q.t === '*').f, COEUR = ['Commune', 'Salles', 'Dossiers'];

  /* ---------- Ouvrir ---------- */
  async function ouvrir(relais) {
    ui = relais; if (!pret) { pret = true; grist.ready({ requiredAccess: 'full' }); } api = grist.docApi;
    let noms_; for (;;) { try { noms_ = await api.listTables(); break; } catch (x) { if (/Blocked by|access rules/i.test(String(x && x.message))) { B.etat = 'ferme'; ui.montrer(); return; } B.etat = 'acces'; ui.montrer(); await new Promise(r => setTimeout(r, 1500)); } }
    let regles = []; try { regles = colonnesDe(await api.fetchTable('_grist_ACLRules')); } catch { /* seul le propriétaire les lit */ }
    B.ecrit = await peutEcrire(); B.proprietaire = regles.length > 0 && B.ecrit;
    if (!noms_.length || (!B.proprietaire && noms_.includes('Dossiers') && !noms_.includes('Commune'))) { B.etat = 'ferme'; ui.montrer(); return; }
    const M = await meta().catch(() => null), complet = M && S.TOUTES.every(t => { const x = M.tables.find(q => q.tableId === t.id); return x && t.cols.every(c => M.cols.some(q => q.parentId === x.id && q.colId === c.id)); }), protege = regles.some(q => /"tableId":"Equipe"/.test(q.userAttributes)), menu = M && Object.values(S.MENU).concat(S.PAGES.map(p => p[1]), S.PAGES_DEP.map(p => p[1])).every(n => M.vues.some(v => v.name === n));
    // Une base déjà en service continue de marcher : la mise à niveau se propose, elle ne bloque personne.
    if (!COEUR.every(t => noms_.includes(t)) || (B.proprietaire && !protege)) { B.etat = 'preparer'; ui.montrer(); return; }
    B.ancienne = B.proprietaire && !(complet && menu); B.ouvert = !regles.some(r => r.aclFormula === FERME);
    await charger();
  }
  // Le jeton que Grist donne au widget dit si la personne peut écrire. Il est lu ici, jamais envoyé.
  async function peutEcrire() { try { const j = await api.getAccessToken({ readOnly: false }); return !JSON.parse(atob(j.token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).readOnly; } catch { return true; } }
  async function charger() {
    visibles = null; const x = await lireTout(); if (!visibles.has('Commune') || !visibles.has('Dossiers')) { B.etat = 'ferme'; ui.montrer(); return; }
    recevoir(x); B.sources = x.T.Sources_publiques; B.equipe = x.T.Equipe; B.profil = B.proprietaire ? 'Propriétaire' : x.T.Equipe.length === 1 ? x.T.Equipe[0].Profil : '';
    // Un passant sur le modèle ouvert essaie l'outil : rien n'est enregistré. Un lecteur d'une vraie commune lit.
    B.essai = !B.ecrit && ui.lire().exemple; B.lecture = B.profil === 'Élu' || (!B.ecrit && !B.essai);
    if (B.essai) { ui.poser(ui.exemple()); B.ignores = []; } // le passant voit toujours un exemple à la date du jour
    B.etat = x.T.Commune.length ? 'pret' : 'vide'; ui.montrer(); if (B.etat === 'pret') suivre();
  }
  const recevoir = x => { base = x.L; B.ignores = x.ignores; ui.poser(x.e); };

  /* ---------- Enregistrer ---------- */
  function enregistrer() { if (B.essai || B.etat !== 'pret') return Promise.resolve(); encore = true; if (!enCours) { enCours = true; attente = vider().finally(() => { enCours = false; }); } return attente; }
  async function vider() {
    B.envoi = 'encours'; B.long = false; ui.envoi(); const long = setTimeout(() => { B.long = true; ui.envoi(); }, 4000);
    try { await vraimentVider(); } finally { clearTimeout(long); }
  }
  async function vraimentVider() {
    while (encore) {
      encore = false; const moi = L.lignes(ui.lire()); let eux, conflits = [], neufs = [], avant = base;
      try {
        eux = await lireTout(); const f = L.fusion(base, moi, eux.L), { A, ajouts } = L.actions(eux.L, f.M, eux.vues, eux.rang); conflits = f.conflits; let nouv = {};
        if (A.length) { const r = await agir(A); nouv = L.renommer(ajouts, r.retValues); Object.assign(noms, nouv); neufs = ajouts.filter(x => x.t === 'Dossiers').flatMap(x => x.K.map(k => nouv[k])); eux = await lireTout(); }
        // Ce qui a été saisi pendant l'envoi est gardé par-dessus.
        const la = L.traduire(L.lignes(ui.lire()), nouv), mien = L.traduire(moi, nouv), reste = !L.pareil(la, mien);
        if (reste) { const g = L.fusion(mien, la, eux.L); base = eux.L; B.ignores = eux.ignores; ui.poser(L.construire(L.versT(g.M)).e, nouv); encore = true; } else { base = eux.L; B.ignores = eux.ignores; ui.poser(eux.e, nouv); }
        B.envoi = 'ok'; ui.envoi(); ui.rendre(); if (conflits.length) ui.conflits(conflits); else if (neufs.length) ui.nouveaux(neufs, avant);
      } catch (x) {
        const m = String(x && x.message || x);
        // Un passant sur le modèle ouvert ne peut pas écrire : il essaie l'outil, rien n'est enregistré.
        if (/No write access|read-only|AUTH_NO_EDIT/i.test(m)) { B.envoi = 'ok'; if (ui.lire().exemple) { B.essai = true; ui.essai(); } else { B.lecture = true; try { recevoir(await lireTout()); } catch { /* relu plus tard */ } ui.envoi(); ui.rendre(); ui.refus(); } return; }
        // Refus des droits : on revient à ce qui est dans la base. Panne : on garde la saisie et on réessaie.
        if (/access rule|access denied|not permitted|Blocked by|AccessRules|ACL_DENY/i.test(m)) { B.envoi = 'ok'; try { recevoir(await lireTout()); } catch { /* relu plus tard */ } ui.envoi(); ui.rendre(); ui.refus(); return; }
        B.envoi = 'panne'; ui.envoi(); console.error('Les clés de la salle : ' + m.slice(0, 300)); setTimeout(() => { if (B.envoi === 'panne') enregistrer(); }, 8000); return;
      }
    }
  }
  // Annuler ne défait que son propre geste : ce que les collègues ont écrit entre-temps reste.
  function annuler(avant, apres) { const f = q => L.traduire(L.lignes(q), noms), { M, conflits } = L.fusion(f(apres), f(avant), L.lignes(ui.lire())); ui.poser(L.construire(L.versT(M)).e); ui.rendre(); if (conflits.length) ui.conflits(conflits); return enregistrer(); }

  // Suivre le thème clair ou sombre de Grist
  const theme = () => { document.documentElement.dataset.theme = document.documentElement.dataset.gristAppearance === 'dark' ? 'dark' : 'light'; }; new MutationObserver(theme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-grist-appearance'] });

  /* ---------- Suivre ce que font les collègues ---------- */
  let suivi = false; function suivre() {
    if (suivi) return; suivi = true; let t; const bientot = () => { clearTimeout(t); t = setTimeout(verifier, 400); }; grist.onRecords(bientot); setInterval(() => { if (document.visibilityState !== 'hidden') verifier(); }, 30000); addEventListener('focus', bientot);
  }
  async function verifier() {
    if (enCours || B.etat !== 'pret' || B.envoi === 'panne') return; if (ui.saisie()) { setTimeout(verifier, 1500); return; }
    let x; try { x = await lireTout(); } catch { return; } if (enCours || ui.saisie() || L.pareil(x.L, base)) return;
    if (B.essai && !L.pareil(L.lignes(ui.lire()), base)) return; // un visiteur garde son essai
    const ch = Object.keys(x.L.Dossiers).filter(k => !L.pareil(x.L.Dossiers[k], base.Dossiers[k])).map(k => x.L.Dossiers[k]); recevoir(x); ui.rendre(); ui.recu(ch);
  }

  /* ---------- Préparer la base ---------- */
  const reglage = c => JSON.stringify(c.lien ? { widget: 'HyperLink' } : c.choix ? { choices: c.choix, choiceOptions: Object.fromEntries(Object.entries(c.couleurs || {}).map(([k, [f, t]]) => [k, { fillColor: f, textColor: t }])) } : c.format === 'euro' ? { numMode: 'currency', currency: 'EUR' } : c.type === 'Date' ? { dateFormat: 'DD/MM/YYYY', isCustomDateFormat: true } : ['Notes', 'Faits', 'Suite', 'Annulation', 'Precision', 'Utile_pour', 'Horaires', 'Accessibilite', 'Contenu', 'Regle', 'A_faire', 'A_savoir', 'Associations', 'Garantie'].includes(c.id) && c.type === 'Text' ? { wrap: true } : {});
  async function preparer() {
    let M = await meta(), A = []; const tab = id => M.tables.find(t => t.tableId === id), col = (t, id) => { const x = tab(t); return x && M.cols.find(c => c.parentId === x.id && c.colId === id); };
    for (const t of S.TOUTES) { const la = tab(t.id); if (!la) A.push(['AddRawTable', t.id]); for (const c of t.cols) { const x = col(t.id, c.id), code = c.formule || c.trigger || '', u = { type: c.type, isFormula: !!c.formule, formula: code, widgetOptions: reglage(c) }; if (!x) A.push(['AddVisibleColumn', t.id, c.id, { ...u, label: c.l }]); else if (x.type !== c.type || code !== (x.formula || '')) A.push(['ModifyColumn', t.id, c.id, u]); } if (!la) for (const c of ['A', 'B', 'C']) A.push(['RemoveColumn', t.id, c]); }
    if (A.length) await agir(A); M = await meta(); A = [];
    for (const t of S.TOUTES) { for (const c of t.cols) { const x = col(t.id, c.id), u = { untieColIdFromLabel: true }; if (/^Ref/.test(c.type)) { u.visibleCol = col(c.type.replace(/^Ref(List)?:/, ''), c.montre).id; A.push(['SetDisplayFormula', t.id, null, x.id, '$' + c.id + '.' + c.montre]); } if (c.chaqueFois) u.recalcDeps = ['L', x.id]; if (c.aChaqueChangement) u.recalcWhen = 2; A.push(['UpdateRecord', '_grist_Tables_column', x.id, u]); } if (t.l !== t.id) A.push(['UpdateRecord', '_grist_Views_section', tab(t.id).rawViewSectionRef, { title: t.l }]); }
    const info = colonnesDe(await api.fetchTable('_grist_DocInfo'))[0]; let regl = {}; try { regl = JSON.parse(info.documentSettings) || {}; } catch { /* réglages par défaut */ } A.push(['UpdateRecord', '_grist_DocInfo', info.id, { timezone: 'Europe/Paris', documentSettings: JSON.stringify({ ...regl, locale: 'fr-FR', currency: 'EUR' }) }]);
    // Une base fermée le reste : une vraie commune, ou des droits déjà fermés, ne se rouvrent jamais.
    const g = colonnesDe(await api.fetchTable('Commune'))[0], regles = colonnesDe(await api.fetchTable('_grist_ACLRules')), ferme = regles.some(x => x.aclFormula === FERME) || !!(g && !g.Exemple);
    B.etat = 'attente'; ui.montrer(); await agir(A); await sources(); const menu = await ranger();
    // L'ordre du menu et les droits partent en dernier, ensemble : Grist change de page ou recharge aussitôt.
    await agir([...menu, ...await droitsPour(!ferme)]); await pause(4000); await ouvrir(ui);
  }
  /* Le menu : l'outil, le département, puis une page par table, rangée sous l'un ou sous « Pour aller plus loin ». Une page déjà là est gardée. */
  const LARGEURS = { Contenu: 460, Utile_pour: 420, Faits: 380, Suite: 380, Accessibilite: 360, Horaires: 280, Precision: 280, Notes: 280, Producteur: 280, Nom: 240, Lieu: 240, Adresse: 240, Courriel: 220, Lien: 260, Site: 220, Point: 240, Objet: 200, Categorie: 210, Salle: 160, Occasion: 180, Representant: 160, Nature: 200, Motif: 220, Secours: 260, Motif_gratuite: 220, Avis_commission: 180, Source: 200, Telephone: 130, Commune: 200, Regle: 420, A_faire: 380, A_savoir: 380, Sujet: 260, Texte: 300, Garantie: 220, Associations: 220, Valable: 190, Page: 260, Intercommunalite: 240, Sources: 230, Defibrillateur: 240, Communes: 320 };
  // La page « Le département » se compose ici : son code propre, plus les modules et les polices que ce widget contient déjà.
  const pageDepartement = () => JSON.parse(document.getElementById('page-departement').textContent).replace('@@POLICES@@', () => ([...document.querySelectorAll('style')].map(s => s.textContent).join('').match(/@font-face\{[^}]*\}/g) || []).join('')).replace(/@@([\w-]+\.js)@@/g, (_, m) => document.querySelector(`script[data-module="${m}"]`).textContent.replace(/^\n|\n$/g, ''));
  async function ranger() {
    const M = await meta(), tab = id => M.tables.find(t => t.tableId === id), sec = colonnesDe(await api.fetchTable('_grist_Views_section')), A = [], vue = n => M.vues.find(v => v.name === n), REF = {};
    const code = s => { try { return JSON.parse(s.options || '{}').html || ''; } catch { return ''; } }, moi = sec.find(s => /\x3c!-- Les clés de la salle [\d.]+, widget pour Grist/.test(code(s))); if (moi && moi.parentId) { REF.outil = moi.parentId; const v = M.vues.find(x => x.id === moi.parentId); if (v && v.name !== S.MENU.outil) A.push(['UpdateRecord', '_grist_Views', v.id, { name: S.MENU.outil }]); }
    const eq = vue('Équipe et droits'); if (eq) { eq.name = S.PAGES[0][1]; A.push(['UpdateRecord', '_grist_Views', eq.id, { name: eq.name }]); }
    const creer = async (t, type, nom, options) => { const x = (await agir([['CreateViewSection', tab(t).id, 0, type, null, null]])).retValues[0]; A.push(['UpdateRecord', '_grist_Views', x.viewRef, { name: nom }]); if (options) A.push(['UpdateRecord', '_grist_Views_section', x.sectionRef, options]); return x; };
    const plan = '<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>Pour aller plus loin</title>\x3cscript src="grist-plugin-api.js"></'+'script><style>body{margin:0;padding:24px;font:17px/1.5 system-ui,sans-serif;color:#2b0f18;background:#fff}h1{font-size:28px;margin:0 0 6px;color:#7b1733}p{max-width:62ch;margin:0 0 18px}dl{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:14px 28px;margin:0;max-width:1100px}dt{font-weight:700}dd{margin:0}html[data-grist-appearance=dark] body{color:#f4e9ec;background:#1d1014}html[data-grist-appearance=dark] h1{color:#ffd23f}</style></head><body><h1>Pour aller plus loin</h1><p>L’outil suffit chaque jour. Ces pages montrent les mêmes données en tableaux complets : pour trier, filtrer, corriger plusieurs lignes ou exporter. Elles sont dans le menu de gauche : la petite flèche, devant « Pour aller plus loin », les déplie.</p><dl>' + S.PAGES.map(p => '<div><dt>' + p[1] + '</dt><dd>' + p[2] + '</dd></div>').join('') + '</dl>\x3cscript>grist.ready({ requiredAccess: "none" });</'+'script></body></html>';
    // Deux pages d'accueil de rubrique : le département (un écran), et « Pour aller plus loin » (un sommaire).
    const widget = (html, access) => ({ options: JSON.stringify({ html, customView: JSON.stringify({ access, url: null, widgetId: null, widgetDef: null, pluginId: '', mode: 'url' }) }) });
    for (const [cle, table, page] of [['dep', 'Communes_du_departement', { title: 'Trouver une salle, comparer les tarifs', ...widget(pageDepartement(), 'full') }], ['loin', 'Commune', widget(plan, 'none')]]) { const v = vue(S.MENU[cle]); if (!v) { REF[cle] = (await creer(table, 'creator', S.MENU[cle], page)).viewRef; continue; } REF[cle] = v.id; const s = sec.find(x => x.parentId === v.id); if (s && s.options !== page.options) A.push(['UpdateRecord', '_grist_Views_section', s.id, page]); }
    const neuves = {}, ch = [], L = []; for (const [t, nom, phrase, caches = [], tri] of S.PAGES_DEP.concat(S.PAGES)) { const v = vue(nom), dit = { title: phrase, ...(S.AIDES[t] ? { description: S.AIDES[t] } : {}) }; if (v) { L.push(v.id); const s = sec.find(q => q.parentId === v.id); if (s && !s.title) A.push(['UpdateRecord', '_grist_Views_section', s.id, dit]); continue; } const c = id => M.cols.find(q => q.parentId === tab(t).id && q.colId === id).id, x = await creer(t, t === 'Commune' ? 'single' : 'record', nom, { ...dit, ...(t === 'Commune' ? {} : { options: JSON.stringify({ numFrozen: 1, verticalGridlines: true, horizontalGridlines: true, zebraStripes: true }) }), ...(tri ? { sortColRefs: JSON.stringify([tri[0] === '-' ? -c(tri.slice(1)) : c(tri)]) } : {}) }); L.push(x.viewRef); neuves[x.sectionRef] = 1; for (const k of caches) ch.push([x.sectionRef, c(k)]); }
    if (Object.keys(neuves).length) {
      const F = colonnesDe(await api.fetchTable('_grist_Views_section_field')).filter(f => neuves[f.parentId]), ids = ch.map(([s, c]) => (F.find(f => f.parentId === s && f.colRef === c) || {}).id).filter(Boolean), nomCol = Object.fromEntries(M.cols.map(c => [c.id, c.colId])), W = F.filter(f => LARGEURS[nomCol[f.colRef]] && !ids.includes(f.id));
      if (W.length) A.push(['BulkUpdateRecord', '_grist_Views_section_field', W.map(f => f.id), { width: W.map(f => LARGEURS[nomCol[f.colRef]]) }]); if (ids.length) A.push(['BulkRemoveRecord', '_grist_Views_section_field', ids]);
    }
    // L'ordre du menu. Les pages ajoutées par la commune restent, après celles de l'outil.
    const P = colonnesDe(await api.fetchTable('_grist_Pages')), k = S.PAGES_DEP.length, ordre = [REF.outil, REF.dep, ...L.slice(0, k), REF.loin, ...L.slice(k)].filter(Boolean), de = v => P.find(p => p.viewRef === v), rangees = ordre.map(de).filter(Boolean), autres = P.filter(p => !ordre.includes(p.viewRef)).sort((a, b) => a.pagePos - b.pagePos), tout = [...rangees.slice(0, 1), ...autres, ...rangees.slice(1)];
    A.push(['BulkUpdateRecord', '_grist_Pages', tout.map(p => p.id), { pagePos: tout.map((p, i) => i + 1), indentation: tout.map(p => L.includes(p.viewRef) ? 1 : autres.includes(p) ? p.indentation : 0) }]);
    for (const g of [de(REF.dep), de(REF.loin)]) if (g && 'options' in g && !g.options) A.push(['UpdateRecord', '_grist_Pages', g.id, { options: '{"collapsed":true}' }]); // repliées au départ : trois entrées au menu
    return A;
  }
  // D'où vient chaque donnée. Le fichier national se dépose sur sa propre ligne, en pièce jointe.
  const NATIONAL = 'Fichier national réuni pour l’outil';
  async function sources() {
    const L = L_(await api.fetchTable('Sources_publiques')), A = [], K = ui.sources(); for (const x of K) if (!L.some(q => q.Nom === x[0])) A.push(['AddRecord', 'Sources_publiques', null, { Nom: x[0], Producteur: x[1], Licence: x[2], Donnees_du: Date.parse(x[3]) / 1000, Contenu: x[4], Lien: x[5] }]);
    if (!L.some(q => q.Nom === NATIONAL)) A.push(['AddRecord', 'Sources_publiques', null, { Nom: NATIONAL, Producteur: 'Les clés de la salle, à partir des sources ci-dessus', Licence: 'Licence Ouverte 2.0', Donnees_du: Date.parse(K[0][3]) / 1000, Contenu: 'Toutes les communes et leurs salles. L’outil le lit au moment de choisir la commune.', Lien: '' }]);
    // Le fichier du mois est arrivé : chaque source prend sa nouvelle date.
    for (const [nom, du] of [...K.map(x => [x[0], x[3]]), [NATIONAL, K[0][3]]]) { const q = L.find(y => y.Nom === nom); if (q && String(q.Donnees_du || '') < du) A.push(['UpdateRecord', 'Sources_publiques', q.r, { Donnees_du: Date.parse(du) / 1000 }]); }
    if (A.length) await agir(A);
  }
  const L_ = b => L.lire({ Sources_publiques: b }).Sources_publiques, ligneNationale = () => (B.sources || []).find(q => q.Fichier && q.Fichier.length);
  // Le fichier est une pièce jointe de ce document : il est lu sur le même serveur Grist. Un jeton « lecture seule » ferait
  // passer le propriétaire pour un simple lecteur, et les droits d'une base fermée refuseraient le fichier.
  async function national() { B.sources = L_(await api.fetchTable('Sources_publiques').catch(() => null) || {}); const q = ligneNationale(); if (!q) return null; const j = await api.getAccessToken({ readOnly: false }), x = await fetch(j.baseUrl + '/attachments/' + q.Fichier[0] + '/download?auth=' + encodeURIComponent(j.token)); if (!x.ok) throw Error('fichier ' + x.status); return new Uint8Array(await x.arrayBuffer()); }
  async function deposer(f) {
    const j = await api.getAccessToken({ readOnly: false }), d = new FormData(); d.append('upload', f, 'donnees-publiques.bin'); const x = await fetch(j.baseUrl + '/attachments?auth=' + encodeURIComponent(j.token), { method: 'POST', body: d, headers: { 'X-Requested-With': 'XMLHttpRequest' } }); if (!x.ok) throw Error('dépôt ' + x.status); const [id] = await x.json();
    const q = L_(await api.fetchTable('Sources_publiques')).find(y => y.Nom === NATIONAL); await agir([q ? ['UpdateRecord', 'Sources_publiques', q.r, { Fichier: ['L', id] }] : ['AddRecord', 'Sources_publiques', null, { Nom: NATIONAL, Fichier: ['L', id] }]]);
  }
  const pause = ms => new Promise(r => setTimeout(r, ms));
  async function droitsPour(ouvert) {
    const D = S.droits(ouvert), res = colonnesDe(await api.fetchTable('_grist_ACLResources')), reg = colonnesDe(await api.fetchTable('_grist_ACLRules')), cles = [...new Set(D.map(d => d.t + '|' + d.c))], vieux = res.filter(x => cles.includes(x.tableId + '|' + x.colIds) || (x.tableId === '*SPECIAL' && x.colIds === 'FullCopies') || S.TOUTES.some(t => t.id === x.tableId)).map(x => x.id), A = [];
    const vr = reg.filter(x => vieux.includes(x.resource)).map(x => x.id); if (vr.length) A.push(['BulkRemoveRecord', '_grist_ACLRules', vr]); if (vieux.length) A.push(['BulkRemoveRecord', '_grist_ACLResources', vieux]);
    const id = k => -(cles.indexOf(k) + 1); for (const k of cles) { const [t, c] = k.split('|'); A.push(['AddRecord', '_grist_ACLResources', id(k), { tableId: t, colIds: c }]); }
    let p = 1; A.push(['AddRecord', '_grist_ACLRules', null, { resource: id('*|*'), userAttributes: JSON.stringify({ name: 'Equipe', tableId: 'Equipe', lookupColId: 'Courriel', charId: 'Email' }), rulePos: p++ }]);
    for (const d of D) A.push(['AddRecord', '_grist_ACLRules', null, { resource: id(d.t + '|' + d.c), aclFormula: d.f, permissionsText: d.p, memo: d.memo, rulePos: p++ }]);
    return A;
  }
  // Une vraie commune ferme la base dans le même envoi que ses premières données : elles ne sont jamais lisibles par un passant.
  async function remplacer(e, vraie) {
    const D = vraie ? await droitsPour(false) : [], x = await lireTout(), { A } = L.actions(x.L, L.lignes(L.neuf(e)), x.vues, x.rang);
    await agir([...D, ...A]); if (vraie) await pause(4000); recevoir(await lireTout()); B.ouvert = !vraie && B.ouvert; B.etat = 'pret'; ui.montrer(); suivre();
  }

  /* ---------- L'équipe ---------- */
  async function equipe(quoi, x) { await agir([quoi === 'ajouter' ? ['AddRecord', 'Equipe', null, { Courriel: x.courriel.trim().toLowerCase(), Nom: x.nom, Profil: x.profil }] : ['RemoveRecord', 'Equipe', x.r]]); B.equipe = L.lire({ Equipe: await api.fetchTable('Equipe') }).Equipe; }
  // Les salles du département, telles qu'elles sont dans la base : une ligne corrigée par la mairie est lue corrigée.
  async function departement() { const T = ['Communes_du_departement', 'Salles_du_departement', 'Tarifs_publies'], L = await Promise.all(T.map(t => api.fetchTable(t))); return Object.fromEntries(T.map((t, i) => [t, L[i]])); }
  return Object.assign(B, { departement, national, deposer, dater: sources, ligneNationale, ouvrir, enregistrer, annuler, preparer, remplacer, equipe_: equipe, verifier, repris: () => enregistrer(), base: () => base });
})();

