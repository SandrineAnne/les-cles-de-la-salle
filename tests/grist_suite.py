"""Suite des essais dans un vrai Grist : reprise d'une copie, documents, coupure du réseau, base chargée."""
import sys,subprocess,time; sys.path.insert(0,__file__.rsplit('/',1)[0])
from commun import *
O=PROPRIETAIRE; n=0; pb=[]
def ok(q,c,plus=''):
    global n; n+=1
    if not c: pb.append(q); print('PROBLÈME',q,str(plus)[:600])
def lu(d,t,q=O): return api(q,'GET',f'/docs/{d}/tables/{t}/records')
# Une copie comme en ferait la version sur ordinateur, ancienne forme (0.2) comprise, avec 700 dossiers
subprocess.run(['node','-e',"""const X=require('RACINE/src/exemple.js'),C=require('RACINE/src/coeur.js');const e=X.creer('2026-12-27');e.exemple=false;e.commune.nom='Reprise-sur-Loire';e.copie='2026-12-27';const m=e.dossiers.filter(d=>d.statut==='clos');for(let k=0;k<640;k++){const d=JSON.parse(JSON.stringify(m[k%m.length]));d.id='20'+(10+k%12)+'-'+String(500+k);d.debut=(2010+k%12)+d.debut.slice(4);d.fin=(2010+k%12)+d.fin.slice(4);if(d.fin<=d.debut)d.fin=C.plus(d.debut,1)+d.fin.slice(10);e.dossiers.push(d)}
for(const s of e.salles)for(const o of s.inventaire)delete o.id;for(const d of e.dossiers)delete d.convenu;e.dossiers.find(d=>d.statut==='confirme'&&!d.regulier).edl={entree:{le:'2026-12-20',points:{0:{etat:'ok'},6:{etat:'manque',note:'3 chaises'}}}};require('fs').writeFileSync('ESSAI/copie.json',JSON.stringify(e))""".replace('RACINE',str(RACINE)).replace('ESSAI',str(ESSAI))],check=True)
with sync_playwright() as p:
    b=p.chromium.launch(); d=doc(); s=Poste(b,O,d); s.pret(); N=len(s.E()['dossiers'])
    # Documents et exports, dans le cadre protégé de Grist
    i=s.f.evaluate('()=>ClesEssai.etat().dossiers.find(d=>d.statut==="confirme"&&!d.regulier).id'); s.f.click('.faire button >> nth=0'); s.f.click('.docs button >> nth=0')
    with s.g.expect_download() as t: s.f.click('[data-a=doc-word]')
    x=open(t.value.path(),'rb').read(); ok('convention en Word',t.value.suggested_filename.endswith('.docx') and x[:2]==b'PK' and len(x)>4000,t.value.suggested_filename)
    s.f.click('[data-a=doc-copie]'); s.g.wait_for_timeout(200); ok('copier le texte',s.dit()=='Texte copié.',s.dit()); s.f.click('#fenetre .fermer')
    s.f.click('#nav [data-v=bilan]')
    with s.g.expect_download() as t: s.f.click('[data-a=csv][data-v=tout]')
    ok('export tableur',t.value.suggested_filename=='dossiers-des-salles.csv')
    s.f.click('#nav [data-v=aide]'); s.f.click('.sit button >> nth=0'); s.f.click('#fenetre a[target=_blank] >> nth=0'); s.g.wait_for_timeout(200); ok('lien vers une source : adresse copiée','Adresse copiée' in s.dit(),s.dit()); s.f.click('#fenetre .fermer')
    # Coupure du réseau
    s.f.click('#nav button >> nth=1'); s.f.click('.liste button >> nth=0'); D=s.f.evaluate('()=>ClesEssai.ecran().dossier'); s.c.set_offline(True); s.f.fill('#d-tel','07 07 07 07 07'); s.f.press('#d-tel','Tab'); s.g.wait_for_timeout(5000); print('pendant la coupure :',s.B()['envoi'],'|',s.f.inner_text('#outils .sec')); ok('coupure : la saisie reste à l’écran',s.f.input_value('#d-tel')=='07 07 07 07 07'); ok('coupure : dit que ce n’est pas enregistré','Enregistré dans la base' not in s.f.inner_text('#outils')); s.photo('j1'); s.c.set_offline(False)
    for _ in range(60):
        s.g.wait_for_timeout(500)
        try:
            if any(q['fields']['Numero']==D and q['fields']['Telephone']=='07 07 07 07 07' for q in lu(d,'Dossiers')['records']): break
        except Exception: pass
    ok('retour du réseau : écrit tout seul',any(q['fields']['Numero']==D and q['fields']['Telephone']=='07 07 07 07 07' for q in lu(d,'Dossiers')['records']),s.B())
    # Reprendre une copie de l'ordinateur
    s.cadre(); s.pret(30000); s.f.click('#nav button >> nth=0'); s.f.click('.lieu [data-a=commencer]'); t=time.time(); s.f.set_input_files('#ouvrir-f',str(ESSAI/'copie.json'))
    for _ in range(120):
        s.g.wait_for_timeout(500)
        try:
            if s.cadre(3000).evaluate('()=>BaseGrist.etat==="pret"&&BaseGrist.envoi==="ok"&&ClesEssai.etat().commune.nom')=='Reprise-sur-Loire' : break
        except Exception: pass
    E=s.E(); s.photo('j2'); print('copie reprise en',round(time.time()-t,1),'s,',len(E['dossiers']),'dossiers'); ok('tous les dossiers sont repris',len(E['dossiers'])==N+640 and E['commune']['nom']=='Reprise-sur-Loire',(len(E['dossiers']),N)); x=[q for q in E['dossiers'] if q.get('edl')]; ok('état des lieux ancien format',len(x)==1 and any(v.get('nom')=='Chaises' and v.get('note')=='3 chaises' for v in x[0]['edl']['entree']['points'].values()),x[:1]); r=api(None,'GET',f'/docs/{d}/tables/Dossiers/records'); ok('fermée au même instant',bool(r.get('ERR')) or not r.get('records'),r)
    s.f.click('#nav button >> nth=1'); s.f.click('.liste button >> nth=0'); s.f.fill('#q-notes','rapide ?'); t=time.time(); s.f.press('#q-notes','Tab'); s.f.wait_for_function('()=>BaseGrist.envoi==="ok"'); u=time.time()-t; print('un changement, 700 dossiers :',round(u*1000),'ms'); ok('rapide avec 700 dossiers',u<3)
    ok('aucune erreur de page',not [l for l in s.L if l.startswith('PAGE')],s.L[-3:])
print(n,'contrôles,',len(pb),'problème(s)'); sys.exit(bool(pb))
