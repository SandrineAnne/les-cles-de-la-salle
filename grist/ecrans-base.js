/* Les écrans propres à la base partagée : ouverture, préparation, équipe, agent technique. Même règle d'échappement que dans ui.js. */
window.EcransBase = o => {
  'use strict';
  const B = window.BaseGrist, C = Coeur, { h, btn, champ, opt, vig, pl, texte, ETATS } = o, $ = id => document.getElementById(id);
  const PROFILS = { 'Secrétariat': 'Tout voir, tout modifier', 'Agent technique': 'Planning, clés, états des lieux. Ni prix, ni notes, ni incidents', 'Élu': 'Tout voir, ne rien modifier' };
  const terrain = () => B.profil === 'Agent technique', carte = (t, x) => `<section class="depart"><h1>${t}</h1>${x}</section>`;

  /* Avant que la base soit prête */
  function accueil() {
    if (B.etat === 'attente') return carte('Ouverture de la base…', '<p>Lecture des salles et des dossiers.</p>');
    if (B.etat === 'acces') return carte('Une autorisation à donner', '<p>L’outil lit et écrit dans cette base. Dans le panneau de droite de Grist, onglet « Personnalisé », choisir l’accès complet au document.</p><p class="sec">L’outil n’appelle aucune adresse extérieure.</p>');
    if (B.etat === 'ferme') return carte('Base réservée à l’équipe', '<p>L’adresse de connexion n’est pas dans la table « Équipe et droits ». Le propriétaire de la base peut l’ajouter : « Copie et réglages », puis « L’équipe ».</p>');
    if (B.etat === 'preparer') return carte('Préparer la base', `<p>L’outil crée ses tables dans ce document : salles, tarifs, dossiers, états des lieux, journal, équipe. Les autres tables ne sont pas touchées.</p>${B.proprietaire ? `<div class="ligne">${btn('b-preparer', 'Préparer la base')}</div>` : '<p><strong>Seul le propriétaire du document peut le faire.</strong></p>'}`);
    return carte('Les clés de la salle, à plusieurs', `<p>Planning, tarifs, conventions, clés et bilan des salles de la commune, dans une base partagée.</p><div class="choix"><button type="button" data-a="b-exemple"><strong>Regarder avec une commune inventée</strong><span>Quatre salles et une soixantaine de dossiers, pour essayer sans risque.</span></button>${depart()}</div>`);
  }
  const depart = () => `<button type="button" data-a="b-commune"><strong>Commencer avec une vraie commune</strong><span>Son nom suffit : l’adresse, les salles déjà connues et les services à appeler suivent.</span></button><label class="carte" for="ouvrir-f"><strong>Reprendre une copie</strong><span>Fichier .json enregistré avec l’outil sur ordinateur : la commune, ses salles et ses dossiers suivent.</span></label><input type="file" id="ouvrir-f" accept=".json" class="vh">`;
  function commencer() {
    const vrai = !o.E().exemple && o.E().commune;
    o.ouvrir('Commencer avec une vraie commune', `<p>${vrai ? 'La base contient déjà ' + h(o.E().commune.nom) + '. Une base sert une commune : pour une autre, dupliquer d’abord le document.' : 'La commune inventée et ses dossiers seront effacés de cette base.'}</p>${vrai ? '' : B.proprietaire ? `<ul class="vig"><li class="alerte">La base se ferme alors : seules les personnes de « L’équipe » y entrent.</li></ul><div class="choix" style="margin-top:14px">${depart()}</div>` : '<p><strong>Seul le propriétaire du document peut le faire.</strong></p>'}`);
  }
  // Le fichier national est dans la base : la commune se cherche par son nom. Sans lui, elle se saisit à la main.
  async function commune() {
    if (!o.national()) { let b = null; try { b = await B.national(); } catch (x) { console.error(x); } if (b) o.lireNational(b); }
    if (o.national()) return o.choisirCommune(); aLaMain();
  }
  const fichierNational = () => `<div class="bloc" style="margin-top:18px"><strong>Le fichier des données publiques n’est pas dans cette base</strong><p>Il donne les salles déjà connues, les services à appeler et les défibrillateurs. Il s’appelle « donnees-publiques.bin ».</p><label class="b s p" for="nat-f">L’ajouter</label><input type="file" id="nat-f" accept=".bin" class="vh"></div>`;
  function aLaMain() {
    o.ouvrir('La commune', `<div class="champs">${champ('n-nom', 'Nom de la commune', '')}${champ('n-cp', 'Code postal', '', 'inputmode="numeric" maxlength="5"')}<label class="l" for="n-adr">Adresse de la mairie<input id="n-adr"></label>${champ('n-tel', 'Téléphone', '', 'type="tel"')}${champ('n-mel', 'Courriel', '', 'type="email"')}<label for="n-pop">Nombre d’habitants<input id="n-pop" type="number" min="0"></label></div><label for="n-salles" style="margin-top:14px">Les salles, une par ligne<textarea id="n-salles" placeholder="Salle des fêtes&#10;Foyer rural"></textarea></label><div class="ligne" style="margin-top:14px">${btn('b-creer', 'Commencer')}</div>${o.national() ? '' : fichierNational()}`); $('n-nom').focus();
  }

  // Une base installée avec une version plus ancienne : la mise à niveau est proposée, jamais imposée.
  const ancienne = () => B.ancienne ? `<div class="maj"><div><strong>Mise à niveau disponible</strong><p>Elle ajoute la page « Le département » : les salles des autres communes, leurs tarifs publiés et une carte. Chaque tableau garde sa page. Rien n’est effacé, les droits restent les mêmes.</p></div>${btn('b-preparer', 'Mettre à niveau')}</div>` : '';

  /* Réglages */
  function reglages() {
    const E = o.E();
    return `<h3>La base partagée</h3><p>Chaque changement est écrit aussitôt dans ce document Grist. Une copie reste utile : pour garder une trace, ou pour repartir ailleurs.</p><div class="ligne">${btn('copie', 'Enregistrer une copie')}</div>
    ${B.proprietaire ? `<h3 style="margin-top:26px">L’équipe</h3>${B.ouvert ? '<p>Le modèle est ouvert à la lecture. Il se fermera quand une vraie commune sera choisie.</p>' : ''}${B.equipe.length ? `<ul class="faits">${B.equipe.map(q => `<li><span><strong>${h(q.Nom || q.Courriel)}</strong> ${h(q.Profil || 'sans profil')}<br><span class="sec">${h(q.Courriel)}</span></span><span class="ligne">${btn('b-retirer', 'Retirer', 's p', `data-r="${h(q.r)}"`)}</span></li>`).join('')}</ul>` : ''}<div class="champs" style="margin-top:12px">${champ('q-nom', 'Nom', '')}${champ('q-mel2', 'Courriel de connexion', '', 'type="email"')}<label class="l" for="q-pro">Profil<select id="q-pro">${opt(Object.entries(PROFILS).map(([k, v]) => [k, k + ' : ' + v.toLowerCase()]), '')}</select></label></div><div class="ligne" style="margin-top:10px">${btn('b-ajouter', 'Ajouter à l’équipe', 's p')}</div><p class="sec">Inviter aussi cette personne avec le bouton de partage de Grist : « Éditeur » pour écrire, « Lecteur » pour un élu.</p>` : `<p class="sec">Profil : ${h(B.profil || 'visiteur')}.</p>`}`;
  }
  // L'exemple vieillit : au bout de trois semaines, plus rien n'est à faire.
  const vieux = () => { const E = o.E(); return E.exemple && B.proprietaire && C.ecart(E.dossiers.reduce((m, d) => d.cree > m ? d.cree : m, '2020-01-01'), C.jourDe(new Date())) > 21; };
  const statut = () => B.essai ? 'Essai : rien n’est enregistré' : B.lecture ? 'Lecture seule' : B.envoi === 'encours' ? (B.long ? '<strong class="panne">Pas encore enregistré : connexion lente ou coupée. Garder la page ouverte.</strong>' : 'Enregistrement…') : B.envoi === 'panne' ? '<strong class="panne">Non enregistré, nouvel essai en cours</strong>' : 'Enregistré dans la base';
  const alertes = () => B.ignores.length ? `<ul class="vig" style="margin-bottom:18px"><li class="alerte">${pl(B.ignores.length, 'ligne')} de la table « Dossiers » à compléter : ${B.ignores.slice(0, 5).map(x => h(x.numero) + ' (' + x.pourquoi + ')').join(', ')}. Elles ne sont pas au planning.</li></ul>` : '';

  /* L'agent technique : les clés, les états des lieux, rien d'autre */
  const GESTES = ['cles', 'retour', 'vote'];
  function rideau(cles) {
    const j = C.jourDe(new Date()), T = C.taches(o.E(), j, 7).filter(t => t.d && ['cles', 'retour'].includes(t.id));
    return `<div><h1>${T.length ? 'Les clés de la semaine' : 'Aucune clé à remettre cette semaine'}</h1>${T.length ? `<ul class="clesjour">${T.slice(0, 6).map(t => `<li><button type="button" data-a="dossier" data-id="${t.d.id}"><b>${t.retard ? 'Retard' : t.le === j ? 'Aujourd’hui' : C.nomJour(t.le, false)}</b><span>${t.id === 'cles' ? 'Remettre' : 'Récupérer'} : ${h((C.salle(o.E(), t.d.salle) || {}).nom)}, ${h(t.d.nom)}</span></button></li>`).join('')}</ul>` : '<p>Le planning ci-dessous montre la suite.</p>'}</div>${cles}`;
  }
  function dossier(d, edl) {
    const E = o.E(), s = C.salle(E, d.salle) || {}, x = d.etapes, L = [['Demandeur', [d.nom, d.contact].filter(Boolean).join(', ')], ['Téléphone', d.tel], ['Personnes prévues', d.effectif || ''], ['À préparer', (d.options || []).map(i => ((s.options || []).find(q => q.id === i) || {}).nom).filter(Boolean).concat(d.buvette ? ['buvette'] : []).join(', ')], ['Convention signée', x.convention ? 'oui, le ' + C.court(x.convention) : 'pas encore'], ['Assurance', x.assurance ? 'reçue le ' + C.court(x.assurance) : 'pas encore reçue']].filter(q => q[1] !== '');
    const suite = d.statut !== 'confirme' ? '' : !x.cles ? ['Remettre les clés', btn('etape', 'Clés remises', '', 'data-e="cles"')] : !x.retour ? ['Récupérer les clés', btn('etape', 'Clés rendues', '', 'data-e="retour"')] : ['Clés rendues le ' + C.court(x.retour), btn('etape', 'Corriger', 's', 'data-e="retour"')];
    return `<button type="button" class="lien" data-a="vue" data-v="planning">← Planning</button><div class="ligne e"><h1>${h(C.titre(d))}</h1><span class="etat ${d.statut}">${ETATS[d.statut]}</span></div><p>${h(s.nom)}, ${h(Documents.quand(d))}. Dossier ${d.id}.</p>${suite ? `<section class="suite"><h2>${suite[0]}</h2><div class="ligne">${suite[1]}</div></section>` : ''}
    ${d.statut === 'confirme' && !x.cles && !(x.convention && x.assurance) ? vig([{ n: 'alerte', t: 'Il manque une pièce : voir avec le secrétariat avant de remettre les clés.' }]) : ''}<div class="deux" style="margin-top:16px"><div>${edl || '<p>L’état des lieux s’ouvre quand la réservation est confirmée.</p>'}</div><section class="bloc"><h2>À savoir</h2><dl class="savoir">${L.map(([a, b]) => `<dt>${a}</dt><dd>${h(b)}</dd>`).join('')}</dl><div class="docs"><button type="button" data-a="b-edl">État des lieux à imprimer<small>Word</small></button></div></section></div>`;
  }

  /* Ce que l'on dit */
  const LIB = Liaison.libelle;
  function conflits(L) { o.ouvrir('Un collègue était passé avant', `<p>Le même endroit a été modifié deux fois. Rien n’a été écrasé : la base garde la version du collègue.</p><ul>${L.slice(0, 8).map(c => `<li style="margin:7px 0"><strong>${h(c.nom)}</strong> : ${c.quoi === 'supprime' ? 'supprimé entre-temps.' : c.quoi === 'garde' ? 'modifié entre-temps, il n’a pas été supprimé.' : h(LIB(c.t, c.c)) + (['string', 'number'].includes(typeof c.voulu) && String(c.voulu).length < 60 ? `. Écrit par le collègue : « ${h(c.garde)} ». Non repris : « ${h(c.voulu)} ».` : ' déjà modifié.')}</li>`).join('')}</ul><p>Vérifier, puis refaire le changement s’il est toujours utile.</p>`); }
  function nouveaux(cles, avant) {
    const E = o.E(), j = C.jourDe(new Date()); for (const k of cles) { const d = E.dossiers.find(x => x.cle === k); if (!d || !['option', 'confirme'].includes(d.statut)) continue; const c = C.conflits(E, d.salle, d.debut, d.fin, j, d.id).filter(x => x.d && !(avant.Dossiers || {})[x.d.cle]); if (c.length) return o.ouvrir('Deux réservations au même moment', `<p>Un collègue vient de prendre ce créneau : <strong>${h(C.titre(c[0].d))}</strong>, dossier ${c[0].d.id}.</p><p>Le dossier ${d.id} est noté aussi. S’entendre avant de répondre, puis libérer l’un des deux.</p><div class="ligne">${btn('dossier', 'Ouvrir le dossier ' + c[0].d.id, '', `data-id="${c[0].d.id}"`)}${btn('dossier', 'Ouvrir le dossier ' + d.id, 's', `data-id="${d.id}"`)}</div>`); }
  }

  /* Boutons */
  let occupe = false; const seul = f => async b => { if (occupe) return; occupe = true; const t = b.textContent; b.disabled = true; b.textContent = 'Un instant…'; try { await f(b); } catch (x) { console.error(x); o.annoncer('Grist a refusé ou n’a pas répondu. Rien n’a été perdu : réessayer, ou vérifier les droits sur le document.'); } finally { occupe = false; if (b.isConnected) { b.disabled = false; b.textContent = t; } } };
  const choix = f => async b => { if (occupe) return; occupe = true; b.classList.add('va'); b.setAttribute('aria-busy', 'true'); try { await f(b); } catch (x) { console.error(x); o.annoncer('Grist a refusé ou n’a pas répondu. Rien n’a été perdu : réessayer.'); } finally { occupe = false; b.classList.remove('va'); b.removeAttribute('aria-busy'); } };
  const ACTES = {
    'b-preparer': seul(() => B.preparer()),
    'b-exemple': choix(async () => { await B.remplacer(o.exemple(), false); o.aller('planning'); o.annoncer('La commune inventée est dans la base.'); }),
    'b-commune': choix(commune), 'b-main': aLaMain,
    'b-creer': seul(async () => {
      const v = k => $(k).value.trim(), cp = v('n-cp'); if (!v('n-nom') || !/^\d{5}$/.test(cp)) return o.annoncer('Indiquer le nom de la commune et son code postal.');
      const n = Exemple.vide(), dep = /^97|^98/.test(cp) ? cp.slice(0, 3) : cp.slice(0, 2) === '20' ? (cp < '20200' ? '2A' : '2B') : cp.slice(0, 2); n.commune = { code: '', nom: v('n-nom'), cp, adresse: v('n-adr'), tel: v('n-tel'), mel: v('n-mel'), population: +v('n-pop') || 0, dep, tribunal: (o.reference().dep[dep] || [])[1] || '' };
      n.salles = [...new Set(v('n-salles').split('\n').map(x => x.trim()).filter(Boolean))].slice(0, 40).map((nom, i) => ({ id: 'n' + i, nom, adresse: '', surface: null, vote: false, capacite: null, erpCat: '', battement: 60, caution: null, cautionMenage: null, tarifs: {}, options: [], inventaire: [], cout: {} })); n.vacances = o.vacancesDe(dep);
      await B.remplacer(n, true); o.fermer(); o.aller('salles'); o.annoncer('Prêt. Il reste à saisir l’effectif et à vérifier les tarifs de chaque salle.');
    }),
    'b-ajouter': seul(async () => { const m = $('q-mel2').value.trim(), nom = $('q-nom').value.trim(), profil = $('q-pro').value; if (!/^\S+@\S+\.\S+$/.test(m)) return o.annoncer('Indiquer le courriel avec lequel la personne se connecte à Grist.'); if (B.equipe.some(q => q.Courriel === m.toLowerCase())) return o.annoncer('Cette adresse est déjà dans l’équipe.'); await B.equipe_('ajouter', { courriel: m, nom, profil }); o.reglages(); o.annoncer((nom || m) + ' est dans l’équipe.'); }),
    'b-retirer': seul(async b => { const q = B.equipe.find(x => String(x.r) === b.dataset.r); if (!q) return; await B.equipe_('retirer', q); o.reglages(); o.annoncer((q.Nom || q.Courriel) + ' n’est plus dans l’équipe.'); }),
    'b-edl': () => o.voirDoc(Documents.documents(o.E(), o.E().dossiers.find(x => x.id === o.U().dossier)).find(x => x.id === 'edl')) };
  // La commune choisie dans le fichier national remplace la commune inventée, et la base se ferme.
  async function demarrer(n) { if (!B.proprietaire) return o.annoncer('Seul le propriétaire du document peut le faire.'); if (occupe) return; occupe = true; o.annoncer('Préparation de la commune…'); try { await B.remplacer(n, true); o.fermer(); o.aller('salles'); o.annoncer('Prêt. Il reste à saisir l’effectif et à vérifier les tarifs de chaque salle.'); } catch (x) { console.error(x); o.annoncer('Grist a refusé ou n’a pas répondu. Vérifier, puis recommencer.'); } finally { occupe = false; } }
  async function ajouterNational(f) { o.annoncer('Lecture du fichier…'); try { o.lireNational(new Uint8Array(await f.arrayBuffer())); } catch { return o.annoncer('Ce n’est pas le fichier des données publiques de l’outil.'); } try { await B.deposer(f); } catch (x) { console.error(x); } o.choisirCommune(); o.annoncer('Données publiques lues.'); }
  // Le fichier du mois remplace l'ancien. Aucune donnée de la commune ne change : c'est « Compléter » qui s'en sert, ensuite.
  async function renouvelerNational(f) {
    if (!B.proprietaire) return o.annoncer('Seul le propriétaire du document peut le faire.'); o.annoncer('Lecture du fichier…'); const avant = o.reference().lu;
    try { o.lireNational(new Uint8Array(await f.arrayBuffer())); } catch { return o.annoncer('Ce n’est pas le fichier des données publiques de l’outil.'); }
    try { await B.deposer(f); await B.dater(); } catch (x) { console.error(x); return o.annoncer('Grist a refusé ou n’a pas répondu. Vérifier, puis recommencer.'); }
    o.reglages(); o.annoncer('Fichier du ' + C.court(o.reference().lu) + ' mis dans la base' + (avant ? ', à la place de celui du ' + C.court(avant) : '') + '.', true);
  }
  // Reprendre une copie : le propriétaire seulement, et jamais par-dessus une vraie commune déjà en service.
  async function reprendre(x) {
    if (!B.proprietaire) return o.annoncer('Seul le propriétaire du document peut reprendre une copie.'); const E = o.E(); if (E && E.commune && !E.exemple) return o.annoncer('La base contient déjà ' + E.commune.nom + '. Dupliquer d’abord le document Grist.');
    if (occupe) return; occupe = true; o.annoncer('Reprise de la copie…'); try { await B.remplacer(x, !x.exemple); o.fermer(); o.aller('planning'); o.annoncer(pl(x.dossiers.length, 'dossier') + ' et ' + pl(x.salles.length, 'salle') + ' repris.'); } catch (y) { console.error(y); o.annoncer('La reprise n’a pas abouti. Rien n’a été remplacé, ou une partie seulement : vérifier, puis recommencer.'); } finally { occupe = false; }
  }
  return { ancienne, demarrer, ajouterNational, renouvelerNational, assurerNational: async () => { if (o.national()) return true; const b = await B.national(); if (b) o.lireNational(b); return !!b; }, vieux, accueil, commencer, reglages, statut, alertes, terrain, GESTES, rideau, dossier, conflits, nouveaux, reprendre, ACTES };
};

