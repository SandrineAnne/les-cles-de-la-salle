# Les clés de la salle

## 0.6.5, 31 décembre 2026
- **Mettre à jour sans crainte** : un lien en bas de l'outil dit si le fichier téléchargé est à jour, et une page explique comment le remplacer, pas à pas, sans perdre son travail. Rien ne part tout seul : il faut cliquer.

## 0.6.4, 31 décembre 2026
- En bas de l'outil : trois précautions avant de s'en servir au travail, et les mentions légales. Demandé par un utilisateur.

## 0.6.3, 27 décembre 2026
- « Un mot pour l’atelier ? », en bas de l’outil : une carte postale pour dire un défaut ou une idée, sans compte. Rien de ce qui est saisi ne part avec.

## 0.6.2, 27 décembre 2026
- L'outil prévient quand il a vieilli : au bout de six mois pour les données publiques (version sur ordinateur), au bout d'un an pour les textes de loi.
- Le dépôt est surveillé chaque jour par [Fraîcheur des outils](https://sandrineanne.github.io/fraicheur-des-outils/).

## 0.6.1, 27 décembre 2026
- Nouveau : les données publiques se refont seules, chaque mois. Le robot relit les fichiers de l'État et les pages de prix des mairies du Loiret, contrôle, essaie, puis publie. Au moindre doute, il garde les données d'avant et ouvre un signalement.
- Nouveau : « Mettre le fichier du mois dans la base », pour une base Grist déjà en service. Rien de ce que la commune a saisi ne change.
- Correction : la fiche « Tribunal administratif » donnait un mauvais tribunal pour environ 17 000 communes, hors du Loiret. Les conventions, elles, citaient déjà le bon.
- Correction : greffe des associations, centre d'aide aux bénévoles et comptable public sont maintenant les plus proches de la mairie ; les trésoreries d'hôpitaux sont écartées.
- Défibrillateurs : seules les fiches validées sont reprises, avec leurs horaires. Le nom de l'appareil n'est plus pris pour un lieu.
- Salles : une même salle citée par deux fichiers est mieux reconnue. Les noms en capitales sont remis en forme.
- La hausse des prix affichée à côté des tarifs vient directement de l'Insee.
- Saint-Pryvé-Saint-Mesmin, Domaine de la Trésorerie : la garantie est retirée, elle n'est pas sur sa page.

## 0.6.0, 27 décembre 2026
- Nouveau : la rubrique « Salles du Loiret » dans l'outil lui-même (« Salles de l'Ain », etc. : elle suit le département). Toutes les salles connues, par commune, par distance ou par nombre de personnes, avec le téléphone de la mairie. Quand une salle est prise, « Trouver une salle ailleurs » y mène avec le nombre de personnes de la demande.
- Chaque information cite sa source, avec un lien : salles, prix, numéros, défibrillateurs, vacances. Chaque table de la base a sa colonne « Source ».
- Prix : seuls ceux de moins de deux ans sont repris (date du vote, année du tarif ou date de mise à jour de la page). 28 prix anciens ou sans date ont été retirés ; le lien vers la page reste. Il en reste 87, dans 60 communes. Tous portent « à vérifier », et disparaissent seuls passé deux ans.
- La commune saisit et corrige ses prix : dans la rubrique, ce sont les siens qui s'affichent. Un prix repris du site reste « à vérifier » jusqu'à « Les prix sont vérifiés », et une réservation le rappelle.
- « Gérer cette commune » : partir de la liste pour ouvrir l'outil avec la commune et ses salles.

## 0.5.0, 27 décembre 2026
- Nouveau : le département dans la base. Six tables (communes, salles, tarifs publiés, services, défibrillateurs, règles locales) et la page « 📌 Le département » : trouver une salle, comparer les prix, ouvrir la fiche d'une commune, voir la carte. Vaut pour les 101 départements ; le Loiret est chargé dans le modèle.
- Loiret : salles complétées avec la liste des établissements recevant du public de la préfecture, l'IGN et les sites des mairies ; 148 lignes relevées sur les sites de 102 communes, dont 115 avec un prix, dans 82 communes ; huit règles de la préfecture. Chaque montant a été recherché sur sa page d'origine.
- Au choix de la commune, l'outil propose de reprendre les prix et les garanties publiés par la mairie. La case n'est pas cochée d'avance.
- Buvette : heure de fermeture fixée par le préfet du Loiret (1 heure) et dérogation de l'article 9. Ailleurs, à compléter.
- Alsace-Moselle et outre-mer : un avertissement, car les modèles n'ont pas été vérifiés pour ces droits.
- Créneau de l'année posé plus loin que le calendrier des vacances connu : l'outil le signale. C'est le cas en Corse et dans quatre académies d'outre-mer, où le ministère n'a pas publié la suite.
- « Équipe et droits » passe sous « Pour aller plus loin », avec une phrase d'explication.
- Correction : la règle qui protège la copie complète du document disparaissait au téléchargement sans historique. Elle est remise dans le modèle.

## 0.4.0, 27 décembre 2026
- Nouveau : les données publiques des communes dans l'outil : mairies, salles connues, associations, services à appeler, défibrillateurs.
- Nouveau : menu Grist en rubriques, page d'accueil, prise en main et questions ; reprise d'un planning tenu dans un tableur.

## 0.3.0, 27 décembre 2026
- Nouveau : une version partagée, dans Grist. Même outil, plusieurs personnes à la fois. Elle prépare elle-même ses douze tables et ses droits.
- Trois profils : secrétariat, agent technique (ni prix, ni notes, ni incidents), élu (lecture). Les droits sont tenus par Grist, pas seulement par l'écran.
- Le modèle ouvert ne contient que la commune inventée. Choisir une vraie commune ferme la base dans le même envoi.
- Deux changements en même temps : les deux passent. Sur la même case, rien n'est écrasé et c'est dit. Deux réservations du même créneau sont signalées.
- Passage de la version sur ordinateur à Grist par la copie, sans ressaisie.
- Correction : un nouveau tarif changeait le prix des réservations déjà confirmées, et donc le bilan. Le prix convenu est maintenant gardé.
- Correction : retirer un objet de l'inventaire décalait les constats des anciens états des lieux. Chaque constat suit son objet.
- Copier un texte fonctionne aussi quand le navigateur bloque le presse-papiers.

## 0.2.0, 27 décembre 2026
- 39 textes ajoutés (70 au total : 46 lois et règlements, 15 décisions de justice, 9 réponses ministérielles), passages vérifiés mot à mot.
- Correction : la gratuité à un candidat est admise si tous y ont droit (Conseil d'État, 12 mars 2021). La version 0.1 la disait interdite.
- Nouveau : relevé des salles du jour, journal des incidents et rapport, accord écrit du maire, avis de la commission de sécurité, limiteur de son, compte des jours de musique, huit fiches « Que faire si… ».
- Convention : responsabilité, tabac, alcool et mineurs, droits d'auteur, indemnité en cas de reprise, information sur les données.
- Export des titres de recettes : colonne « Bases du calcul ».
- Comptage des salles corrigé.

## 0.1.0, 27 décembre 2026
- Première version.
