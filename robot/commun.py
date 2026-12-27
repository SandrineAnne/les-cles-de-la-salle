"""Ce que les programmes du robot partagent : lire et écrire les données gardées en clair dans donnees/france/, et quelques petits outils.

donnees/france/entete.json            dates, comptes, sources, départements, vacances scolaires
donnees/france/communes/45.txt        une commune par ligne, colonnes séparées par des tabulations (voir COLONNES)
donnees/france/associations-45.txt    les associations du Loiret, une commune par ligne
donnees/france/services.txt           un service public par ligne ; les communes y renvoient par le numéro de ligne, compté depuis 0
donnees/france/defibrillateurs.txt    un défibrillateur par ligne, même principe"""
import json, math, pathlib, re, unicodedata
R = pathlib.Path(__file__).resolve().parent.parent; FRANCE = R / 'donnees/france'; LOIRET = R / 'donnees/loiret'
COLONNES = ('code', 'nom', 'codes postaux', 'siret', 'population', 'adresse', 'téléphone', 'courriel', 'salles', 'site', 'horaires', 'centre', 'intercommunalité', 'services', 'défibrillateurs près de la mairie')
# Une salle : champs séparés par « | », salles séparées par « ~ ». Le dernier champ, src, n'existe que pour le Loiret.
CHAMPS = ('nom', 'm2', 'cat', 'type', 'adr', 'f', 'lat', 'lon', 'acc', 'an', 'nrj', 'dae', 'places', 'src')

net = lambda x: re.sub(r'\s+', ' ', str(x or '')).replace('|', ' ').replace('~', ' ').strip()
plier = lambda t: re.sub(r'[^a-z0-9]+', ' ', unicodedata.normalize('NFD', (t or '').lower().replace('œ', 'oe').replace('’', ' ')).encode('ascii', 'ignore').decode()).strip()
km = lambda a, b: math.hypot((b[1] - a[1]) * math.cos(math.radians((a[0] + b[0]) / 2)), b[0] - a[0]) * 6371 * math.pi / 180
departement = lambda c: c[:3] if c.startswith('97') else c[:2]
lire_json = lambda p: json.loads(p.read_text(encoding='utf-8'))
def ecrire_json(p, x, **k): p.write_text(json.dumps(x, ensure_ascii=False, **k) + '\n', encoding='utf-8')
def arret(m): raise SystemExit('REFUSÉ : ' + m)

def lire_france(d=FRANCE):
    """L'en-tête, puis les lignes : communes, associations, services, défibrillateurs."""
    texte = lambda p: p.read_text(encoding='utf-8').rstrip('\n').split('\n')
    return lire_json(d / 'entete.json'), [l.split('\t') for f in sorted((d / 'communes').glob('*.txt')) for l in texte(f)], texte(d / 'associations-45.txt'), texte(d / 'services.txt'), texte(d / 'defibrillateurs.txt')
def ecrire_france(entete, communes, associations, services, defibrillateurs, d=FRANCE):
    (d / 'communes').mkdir(parents=True, exist_ok=True); ecrire_json(d / 'entete.json', entete, indent=1); P = {}
    for l in communes: P.setdefault(departement(l[0]), []).append('\t'.join(l))
    for k, L in P.items(): (d / f'communes/{k}.txt').write_text('\n'.join(L) + '\n', encoding='utf-8')
    for f, L in (('associations-45', associations), ('services', services), ('defibrillateurs', defibrillateurs)): (d / f'{f}.txt').write_text('\n'.join(L) + '\n', encoding='utf-8')
class Registre:
    """Une liste dont les lignes gardent leur numéro d'un mois sur l'autre : seules les communes qui changent vraiment changent dans l'historique."""
    def __init__(s, avant): s.avant, s.pris = {t: i for i, t in reversed(list(enumerate(avant)))}, {}
    def poser(s, t): s.pris.setdefault(t, None); return t
    def ranger(s):
        n = len(s.pris); place = {t: s.avant[t] for t in s.pris if s.avant.get(t, n) < n}; libres = iter(sorted(set(range(n)) - set(place.values())))
        for t in s.pris:
            if t not in place: place[t] = next(libres)
        s.numero = place; return [t for t, _ in sorted(place.items(), key=lambda x: x[1])]
