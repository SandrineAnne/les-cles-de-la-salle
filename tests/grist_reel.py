"""Essais dans un vrai Grist (grist-core lancé sur ce poste, voir grist/ESSAIS.md) : plusieurs personnes, plusieurs profils."""
import sys; sys.path.insert(0,__file__.rsplit('/',1)[0])
from commun import *
O=PROPRIETAIRE; n=0; pb=[]
def ok(q,c,plus=''):
    global n; n+=1
    if not c: pb.append(q); print('PROBLÈME',q,str(plus)[:600])
def cherche(s,f): return s.f.evaluate('(f)=>{const q=new Function("d","E","return "+f);const E=ClesEssai.etat();return E.dossiers.filter(d=>q(d,E)).map(d=>d.id)}',f)
def D(s,i): return next((d for d in s.E()['dossiers'] if d['id']==i),None)
def ouvrir(s,i): s.f.evaluate('(i)=>{const b=document.createElement("button");b.dataset.a="dossier";b.dataset.id=i;b.id="saut";document.body.append(b);b.click();b.remove()}',i); s.f.wait_for_selector('h1')
def saisir(s,sel,v): s.f.fill(sel,v); s.f.press(sel,'Tab'); s.g.wait_for_timeout(60); s.pret()
def lu(d,t,q=O): return api(q,'GET',f'/docs/{d}/tables/{t}/records')
with sync_playwright() as p:
    b=p.chromium.launch(); d=doc(); s=Poste(b,O,d); s.pret()
    # Partage du document : ce que ferait le propriétaire avec le bouton de Grist
    r=api(O,'PATCH',f'/docs/{d}/access',{'delta':{'users':{'secretaire@exemple.fr':'editors','agent@exemple.fr':'editors','elu@exemple.fr':'viewers','inconnu@exemple.fr':'editors','everyone@getgrist.com':'viewers'}}}); ok('partage',not (r or {}).get('ERR'),r)
    # L'équipe, depuis l'outil
    s.f.click('[data-a=fichier]')
    for nom,m,q in [('Mme Secrétaire','Secretaire@Exemple.fr','Secrétariat'),('M. Agent','agent@exemple.fr','Agent technique'),('Mme Élue','elu@exemple.fr','Élu')]:
        s.f.fill('#q-nom',nom); s.f.fill('#q-mel2',m); s.f.select_option('#q-pro',q); s.f.click('[data-a=b-ajouter]'); s.f.wait_for_selector(f'#fenetre li:has-text("{nom}")')
    eq=lu(d,'Equipe')['records']; ok('équipe écrite, courriel en minuscules',[x['fields']['Courriel'] for x in eq]==['secretaire@exemple.fr','agent@exemple.fr','elu@exemple.fr'],eq); s.photo('g4'); s.f.click('#fenetre .fermer')
    # Deuxième poste
    q=Poste(b,'secretaire@exemple.fr',d); q.pret(); ok('secrétariat reconnu',q.B()['profil']=='Secrétariat' and not q.B()['prop'],q.B())
    i=cherche(s,'d.statut==="confirme"&&!d.regulier&&d.salle===E.salles[0].id')[0]
    # Deux cases du même dossier, au même moment
    ouvrir(s,i); ouvrir(q,i); s.f.fill('#d-tel','06 11 11 11 11'); q.f.fill('#q-contact','M. Deux'); s.f.press('#d-tel','Tab'); q.f.press('#q-contact','Tab'); s.g.wait_for_timeout(1500); s.pret(); q.pret()
    f=next(x['fields'] for x in lu(d,'Dossiers')['records'] if x['fields']['Numero']==i); ok('deux cases en même temps',f['Telephone']=='06 11 11 11 11' and f['Representant']=='M. Deux',f)
    s.g.wait_for_timeout(1500); ok('chaque poste voit l’autre',D(s,i)['contact']=='M. Deux' and D(q,i)['tel']=='06 11 11 11 11',(D(s,i),D(q,i)))
    # La même case : on coupe le rafraîchissement du deuxième poste pour créer la collision
    q.f.fill('#q-contact','Mme Trois'); s.f.fill('#q-contact','Mme Un'); s.f.press('#q-contact','Tab'); s.g.wait_for_timeout(900); s.pret(); q.f.press('#q-contact','Tab'); q.f.wait_for_selector('#fenetre[open]'); t=q.f.inner_text('#fenetre'); ok('même case : rien d’écrasé, c’est dit','Mme Un' in t and 'Mme Trois' in t,t); q.photo('g5'); q.f.click('#fenetre .fermer'); ok('la base garde la première écriture',next(x['fields'] for x in lu(d,'Dossiers')['records'] if x['fields']['Numero']==i)['Representant']=='Mme Un')
    # Deux réservations du même créneau, en même temps
    for x in (s,q):
        x.f.click('#nav button >> nth=0'); x.f.fill('#phrase','Mme '+('Alpha' if x is s else 'Beta')+', salle des fêtes, samedi 18 septembre 2027, anniversaire, 50 personnes, habite la commune'); x.f.press('#phrase','Enter'); x.f.wait_for_selector('#verdict')
    ok('créneau libre pour les deux','libre' in s.f.inner_text('#verdict') and 'libre' in q.f.inner_text('#verdict'))
    # Le même geste sans attendre : dès que la première option arrive sur l'autre poste, le bouton s'y ferme, et la collision n'a plus lieu.
    for x in (s,q): x.f.evaluate("()=>document.querySelector('.pied [data-s=option]').click()")
    s.g.wait_for_timeout(2500); s.pret(); q.pret()
    R=[x['fields'] for x in lu(d,'Dossiers')['records'] if x['fields']['Nom'] in('Mme Alpha','Mme Beta')]; ok('deux dossiers, deux numéros',len(R)==2 and len({x['Numero'] for x in R})==2 and all(x['Numero'] for x in R),R)
    vus=[x for x in (s,q) if x.f.locator('#fenetre[open]').count()]; ok('le second est prévenu',len(vus)>=1 and 'même moment' in vus[-1].f.inner_text('#fenetre'),[x.qui for x in vus]); vus and vus[-1].photo('g6')
    for x in (s,q):
        if x.f.locator('#fenetre[open]').count(): x.f.click('#fenetre .fermer')
    ok('le dossier ouvert porte son vrai numéro',all(x.f.inner_text('h1').startswith('Anniversaire') for x in (s,q)),[x.f.inner_text('h1') for x in (s,q)])
    # Annuler : seul son propre geste est défait
    ouvrir(s,i); ouvrir(q,i); s.f.click('[data-a=statut][data-s=annule]'); s.g.wait_for_timeout(800); s.pret(); saisir(q,'#q-notes','note du collègue'); s.g.wait_for_timeout(1300); s.f.click('#annonce button') if s.f.locator('#annonce button').count() else ok('bouton Annuler présent',False,s.dit()); s.g.wait_for_timeout(900); s.pret(); x=D(s,i); ok('annuler garde la note du collègue',x['statut']=='confirme' and x.get('notes')=='note du collègue',x)
    # Suppression puis retour
    N=len(s.E()['dossiers']); s.f.click('[data-a=supprimer]'); s.g.wait_for_timeout(600); s.pret(); ok('supprimé',len(s.E()['dossiers'])==N-1); s.f.click('#annonce button'); s.g.wait_for_timeout(900); s.pret(); ok('remis avec son numéro',D(s,i) is not None and D(s,i)['tel']=='06 11 11 11 11')
    # État des lieux, salle neuve, tarif, incident
    ouvrir(s,i); s.f.click('[data-a=edl-tout]'); s.g.wait_for_timeout(500); s.pret(); r=[x['fields'] for x in lu(d,'Etats_des_lieux')['records']]; ok('état des lieux en lignes lisibles',len(r)>=11 and any(x['Point']=='Chaises' and x['Objet'] for x in r),len(r))
    s.f.click('#nav button >> nth=2'); s.f.click('[data-a=ajout-salle]'); s.g.wait_for_timeout(700); s.pret(); s.f.fill('#s-nom','Pavillon'); s.f.press('#s-nom','Tab'); s.g.wait_for_timeout(500); s.pret(); ok('salle neuve gardée ouverte',s.f.input_value('#s-nom')=='Pavillon'); P=s.E()['publics'][0]['id']; saisir(s,f'#t-{P}-jour','88'); ok('tarif écrit',any(x['fields']['Journee']==88 for x in lu(d,'Tarifs')['records']))
    c0=lu(d,'Dossiers')['records']; pr={x['id']:x['fields']['Prix_convenu'] for x in c0}; s.f.click('[data-a=delib]'); s.f.fill('#u-pct','20'); s.f.press('#u-pct','Tab'); s.f.click('[data-a=delib-appliquer]'); s.g.wait_for_timeout(1500); s.pret(); ok('prix convenus inchangés après de nouveaux tarifs',all(pr[x['id']]==x['fields']['Prix_convenu'] for x in lu(d,'Dossiers')['records'] if x['id'] in pr and pr[x['id']] is not None))
    # Ligne tapée à la main dans la table
    sa=lu(d,'Salles')['records'][0]['id']; api(O,'POST',f'/docs/{d}/tables/Dossiers/records',{'records':[{'fields':{'Nom':'Sans date','Salle':sa}},{'fields':{'Nom':'À la main','Salle':sa,'Du':1820966400,'Heure_debut':'9h','Heure_fin':'17h'}}]}); s.g.wait_for_timeout(2500); s.f.click('#nav button >> nth=1'); t=s.f.inner_text('#contenu'); ok('ligne incomplète signalée','à compléter' in t and 'date absente' in t,t[:300]); m=[x for x in s.E()['dossiers'] if x['nom']=='À la main']; ok('ligne saisie dans la table : lue et numérotée',len(m)==1 and m[0]['id'][:4].isdigit() and m[0]['debut'].endswith('T09:00'),m)
    # L'agent technique
    a=Poste(b,'agent@exemple.fr',d,w=390,h=840); a.pret(); a.g.wait_for_timeout(500); a.photo('g7'); t=a.f.evaluate('()=>JSON.stringify(ClesEssai.etat())'); ok('agent : profil',a.B()['profil']=='Agent technique',a.B())
    ok('agent : ni prix, ni adresse, ni incident, ni note',not any(x in t for x in ['"convenu"','rue des Tilleuls','Appel d’un voisin','note du collègue','"garantieMontant"']),t[:400]); ok('agent : pas d’euros à l’écran','€' not in a.f.inner_text('body'))
    for T,C in [('Tarifs',None),('Incidents',None),('Dossiers','Prix_convenu'),('Dossiers','Adresse'),('Salles','Garantie_salle'),('Options','Prix')]:
        r=api('agent@exemple.fr','GET',f'/docs/{d}/tables/{T}/records'); ok(f'agent : {T} {C or ""} refusé par Grist lui-même',bool(r.get('ERR')) if C is None else C not in r['records'][0]['fields'],str(r)[:200])
    r=api('agent@exemple.fr','PATCH',f'/docs/{d}/tables/Dossiers/records',{'records':[{'id':1,'fields':{'Nom':'pirate'}}]}); ok('agent : un nom ne se change pas, même hors de l’outil',bool(r and r.get('ERR')),r)
    k=cherche(a,'d.statut==="confirme"&&!d.etapes.cles&&!d.regulier')[0]; ouvrir(a,k); a.g.wait_for_timeout(300); a.photo('g8'); a.f.click('[data-a=edl][data-i="0"][data-v=abime]'); a.g.wait_for_timeout(700); a.pret(); a.f.fill('#n-0','sable à l’entrée'); a.f.press('#n-0','Tab'); a.g.wait_for_timeout(700); a.pret(); a.f.click('.suite [data-e=cles]'); a.g.wait_for_timeout(900); a.pret(); s.g.wait_for_timeout(1500); x=D(s,k); ok('agent : clés et constat arrivent au secrétariat',bool(x['etapes'].get('cles')) and x['edl']['entree']['points']['0'].get('note')=='sable à l’entrée',x); ok('agent : rien d’autre n’a bougé',x.get('convenu') and x['nom'])
    ok('agent : pas de message d’erreur',not a.L,a.L[-3:])
    # L'élu
    e=Poste(b,'elu@exemple.fr',d); e.pret(); ouvrir(e,k); ok('élu : voit le prix','€' in e.f.inner_text('#contenu')); e.f.fill('#d-tel','99'); e.f.press('#d-tel','Tab'); e.g.wait_for_timeout(400); ok('élu : lecture seule','lit sans modifier' in e.dit(),e.dit())
    # Un inconnu avec un droit d'éditeur ; un passant
    u=Poste(b,'inconnu@exemple.fr',d); u.g.wait_for_timeout(1500); ok('inconnu : porte fermée',u.B()['etat']=='ferme',u.B()); u.photo('g9')
    v=Poste(b,None,d); v.g.wait_for_timeout(2500); ok('passant : voit le modèle',v.B()['etat']=='pret' and not v.B()['prop'],v.B()); v.f.fill('#phrase','M. Passant, foyer, samedi 2 octobre 2027, repas, 30 personnes'); v.f.press('#phrase','Enter'); v.f.click('.pied [data-s=option]'); v.g.wait_for_timeout(2000); ok('passant : essaie sans rien enregistrer',v.B()['essai'] and any(x['nom']=='M. Passant' for x in v.E()['dossiers']) and not any(x['fields']['Nom']=='M. Passant' for x in lu(d,'Dossiers')['records']),(v.B(),v.dit())); v.photo('g10')
    r=api(None,'GET',f'/docs/{d}/tables/Equipe/records'); ok('passant : l’équipe',not r.get('ERR'),r)
    cp=api('inconnu2@exemple.fr','POST',f'/docs/{d}/copy',{'workspaceId':api('inconnu2@exemple.fr','GET','/orgs/current/workspaces')[0]['id'],'documentName':'Copie'}); ok('n’importe qui peut dupliquer le modèle',isinstance(cp,str),cp)
    for x in (s,q,a,e,u,v): ok('aucune erreur de page chez '+str(x.qui),not [l for l in x.L if l.startswith('PAGE')],x.L[-4:])
    # Une vraie commune : la base se ferme, dans le même envoi
    for x in (u,v): x.c.close()
    s.f.click('#nav button >> nth=0'); s.f.click('.lieu [data-a=commencer]'); s.f.click('[data-a=b-commune]'); s.f.wait_for_selector('#cherche-c',timeout=60000); s.f.fill('#cherche-c','zzz'); s.f.click('[data-a=b-main]'); s.f.fill('#n-nom','Essai-sur-Loire'); s.f.fill('#n-cp','45999'); s.f.fill('#n-salles','Salle A\nSalle B\nSalle A'); s.f.click('[data-a=b-creer]'); s.g.wait_for_timeout(7000); s.cadre(); s.pret(); s.g.wait_for_timeout(600); s.photo('g11'); E=s.E(); ok('vraie commune : tout est remplacé',E['commune']['nom']=='Essai-sur-Loire' and [x['nom'] for x in E['salles']]==['Salle A','Salle B'] and E['dossiers']==[] and E['exemple'] is False,E['commune']); ok('vacances et tribunal connus',len(E['vacances'])>3 and E['commune']['tribunal']=='Orléans'); ok('on arrive sur les salles',s.f.inner_text('h1')=='Salles et tarifs')
    r=api(None,'GET',f'/docs/{d}/tables/Commune/records'); ok('passant : plus rien',bool(r.get('ERR')),r); r=api('inconnu@exemple.fr','GET',f'/docs/{d}/tables/Dossiers/records'); ok('inconnu : aucune ligne',r.get('ERR') or r['records']==[],r); cp=api('inconnu2@exemple.fr','POST',f'/docs/{d}/copy',{'workspaceId':api('inconnu2@exemple.fr','GET','/orgs/current/workspaces')[0]['id'],'documentName':'Copie 2'}); ok('la base fermée ne se duplique plus',isinstance(cp,dict) and cp.get('ERR')==403,cp)
    q=Poste(b,'secretaire@exemple.fr',d); q.pret(); ok('l’équipe garde son accès',q.B()['profil']=='Secrétariat' and q.E()['commune']['nom']=='Essai-sur-Loire'); w=Poste(b,None,d); w.g.wait_for_timeout(1500); ok('passant : le dit',w.B()['etat']=='ferme',w.B()); r=api('elu@exemple.fr','GET',f'/docs/{d}/tables/Salles/records'); ok('élu : lit encore',len(r.get('records',[]))==2,r)
    s.f.evaluate('()=>{const b=document.createElement("button");b.dataset.a="commencer";document.body.append(b);b.click();b.remove()}'); ok('une base, une commune','Une base sert une commune' in s.f.inner_text('#fenetre')); s.f.click('#fenetre .fermer')
    print([ (x.qui,len(x.L),[l[:140] for l in x.L[:2]]) for x in (s,q,a,e,u,v) if x.L])
print(n,'contrôles,',len(pb),'problème(s)'); sys.exit(bool(pb))
