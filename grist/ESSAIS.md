# Les essais

## Sans Grist : une seule commande

`./essais.sh` refait l'outil et le modèle Grist, puis lance :

- `tests/coeur.test.js`, `tests/liaison.test.js`, `tests/departement.test.js` : les règles, l'échange avec Grist, les données du Loiret (64 essais) ;
- `tests/france.py` : deux communes par département, dans les 101 départements (2 575 contrôles) ;
- `tests/ecrans.py` : le parcours complet dans un vrai navigateur, sur ordinateur, tablette et téléphone (116 contrôles).

GitHub fait la même chose avant chaque mise en ligne.

## Dans un vrai Grist, sur un poste

À refaire quand on touche au dossier `grist/`. GitHub ne le fait pas.

1. Installer grist-core (essais faits avec la version 1.7.23) : `git clone https://github.com/gristlabs/grist-core`, puis `yarn install`, `yarn run install:python`, `yarn run build:prod`.
2. Le lancer sur le port 8484 avec `GRIST_IN_SERVICE=true GRIST_IGNORE_SESSION=true GRIST_FORWARD_AUTH_HEADER=x-qui GRIST_SANDBOX_FLAVOR=unsandboxed GRIST_DEFAULT_EMAIL=proprietaire@exemple.fr`. L'en-tête `x-qui` joue le rôle de chaque personne. **Jamais sur un serveur réel.**
3. `python3 tests/importer_modele.py` met un modèle neuf dans ce Grist. À refaire avant chacun des deux essais suivants.
4. `python3 tests/grist_reel.py` : deux secrétaires, un agent, un élu, une personne hors équipe et un passant dans la même base (56 contrôles).
5. `python3 tests/grist_suite.py` : reprise d'une copie, documents, coupure du réseau, 700 dossiers (12 contrôles).
6. `python3 tests/grist_departement.py chromium` (ou `firefox`, `webkit`) : la page du département, les droits (45 contrôles, 53 avec la mise à niveau d'une base 0.4, si on en a gardé une).
7. `python3 tests/grist_annuaire.py chromium` (ou `firefox`, `webkit`) : la rubrique « Salles du Loiret », les prix saisis par la commune, les profils, le fichier du mois (40 contrôles).

Réglages, si besoin : `GRIST_ADRESSE`, `GRIST_PROPRIETAIRE`, `ESSAI` (dossier de travail).

## Quand les tables, les pages ou les droits changent

Le modèle à télécharger est refait à partir de `grist/socle.grist`, qui porte la structure sans aucune donnée. Si `grist/schema.js` change, le socle est à refaire dans un vrai Grist :

1. `python3 grist/fabriquer_modele.py` ;
2. `python3 robot/modele.py socle dist/Les-cles-de-la-salle-modele.grist`.

## Non essayé

L'instance Grist de l'État, une vraie équipe de mairie, une relecture par un juriste.
