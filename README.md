# Les clés de la salle : réserver, louer et suivre les salles communales

<p align="center">
<a href="https://sandrineanne.github.io/les-cles-de-la-salle/"><img src="https://sandrineanne.github.io/images/boutons/ouvrir.png" width="205" alt="Ouvrir l'outil, sans compte"></a>
<a href="https://sandrineanne.github.io/#telecharger-cles-de-la-salle"><img src="https://sandrineanne.github.io/images/boutons/telecharger.png" width="205" alt="Télécharger, pour s'en servir sans internet"></a>
<a href="https://sandrineanne.github.io/mettre-a-jour/#cles-de-la-salle"><img src="https://sandrineanne.github.io/images/boutons/mettre-a-jour.png" width="205" alt="Mettre à jour, pas à pas, sans rien casser"></a>
<a href="https://sandrineanne.github.io/ecrire/?outil=cles-de-la-salle"><img src="https://sandrineanne.github.io/images/boutons/aide.png" width="205" alt="Poser une question sur une carte postale"></a>
</p>

<p align="center"><b>Première visite ici ?</b> Rien à comprendre, rien à casser, pas de compte à créer. <a href="https://sandrineanne.github.io/premiere-visite/">GitHub, en deux minutes</a></p>

**Une demande arrive au téléphone. Une phrase suffit : la salle est libre ou non, à quel prix, avec quels papiers.**

[![L'accueil de l'outil : un rideau de scène, une phrase à écrire, le tableau de clés et le planning du mois](images/accueil.webp)](https://sandrineanne.github.io/les-cles-de-la-salle/)

### [➜ Essayer l'outil](https://sandrineanne.github.io/les-cles-de-la-salle/) · [➜ Le garder sur un ordinateur](https://sandrineanne.github.io/les-cles-de-la-salle/Les-cles-de-la-salle.zip) · [➜ Le modèle pour Grist](https://sandrineanne.github.io/les-cles-de-la-salle/Les-cles-de-la-salle-modele.grist)

> **Prototype à essayer.** Aucune mairie ne s'en est encore servie pour de vrai, et aucun juriste n'a relu ses modèles. Tout se vérifie avant de signer.
>
> Un défaut, une idée ? [Écrire une carte postale](https://sandrineanne.github.io/ecrire/?outil=cles-de-la-salle), sans compte, ou [ouvrir un ticket](https://github.com/SandrineAnne/les-cles-de-la-salle/issues) (compte GitHub gratuit nécessaire).
>
> **Déjà téléchargé ?** [Le mettre à jour, pas à pas](https://sandrineanne.github.io/mettre-a-jour/#cles-de-la-salle). Rien d'urgent, rien à casser : l'ancien fichier reste là, et le travail se garde.
>
> **DSI, OPSN, intercommunalité ?** [L'installer chez soi, ou le refaire à son nom](https://sandrineanne.github.io/reprendre/#cles-de-la-salle).

Il est pensé pour une mairie de village, où une seule personne tient l'accueil, les réservations, les clés et les factures. Il vaut pour **toutes les communes de France**. Il est gratuit et libre.

## Une réservation, du téléphone aux clés

**1. Écrire ce qu'on entend.** « Mme Lambert, salle des fêtes, samedi 12 juin, mariage, 90 personnes. » L'outil répond, donne le prix voté et dit ce qui manque.

![La réponse : la salle des fêtes est libre, 540 euros pour le week-end, avec trois boutons : réserver, poser une option, noter la demande](images/reponse.webp)

**2. Faire signer.** La convention est déjà écrite, avec les noms, les dates et les prix. Ce qui reste à compléter est surligné. Elle sort en Word.

![La convention de mise à disposition, avec les informations à compléter surlignées en jaune](images/convention.webp)

**3. Remettre les clés, puis les reprendre.** État des lieux, garantie, titre de recettes : chaque étape a sa date.

**4. Rendre compte.** Recettes, gratuités accordées, jours d'occupation : le bilan pour le conseil municipal est prêt.

![Le bilan de l'année : recettes, valeur des gratuités, coût des salles, jours occupés](images/bilan.webp)

La rubrique « Que faire si… ? » couvre les jours difficiles : l'occupant ne paie pas, un agent est menacé, quelqu'un se blesse, une demande est à refuser. Quand une règle s'applique, le texte officiel est à côté.

## Deux versions, le même outil

| | Sur un ordinateur | Dans Grist |
|---|---|---|
| **Pour qui** | Une personne, un poste | Plusieurs personnes en même temps |
| **Où sont les dossiers** | Dans le navigateur de l'ordinateur | Dans la base de la commune |
| **Installer** | Décompresser le fichier, double-cliquer | Importer le modèle |
| **Internet** | Inutile | Nécessaire |
| **Droits** | Aucun | Secrétariat, agent technique, élu : chacun voit ce qui le concerne |

Une copie faite sur l'ordinateur se rouvre dans Grist : on peut commencer seul, puis partager.

![Le même outil dans Grist : le menu à gauche, l'outil à droite](images/grist.webp)

### Installer la version Grist

1. Télécharger le [modèle](https://sandrineanne.github.io/les-cles-de-la-salle/Les-cles-de-la-salle-modele.grist).
2. Dans Grist : « Ajouter », puis « Importer un document ».
3. Ouvrir « 🔑 Les clés de la salle ». La commune y est inventée, pour essayer.
4. « Choisir une vraie commune » : les exemples disparaissent et la base se ferme aux passants, dans le même geste.

## Les données déjà dedans

Choisir sa commune suffit : la mairie, les salles connues, les numéros utiles et les défibrillateurs se remplissent seuls. **Chaque information cite sa source, avec un lien.** Une case remplie par la mairie n'est jamais remplacée.

| Donnée | Source |
|---|---|
| Salles : surface, adresse, accès | [Data ES](https://equipements.sports.gouv.fr), ministère des Sports ; [Acceslibre](https://acceslibre.beta.gouv.fr) ; [bureaux de vote](https://www.data.gouv.fr/datasets/bureaux-de-vote-et-adresses-de-leurs-electeurs), Insee |
| Défibrillateur le plus proche | [Géo'DAE](https://geodae.atlasante.fr), ministère de la Santé |
| Mairie, comptable public, préfecture, tribunal | [Annuaire de l'administration](https://lannuaire.service-public.gouv.fr), DILA |
| Brigade ou commissariat | [Ministère de l'Intérieur](https://www.data.gouv.fr/datasets/competence-territoriale-gendarmerie-et-police-nationales) |
| Population, intercommunalité | [geo.api.gouv.fr](https://geo.api.gouv.fr), Insee et IGN |
| Vacances scolaires | [Ministère de l'Éducation nationale](https://data.education.gouv.fr) |
| Hausse des prix sur un an | [Insee](https://www.insee.fr/fr/statistiques/serie/011814632) |

**Le Loiret va plus loin**, comme exemple pour les autres départements : liste des salles de la préfecture, règles locales, noms des associations, et prix relevés sur les sites des mairies.

![Les salles du Loiret sur une carte, avec la recherche par distance et par nombre de personnes](images/departement.webp)

**Un prix n'apparaît que s'il a moins de deux ans, et toujours avec « à vérifier ».** La commune saisit les siens : ce sont eux qui comptent.

![La recherche d'une salle autour d'une commune, avec les prix publiés, leur source et la mention « à vérifier »](images/loiret.webp)

## Le robot qui tient les données à jour

Il passe chaque mois, la nuit, entre le 4 et le 8. Personne n'a rien à faire.

```mermaid
flowchart LR
  A[Prendre les fichiers de l'État] --> B[Relire les prix sur les sites des mairies]
  B --> C{Les chiffres sont-ils normaux ?}
  C -- oui --> D[Refaire l'outil et l'essayer]
  D --> E[Mettre en ligne]
  C -- non --> F[Ne rien changer et ouvrir un signalement]
```

| Ce qui peut arriver | Ce que fait le robot |
|---|---|
| Une source est en panne | Il garde les données d'avant et revient la nuit suivante |
| Un chiffre bouge trop d'un mois à l'autre | Il ne publie rien et le signale |
| Un prix n'est plus sur la page de la mairie | Il retire ce prix et demande une relecture. Il n'en invente jamais un nouveau |
| Un prix dépasse deux ans | Il disparaît, le lien vers la page reste |

La date des données se lit dans l'outil, sous « Copie et réglages », et dans [`etat.json`](https://sandrineanne.github.io/les-cles-de-la-salle/etat.json).

**Dans une base Grist déjà en service**, le propriétaire télécharge le [fichier du mois](https://sandrineanne.github.io/les-cles-de-la-salle/donnees-publiques.bin), puis choisit « Copie et réglages », « Mettre le fichier du mois dans la base ».

### Ce que le robot ne fait pas

- **Lire un nouveau prix.** Une personne le relève, dans [`donnees/loiret/tarifs-releves.txt`](donnees/loiret/tarifs-releves.txt).
- **Relire le droit.** Les textes portent leur date de lecture ; il rappelle de les revoir au bout de six mois.
- **Écrire les dates des élections.** Il prévient quand il n'en reste plus à venir.
- **Lire la liste de la préfecture**, un document par an.

### Corriger ou ajouter un prix

1. Ouvrir [`donnees/loiret/tarifs-releves.txt`](donnees/loiret/tarifs-releves.txt), puis le crayon.
2. Corriger la ligne de la salle. Le haut du fichier explique chaque colonne.
3. « Commit changes ». Le site se refait et s'essaie tout seul, en quelques minutes.

### Lancer le robot sans attendre

Onglet **Actions**, « Données publiques du mois », **Run workflow**.

## Ce qu'il faut savoir avant de s'en servir

- **Rien n'est envoyé.** L'outil n'appelle aucune adresse extérieure ; le navigateur bloque toute connexion depuis la version sur ordinateur.
- **Aucune IA dans l'outil.** Les réponses viennent de règles écrites, les mêmes pour tous. L'IA (Claude) a servi à le fabriquer.
- **La version sur ordinateur garde les dossiers dans le navigateur.** Vider son historique les efface : faire une copie chaque semaine.
- **Il manque des salles.** Les fichiers publics ne les connaissent pas toutes.
- **L'outil ne sait pas si la salle d'une autre commune est libre.** Il donne le numéro de la mairie.
- **Alsace, Moselle et outre-mer** : les modèles n'ont pas été vérifiés pour leurs règles propres. L'outil le rappelle.
- **Non essayé** : l'instance Grist de l'État, une équipe de mairie au complet.

## Reprendre l'outil

Tout se refait et s'essaie avec une seule commande : `./essais.sh`. Il faut Python, Node et Chrome.

| Dossier | Ce qu'il contient |
|---|---|
| [`src/`](src) | L'outil : écrans, calculs, documents, textes de loi |
| [`grist/`](grist) | Ce qui change dans Grist : tables, droits, page du département |
| [`donnees/`](donnees) | Les données publiques, en clair : une commune par ligne, un fichier par département |
| [`robot/`](robot) | Les programmes de la mise à jour, en Python, sans bibliothèque à installer |
| [`tests/`](tests) | Les essais : règles, écrans, 101 départements, Grist ([mode d'emploi](grist/ESSAIS.md)) |
| [`.github/workflows/`](.github/workflows) | Les deux automatismes : données du mois, mise en ligne |

Un autre département peut faire comme le Loiret : `donnees/loiret/` montre les fichiers à réunir, et `robot/loiret.py` ce qu'il en fait.

## Licences

Le code est sous [licence publique de l'Union européenne (EUPL 1.2)](LICENSE) : chacun peut l'utiliser, le modifier et le partager. Les données gardent la licence de leur source, le plus souvent la Licence Ouverte 2.0. L'outil embarque [fflate](https://github.com/101arrowz/fflate) (MIT) et les polices [Figtree](https://github.com/erikdkennedy/figtree) et [Gabarito](https://github.com/naipefoundry/gabarito) (SIL OFL 1.1).
