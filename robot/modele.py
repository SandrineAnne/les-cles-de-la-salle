#!/usr/bin/env python3
"""Fabrique le modèle Grist à jour, dist/Les-cles-de-la-salle-modele.grist : un document Grist est un fichier SQLite.
Le socle, grist/socle.grist, porte les tables, les pages et les droits, sans aucune ligne ni aucun code. Ce programme y met les deux widgets, les lignes et le fichier national.
Les colonnes calculées (« À vérifier auprès de la mairie », comptes…) sont refaites par Grist à l'ouverture.

  python3 robot/modele.py <AAAA-MM-JJ>          après robot/loiret.py et assembler.py ; demande Node
  python3 robot/modele.py socle modele.grist    refaire le socle depuis un modèle fabriqué dans un vrai Grist (grist/fabriquer_modele.py)"""
import datetime, hashlib, shutil, sqlite3, subprocess, sys
from commun import *
SOCLE, SORTIE = R / 'grist/socle.grist', R / 'dist/Les-cles-de-la-salle-modele.grist'
WIDGETS = {'widget-grist.html': '<!-- Les clés de la salle ', 'widget-departement.html': '<!-- Le département, page de l’outil '}
def tables(c): return [t for (t,) in c.execute("select name from sqlite_master where type='table'") if not t.startswith(('_grist', 'sqlite'))]
def widgets(c):
    """Les deux cadres qui portent du code : {fichier de dist/ : (numéro, réglages)}."""
    r = {}
    for i, o in c.execute("select id, options from _grist_Views_section where options like '%\"html\"%'").fetchall():
        o = json.loads(o); r.update({f: (i, o) for f, m in WIDGETS.items() if m in o['html'] or o['html'] == f})
    if set(r) != set(WIDGETS): arret('widgets introuvables dans le document : ' + str(list(r)))
    return r
def finir(b): b.commit(); b.execute('VACUUM'); b.commit(); b.close()
def socle(source):
    shutil.copy(source, SOCLE); b = sqlite3.connect(SOCLE); c = b.cursor()
    for f, (i, o) in widgets(c).items(): c.execute('update _grist_Views_section set options = ? where id = ?', (json.dumps({**o, 'html': f}, ensure_ascii=False), i))
    for t in tables(c): c.execute(f'delete from "{t}"')
    for t in ('_grist_Attachments', '_gristsys_Files'): c.execute(f'delete from {t}')
    c.execute('delete from _gristsys_ActionHistory'); c.execute('update _gristsys_ActionHistoryBranch set actionRef = null')  # aucune trace de la fabrication
    finir(b); print('socle', SOCLE.stat().st_size // 1024, 'Ko')
def valeur(v):
    if isinstance(v, bool): return int(v)
    if isinstance(v, list): return json.dumps(v[1:], ensure_ascii=False, separators=(',', ':'))  # une liste Grist commence par « L »
    return v
def modele(jour):
    T = json.loads(subprocess.run(['node', str(R / 'robot/modele.js'), jour], capture_output=True, text=True, check=True).stdout); SORTIE.parent.mkdir(exist_ok=True); shutil.copy(SOCLE, SORTIE); b = sqlite3.connect(SORTIE); c = b.cursor()
    for f, (i, o) in widgets(c).items(): c.execute('update _grist_Views_section set options = ? where id = ?', (json.dumps({**o, 'html': (R / 'dist' / f).read_text(encoding='utf-8')}, ensure_ascii=False), i))
    inconnues = set(T) - set(tables(c))
    if inconnues: arret(f'tables absentes du socle : {inconnues}. Refaire le socle (grist/ESSAIS.md)')
    for t, cols in T.items():
        n = len(next(iter(cols.values()), [])); noms = {x[1] for x in c.execute(f'pragma table_info("{t}")')}
        if set(cols) - noms: arret(f'colonnes absentes du socle, table {t} : {set(cols) - noms}. Refaire le socle (grist/ESSAIS.md)')
        c.executemany(f'insert into "{t}" (id, manualSort, {", ".join(chr(34) + k + chr(34) for k in cols)}) values ({", ".join("?" * (len(cols) + 2))})', ([i + 1, i + 1, *(valeur(v[i]) for v in cols.values())] for i in range(n)))
    f = (R / 'donnees/communes.bin').read_bytes(); ident = hashlib.sha1(f).hexdigest() + '.bin'; ms = int(datetime.datetime.fromisoformat(jour + 'T06:00:00+00:00').timestamp() * 1000)
    c.execute('insert into _gristsys_Files (id, ident, data) values (1, ?, ?)', (ident, f)); c.execute('insert into _grist_Attachments (id, fileIdent, fileName, fileType, fileSize, fileExt, timeUploaded) values (1, ?, ?, ?, ?, ?, ?)', (ident, 'donnees-publiques.bin', '', len(f), '.bin', ms))
    finir(b); print('modèle', SORTIE.stat().st_size // 1024, 'Ko,', sum(len(next(iter(x.values()), [])) for x in T.values()), 'lignes dans', len(T), 'tables')
if __name__ == '__main__':
    if len(sys.argv) == 3 and sys.argv[1] == 'socle': socle(sys.argv[2])
    elif len(sys.argv) == 2: modele(sys.argv[1])
    else: raise SystemExit(__doc__)
