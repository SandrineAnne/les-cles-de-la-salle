#!/usr/bin/env python3
"""Fabrique les deux fichiers que l'outil embarque, donnees/communes.bin et donnees/entete.json, à partir de donnees/france/, en complétant le Loiret :
salles de la liste de la préfecture, de l'IGN et des sites des mairies, prix récents, règles locales, contours. Bibliothèque standard seulement.

  python3 robot/loiret.py          à relancer après toute correction dans donnees/loiret/"""
import csv, datetime, io, re, subprocess, tempfile, zlib
from commun import *

K, LIG, ASSOCIATIONS, SERVICES, DEF = lire_france(); LU = datetime.date.fromisoformat(K['lu']); L = {l[0]: l for l in LIG if l[0].startswith('45')}
releve = lambda f, n: [(l.split('|') + [''] * n)[:n] for l in (LOIRET / f).read_text(encoding='utf-8').splitlines() if l.strip() and l[0] != '#']
salle = lambda **k: {**dict.fromkeys(CHAMPS, ''), **k}

# Lettres des sources : e équipements sportifs (Data ES), v lieux de vote (Insee), w Acceslibre, p préfecture, m mairie, i IGN.
def origine(h):
    s = ('v' if 'v' in h['f'] else '') + ('w' if 'w' in h['f'] else ''); return ('e' if 'g' in h['f'] or h['m2'] or h['an'] or h['nrj'] or h['type'] or h['cat'] or not s else '') + s
def salles_de(l):
    H = [salle(**dict(zip(CHAMPS, x.split('|')))) for x in l[8].split('~')] if l[8] else []
    for h in H: h['src'] = origine(h)
    return H
H = {c: salles_de(l) for c, l in L.items()}

# ---------- Reconnaître une même salle ----------
GEN = set('''salle salles polyvalente polyvalentes des de du la le les l d et fetes fete espace foyer rural communal communale municipal
 municipale municipaux maison centre complexe culturel culturelle socio reunion reunions grande petite grand petit n 1 2 mairie annexe gymnase
 associatif associative associations association multi activites multiactivites sportif sportive sport sports a dominante en au aux ex pour
 tous animation social sociale commune bourg village pierre jean marie saint sainte st ste'''.split())
propres = lambda t: {w for w in plier(t).split() if w not in GEN and len(w) > 2}
VOIES = {'rue', 'route', 'place', 'avenue', 'allee', 'impasse', 'chemin', 'boulevard'}
voie = lambda a: {w for w in propres(a) if w not in VOIES and not w.isdigit()}
def sport(h):
    n = plier(h['nom']); return 'g' in h['f'] or bool(re.search(r'gym|echauffement|dojo|danse|judo|muscu|tribune|vestiaire|tennis|escrime|sports?\b|arts martiaux', n)) and not re.search('polyvalente|fetes', n)
def trouver(c, nom, adr=''):
    """La même salle, déjà connue sous un autre nom ? Un nom propre commun suffit ; sinon, la seule salle non sportive au nom ordinaire."""
    A = [h for h in H[c] if not sport(h)]; e = [h for h in A if plier(h['nom']) == plier(nom)]
    if len(e) == 1: return e[0]
    ici = propres(L[c][1]); d = propres(nom) - ici; m = [h for h in A if d & (propres(h['nom']) - ici)]
    if m: return m[0]
    if adr:
        m = [h for h in A if h['adr'] and voie(h['adr']) & voie(adr) and (not propres(h['nom']) or not d)]
        if len(m) == 1: return m[0]
    seule = lambda t: not {'annexe', 'petite'} & set(plier(t).split()); g = [h for h in A if not propres(h['nom'])]
    if not d and len(g) == 1 and seule(nom) and seule(g[0]['nom']): return g[0]

# ---------- 1. La liste départementale de la préfecture : catégorie de sécurité et salles nouvelles ----------
n = dict.fromkeys('prefecture categories prefecture_nouvelles mairies_nouvelles reunies ign placees dae'.split(), 0)
for c, nom, cat, adr in releve('salles-prefecture.txt', 4):
    if c not in L: continue
    h = trouver(c, nom, adr); n['prefecture'] += 1
    if h is None: H[c].append(salle(nom=nom, cat=cat, adr=adr, src='p')); n['prefecture_nouvelles'] += 1
    elif 'p' not in h['src']:
        h['src'] += 'p'; h['adr'] = h['adr'] or adr
        if cat and not h['cat']: h['cat'] = cat; n['categories'] += 1
        if not propres(h['nom']) and propres(nom): h['nom'] = nom

# ---------- 2. Les sites des mairies : capacité annoncée, surface, nom d'usage, prix ----------
TAR = []
def mairie(c, nom, places, m2):
    h = trouver(c, nom)
    if h is not None and 'm' in h['src'] and plier(h['nom']) != plier(nom): h = None
    if h is None: h = salle(nom=nom); H[c].append(h); n['mairies_nouvelles'] += 1
    elif propres(nom) or not propres(h['nom']): h['nom'] = nom
    h['src'] += '' if 'm' in h['src'] else 'm'; h['places'] = places or h['places']; h['m2'] = h['m2'] or m2; return h
for c, u, nom, places, m2, hj, hw, xj, xw, asso, gar, val, note in releve('tarifs-releves.txt', 13):
    hj, hw, xj, xw = (v.split('=')[0] for v in (hj, hw, xj, xw))  # « 310=250+60 » : le prix, et son calcul pour robot/tarifs.py
    if c in L: TAR.append(dict(code=c, nom=L[c][1], salle=mairie(c, nom, places, m2), places=places, hj=hj, hw=hw, xj=xj, xw=xw, asso=asso, g=gar, an=val, note=note, lien=u.split()[0]))
for x in lire_json(LOIRET / 'deliberations.json'):  # lues à la main : ces sites refusent la lecture automatique
    if x['code'] in L: TAR.append({**x, 'salle': mairie(x['code'], x['salle'], x['places'], '')})

# ---------- 3. La même salle sous deux noms ----------
def nommee(c, nom, sauf=None):
    A = [h for h in H.get(c, []) if h is not sauf]; k = plier(nom); return next((h for h in A if h['nom'] == nom), None) or next((h for h in A if plier(h['nom']) == k), None) or next((h for h in A if plier(h['nom']).startswith(k)), None)
for c, garde, reunie, nouveau in releve('salles-reunies.txt', 4):
    a = nommee(c, garde); b = nommee(c, reunie, a) if a and garde != reunie else None
    if b:
        H[c].remove(b); n['reunies'] += 1
        for t in TAR: t['salle'] = a if t['salle'] is b else t['salle']
        for k in CHAMPS:
            if k == 'src': a[k] = ''.join(x for x in 'evwpmi' if x in a[k] + b[k])
            elif not a[k]: a[k] = b[k]
    if a and nouveau: a['nom'] = nouveau
for h in (h for x in H.values() for h in x): h['nom'] = re.sub(r"\b([dDlL])'", r'\1’', h['nom']).replace(' fetes', ' fêtes'); h['nom'] = h['nom'][:1].upper() + h['nom'][1:]

# ---------- 4. L'IGN, seulement là où aucune salle n'est connue ----------
for c, nom, lat, lon in releve('salles-ign.txt', 4):
    if c in H and not any(not sport(h) and h['src'] != 'i' for h in H[c]): H[c].append(salle(nom=nom, lat=lat, lon=lon, src='i')); n['ign'] += 1

# ---------- 5. Placer sur la carte les salles nouvelles : géocodeur de l'IGN, réponses gardées. Sans réponse, la salle reste sans point ----------
geo = lire_json(LOIRET / 'geocodage.json'); Q = [(c, h) for c in H for h in H[c] if not h['lat'] and h['adr']]; F = sorted({(c, h['adr']) for c, h in Q if c + '|' + h['adr'] not in geo})
if F:
    b = io.StringIO(); w = csv.writer(b); w.writerow(['id', 'adresse', 'citycode']); w.writerows([c + '|' + a, a + ' ' + L[c][1], c] for c, a in F)
    with tempfile.NamedTemporaryFile('w', suffix='.csv', encoding='utf-8') as t:
        t.write(b.getvalue()); t.flush(); r = subprocess.run(['curl', '-sSf', '-m', '120', '-F', 'data=@' + t.name, '-F', 'columns=adresse', '-F', 'citycode=citycode', 'https://data.geopf.fr/geocodage/search/csv'], capture_output=True, text=True)
    if r.returncode: print('géocodeur sans réponse,', len(F), 'adresses attendront :', r.stderr.strip()[:200])
    else:
        for x in csv.DictReader(io.StringIO(r.stdout)): geo[x['id']] = [x['latitude'], x['longitude'], x['result_score'], x['result_type']]
        ecrire_json(LOIRET / 'geocodage.json', geo, indent=0)
for c, h in Q:
    g = geo.get(c + '|' + h['adr'])
    if g and g[0] and float(g[2] or 0) >= .7 and g[3] in ('street', 'housenumber', 'locality'): h['lat'], h['lon'] = f'{float(g[0]):.4f}', f'{float(g[1]):.4f}'; n['placees'] += 1

# ---------- 6. Le défibrillateur le plus proche des salles nouvellement placées, à 800 mètres au plus ----------
A = [(tuple(map(float, t.split('|')[:2])), t) for t in (LOIRET / 'defibrillateurs.txt').read_text(encoding='utf-8').splitlines()]; RANG = {t: i for i, t in enumerate(DEF)}
def rang(t):
    if t not in RANG: RANG[t] = len(DEF); DEF.append(t)
    return RANG[t]
for h in (h for x in H.values() for h in x if h['lat'] and not h['dae']):
    a = float(h['lat']), float(h['lon']); v = sorted((q, t) for b, t in A if abs(b[0] - a[0]) < .01 and (q := km(a, b)) <= .8)[:2]
    if v: h['dae'] = '+'.join(f'{rang(t)}:{round(q * 1000)}' for q, t in v); n['dae'] += 1

# ---------- 7. Des prix récents seulement ----------
# Un prix n'est repris que si sa délibération, son année ou la page qui le porte a moins de deux ans, et si la page le porte toujours. Sinon, il ne reste que le lien.
PAGES = lire_json(LOIRET / 'pages.json'); MOIS = {m: i + 1 for i, m in enumerate('janvier février mars avril mai juin juillet août septembre octobre novembre décembre'.split())}
def date_du_prix(an, page):
    if m := re.search(r'(\d\d)/(\d\d)/(\d{4})', an): return f'{m[3]}-{m[2]}-{m[1]}', an
    if an and not an.startswith('Lu en'):
        if m := re.search(r'(?i)(' + '|'.join(MOIS) + r') (\d{4})', an): return f'{m[2]}-{MOIS[m[1].lower()]:02d}-01', an
        if m := re.search(r'\b(20\d\d)\b', an): return m[1] + '-01-01', 'Tarif ' + an if an[0].isdigit() else an
    x = PAGES.get(page, {})
    if x.get('du'): return x['du'], ('Page mise' if x['quoi'] == 'page' else 'Document mis') + ' à jour le ' + '/'.join(reversed(x['du'].split('-')))
    return '', ''
PRIX = ('hj', 'hw', 'xj', 'xw'); ecartes = []
for t in TAR:
    du, t['an'] = date_du_prix(t['an'], t['lien']); prix = any(t[k] for k in PRIX); t['du'] = du; absent = t['salle']['nom'] in PAGES.get(t['lien'], {}).get('relire', []) or PAGES.get(t['lien'], {}).get('perdue')
    if (prix or t['g'] or t['asso']) and (absent or not du or (LU - datetime.date.fromisoformat(du)).days > 731):
        if prix: ecartes.append(f"{t['nom']}, {t['salle']['nom']} ({'page changée' if absent else du or 'sans date'})")
        t.update({k: '' for k in (*PRIX, 'asso', 'g', 'note', 'an')}, vieux=1)
for t in TAR: l = L[t['code']]; t['salle'] = t['salle']['nom']; t['pop'] = int(l[4] or 0); t['lat'], t['lon'] = (float(x) for x in l[11].split('|'))

# ---------- Écrire ----------
for c, l in L.items(): l[8] = '~'.join('|'.join(str(h[k]).replace('|', ' ').replace('~', ' ') for k in CHAMPS) for h in sorted(H[c], key=lambda h: (sport(h), 'm' not in h['src'], plier(h['nom']))))
NS = lire_json(LOIRET / 'sources.json'); NS = [[*x[:3], K['lu'] if x[3] == 'jour' else x[3], *x[4:]] for x in NS]; K['tarifs'], K['regles'] = TAR, lire_json(LOIRET / 'regles.json'); K['sources'] = [s for s in K['sources'] if s[0] not in {x[0] for x in NS}] + NS
SPORT = re.compile(re.search(r'SPORT = /(.*?)/i', (R / 'src/reference.js').read_text(encoding='utf-8'))[1], re.I); sportive = lambda h: 'g' in h['f'] or bool(SPORT.search(h['nom'])) and not re.search('(?i)polyvalente|f[eê]tes', h['nom'])  # comme le fait l'outil
T = [x for l in LIG if l[8] for x in l[8].split('~')]; K.update(salles=len(T), avecSalle=sum(bool(l[8]) for l in LIG), sallesDae=sum(bool((x.split('|') + [''] * 12)[11]) for x in T), dae=len(DEF))
Z = [h for x in H.values() for h in x]; avec = [t for t in TAR if any(t[k] for k in PRIX)]; K['loiret'] = dict(communes=len(L), salles=len(Z), autres=sum(not sportive(h) for h in Z), communesAvec=sum(any(not sportive(h) for h in x) for x in H.values()), prix=len(avec), communesPrix=len({t['code'] for t in avec}))
D = R / 'donnees'; K['insee'] = lire_json(D / 'insee.json'); ecrire_json(D / 'entete.json', K); o = zlib.compressobj(9, zlib.DEFLATED, -15)
b = o.compress('\n\n'.join([json.dumps({**K, 'contours': lire_json(LOIRET / 'contours.json')}, ensure_ascii=False, separators=(',', ':')), '\n'.join('\t'.join(l) for l in LIG), '\n'.join(ASSOCIATIONS), '\n'.join(SERVICES), '\n'.join(DEF)]).encode()) + o.flush(); (D / 'communes.bin').write_bytes(b)
print(n); print('Loiret', K['loiret']); print('prix écartés :', len(ecartes), '|', ' ; '.join(ecartes)); print('communes.bin', len(b) // 1024, 'Ko')
if __name__ == '__main__' and '--salles' in __import__('sys').argv: [print(c, L[c][1], '|', h['nom'], '|', h['adr'], '|', h['src']) for c in H for h in H[c]]
