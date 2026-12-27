#!/usr/bin/env python3
"""Fabrique le modèle à livrer dans un vrai Grist lancé sur ce poste (voir ESSAIS.md) : base neuve, préparée, remplie avec la commune
inventée, le fichier national joint et le Loiret chargé, puis téléchargée sans historique et nettoyée. Sortie : dist/Les-cles-de-la-salle-modele.grist.
À refaire seulement quand les tables, les pages ou les droits changent, puis « python3 robot/modele.py socle » ; entre-temps, robot/modele.py suffit."""
import base64, json, pathlib, sqlite3, sys, urllib.request
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1] / 'tests'))
from commun import *
R = pathlib.Path(__file__).resolve().parents[1]; O = PROPRIETAIRE
def appliquer(d, a):
    r = api(O, 'POST', f'/docs/{d}/apply', a)
    if isinstance(r, dict) and r.get('ERR'): raise SystemExit(r)
    return r['retValues']
def neuve(nom='Les clés de la salle', html=None):
    """Un document avec le seul widget, comme après un collage dans « Créer le sien »."""
    d = api(O, 'POST', '/workspaces/2/docs', {'name': nom}); t = appliquer(d, [['AddRawTable', 'Dossiers'], ['AddColumn', 'Dossiers', 'Numero', {'type': 'Text', 'label': 'Dossier', 'isFormula': False}]] + [['RemoveColumn', 'Dossiers', c] for c in 'ABC'])[0]['id']
    v = appliquer(d, [['CreateViewSection', t, 0, 'creator', None, None]])[0]; o = json.dumps({'html': html or (R / 'dist/widget-grist.html').read_text(encoding='utf-8'), 'customView': json.dumps({'access': 'full'})})
    appliquer(d, [['UpdateRecord', '_grist_Views', v['viewRef'], {'name': 'Les clés de la salle'}], ['UpdateRecord', '_grist_Views_section', v['sectionRef'], {'options': o}]]); appliquer(d, [['RemoveTable', 'Table1']]); return d
def etat(s, v, ms=40000):
    for _ in range(ms // 200):
        try:
            if s.cadre(2000).evaluate('()=>BaseGrist.etat') == v: return True
        except Exception: pass
        s.g.wait_for_timeout(200)
    raise SystemExit('état attendu : ' + v)
def cadre_dep(s, ms=30000):
    for _ in range(ms // 200):
        for f in s.g.frames[1:]:
            try:
                if f.evaluate('()=>!!(window.Departement&&!/Ouverture/.test(document.querySelector("h1")?.textContent||"Ouverture"))'): return f
            except Exception: pass
        s.g.wait_for_timeout(200)
    raise SystemExit('page du département absente ' + ' | '.join(s.L[-4:]))
def ouvrir_page(s, nom): s.g.locator('.test-treeview-label', has_text=nom).first.click(); s.g.wait_for_timeout(1200)
def deposer(s, fichier=R / 'donnees/communes.bin'):
    s.f.evaluate("async b=>{const x=atob(b),u=new Uint8Array(x.length);for(let i=0;i<x.length;i++)u[i]=x.charCodeAt(i);await BaseGrist.deposer(new File([u],'donnees-publiques.bin'))}", base64.b64encode(fichier.read_bytes()).decode())
def telecharger(d, sortie):
    r = urllib.request.Request(A + f'/api/docs/{d}/download?nohistory=true', headers={'x-qui': O}); x = urllib.request.build_opener(urllib.request.ProxyHandler({})).open(r).read(); pathlib.Path(sortie).write_bytes(x)
    # Grist retire du fichier « sans historique » la règle qui laisse chacun dupliquer le modèle. Elle est remise ici ; choisir une vraie commune la supprime.
    b = sqlite3.connect(sortie); c = b.cursor()
    if not c.execute("select 1 from _grist_ACLResources where tableId='*SPECIAL' and colIds='FullCopies'").fetchone():
        i = c.execute('select max(id)+1 from _grist_ACLResources').fetchone()[0]; j = c.execute('select max(id)+1 from _grist_ACLRules').fetchone()[0]
        P = [x[0] for x in c.execute('select rulePos from _grist_ACLRules where rulePos < 1e300 order by rulePos')]; libre = next(k for k in range(1, len(P) + 2) if k not in P)
        c.execute("insert into _grist_ACLResources (id, tableId, colIds) values (?, '*SPECIAL', 'FullCopies')", (i,))
        c.execute('insert into _grist_ACLRules (id, resource, aclFormula, aclFormulaParsed, permissionsText, rulePos, memo) values (?, ?, ?, ?, ?, ?, ?)', (j, i, 'user.Access != EDITOR and not user.Equipe.Profil', json.dumps(['And', ['NotEq', ['Attr', ['Name', 'user'], 'Access'], ['Name', 'EDITOR']], ['Not', ['Attr', ['Attr', ['Name', 'user'], 'Equipe'], 'Profil']]]), '+R', libre, ''))
    b.commit(); b.execute('VACUUM'); b.commit(); b.close(); return pathlib.Path(sortie).stat().st_size
if __name__ == '__main__':
    with sync_playwright() as p:
        b = p.chromium.launch(); d = neuve(); s = Poste(b, O, d); s.f.click('[data-a=b-preparer]'); etat(s, 'vide'); print('préparée'); s.f.click('[data-a=b-exemple]'); etat(s, 'pret'); s.g.wait_for_timeout(1500); deposer(s); print('fichier joint'); s.c.close()
        s = Poste(b, O, d); s.pret(); ouvrir_page(s, 'Le département'); f = cadre_dep(s); f.select_option('#dep', '45'); f.click('[data-a=remplir]'); f.wait_for_selector('.chiffres', timeout=60000); print('Loiret chargé :', f.locator('.chiffres').inner_text().replace('\n', ' ')); s.g.wait_for_timeout(1500); print(s.L[-3:]); s.c.close()
        print('modèle', telecharger(d, R / 'dist/Les-cles-de-la-salle-modele.grist') // 1024, 'Ko', d); doc(d)
