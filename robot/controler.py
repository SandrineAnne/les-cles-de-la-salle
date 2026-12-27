#!/usr/bin/env python3
"""Relit les données refaites avant de les garder. Un écart anormal avec le mois d'avant arrête tout : les données en ligne restent celles d'avant.

  python3 robot/controler.py attendre       le passage de cette nuit est-il utile ? (écrit « utile=oui » ou « utile=non » pour GitHub)
  python3 robot/controler.py [resume.md]    compare donnees/france/ avec la dernière version enregistrée dans Git"""
import datetime, os, re, subprocess, sys
from commun import *
AUJ = datetime.date.today()
# Ce qui peut bouger en un mois, en pour cent. Au-delà, une source a sans doute changé de forme ou est arrivée coupée.
ECARTS = {'communes': 1, 'es': 6, 'vote': 10, 'acceslibre': 25, 'salles': 6, 'avecSalle': 6, 'geo': 6, 'acces': 12, 'daeFrance': 15, 'dae': 20, 'sallesDae': 12, 'services': 10, 'associations': 12}
NOMS = {'communes': 'Communes', 'salles': 'Salles', 'avecSalle': 'Communes avec une salle', 'geo': 'Salles placées sur la carte', 'acces': 'Salles dont l’accès est connu', 'dae': 'Défibrillateurs cités', 'sallesDae': 'Salles avec un défibrillateur proche', 'services': 'Services publics', 'associations': 'Associations du Loiret'}
def attendre():
    age = (AUJ - datetime.date.fromisoformat(lire_json(FRANCE / 'entete.json')['lu'])).days; utile = os.environ.get('GITHUB_EVENT_NAME') != 'schedule' or age > 20
    print('données du mois déjà là,' if not utile else 'données à refaire,', age, 'jours')
    if f := os.environ.get('GITHUB_OUTPUT'): open(f, 'a').write(f'utile={"oui" if utile else "non"}\njour={AUJ}\n')
def controler(resume=None):
    K, C, A, S, D = lire_france(); avant = json.loads(subprocess.run(['git', 'show', 'HEAD:donnees/france/entete.json'], cwd=R, capture_output=True, text=True, check=True).stdout); P = []
    for k, m in ECARTS.items():
        e = 100 * (K[k] - avant[k]) / max(1, avant[k])
        if abs(e) > m: P.append(f'{k} : {avant[k]} → {K[k]} ({e:+.1f} %, {m} % admis)')
    if len({departement(l[0]) for l in C}) != 101: P.append('il manque un département')
    if any(len(l) != len(COLONNES) for l in C): P.append('une ligne de commune n’a pas ses colonnes')
    part = lambda f: sum(map(bool, map(f, C))) / len(C)
    for nom, f, mini in (('un téléphone', lambda l: l[6], .97), ('un courriel', lambda l: l[7], .93), ('un code postal', lambda l: l[2], .995), ('une place sur la carte', lambda l: l[11], .995), ('un tribunal administratif', lambda l: any(S[int(i)][0] == 't' for i in l[13].split(',') if i), .97), ('un comptable public', lambda l: any(S[int(i)][0] in 'cC' for i in l[13].split(',') if i), .95), ('une brigade ou un commissariat', lambda l: any(S[int(i)][0] == 'f' for i in l[13].split(',') if i), .95)):
        if (p := part(f)) < mini: P.append(f'{100 * p:.1f} % des communes ont {nom}, {100 * mini:.1f} % attendus')
    if max((int(i) for l in C for i in l[14].split(',') if i), default=0) >= len(D): P.append('un renvoi tombe hors de la liste des défibrillateurs')
    fin = {}; [fin.__setitem__(v[0], max(fin.get(v[0], ''), v[3])) for v in (x.split('\t') for x in K['vac'].split('\n'))]; loin = (AUJ + datetime.timedelta(days=60)).isoformat()
    if court := sorted({d[2] for k, d in K['dep'].items() if len(k) == 2 and k not in ('2A', '2B') and fin.get(d[2], '') < loin}): P.append('vacances scolaires absentes ou trop courtes : ' + ', '.join(court))
    if P: arret('données anormales\n  - ' + '\n  - '.join(P))
    # Ce que le robot ne sait pas faire : le rappeler à temps
    J = (R / 'src/public.js').read_text(encoding='utf-8'); T = []; scrutins = re.findall(r"j: '(\d{4}-\d\d-\d\d)'", J)
    if not any(j >= str(AUJ) for j in scrutins): T.append('Les dates des prochaines élections sont à écrire dans `src/public.js` : toutes celles qui y sont sont passées.')
    lus = re.search(r"TEXTES_LUS_LE ?= ?[\x22\x27](\d{4}-\d\d-\d\d)", (R / 'src/textes.js').read_text(encoding='utf-8'))
    if lus and (AUJ - datetime.date.fromisoformat(lus[1])).days > 183: T.append(f'Les textes de loi ont été lus le {"/".join(reversed(lus[1].split("-")))} : ils sont à relire sur Légifrance (`src/textes.js`).')
    f = lambda n: f'{n:,}'.replace(',', ' '); L = [f'Données publiques du {"/".join(reversed(K["lu"].split("-")))}.', '', '| | Avant | Maintenant |', '|---|---:|---:|'] + [f'| {n} | {f(avant[k])} | {f(K[k])} |' for k, n in NOMS.items()]
    print('\n'.join(L)); print('\n'.join(T))
    if resume: pathlib.Path(resume).write_text('\n'.join(L) + '\n', encoding='utf-8'); pathlib.Path(resume + '.rappels').write_text(''.join(f'- {t}\n' for t in T), encoding='utf-8')
if __name__ == '__main__': attendre() if sys.argv[1:] == ['attendre'] else controler(*sys.argv[1:2])
