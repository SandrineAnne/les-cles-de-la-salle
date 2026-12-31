#!/usr/bin/env python3
"""Assemble l'outil : dist/Les-cles-de-la-salle.html (poste, un fichier), dist/index.html (page en ligne, sans la balise CSP que l'hébergeur pose déjà),
dist/widget-grist.html (le même outil pour Grist) et dist/widget-departement.html (la page du département, pour Grist)."""
import base64,pathlib,re,sys
R=pathlib.Path(__file__).parent; S=R/'src'; G=R/'grist'; V=(R/'VERSION').read_text().strip(); D=R/'dist'; D.mkdir(exist_ok=True)
b=lambda p:base64.b64encode(p.read_bytes()).decode()
police=lambda n,f,w:f"@font-face{{font-family:'{n}';font-weight:{w};font-display:swap;src:url(data:font/woff2;base64,{b(S/f)}) format('woff2')}}"
lire=lambda p:p.read_text(encoding='utf-8').rstrip('\n')
def js(f):
    t=f.read_text(encoding='utf-8')
    # « </script » ferme la balise ; « <!-- » en change la lecture : les deux cassent la page.
    if '</script' in t.lower() or '<!--' in t: sys.exit('REFUSÉ : '+f.name+' contient </script ou <!--')
    return f'<script data-module="{f.name}">\n{t}\n</script>'
src=lambda *n:[S/(x+'.js') for x in n]
def fabriquer(avant,donnees,scripts,style=''):
    page=(S/'index.html').read_text(encoding='utf-8').replace('{{VERSION}}',V)   # le lien « Vérifier si cette version est à jour »
    page=page.replace('<link rel="stylesheet" href="prise-en-main.css">','<style>\n'+(S/'prise-en-main.css').read_text(encoding='utf-8')+'\n</style>')
    page=page.replace('<!-- STYLE -->','<style>\n'+police('Figtree','figtree.woff2','300 900')+police('Gabarito','gabarito.woff2','400 900')+'\n'+(S/'style.css').read_text(encoding='utf-8')+style+'\n</style>')
    page=page.replace('<script src="prise-en-main.js"></script>',js(S/'prise-en-main.js'))
    return page.replace('<!-- SCRIPTS -->',avant+'<script type="application/json" id="donnees-ref">'+lire(R/'donnees/entete.json').replace('<','\\u003c')+'</script>\n'+donnees+'<script>const VERSION='+repr(V)+';</script>\n'+'\n'.join(js(n) for n in scripts))
DEBUT=src('complements-navigateurs','recherche-listes','fflate','word','tracabilite','textes','public','coeur','reference','importer','exemple','documents','situations','ecrans-plus','annuaire'); FIN=src('ui','aide')
# 1. La version sur ordinateur : un fichier, une personne, toutes les communes
page=fabriquer('','<script type="application/octet-stream" id="donnees-nat">'+b(R/'donnees/communes.bin')+'</script>\n',DEBUT+FIN)
csp='<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src data:; font-src data:; connect-src \'none\'; form-action \'none\'; base-uri \'none\'">'
(D/'Les-cles-de-la-salle.html').write_text(page.replace('<!-- CSP -->',csp),encoding='utf-8'); (D/'index.html').write_text(page.replace('<!-- CSP -->',''),encoding='utf-8')
print(V,'ordinateur',len(page.encode())//1024,'Ko')
# 2. La page « Le département », pour Grist. Le widget principal la porte en lui, sans répéter les modules et les polices qu'il contient déjà.
import json
MODULES=['complements-navigateurs.js','fflate.js','coeur.js','reference.js','schema.js','departement.js']
noms={k:v[0] for k,v in json.loads(lire(R/'donnees/entete.json'))['dep'].items()}
dep=(G/'departement.html').read_text(encoding='utf-8').replace('<!-- REPERE -->','<!-- Le département, page de l’outil « Les clés de la salle » '+V+'. Accès demandé : document complet. Elle n’appelle aucune adresse extérieure. -->')
dep=dep.replace('<!-- STYLE -->','<style>\n@@POLICES@@\n'+(G/'departement.css').read_text(encoding='utf-8')+'</style>').replace('<!-- SCRIPTS -->','<script src="grist-plugin-api.js"></script>\n<script type="application/json" id="noms">'+json.dumps(noms,ensure_ascii=False)+'</script>\n'+'\n'.join(f'<script data-module="{m}">\n@@{m}@@\n</script>' for m in MODULES))
POLICES=police('Figtree','figtree.woff2','300 900')+police('Gabarito','gabarito.woff2','400 900')
module=lambda m:(S/m if (S/m).exists() else G/m)
for m in MODULES: js(module(m))
complet=dep.replace('@@POLICES@@',POLICES)
for m in MODULES: complet=complet.replace('@@'+m+'@@',module(m).read_text(encoding='utf-8'))
(D/'widget-departement.html').write_text(complet,encoding='utf-8'); print(V,'département',len(complet.encode())//1024,'Ko')
seul=dep.replace('@@departement.js@@',(G/'departement.js').read_text(encoding='utf-8'))
porte='<script type="application/json" id="page-departement">'+json.dumps(seul,ensure_ascii=False).replace('<','\\u003c')+'</script>\n'
# 3. La version Grist : le même outil, avec les tables pour mémoire. Code lisible, aucune adresse extérieure.
g=fabriquer('<script src="grist-plugin-api.js"></script>\n',porte,DEBUT+[G/'schema.js',G/'liaison.js',G/'base.js',G/'ecrans-base.js']+FIN,(G/'base.css').read_text(encoding='utf-8'))
g=re.sub(r'<meta name="claude:search"[^>]*>\n','',g).replace('<!-- CSP -->\n','<!-- Les clés de la salle '+V+', widget pour Grist. Accès demandé : document complet. Il n’appelle aucune adresse extérieure. -->\n')
a="L’outil n’envoie rien : les dossiers restent dans ce navigateur, sur cet ordinateur."; assert a in g
g=g.replace(a,"Les dossiers sont dans ce document Grist. L’outil n’appelle aucune autre adresse.")
(D/'widget-grist.html').write_text(g,encoding='utf-8'); print(V,'Grist',len(g.encode())//1024,'Ko')
