"""La rubrique « Salles du Loiret » dans Grist : lue dans les tables, avec ses sources ; droits ; autre département."""
import sys,json
from commun import *
sys.path.insert(0,str(pathlib.Path(__file__).parent)); from importer_modele import importer
O='moi@exemple.fr'; n=0; pb=[]; NAV=sys.argv[1] if len(sys.argv)>1 else 'chromium'
def ok(t,c,x=''):
    global n; n+=1
    if not c: pb.append(t); print('PROBLÈME',t,str(x)[:400])
O=api.__defaults__ and O or O
def lu(d,t,q): r=api(q,'GET',f'/docs/{d}/tables/{t}/records'); return r['records']
def ouvrir(s): s.f.click('#nav [data-v=annuaire]'); s.f.wait_for_selector('#an-res',timeout=30000); s.g.wait_for_timeout(300)
def R(s): return s.f.evaluate("()=>AnnuaireEssai().resultats().map(x=>[x.c.nom,x.d,x.S.length])")
with sync_playwright() as p:
    import importer_modele as im; O=getattr(im,'O',O)
    b=getattr(p,NAV).launch(**({'executable_path':'/usr/bin/google-chrome'} if NAV=='chromium' else {})); d=importer(); s=Poste(b,O,d); s.pret(); A=lambda x:s.f.evaluate(x)
    joints=[]; s.g.on('request',lambda r:joints.append(r.url) if '/attachments/' in r.url else None)
    ok('la rubrique est dans l’outil',s.f.inner_text('#nav [data-v=annuaire]')=='Salles du Loiret'); ouvrir(s); r=R(s); ok('toutes les salles hors sport',(sum(x[2] for x in r),len(r))==(LOIRET['autres'],LOIRET['communesAvec']),(sum(x[2] for x in r),len(r))); ok('lues dans les tables, sans télécharger le fichier',not joints,joints)
    ok('chaque salle a sa source et un lien',A("()=>[...document.querySelectorAll('.an-s')].every(x=>/Source : ./.test(x.innerText)&&x.querySelector('a[target=_blank]'))")); s.photo('annuaire-'+NAV)
    ok('chaque prix est « à vérifier »',A("()=>[...document.querySelectorAll('.an-s')].every(x=>!/€/.test(x.children[1].innerText)||/À vérifier auprès de la mairie/.test(x.innerText))")); w=[q['fields'] for q in lu(d,'Tarifs_publies',O)]; ok('la table le dit aussi',all(q['A_verifier']=='À vérifier auprès de la mairie' for q in w if q['Habitant_week_end'] is not None),[q for q in w if q['A_verifier']!='À vérifier auprès de la mairie'][:1])
    # une ligne corrigée dans la table se lit corrigée
    x=next(q for q in lu(d,'Salles_du_departement',O) if q['fields']['Nom']=='Salle du Patio'); ok('la table porte la page de la mairie',x['fields']['Page_mairie'].startswith('http')); api(O,'PATCH',f'/docs/{d}/tables/Salles_du_departement/records',{'records':[{'id':x['id'],'fields':{'Personnes':190}}]}); s.f.click('#nav [data-v=salles]'); ouvrir(s); s.f.fill('#an-texte','patio'); s.g.wait_for_timeout(400); ok('correction de la mairie reprise','190 personnes annoncées' in s.f.inner_text('#an-res'),s.f.inner_text('#an-res')[:300])
    for t in ('Communes_du_departement','Defibrillateurs_du_departement','Services_du_departement'): ok(t+' : une source par ligne',all(q['fields']['Source'] for q in lu(d,t,O)))
    # salle prise : trouver ailleurs, puis revenir à la demande
    s.f.click('#nav [data-v=planning]'); e=s.E(); q=next(z for z in e['dossiers'] if z['statut']=='confirme' and not z.get('regulier') and z['debut'][:10]>='2027-01-05'); s.f.click('[data-a=nouveau] >> nth=0'); s.f.select_option('#d-salle',q['salle']) if s.f.locator('#d-salle').count() else None; s.f.fill('#d-eff','150'); s.f.press('#d-eff','Tab'); s.f.fill('#d-j1',q['debut'][:10]); s.f.press('#d-j1','Tab'); s.f.fill('#d-j2',q['fin'][:10]); s.f.press('#d-j2','Tab'); s.g.wait_for_timeout(400)
    ok('la salle est prise',s.f.locator('.verdict.non').count()==1,s.f.locator('.verdict').inner_text()); s.f.click('.verdict [data-a=voisines]'); s.f.wait_for_selector('#an-res',timeout=20000); ok('le nombre de personnes suit',s.f.input_value('#an-n-p')=='150'); ok('la demande est rappelée','150 personnes' in s.f.inner_text('#contenu')); s.f.click('[data-a=an-retour]'); s.g.wait_for_timeout(300); ok('retour à la demande',s.f.locator('#reponse').count()==1)
    # un passant regarde
    api(O,'PATCH',f'/docs/{d}/access',{'delta':{'users':{'everyone@getgrist.com':'viewers'}}}); q=Poste(b,'passant@exemple.fr',d,390,800); q.pret(); ouvrir(q); ok('un passant lit la liste sur téléphone',len(R(q))==LOIRET['communesAvec']); ok('sans bouton de changement',q.f.locator('[data-a=an-commune]').count()==0); ok('rien ne déborde',q.f.evaluate("()=>document.documentElement.scrollWidth-innerWidth")<=1); q.c.close()
    # partir d'une salle de la liste pour gérer sa commune
    ouvrir(s); s.f.fill('#an-n-p',''); s.f.fill('#an-texte','vennecy'); s.g.wait_for_timeout(400); s.f.click('[data-a=an-commune]'); s.f.wait_for_selector('[data-a=demarrer]',timeout=60000); ok('la commune choisie s’ouvre avec ses sources','Vennecy' in s.f.inner_text('#fenetre') and 'Source' in s.f.inner_text('#fenetre')); s.f.check('#reprendre-t'); s.f.click('[data-a=demarrer]'); s.g.wait_for_timeout(9000); s.cadre(); s.pret()
    E=s.E(); y=E['salles'][0]; ok('Vennecy : prix, source et page',any(v.get('we') in (550,250) for v in y['tarifs'].values()) and y['source'] and y['page'].startswith('http'),y); w=lu(d,'Salles',O)[0]['fields']; ok('écrits dans la table',w['Source'] and w['Page_mairie'].startswith('http'),w); ouvrir(s); r=R(s); ok('la liste part de la commune',r[0][0]=='Vennecy' and all(a[1]<=c[1] for a,c in zip(r,r[1:]))); ok('ses salles sont reconnues','Déjà dans l’outil' in s.f.locator('.an-c >> nth=0').inner_text())
    # la commune saisit ses prix : ils passent devant ceux du site, et sont dans la base
    ok('repris du site : à vérifier','Repris du site de la mairie, à vérifier' in s.f.locator('.an-c >> nth=0').inner_text() and w['Prix_a_verifier']); s.f.click('.an-c >> nth=0 >> text=Modifier les prix'); s.f.wait_for_selector('#s-averif'); c=s.f.locator('input[data-c=tarif][data-f=we]').first; c.fill('575'); c.press('Tab'); s.g.wait_for_timeout(700); s.f.click('[data-a=prix-ok]'); s.g.wait_for_timeout(900); s.pret(); ok('prix écrit dans la table Tarifs',any(x['fields']['Week_end']==575 for x in lu(d,'Tarifs',O))); ok('vérification notée dans la base',sum(bool(x['fields']['Prix_a_verifier']) for x in lu(d,'Salles',O))==sum(bool(x['prixAVerifier']) for x in s.E()['salles'])); ouvrir(s); t=s.f.locator('.an-c >> nth=0').inner_text(); ok('la rubrique montre les prix de la commune','575' in t and 'Prix saisis par la commune' in t,t[:400])
    api(O,'POST',f'/docs/{d}/tables/Equipe/records',{'records':[{'fields':{'Courriel':m,'Nom':m,'Profil':k}} for m,k in (('secretaire@exemple.fr','Secrétariat'),('agent@exemple.fr','Agent technique'),('elu@exemple.fr','Élu'))]}); api(O,'PATCH',f'/docs/{d}/access',{'delta':{'users':{'secretaire@exemple.fr':'editors','agent@exemple.fr':'editors','elu@exemple.fr':'viewers','everyone@getgrist.com':None}}})
    for m,voit in (('secretaire@exemple.fr',True),('elu@exemple.fr',True),('agent@exemple.fr',False)):
        q=Poste(b,m,d); q.pret(); ok(m+(' a' if voit else ' n’a pas')+' la rubrique',(q.f.locator('#nav [data-v=annuaire]').count()>0)==voit)
        if voit: ouvrir(q); ok(m+' lit la liste',len(R(q))==LOIRET['communesAvec'])
        q.c.close()
    ok('aucune erreur',not [x for x in s.L if 'favicon' not in x and 'ResizeObserver' not in x],s.L[:3]); s.c.close()
    if NAV=='chromium':
        # une commune d'un autre département : le fichier joint prend le relais
        d=importer(); s=Poste(b,O,d); s.pret(); s.f.click('.lieu [data-a=commencer]'); s.f.click('[data-a=b-commune]'); s.f.wait_for_selector('#cherche-c',timeout=60000); s.f.fill('#cherche-c','36000'); s.f.wait_for_selector('#res-c button'); s.f.click('#res-c button >> nth=0'); s.f.click('[data-a=demarrer]'); s.g.wait_for_timeout(9000); s.cadre(); s.pret(); ok('Châteauroux : le titre suit',s.f.inner_text('#nav [data-v=annuaire]')=='Salles de l’Indre'); ouvrir(s); ok('241 communes de l’Indre',s.f.evaluate("()=>AnnuaireEssai().D.L.length")==241)
        # le fichier du mois : l'ancien est remplacé, chaque source prend sa date, rien de la commune ne change
        import zlib; t=zlib.decompress((RACINE/'donnees/communes.bin').read_bytes(),-15).decode(); i=t.index('\n\n'); K=json.loads(t[:i]); vieux=K['lu']; K['lu']='2099-01-15'
        for x in K['sources']: x[3]='2099-01-15'
        o=zlib.compressobj(6,zlib.DEFLATED,-15); f=ESSAI/'donnees-publiques.bin'; f.write_bytes(o.compress((json.dumps(K,ensure_ascii=False)+t[i:]).encode())+o.flush()); avant=s.E(); s.f.click('[data-a=fichier]'); s.f.wait_for_selector('#nat-maj',state='attached'); s.photo('fichier-du-mois'); s.f.set_input_files('#nat-maj',str(f)); s.g.wait_for_timeout(6000)
        ok('le fichier du mois est annoncé','15 janvier 2099' in s.dit() or '15/01/2099' in s.dit(),s.dit()); L=[x['fields'] for x in lu(d,'Sources_publiques',O)]; ok('une seule ligne porte le fichier, le nouveau',[x['Fichier'] for x in L if x['Fichier']]==[['L',2]],[x['Fichier'] for x in L]); ok('chaque source est datée',all(x['Donnees_du']==4072118400 for x in L),[x['Donnees_du'] for x in L]); ok('la commune ne bouge pas',s.E()['salles']==avant['salles'] and s.E()['commune']==avant['commune'])
        s.f.set_input_files('#nat-maj',str(ESSAI/'doc.txt')); s.g.wait_for_timeout(1500); ok('un autre fichier est refusé','Ce n’est pas le fichier' in s.dit(),s.dit()); s.c.close()
    b.close()
print(NAV,':',n,'contrôles,',len(pb),'problème(s)'); sys.exit(bool(pb))
