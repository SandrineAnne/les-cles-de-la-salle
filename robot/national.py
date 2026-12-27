#!/usr/bin/env python3
"""Réunit les fichiers publics de l'État dans donnees/france/ : toutes les communes, avec leurs salles, leurs services et leurs défibrillateurs.
Rien n'est deviné : une information absente reste absente. Une source qui ne répond pas arrête tout ; les données en ligne restent alors celles d'avant.

  python3 robot/national.py telecharger <dossier>              environ 1,3 Go
  python3 robot/national.py construire <dossier> <AAAA-MM-JJ>  le jour du téléchargement
Bibliothèque standard seulement."""
import collections, csv, datetime, glob, io, json, pathlib, re, subprocess, sys, urllib.parse, zipfile
from commun import *
csv.field_size_limit(10 ** 8)

# ---------- Télécharger ----------
DATAES = 'https://equipements.sports.gouv.fr/api/explore/v2.1/catalog/datasets/data-es/exports/csv?'
TYPES = {'Salles polyvalentes / des fêtes / non spécialisées': '', 'Salle multisports (gymnase)': 'g', "Dojo / Salle d'arts martiaux": 'g', 'Salle de danse': 'g'}
COLONNES = 'equip_numero,equip_nom,equip_type_name,equip_coordonnees,equip_prop_type,equip_erp_type,equip_erp_cat,equip_surf,equip_service_date,equip_energie,inst_nom,inst_adresse,inst_part_type,new_code,equip_pmr_aire,equip_pmr_chem,equip_pmr_sanit'
DIRECTS = {
    'salles.csv': DATAES + urllib.parse.urlencode({'select': COLONNES, 'where': 'equip_type_name in (' + ','.join(f'"{t}"' for t in TYPES) + ')', 'delimiter': ';'}),
    'communes.json': 'https://geo.api.gouv.fr/communes?fields=nom,code,codesPostaux,siren,epci,population,codeDepartement,centre&type=commune-actuelle',
    'vacances.csv': 'https://data.education.gouv.fr/api/explore/v2.1/catalog/datasets/fr-en-calendrier-scolaire/exports/csv?delimiter=%3B',
    'annuaire.tar.bz2': 'https://lecomarquage.service-public.gouv.fr/donnees_locales_v4/all_latest.tar.bz2'}
# Fichiers dont l'adresse change à chaque parution : retrouvés par leur titre dans le catalogue data.gouv.fr.
CATALOGUE = {'competence-territoriale-gendarmerie-et-police-nationales': [(r'^export-competence.*\.csv$', 'brigades.csv')], 'geodae-base-nationale-des-defibrillateurs': [(r'^geodae\.csv$', 'defibrillateurs.csv')],
    'liste-des-unites-de-gendarmerie-accueillant-du-public-comprenant-leur-geolocalisation-et-leurs-horaires-douverture': [(r'^export-gn\.csv$', 'horaires-brigades.csv')],
    'acceslibre': [(r'^acceslibre\.csv$', 'acceslibre.csv')], 'bureaux-de-vote-et-adresses-de-leurs-electeurs': [(r'^table-bv-reu\.csv$', 'votes.csv')],
    'repertoire-national-des-associations': [(r'^rna_waldec_\d+\.zip$', 'waldec.zip'), (r'^rna_import_\d+\.zip$', 'import.zip')]}
def prendre(u, f): subprocess.run(['curl', '-sSfL', '--compressed', '--retry', '4', '--retry-delay', '20', '--retry-all-errors', '-m', '1500', '-o', str(f), u], check=True); print('pris', f.name, f.stat().st_size // 1024, 'Ko', flush=True)
def telecharger(d):
    d.mkdir(parents=True, exist_ok=True)
    for f, u in DIRECTS.items(): prendre(u, d / f)
    dates = {}
    for jeu, attendus in CATALOGUE.items():
        prendre(f'https://www.data.gouv.fr/api/1/datasets/{jeu}/', d / 'catalogue.json'); L = json.loads((d / 'catalogue.json').read_text())['resources']
        for motif, f in attendus:
            x = [q for q in L if re.search(motif, q['title'])]
            if not x: arret(f'{jeu} : aucun fichier « {motif} »')
            x = max(x, key=lambda q: q['last_modified']); prendre(x['url'], d / f); dates[f] = x['last_modified'][:10]
    (d / 'dates.json').write_text(json.dumps(dates)); (d / 'annuaire').mkdir(exist_ok=True); subprocess.run(['tar', '-xjf', str(d / 'annuaire.tar.bz2'), '-C', str(d / 'annuaire'), '--no-same-owner'], check=True)

# ---------- Petits outils ----------
lignes = lambda f, sep=',': csv.DictReader(open(f, encoding='utf-8-sig', newline=''), delimiter=sep)
def nombre(x):
    try: return float(x)
    except (TypeError, ValueError): return None
def ville(code):  # Paris, Lyon et Marseille : les arrondissements vont à la ville
    return '75056' if code.startswith('751') else '69123' if '69381' <= code <= '69389' else '13055' if '13201' <= code <= '13216' else code
def rue(x):
    """« ROUTE D'ARGENT » devient « Route d’Argent ». Une adresse déjà écrite en minuscules ne change pas."""
    x = net(x).replace("' ", "'").replace("'", '’')
    if x.isupper(): x = re.sub(r"[^\s’-]+", lambda m: m[0].lower() if plier(m[0]) in VOIE else m[0].capitalize(), x.replace('D’', 'd’').replace('L’', 'l’'))
    return x[:1].upper() + x[1:]
VOIE = set('de du des la le les et a au aux sur sous d l bis ter en lieu dit ave bd rue route place avenue impasse chemin boulevard allee square quai cours rn rd'.split())
def telephone(x):
    n = re.sub(r'\D', '', net(x)); return ' '.join(re.findall('..', n)) if len(n) == 10 else net(x)

# ---------- Les salles ----------
VOTE = {'fetes': 'fêtes', 'reunion': 'réunion', 'reunions': 'réunions', 'theatre': 'théâtre', 'aines': 'aînés', 'mediatheque': 'médiathèque', 'generale': 'générale', 'activites': 'activités', 'annees': 'années', 'marche': 'marché', 'liberte': 'liberté', 'amitie': 'amitié', 'chateau': 'château', 'etage': 'étage', 'ecole': 'école', 'bibliotheque': 'bibliothèque'}
SALLE = re.compile(r'\b(salles?|gymnase|foyers? (?!logement|des personnes)|halle|espace|centre (culturel|social|socio|communal|municipal|d animation|associatif|multi|polyvalent)|maison (des associations|pour tous|du temps libre|du village|commune|des fetes)|polyvalente)\b')
PAS = re.compile(r'\b(ecoles?|scolaire|maternelle|primaire|elementaire|college|lycee|cantine|restaurant|classes?|mairie|hotel de ville|conseil|mariages?|prefecture|eglise|tribunal|ehpad|residence|hopital|logements?)\b')
COMMUNS = set('des de du la le les et a l d en aux au sur sous pour tous polyvalente communale municipale communal municipal associations association associatif associative sports sport sportive village culturel culturelle centre rural rurale petite grande ancienne nouvelle socio social sociale annexe loisirs jeunes temps libre commune multi animation expositions spectacles salle salles foyer espace maison gymnase halle salon jeunesse culture services intercommunale intercommunal municipaux arts danse judo musique club complexe tennis omnisports bourg mairie'.split()) | set(VOTE)
def sans_commune(t, commune):
    """« Salle des fêtes de Bricy », à Bricy, est la salle des fêtes. Le texte et la commune sont déjà pliés."""
    r = re.sub(r'( (de|d|des|du|la|le|les|l|a))* ' + re.escape(commune) + r'$', '', t.strip()); return r if len(r) > 6 else t.strip()
def nom_clair(nom, commune):
    """« SALLE DES FETES DE BARJAC », à Barjac, devient « Salle des fêtes » ; un nom déjà bien écrit ne change pas."""
    entier, k = plier(nom), sans_commune(plier(nom), commune)
    if k != entier: nom = re.sub(r"(?i)[\s,-]+(de|d'|d’|des|du|la|le|les|à)*$", '', ' '.join(nom.split()[:len(k.split())])) if plier(' '.join(nom.split()[:len(k.split())])) == k else k
    if nom.isupper() or nom == plier(nom): nom = ' '.join(VOTE.get(plier(m), m.lower()) if plier(m) in COMMUNS or len(m) < 3 else m.capitalize() for m in nom.split())
    return re.sub('(?i)des f[êe]tes', 'des fêtes', nom[:1].upper() + nom[1:])[:80]
def lieu_de_vote(brut, commune):
    """« 0003 - SALLE DES FETES, rue X » devient « Salle des fêtes ». Une école, une mairie ou un lieu imprécis : rien."""
    t = sans_commune(plier(brut), commune).replace('salles des fetes', 'salle des fetes') + ' '
    if not SALLE.search(t) or PAS.search(t): return ''
    t = re.sub(r'\b(bureaux?|bv|b v)( de vote)?( n)?( ?\d+)?\b', ' ', t); t = re.sub(r'\b(n|no|numero) ?\d+\b|\b\d{1,4}\b|\b(centralisateur|centralisatrice|unique|rue|route|place|avenue|chemin|impasse|boulevard|allee)\b.*$', ' ', t)
    t = re.sub(r'( (de|du|des|la|le|les|l|d|a|et|sis|sise|bis))+$', '', re.sub(r'\s+', ' ', t).strip())
    t = re.sub(r'( [a-z]? ?\d+| [a-h])+$', '', t)
    if len(t) < 6 or not SALLE.search(t + ' ') or t in ('salles', 'foyer', 'espace', 'maison', 'centre'): return ''
    b = ' '.join(VOTE.get(m, m) if m in COMMUNS or len(m) < 3 else m.capitalize() for m in t.split()); b = re.sub(r'\b([ld]) (?=[aeiouyéêèh])', r'\1’', b); return b[0].upper() + b[1:]
ACCES_NOM = re.compile(r'\b(salles? (des? fetes?|polyvalentes?|communales?|municipales?|culturelles?|socio|associatives?|de reunions?|multi|pour tous|du |la |le |l )|foyer (rural|communal|municipal|socio|des|pour|laique|culturel)|centre (culturel|socio|communal|municipal|d animation|associatif|polyvalent)|espace (culturel|communal|municipal|associatif|polyvalent|socio)|maison (des associations|pour tous|du temps libre|du village|commune|des fetes)|polyvalente)')
ACCES_PAS = re.compile(r'\b(reception|mariages?|seminaires?|manoir|chateau|domaine|obseques|funeraire|attente|sport|fitness|crossfit|escalade|jeux|hotel|restaurant|creperie|ferme|mairie|ecole|eglise|paroissiale?|hopital|clinique)\b')
vrai = lambda x: x in ('True', 'true')
def codes_acces(x):
    s = ('k' if vrai(x['stationnement_pmr']) or vrai(x['stationnement_ext_pmr']) else '') + ('p' if vrai(x['entree_plain_pied']) else 'm' if nombre(x['entree_marches']) else '') + ('r' if x['entree_marches_rampe'] in ('fixe', 'amovible') else '')
    l = nombre(x['entree_largeur_mini']); return s + ('c' if vrai(x['accueil_cheminement_plain_pied']) else '') + ('s' if vrai(x['sanitaires_adaptes']) else '') + ('b' if vrai(x['accueil_equipements_malentendants_presence']) else '') + (f'l{round(l)}' if l and 60 <= l <= 300 else '')
def salles(d, connues):
    S, n = collections.defaultdict(list), collections.Counter()
    for x in sorted(lignes(d / 'salles.csv', ';'), key=lambda x: x['equip_numero']):  # recensement des équipements sportifs : les salles qui appartiennent à une commune, hors écoles
        c = ville(x['new_code'] or '')
        if c not in connues or x['equip_prop_type'] != 'Commune' or 'scolaire' in plier(x['inst_part_type']): continue
        nom, inst = net(x['equip_nom']), net(x['inst_nom']); nom = nom if len(nom) > 3 else inst; g = TYPES[x['equip_type_name']]
        nom = nom_clair(nom, plier(connues[c]))
        if not nom or re.search(r'\b(motricite|ecole)\b', plier(nom + ' ' + inst)) or (g and any(plier(h['nom']) == plier(nom) for h in S[c])): continue
        p = [nombre(v) for v in x['equip_coordonnees'].split(',')] if x['equip_coordonnees'] else [None]; m, an = nombre(x['equip_surf']), re.match(r'(1[89]|20)\d\d', x['equip_service_date'] or '')
        S[c].append({'nom': nom, 'm2': str(round(m)) if m else '', 'cat': x['equip_erp_cat'] if x['equip_erp_cat'] in list('12345') else '', 'type': ','.join(re.findall('[A-Z]+', x['equip_erp_type'] or '')), 'adr': rue(x['inst_adresse']), 'f': g,
            'lat': p[0], 'lon': p[-1], 'acc': ('a' if vrai(x['equip_pmr_aire']) else '') + ('c' if vrai(x['equip_pmr_chem']) else '') + ('s' if vrai(x['equip_pmr_sanit']) else ''), 'an': an[0] if an else '', 'nrj': ', '.join(e.lower().replace('electr', 'électr').replace('fuel', 'fioul') for e in re.findall('"([^"]+)"', x['equip_energie'] or '') if e != 'Autre')}); n['recensees'] += 1
    n['communesRecensees'] = sum(map(bool, S.values())); V = collections.defaultdict(dict)
    for x in lignes(d / 'votes.csv'):  # lieux de vote : beaucoup sont des salles communales
        c = ville(x['code_commune']); m = plier(connues.get(c, '')); nom = lieu_de_vote(x['libelle_reu'], m) or lieu_de_vote(x['voie_reu'], m)
        if c in connues and nom: V[c].setdefault(plier(nom), [nom, net(x['voie_reu']) if re.match(r'(?i)(rue|place|route|avenue|chemin|impasse|all|bd|boulevard|le |la )', net(x['voie_reu'])) else ''])
    ORDINAIRE = ('salle polyvalente', 'salle des fetes', 'salle communale', 'salle municipale')
    for c, L in V.items():
        for k, (nom, adr) in sorted(L.items()):
            h = next((h for h in S[c] if plier(h['nom']) == k), None) or (next((h for h in S[c] if plier(h['nom']) in ORDINAIRE), None) if k in ORDINAIRE else None)
            if h: h['f'] += '' if 'v' in h['f'] else 'v'; continue
            S[c].append({'nom': nom, 'adr': rue(adr.upper()), 'f': 'v'}); n['vote'] += 1
    for x in lignes(d / 'acceslibre.csv'):  # Acceslibre : l'accessibilité des salles connues, et quelques salles de plus
        c = ville(x['code_insee'] or ''); entier = plier(x['name']); k = sans_commune(entier, plier(connues.get(c, '')))
        if c not in connues or x['activite'] not in ('Salle des fêtes', 'Salle non spécialisée', 'Salle de réunion ou réception', 'Centre culturel', 'Mairie') or not ACCES_NOM.search(k + ' ') or ACCES_PAS.search(k): continue
        a, p = codes_acces(x), (nombre(x['latitude']), nombre(x['longitude'])); L = [h for h in S[c] if 'g' not in h['f'] or plier(h['nom']) == k]
        h = next((h for h in L if plier(h['nom']) == k), None) or (next((h for h in L if plier(h['nom']) in ORDINAIRE and 'w' not in h['f'] and (not h.get('lat') or not p[0] or km((h['lat'], h['lon']), p) < .3)), None) if k in ORDINAIRE else None) or next((h for h in L if h.get('lat') and p[0] and 'w' not in h['f'] and km((h['lat'], h['lon']), p) < .06), None)
        if h:
            if 'w' not in h['f']: h['f'] += 'w'; h['acc'] = ''.join(q for q in h.get('acc', '') if q not in a) + a; n['enrichies'] += 1
            if not h.get('lat'): h['lat'], h['lon'] = p
            h['adr'] = h.get('adr') or rue(' '.join(filter(None, (x['numero'], x['voie'] or x['lieu_dit']))))
            continue
        if not a: continue
        S[c].append({'nom': nom_clair(net(x['name']), plier(connues[c])), 'adr': rue(' '.join(filter(None, (x['numero'], x['voie'] or x['lieu_dit'])))), 'f': 'w', 'lat': p[0], 'lon': p[1], 'acc': a}); n['acceslibre'] += 1
    return S, n

# ---------- Les défibrillateurs ----------
JOURS_OSM = {'Mo': 'lundi', 'Tu': 'mardi', 'We': 'mercredi', 'Th': 'jeudi', 'Fr': 'vendredi', 'Sa': 'samedi', 'Su': 'dimanche'}
def heures_dae(t, memoire={}):
    """« Mo-Fr 09:00-12:00,14:00-18:00; Sa-Su off » devient « lun-ven 9 h-12 h et 14 h-18 h ». Rien si l'horaire n'est pas compris."""
    t = net(t)
    if t not in memoire:
        P = []
        for j, q in re.findall(r'\b((?:Mo|Tu|We|Th|Fr|Sa|Su)[-,MoTuWeThFrSaSu]*) (\d\d:\d\d-\d\d:\d\d(?:, ?\d\d:\d\d-\d\d:\d\d)*)', t):
            H = [h.strip().split('-') for h in q.split(',')][:2]
            for g in j.split(','):
                a, _, b = g.partition('-')
                if a in JOURS_OSM and (b or a) in JOURS_OSM: P.append({'nom_jour_debut': JOURS_OSM[a], 'nom_jour_fin': JOURS_OSM[b or a], **{f'valeur_heure_{s}_{i + 1}': x[k] for i, x in enumerate(H) for k, s in enumerate(('debut', 'fin'))}})
        r = '24 h sur 24' if '24/7' in t else horaires({'plage_ouverture': P}); memoire[t] = '24 h sur 24' if r == 'lun-dim 24 h sur 24' else r
    return memoire[t]
APPAREIL = re.compile(r"(?i)^((aed|dae|d[ée]fibrillateurs?|zoll|lifeline|life ?point|mindray|philips|heartstart|heartsine|samaritan|schiller|fred|easyport|powerheart|cardiac science|physio[- ]?control|lifepak|defibtech|saver one|pa-?1|c1a|dea|enti[eè]rement automatique|semi[- ]?automatique|plus|pro|n°? ?\d*|\d+)\b[\s:,-]*)+")
def lieu_dae(t):
    """Le nom déclaré est parfois celui de l'appareil : « LifeLine DOJO Corte » devient « DOJO Corte », un numéro de série disparaît."""
    t = net(t); r = APPAREIL.sub('', t); r = t if r != t and re.match(r'\d+ ', t) else r; return '' if len(r) < 3 or re.fullmatch(r'[\w/-]*\d{4,}[\w/-]*', r) else r
def defibrillateurs(d):
    A, vus = [], set()
    for x in lignes(d / 'defibrillateurs.csv', ';'):
        a, b = nombre(x['c_lat_coor1']), nombre(x['c_long_coor1'])
        if a is None or b is None or not (-90 < a < 90) or x['c_etat_valid'] != 'validées' or 't' in (x['c_doublon'], x['c_dae_mobile']) or re.search('hors|suppr|absent', (x['c_etat_fonct'] or '').lower()) or re.search('suppr|inactif', (x['c_etat'] or '').lower()): continue
        n, v = net(x['c_adr_num']), net(x['c_adr_voie']); t = '|'.join([f'{a:.4f}', f'{b:.4f}', lieu_dae(x['c_nom']), rue(v if n and v.startswith(n) else net(n + ' ' + v)), (x['c_acc'] or 'Intérieur').lower(), 't' if x['c_acc_lib'] == 't' else 'f', net(x['c_acc_complt'])[:80], heures_dae(x['c_dispo_horaires'])])
        if t not in vus: vus.add(t); A.append((a, b, t, ville(x['c_com_insee'] or '')))
    return A
class Grille:  # retrouver vite ce qui est proche
    def __init__(s, P):
        s.P = P; s.G = collections.defaultdict(list)
        for i, p in enumerate(P): s.G[int(p[0] * 50), int(p[1] * 50)].append(i)
    def proches(s, a, maxi):
        x, y = int(a[0] * 50), int(a[1] * 50); return sorted((q, i) for u in (-1, 0, 1) for v in (-1, 0, 1) for i in s.G.get((x + u, y + v), ()) if (q := km(a, s.P[i])) <= maxi)

# ---------- L'annuaire de l'administration ----------
JOURS = {'lundi': 'lun', 'mardi': 'mar', 'mercredi': 'mer', 'jeudi': 'jeu', 'vendredi': 'ven', 'samedi': 'sam', 'dimanche': 'dim'}; SEMAINE = list(JOURS.values())
def heure(t): h, m = t.split(':')[:2]; return f'{int(h)} h' + (f' {m}' if m != '00' else '')
def horaires(s):
    J = {}
    for p in s.get('plage_ouverture') or []:
        a, b = JOURS.get(plier(p['nom_jour_debut'])), JOURS.get(plier(p['nom_jour_fin'])); q = [(p.get(f'valeur_heure_debut_{i}'), p.get(f'valeur_heure_fin_{i}')) for i in (1, 2)]; q = [x for x in q if x[0] and x[1]]
        if not a or not b or not q: continue
        t = '24 h sur 24' if len(q) == 1 and q[0][0][:5] == '00:00' and q[0][1][:5] in ('23:59', '00:00', '24:00') else ' et '.join(f'{heure(x)}-{heure(y)}' for x, y in q)
        for j in SEMAINE[SEMAINE.index(a):SEMAINE.index(b) + 1]: J.setdefault(j, []).append(t)
    L = [(j, ' et '.join(dict.fromkeys(sorted(J[j], key=lambda t: int(re.match(r'\d+', t)[0]) * 60 + int((re.match(r'\d+ h (\d+)', t) or [0, 0])[1]))))) for j in SEMAINE if j in J]; r = []
    for j, t in L:
        if r and r[-1][2] == t and SEMAINE.index(j) == SEMAINE.index(r[-1][1]) + 1: r[-1][1] = j
        else: r.append([j, j, t])
    return ' ; '.join((a if a == b else a + '-' + b) + ' ' + t for a, b, t in r)
def adresse(s):
    A = [x for x in s.get('adresse') or [] if net(x.get('numero_voie'))] or s.get('adresse') or [{}]; return A[0]
voie = lambda a: ', '.join(filter(None, (net(a.get(k)) for k in ('complement1', 'complement2', 'numero_voie', 'service_distribution'))))
premier = lambda L: net((L or [{}])[0].get('valeur') if isinstance((L or [{}])[0], dict) else L[0])
def fiche(lettre, s, nom=None, h=None):
    a = adresse(s); T = [telephone(t.get('valeur')) for t in s.get('telephone') or []]; tel = next((t for t in T if len(re.sub(r'\D', '', t)) >= 10), T[0] if T else ''); return '|'.join([lettre, net(nom or s['nom']), net(', '.join(filter(None, (net(a.get('numero_voie')), net(a.get('code_postal')) + ' ' + net(a.get('nom_commune')))))), tel, net((s.get('adresse_courriel') or [''])[0]), h or horaires(s), premier(s.get('site_internet')).replace('https://www.gendarmerie.interieur.gouv.fr', '')])
def ou(s): a = adresse(s); x, y = nombre(a.get('latitude')), nombre(a.get('longitude')); return (x, y) if x is not None and y is not None else None
def heures_brigade(t):
    """« Lundi : 8h00-12h00 14h00-18h00 Mardi : … » devient « lun-ven 8 h-12 h et 14 h-18 h »."""
    P = []
    for j, q in re.findall(r'(lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)[^:]*: ?(.*?)(?=lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|$)', (t or '').lower(), re.S):
        H = re.findall(r'(\d{1,2}) ?h ?(\d{2})?\s*(?:-|à)\s*(\d{1,2}) ?h ?(\d{2})?', q)[:2]
        if H: P.append({'nom_jour_debut': j, 'nom_jour_fin': j, **{f'valeur_heure_{b}_{i + 1}': f'{int(x[k]):02d}:{x[k + 1] or "00"}' for i, x in enumerate(H) for b, k in (('debut', 0), ('fin', 2))}})
    return horaires({'plage_ouverture': P})
def annuaire(d, connues, centres, tribunal, siren, registre):
    V = {s['id']: s for s in json.load(open(glob.glob(str(d / 'annuaire/*local.json'))[0], encoding='utf8'))['service']}; K = {}
    with zipfile.ZipFile(glob.glob(str(d / 'annuaire/*commune.zip'))[0]) as z:
        for f in z.namelist():
            for c in json.loads(z.read(f))['commune']: K[c['code_insee_commune']] = {t['code_type_service_local']: [V[i] for i in t['organisme'] if i in V] for t in c['type_service_local']}
    M = {}
    for s in V.values():
        for p in s.get('pivot') or []:
            if p['type_service_local'] == 'mairie' and '- Mairie déléguée' not in s['nom'] and 'éléguée' not in s['nom']:
                for c in p['code_insee_commune']: M.setdefault(c, s)
    par_id = {s['partenaire_identifiant']: s for s in V.values() if s.get('partenaire_identifiant')}; par_nom = {plier(s['nom']): s for s in V.values()}; B = {}
    for x in lignes(d / 'brigades.csv', ';'):
        s = par_id.get(x['id_service']) if x['id_service'] else par_nom.get(plier(x['service'])); B.setdefault(ville(x['code_commune']), (x['service'], s, x['id_service']))
    HB = {x['identifiant_public_unite']: heures_brigade(x['horaires_accueil']) for x in lignes(d / 'horaires-brigades.csv', ';')}; I = {net(s.get('siren')) or net(s.get('siret'))[:9]: s for s in V.values() if any(p['type_service_local'] == 'epci' for p in s.get('pivot') or [])}
    T = {plier(s['nom'].split(' - ', 1)[-1]): s for s in V.values() if any(p['type_service_local'] == 'ta' for p in s.get('pivot') or [])}; OUTRE = {'basse terre': 'guadeloupe', 'cayenne': 'guyane', 'mamoudzou': 'mayotte', 'schoelcher': 'martinique'}
    HOPITAL = re.compile('hopital|hospital|assistance publique|sante|amendes|paierie|offices? public|habitat'); par_commune, plusieurs, poser = {}, 0, registre.poser
    for c in connues:
        k, a, r = K.get(c, {}), centres[c], []; pres = lambda L: sorted(L, key=lambda s: km(a, ou(s)) if a and ou(s) else 9e9)  # du plus proche au plus loin
        nom, s, u = B.get(c, ('', None, '')); r += [poser(fiche('f', s, nom, HB.get(u)))] if s else [poser('|'.join(['f', nom, '', '', '', '', '']))] if nom else []
        t = [s for s in pres(k.get('tresorerie', [])) if not HOPITAL.search(plier(s['nom']))][:3]; plusieurs += len(t) > 1; r += [poser(fiche('C' if len(t) > 1 else 'c', s)) for s in t]
        r += [poser(fiche('p', s)) for s in (k.get('sous_pref') or k.get('prefecture') or [])[:1]] + [poser(fiche('m', s)) for s in k.get('police_municipale', [])[:1]] + [poser(fiche('s', s)) for s in k.get('sdis', [])[:1]]
        r += [poser(fiche('d', s)) for s in (k.get('ddt') or [])[:1]] + [poser(fiche('g', s)) for s in pres(k.get('prefecture_greffe_associations', []))[:1]] + [poser(fiche('b', s)) for s in pres(k.get('crib', []))[:2]]
        q = tribunal.get(departement(c), ''); s = T.get(plier(q)) or T.get(OUTRE.get(plier(q), '')) or (T.get('la reunion') if departement(c) == '974' else None); r += [poser(fiche('t', s))] if s else []
        r += [poser(fiche('e', I[siren[c]]))] if siren.get(c) in I else []; par_commune[c] = r
    return M, par_commune, plusieurs

# ---------- Les associations du Loiret, le calendrier scolaire ----------
def associations(d, C, dep='45'):
    A, noms = collections.defaultdict(dict), {plier(c['nom']): c['code'] for c in C if c['code'].startswith(dep)}; codes = set(noms.values())
    for f in ('waldec.zip', 'import.zip'):
        z = zipfile.ZipFile(d / f); q = next(x for x in z.namelist() if x.endswith(f'dpt_{dep}.csv'))
        for x in csv.DictReader(io.TextIOWrapper(z.open(q), encoding='utf-8', errors='replace'), delimiter=';'):
            c = x.get('adrs_codeinsee') or noms.get(plier(x.get('libcom')), ''); t = net(x['titre']).strip(' "\'.,')
            if x['position'] == 'A' and c in codes and len(t) > 2: A[c].setdefault(plier(t), t[:70])
    return A
def calendrier(d, jour, academies):
    paris = lambda t: (datetime.datetime.fromisoformat(t).astimezone(datetime.timezone.utc) + datetime.timedelta(hours=2)).date().isoformat(); r = {}
    for x in lignes(d / 'vacances.csv', ';'):
        if not re.match('Vacances', x['description']) or x['population'] == 'Enseignants' or x['location'] not in academies: continue
        a, b = paris(x['start_date']), paris(x['end_date'])
        if b > jour and a < b: r[x['location'], x['description'], a] = b
    return '\n'.join('\t'.join([*k[:3], v]) for k, v in sorted(r.items(), key=lambda q: (plier(q[0][0]), q[0][2])))

def vacances_au(vac):
    """La dernière date connue pour la moitié au moins des académies : au-delà, l'outil ne sait plus où tombent les vacances."""
    fin = {}
    for x in vac.split('\n'): a, _, _, b = x.split('\t'); fin[a] = max(fin.get(a, ''), b)
    return sorted(fin.values(), reverse=True)[(len(fin) + 1) // 2 - 1]

# ---------- Construire ----------
SOURCES = [['Recensement des équipements sportifs (Data ES)', 'Ministère des Sports', 'Salles : nom, adresse, surface, catégorie de sécurité, accessibilité, coordonnées, année, chauffage', 'https://equipements.sports.gouv.fr'], ['Bureaux de vote et adresses du répertoire électoral', 'Insee', 'Salles qui servent de bureau de vote, liste de 2023', 'https://www.data.gouv.fr/datasets/bureaux-de-vote-et-adresses-de-leurs-electeurs'],
    ['Acceslibre', 'Ministère chargé de la Transition écologique', 'Accessibilité des salles : stationnement, entrée, sanitaires', 'https://acceslibre.beta.gouv.fr'], ['Géo’DAE, base nationale des défibrillateurs', 'Ministère de la Santé', 'Défibrillateur le plus proche de chaque salle', 'https://geodae.atlasante.fr'],
    ['Annuaire de l’administration', 'Direction de l’information légale et administrative (DILA)', 'Mairie, comptable public, préfecture, police municipale, pompiers, tribunal : téléphone, courriel, horaires', 'https://lannuaire.service-public.gouv.fr'], ['Compétence territoriale gendarmerie et police nationales', 'Ministère de l’Intérieur', 'Brigade ou commissariat compétent dans la commune, horaires des brigades', 'https://www.data.gouv.fr/datasets/competence-territoriale-gendarmerie-et-police-nationales'],
    ['Découpage administratif', 'Insee, IGN, Direction interministérielle du numérique', 'Population, intercommunalité, centre de la commune', 'https://geo.api.gouv.fr'], ['Calendrier scolaire', 'Ministère de l’Éducation nationale', 'Vacances de la zone', 'https://data.education.gouv.fr'], ['Répertoire national des associations', 'Ministère de l’Intérieur', 'Noms des associations, pour le Loiret seulement', 'https://www.data.gouv.fr/datasets/repertoire-national-des-associations']]
def construire(d, jour):
    avant, LC, _, LS, LD = lire_france(); ancien = {l[0]: l for l in LC}; RS, RD = Registre(LS), Registre(LD)  # le département, son tribunal et son académie ne changent pas
    C = json.loads((d / 'communes.json').read_text()); C = sorted((c for c in C if departement(c['code']) in avant['dep']), key=lambda c: c['code']); connues = {c['code']: c['nom'] for c in C}; centres = {c['code']: tuple(reversed(c['centre']['coordinates'])) if c.get('centre') else None for c in C}
    S, n = salles(d, connues); D = defibrillateurs(d); G = Grille(D); avec, coupees = 0, 0; dae = lambda i: RD.poser(D[i][2])
    M, par, plusieurs = annuaire(d, [c['code'] for c in C], centres, {k: v[1] for k, v in avant['dep'].items()}, {c['code']: (c.get('epci') or {}).get('code') for c in C}, RS); L = []
    for c in C:
        k = c['code']; m = M.get(k); a = adresse(m) if m else {}; o = ancien.get(k, [''] * 15); H = S.get(k, [])
        H.sort(key=lambda h: 0 if h.get('m2') or h.get('lat') else 1); coupees += max(0, len(H) - 40); H = H[:40]  # au-delà de quarante, une liste n'aide plus
        for h in H:
            v = G.proches((h['lat'], h['lon']), .8)[:2] if h.get('lat') is not None else []; h['dae'] = [(dae(i), round(q * 1000)) for q, i in v]; avec += bool(v)
            h['lat'], h['lon'] = (f"{h['lat']:.4f}", f"{h['lon']:.4f}") if h.get('lat') is not None else ('', '')
        depart = ou(m) if m and ou(m) else centres[k]; pres = [dae(i) for q, i in G.proches(depart, 1) if D[i][3] == k][:2] if depart else []
        siret = net(m.get('siret')) if m and re.fullmatch(r'\d{14}', net(m.get('siret'))) else o[3]; x = centres[k]
        L.append([k, c['nom'], ' '.join(c.get('codesPostaux') or []) or o[2], siret, str(c.get('population') or o[4]), voie(a) or o[5], telephone(premier(m.get('telephone'))) if m else '', net((m.get('adresse_courriel') or [''])[0]) if m else '',
            H, premier(m.get('site_internet')) if m else '', horaires(m) if m else '', f'{x[0]:.4f}|{x[1]:.4f}' if x else '', net((c.get('epci') or {}).get('nom')), par[k], pres])
    svc, DEF = RS.ranger(), RD.ranger()
    for l in L:  # les renvois deviennent des numéros de ligne
        for h in l[8]: h['dae'] = '+'.join(f'{RD.numero[t]}:{m}' for t, m in h['dae'])
        l[8] = '~'.join('|'.join(net(h.get(q, '')) for q in CHAMPS[:12]) for h in l[8]); l[13] = ','.join(str(RS.numero[t]) for t in l[13]); l[14] = ','.join(str(RD.numero[t]) for t in l[14])
    A = associations(d, C); T = [h for H in S.values() for h in H[:40]]; dates = json.loads((d / 'dates.json').read_text()) if (d / 'dates.json').exists() else {}
    vac = calendrier(d, jour, {v[2] for v in avant['dep'].values()})
    K = {'dep': avant['dep'], 'vac': vac, 'vacancesAu': vacances_au(vac), 'es': n['recensees'], 'esCommunes': n['communesRecensees'], 'vote': n['vote'], 'acceslibre': n['acceslibre'], 'enrichies': n['enrichies'], 'daeFrance': len(D), 'dae': len(DEF), 'sallesDae': avec, 'services': len(svc), 'comptablesMultiples': plusieurs, 'associations': sum(map(len, A.values())),
        'communes': len(C), 'salles': len(T), 'avecSalle': sum(bool(H) for H in S.values()), 'geo': sum(bool(h.get('lat')) for h in T), 'acces': sum(bool(h.get('acc')) for h in T), 'lu': jour, 'sources': [[x[0], x[1], 'Licence Ouverte 2.0', jour, x[2], x[3]] for x in SOURCES]}
    ecrire_france(K, L, [k + '\t' + '~'.join(sorted(v.values(), key=plier)) for k, v in sorted(A.items())], svc, DEF)
    noms = '\n'.join(sorted(x[2] for x in D if x[3].startswith('45'))); (LOIRET / 'defibrillateurs.txt').write_text(noms + '\n', encoding='utf-8')  # tous ceux du Loiret : robot/loiret.py place des salles de plus
    print(json.dumps({k: v for k, v in K.items() if k not in ('dep', 'vac', 'sources')}, ensure_ascii=False), '| au-delà de quarante :', coupees)

if __name__ == '__main__':
    if len(sys.argv) < 3 or sys.argv[1] not in ('telecharger', 'construire'): sys.exit(__doc__)
    telecharger(pathlib.Path(sys.argv[2])) if sys.argv[1] == 'telecharger' else construire(pathlib.Path(sys.argv[2]), sys.argv[3])
