#!/usr/bin/env python3
"""Relit chaque mois les pages des mairies du Loiret d'où viennent les prix. Il vérifie, il n'invente jamais :
  - le prix est toujours sur la page : il reste, avec la date de mise à jour que donne la page ;
  - le prix n'y est plus : il quitte l'outil, et la page est signalée pour qu'une personne la relise ;
  - la page ne répond pas : rien ne change ; au bout de six mois sans réponse, le prix quitte l'outil.
Une seule visite par page, et seulement si le site l'accepte (robots.txt). Écrit donnees/loiret/pages.json.

  python3 robot/tarifs.py <AAAA-MM-JJ> [rapport.md]          demande curl, et pdftotext pour les documents PDF"""
import collections, concurrent.futures, datetime, html, re, subprocess, sys, tempfile, urllib.parse, urllib.robotparser
from commun import *
QUI = 'les-cles-de-la-salle/1.0 (+https://github.com/SandrineAnne/les-cles-de-la-salle)'
def ouvrir(u):
    """Le contenu et le code de réponse ; rien si le site ne répond pas."""
    r = subprocess.run(['curl', '-sSL', '-m', '40', '--retry', '3', '--retry-delay', '8', '--retry-all-errors', '--compressed', '-A', QUI, '-w', '\n%{http_code}', u], capture_output=True); return (r.stdout[:-4], r.stdout[-3:].decode()) if len(r.stdout) > 3 else (b'', '000')
def autorise(u, memoire={}):
    q = urllib.parse.urlparse(u); base = q.scheme + '://' + q.netloc
    if base not in memoire: t, c = ouvrir(base + '/robots.txt'); r = memoire[base] = urllib.robotparser.RobotFileParser(); r.parse(t.decode('utf-8', 'replace').splitlines() if c == '200' and b'<' not in t[:200] else [])
    return memoire[base].can_fetch(QUI, u)
def document(b):
    with tempfile.NamedTemporaryFile(suffix='.pdf') as f:
        f.write(b); f.flush(); t = subprocess.run(['pdftotext', '-layout', f.name, '-'], capture_output=True, text=True, errors='replace').stdout; i = subprocess.run(['pdfinfo', '-isodates', f.name], capture_output=True, text=True, errors='replace').stdout
    return t, max(re.findall(r'(?:CreationDate|ModDate): +(\d{4}-\d\d-\d\d)', i), default='')
def date_page(u, h, jour):
    """La date de mise à jour que le site donne lui-même : dans la page, puis chez WordPress, puis dans le plan du site."""
    m = re.findall(r'(?i)(?:article:modified_time|og:updated_time)"[^>]*content="(\d{4}-\d\d-\d\d)', h) + re.findall(r'"dateModified" ?: ?"(\d{4}-\d\d-\d\d)', h)
    if m: return max(m)
    q = urllib.parse.urlparse(u); base = q.scheme + '://' + q.netloc; nom = q.path.rstrip('/').rsplit('/', 1)[-1]
    if 'wp-content' in h and nom:
        t, c = ouvrir(base + '/wp-json/wp/v2/pages?_fields=modified,link&slug=' + urllib.parse.quote(urllib.parse.unquote(nom)))
        if c == '200' and (m := re.findall(r'"modified":"(\d{4}-\d\d-\d\d)', t.decode('utf-8', 'replace'))): return max(m)
    t, c = ouvrir(base + '/sitemap.xml'); m = re.search(r'<loc>\s*[^<]*' + re.escape(q.path.rstrip('/') or '/') + r'/?\s*</loc>\s*<lastmod>(\d{4}-\d\d-\d\d)', t.decode('utf-8', 'replace')) if c == '200' else None
    veille = (datetime.date.fromisoformat(jour) - datetime.timedelta(days=2)).isoformat(); return m[1] if m and m[1] < veille else ''  # un plan du site refait chaque nuit ne dit rien
def montants(t):
    """Tous les nombres d'un texte : « 1 200,00 € » donne 1200."""
    t = re.sub(r'(\d)[,.]\d\d(?!\d)', r'\1', t); return {re.sub(r'\D', '', x) for x in re.findall(r'\d{1,3}(?:[\s.\u00a0\u202f]\d{3})+(?!\d)', t)} | set(re.findall(r'\d+', t))
def visiter(u):
    """Le texte d'une page, sa date et son état : « lue », ou la raison pour laquelle elle ne l'est pas."""
    try: b, c = ouvrir(u) if autorise(u) else (b'', 'refus')
    except Exception as e: b, c = b'', type(e).__name__
    pdf = b[:5].lstrip()[:4] == b'%PDF'; t, du = document(b) if pdf else (html.unescape(re.sub(r'(?is)<(script|style|noscript)\b.*?</\1>|<[^>]+>', ' ', b.decode('utf-8', 'replace'))), '')
    return t, du, pdf, b.decode('utf-8', 'replace') if not pdf else '', c if c != '200' else 'lue' if len(t.split()) >= 20 else 'sans texte'
def lire(adresses, attendus, avant, jour):
    """attendus : {salle: les prix relevés}. Rend la fiche de la première page et, s'il y a lieu, ce qu'il faut signaler."""
    f = {k: v for k, v in avant.items() if k in ('du', 'quoi', 'vu')}; V = [(u, *visiter(u.lstrip('!'))) for u in adresses.split()]; _, t, du, pdf, h, etat = V[0]
    rates = [v[5] for v in V if v[5] != 'lue' and not (v[0][0] == '!' and v[5] == 'sans texte')]
    if rates:  # absente, refusée, ou image sans texte
        c = rates[0]; perdue = bool(f.get('vu')) and (datetime.date.fromisoformat(jour) - datetime.date.fromisoformat(f['vu'])).days > 183
        return {**f, **({'perdue': 1} if perdue else {})}, f'ne répond plus depuis le {f.get("vu", "début")} ({c})' if perdue or c in ('404', '410') else '', c
    N = set().union(*(montants(v[1]) for v in V)); relire = [] if '!' in adresses else [s for s, P in attendus.items() if P - N]; du = du if pdf else date_page(V[0][0], h, jour)
    if '2000' < du <= jour: f['du'] = max(du, f.get('du', ''))
    f.update(quoi='document' if pdf else 'page', vu=jour); quoi = 'montant introuvable : ' + ' ; '.join(f'{s} ({", ".join(sorted(attendus[s] - N, key=int))} €)' for s in relire) if relire else ''
    return {**f, **({'relire': relire} if relire else {})}, quoi, 'lue'
def principal(jour, rapport=None):
    A, noms = collections.defaultdict(dict), {}; P = lire_json(LOIRET / 'pages.json'); communes = {l[0]: l[1] for l in lire_france()[1]}
    for l in (LOIRET / 'tarifs-releves.txt').read_text(encoding='utf-8').splitlines():
        if l.strip() and l[0] != '#':
            x = l.split('|'); prix = {re.sub(r'\D', '', y) for v in x[5:11] for y in re.findall(r'\d{1,3}(?: \d{3})+|\d+', v.split('=')[-1])}
            if any(x[5:11]): A[x[1]][x[2]] = prix; noms[x[1]] = communes.get(x[0], x[0])
    with concurrent.futures.ThreadPoolExecutor(6) as X: F = dict(zip(A, X.map(lambda u: lire(u, A[u], P.get(u.split()[0], {}), jour), A)))
    n = collections.Counter(v[2] for v in F.values()); print(len(F), 'pages :', dict(n)); lues = n['lue']
    if lues < len(F) / 3: arret('moins d’une page sur trois a répondu : c’est sans doute le réseau du robot, rien n’est changé')
    ecrire_json(LOIRET / 'pages.json', {u.split()[0]: v[0] for u, v in sorted(F.items()) if v[0]}, indent=1); S = [f'- **{noms[u]}** : {v[1]}. [Page de la mairie]({u.split()[0]})' for u, v in sorted(F.items(), key=lambda x: noms[x[0]]) if v[1]]
    for u, v in F.items():
        if v[2] != 'lue': print(' ', noms[u], v[2], u)
    print('\n'.join(S) or 'aucun prix à relire')
    if rapport: pathlib.Path(rapport).write_text('\n'.join(S) + ('\n' if S else ''), encoding='utf-8')
if __name__ == '__main__': principal(sys.argv[1], *sys.argv[2:3])
