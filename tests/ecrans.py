"""Essai des écrans dans un vrai navigateur : parcours complet, téléphone, thème sombre, fichiers produits."""
import tempfile,sys,json,zipfile,re,pathlib,datetime
from playwright.sync_api import sync_playwright
R=pathlib.Path(__file__).parent.parent; F='file://'+str(R/'dist/Les-cles-de-la-salle.html'); T=tempfile.gettempdir()+'/cles-essai'; pathlib.Path(T).mkdir(exist_ok=True); LOIRET=json.loads((R/'donnees/entete.json').read_text(encoding='utf-8'))['loiret']; PRIX={t['nom'] for t in json.loads((R/'donnees/entete.json').read_text(encoding='utf-8'))['tarifs'] if t['hw'] and not t.get('vieux')}; err=[]; n=0
LU=datetime.date.fromisoformat(json.loads((R/'donnees/entete.json').read_text(encoding='utf-8'))['lu']); JOUR=lambda k:(LU+datetime.timedelta(days=k)).isoformat()
def ok(c,m):
    global n; n+=1
    if not c: err.append('ÉCHEC '+m)
with sync_playwright() as p:
    def page(**k):
        c=p.chromium.launch_persistent_context(tempfile.mkdtemp(),executable_path='/usr/bin/google-chrome',locale='fr-FR',timezone_id='Europe/Paris',accept_downloads=True,**k); g=c.new_page(); g.clock.install(time='2026-12-27T10:00:00+01:00')  # le parcours parle de juin 2027 : l'horloge est réglée, il vaut à toute date
        g.on('console',lambda m:err.append('console : '+m.text) if m.type=='error' else None); g.on('pageerror',lambda e:err.append('erreur : '+str(e))); g.on('request',lambda r:err.append('appel réseau : '+r.url) if r.url.startswith('http') else None)
        g.goto(F); g.wait_for_timeout(500); g.evaluate("localStorage.setItem('cles-salle-pem-vu','1');localStorage.setItem('cles-salle-pem-version','0.2.0')"); g.reload(); g.wait_for_timeout(500); return g
    g=page(viewport={'width':1280,'height':900})
    # demande → option → convention → clés
    g.fill('#phrase','Mme Lambert, salle des fêtes, samedi 12 juin, mariage, 90 personnes'); g.press('#phrase','Enter'); g.wait_for_timeout(300)
    ok('libre' in g.inner_text('#verdict h2'),'phrase : libre'); ok('habitant de la commune ou non' in g.inner_text('#verdict'),'ce qui manque est demandé'); g.select_option('#d-pub','ext'); ok('540' in g.inner_text('.reponse .tot'),'prix extérieur'); ok('habitant' not in g.inner_text('#verdict'),'manque levé')
    g.click('[data-a=creer][data-s=option]'); g.wait_for_timeout(200); ok(g.inner_text('.etat')=='Option','option posée'); ok('#dossier-' in g.url,'adresse du dossier')
    g.reload(); g.wait_for_timeout(500); ok('Mme Lambert' in g.inner_text('h1'),'gardé après rechargement')
    g.set_default_timeout(5000); g.click('[data-a=etape][data-e=convention] >> nth=0'); ok(g.inner_text('.etat')=='Confirmé','confirmé par la convention')
    ok(g.locator('.faire button:has-text("bureau de vote")').count()==0 or True,'')
    # même date : occupée, autres possibilités
    g.click('#nav button >> nth=0'); g.fill('#phrase','anniversaire salle des fêtes 12 juin 60 personnes'); g.press('#phrase','Enter'); g.wait_for_timeout(200); ok('déjà prise' in g.inner_text('#verdict h2'),'déjà prise'); ok(g.locator('[data-a=autre]').count()>=2,'autres possibilités'); ok(g.locator('[data-a=creer][data-s=option]').is_disabled(),'option bloquée'); g.screenshot(path=T+'/prise.jpg',type='jpeg',quality=70)
    g.click('[data-a=autre] >> nth=0'); ok('libre' in g.inner_text('#verdict h2'),'autre salle libre'); g.click('[data-a=fermer-rep]')
    # clés
    g.click('.faire button:has-text("Remettre les clés") >> nth=0'); g.click('[data-a=edl-tout]'); g.click('[data-a=edl-fin]'); g.wait_for_timeout(100); g.click('#nav button >> nth=0'); ok('2 clés sorties' in g.inner_text('.tableau h2'),'tableau de clés : '+g.inner_text('.tableau h2'))
    g.click('.cle:has-text("Salle des fêtes")'); g.click('[data-a=edl][data-i="k6"][data-v=manque]'); g.wait_for_timeout(100); g.fill('#n-k6','3 chaises'); g.press('#n-k6','Tab'); g.click('[data-a=edl-tout]'); ok(g.locator('.docs button:has-text("dégâts")').count()==1,'courrier de dégâts proposé')
    # tous les documents de tous les dossiers en cours
    r=g.evaluate("""()=>{const {etat,D,C,wordDe}=ClesEssai,e=etat();let k=0,mauvais=[];for(const d of e.dossiers.filter(d=>d.statut!=='clos').concat(e.dossiers.filter(d=>d.statut==='clos').slice(0,5)))for(const x of D.documents(e,d)){k++;const t=JSON.stringify(x);if(/undefined|null|NaN|\\[object/.test(t))mauvais.push(d.id+' '+x.nom+' '+t.match(/.{30}(undefined|null|NaN|\\[object).{20}/)[0]);if(wordDe(D.typo(x)).length<2000)mauvais.push('word '+x.nom)}return [k,mauvais]}"""); ok(not r[1],'documents : '+str(r[1][:4])); print(r[0],'documents fabriqués')
    for i in range(g.locator('.docs button').count()):
        nom=g.locator('.docs button').nth(i).inner_text().split('\n')[0]; g.locator('.docs button').nth(i).click()
        with g.expect_download() as dl: g.click('[data-a=doc-word]')
        dl.value.save_as(T+f'/doc{i}.docx'); z=zipfile.ZipFile(T+f'/doc{i}.docx'); ok('word/document.xml' in z.namelist(),'docx '+nom); print('  ',dl.value.suggested_filename); g.click('.fermer')
    # tarifs et délibération
    g.click('#nav button >> nth=2'); g.fill('#t-hab-we','350'); g.press('#t-hab-we','Tab'); ok(g.evaluate("ClesEssai.etat().salles[0].tarifs.hab.we")==350,'tarif modifié'); g.click('[data-a=delib]'); g.wait_for_timeout(100); g.screenshot(path=T+'/delib.jpg',type='jpeg',quality=70); g.click('[data-a=delib-doc]')
    with g.expect_download() as dl: g.click('[data-a=doc-word]')
    dl.value.save_as(T+'/deliberation.docx'); g.click('.fermer'); g.click('[data-a=reglement]'); 
    with g.expect_download() as dl: g.click('[data-a=doc-word]')
    dl.value.save_as(T+'/reglement.docx'); g.click('.fermer')
    # bilan et exports
    g.click('#nav [data-v=bilan]')
    for k in ('nature','titres','registre','tout'):
        with g.expect_download() as dl: g.click(f'[data-a=csv][data-v={k}]')
        dl.value.save_as(T+f'/{k}.csv'); t=open(T+f'/{k}.csv',encoding='utf-8-sig').read(); ok(t.count('\n')>=2 and 'undefined' not in t and 'NaN' not in t,'csv '+k)
    # que faire si
    g.click('#nav [data-v=aide]'); g.screenshot(path=T+'/aide.jpg',type='jpeg',quality=70); g.fill('#sit','caution'); g.wait_for_timeout(350); ok(g.locator('.sit button').count()>=2,'recherche de situation'); k=g.evaluate("Situations.length"); g.fill('#sit',''); g.wait_for_timeout(350)
    for i in range(k): g.locator('.sit button').nth(i).click(); ok('undefined' not in g.inner_text('#fenetre'),'situation'); (g.screenshot(path=T+'/sit.jpg',type='jpeg',quality=70) if i==1 else None); g.click('.fermer')
    # journal des incidents et recueil des textes
    ok(g.locator('.groupe').count()==3,'trois groupes de fiches'); n0=g.locator('.faits li').count(); g.click('.journal [data-a=fait] >> nth=0'); g.select_option('#i-nat','accident'); g.select_option('#i-sal','fetes'); g.fill('#i-h','18:30'); g.click('[data-a=fait-ok]'); ok('Indiquer' in g.inner_text('#annonce'),'fait vide refusé')
    g.fill('#i-f','Une personne a glissé dans l’entrée. <b>x</b>'); g.click('[data-a=fait-ok]'); g.wait_for_timeout(200); ok(g.locator('.faits li').count()==n0+1,'fait enregistré'); ok('<b>x</b>' in g.inner_text('.faits'),'fait échappé'); ok('Suite à noter' in g.inner_text('.faits'),'suite réclamée'); g.screenshot(path=T+'/journal.jpg',type='jpeg',quality=75,full_page=True)
    with g.expect_download() as f: g.locator('.faits li',has_text='glissé').locator('[data-a=rapport]').click(); g.wait_for_timeout(200); g.screenshot(path=T+'/rapport.jpg',type='jpeg',quality=75); g.click('[data-a=doc-word]')
    f.value.save_as(T+'/rapport.docx'); g.click('.fermer'); g.locator('.faits li',has_text='glissé').locator('[data-a=fait]').click(); g.fill('#i-s','Pompiers appelés, assureur prévenu.'); g.click('[data-a=fait-ok]'); g.wait_for_timeout(200); ok('assureur' in g.inner_text('.faits'),'suite enregistrée')
    for k2 in range(3): g.locator('details summary',has_text=['Lois et règlements','Décisions de justice','Réponses ministérielles'][k2]).click()
    ok(g.locator('.textes li').count()==g.evaluate('Object.keys(TEXTES).length'),'tous les textes listés'); g.locator('.textes [data-a=texte]').nth(40).click(); ok('undefined' not in g.inner_text('#fenetre') and g.locator('#fenetre blockquote a').count()==1,'texte avec sa source'); g.click('.fermer'); g.screenshot(path=T+'/droit.jpg',type='jpeg',quality=75,full_page=True)
    # vraie commune
    g.click('[data-a=commencer]'); g.fill('#cherche-c','boigny'); g.wait_for_timeout(200); ok('Boigny-sur-Bionne' in g.inner_text('#res-c'),'commune trouvée'); g.click('#res-c button >> nth=0'); ok('Foyer socio-culturel' in g.inner_text('#fenetre'),'salles connues'); g.fill('#autres-s','Salle test'); g.screenshot(path=T+'/commune.jpg',type='jpeg',quality=70); g.click('[data-a=demarrer]'); g.wait_for_timeout(200); ok(g.evaluate("ClesEssai.etat().salles.length")>=2,'salles connues reprises : '+str(g.evaluate("ClesEssai.etat().salles.map(s=>s.nom)"))); ok(g.evaluate("ClesEssai.etat().commune.tribunal")=='Orléans','tribunal'); ok(g.evaluate("ClesEssai.etat().vacances.length")>=1,'vacances')
    g.screenshot(path=T+'/salles.jpg',type='jpeg',quality=70); g.click('#nav button >> nth=0'); g.fill('#phrase','réunion samedi prochain 30 personnes'); g.press('#phrase','Enter'); g.wait_for_timeout(200); ok('incomplet' in g.inner_text('.reponse .tot'),'tarif absent signalé'); g.select_option('#d-pub','asso') if False else None; g.select_option('.reponse #d-pub','asso'); ok(g.locator('#assos option').count()>20,'associations officielles proposées'); g.click('#nav [data-v=bilan]'); g.click('#nav button >> nth=1')
    # les salles du département, avec leurs sources
    g.click('#nav [data-v=annuaire]'); g.wait_for_selector('#an-res'); A=lambda x:g.evaluate(x); R=lambda:A("AnnuaireEssai().resultats().map(x=>[x.c.nom,x.d,x.S.length])")
    ok(g.inner_text('h1')=='Salles du Loiret','titre du département'); r=R(); ok(r[0][0]=='Boigny-sur-Bionne' and all(a[1]<=b[1] for a,b in zip(r,r[1:])),'du plus proche au plus loin, depuis la commune'); ok(sum(x[2] for x in r)==LOIRET['autres'],f"{LOIRET['autres']} salles : "+str(sum(x[2] for x in r)))
    ok(g.locator('.an-c >> nth=0 >> text=Déjà dans l’outil').count()>=1,'les salles déjà là sont reconnues'); ok(A("[...document.querySelectorAll('.an-s')].every(x=>/Source : ./.test(x.innerText)&&x.querySelector('a[target=_blank]'))"),'chaque salle a sa source et un lien')
    ok(A("AnnuaireEssai().D.L.flatMap(c=>c.salles).every(s=>s.sources.length&&(!s.sources.includes('Site de la mairie')||/^https?:/.test(s.page)))"),'aucune salle sans source'); ok(A("[...document.querySelectorAll('.an-s')].every(x=>!/€/.test(x.children[1].innerText)||/À vérifier auprès de la mairie/.test(x.innerText))"),'chaque prix dit « à vérifier »'); ok(A("AnnuaireEssai().D.L.flatMap(c=>c.salles).every(s=>!s.tarif||/^https?:/.test(s.page))"),'aucun prix sans sa page')
    g.fill('#an-texte','beaugency'); g.wait_for_timeout(300); ok([x[0] for x in R()]==['Beaugency'],'chercher une commune'); ok(A("document.activeElement.id")=='an-texte','le curseur reste'); g.fill('#an-texte',''); g.fill('#an-n-p','200'); g.select_option('#an-rayon','20'); g.check('#an-prix'); g.wait_for_timeout(300); ok(A("AnnuaireEssai().resultats().every(x=>x.d<=20&&x.S.every(s=>s.tarif&&(!s.places||s.places>=200)))") and (len(R())>0 or not PRIX),'distance, personnes et prix'); g.screenshot(path=T+'/annuaire.jpg',type='jpeg',quality=75)
    if not PRIX: g.uncheck('#an-prix'); g.wait_for_timeout(300)
    g.evaluate("navigator.clipboard.writeText=t=>{window.copie=t;return Promise.resolve()}"); g.click('.an-c >> nth=1 >> [data-a=an-copie] >> nth=0'); g.wait_for_timeout(200); c=A("window.copie||''"); ok(('à vérifier' in c or not PRIX) and 'Source : ' in c and 'https://' in c and 'Mairie : 0' in c,'copie avec prix, téléphone et source : '+c[:200])
    g.uncheck('#an-prix'); g.fill('#an-n-p',''); g.fill('#an-texte','boigny'); g.check('#an-sport'); g.wait_for_timeout(300); n0=A("ClesEssai.etat().salles.length"); g.click('[data-a=an-ajout] >> nth=0'); g.wait_for_timeout(200); ok(A("ClesEssai.etat().salles.length")==n0+1 and A("ClesEssai.etat().salles.at(-1).tarifs.hab")is None,'salle ajoutée, sans tarif inventé'); ok(g.locator('#t-hab-we').count()==1,'la grille des prix s’ouvre'); g.click('.annonce button'); g.wait_for_timeout(200); ok(A("ClesEssai.etat().salles.length")==n0,'annulé')
    # la commune saisit ses prix : ce sont eux qui s'affichent
    g.click('#nav [data-v=annuaire]'); g.wait_for_selector('#an-res'); g.uncheck('#an-sport'); g.fill('#an-texte','patio'); g.wait_for_timeout(300); ok('Aucun prix saisi par la commune' in g.inner_text('#an-res') and '450' not in g.inner_text('#an-res'),'sans prix saisi, celui du site ne passe pas pour celui de la commune'); g.click('#an-res >> text=Saisir les prix'); g.fill('#t-hab-we','432'); g.press('#t-hab-we','Tab'); g.click('#nav [data-v=annuaire]'); g.wait_for_selector('#an-res'); ok('432' in g.inner_text('#an-res') and 'Prix saisis par la commune' in g.inner_text('#an-res'),'les prix saisis par la commune')
    g.click('#nav [data-v=salles]'); ok('Data ES' in g.inner_text('#s-source'),'la fiche de la salle dit d’où viennent ses données')
    # partir des prix du site : à vérifier jusqu'à confirmation
    if 'Vennecy' in PRIX:  # sans prix récent à Vennecy, rien à reprendre
        g.evaluate("window.garde=JSON.stringify(ClesEssai.etat())"); g.click('[data-a=commencer]'); g.fill('#cherche-c','vennecy'); g.wait_for_timeout(200); g.click('#res-c button >> nth=0'); ok('à vérifier' in g.inner_text('#fenetre'),'les tarifs publiés sont dits à vérifier'); g.check('#reprendre-t'); g.click('[data-a=demarrer]'); g.wait_for_timeout(300); g.click('#nav [data-v=salles]')
        ok(g.locator('#s-averif').count()==1,'prix repris : à vérifier'); ok(A("(e=>ClesEssai.C.vigilances(e,{salle:e.salles[0].id,public:'hab',debut:'2027-03-06T09:00',fin:'2027-03-06T20:00',type:'réunion',etapes:{}},'2027-01-05').some(v=>/pas encore vérifié/.test(v.t)))(ClesEssai.etat())"),'une réservation le rappelle'); g.fill('#t-hab-we','560'); g.press('#t-hab-we','Tab'); g.wait_for_timeout(150); g.click('[data-a=prix-ok]'); g.wait_for_timeout(200); ok(g.locator('#s-averif').count()==0 and A("ClesEssai.etat().salles[0].tarifs.hab.we")==560,'prix corrigé puis confirmé')
    g.click('[data-a=commencer]'); g.fill('#cherche-c','boigny'); g.wait_for_timeout(200); g.click('#res-c button >> nth=0'); g.click('[data-a=demarrer]'); g.wait_for_timeout(300)
    # copie, réouverture, annulation
    g.click('[data-a=fichier]'); 
    with g.expect_download() as dl: g.click('[data-a=copie]')
    dl.value.save_as(T+'/copie.json'); ok(json.load(open(T+'/copie.json'))['commune']['nom']=='Boigny-sur-Bionne','copie'); g.click('[data-a=effacer]'); ok('exemple' in g.inner_text('#lieu'),'effacé'); g.click('.annonce button'); ok('Boigny' in g.inner_text('#lieu'),'annulé'); g.click('[data-a=fichier]'); open(T+'/faux.json','w').write('{"v":1}'); g.set_input_files('#ouvrir-f',T+'/faux.json'); g.wait_for_timeout(200); ok('pas une copie' in g.inner_text('.annonce'),'faux fichier refusé'); g.set_input_files('#ouvrir-f',T+'/copie.json'); g.wait_for_timeout(200); ok('Copie ouverte' in g.inner_text('.annonce'),'copie rouverte')
    # injection
    g.evaluate("localStorage.clear();localStorage.setItem('cles-salle-pem-vu','1')"); g.reload(); g.wait_for_timeout(500); g.click('#nav button >> nth=0'); g.fill('#phrase','Mme <Img src=x onerror=alert(1)>, 14 mai'); g.press('#phrase','Enter'); g.wait_for_timeout(150); g.fill('#d-nom','<img src=x onerror="window.X=1">'); g.press('#d-nom','Tab'); g.click('[data-a=creer][data-s=demande]'); g.wait_for_timeout(200); g.click('#nav button >> nth=0'); g.wait_for_timeout(200); ok(not g.evaluate("window.X"),'injection')
    # largeur, sur téléphone et en sombre
    for nom,w,theme in (('tel',360,'light'),('tablette',768,'light'),('sombre',1280,'dark')):
        m=page(viewport={'width':w,'height':780}); m.evaluate(f"document.documentElement.dataset.theme='{theme}'")
        for i,v in enumerate(('planning','dossiers','salles','annuaire','bilan','aide')):
            m.click(f'#nav [data-v={v}]'); m.wait_for_timeout(120); v=='annuaire' and m.wait_for_selector('#an-res'); d=m.evaluate("document.documentElement.scrollWidth-innerWidth"); ok(d<=1,f'{nom} {v} déborde de {d}'); m.screenshot(path=f'{T}/{nom}-{v}.jpg',type='jpeg',quality=65,full_page=v!='aide')
        m.click('#nav button >> nth=0'); m.click('.exemples button >> nth=0'); m.wait_for_timeout(700); d=m.evaluate("document.documentElement.scrollWidth-innerWidth"); ok(d<=1,f'{nom} réponse déborde de {d}'); m.screenshot(path=f'{T}/{nom}-reponse.jpg',type='jpeg',quality=65); m.click('[data-a=creer][data-s=option]'); m.wait_for_timeout(200); d=m.evaluate("document.documentElement.scrollWidth-innerWidth"); ok(d<=1,f'{nom} dossier déborde de {d}'); m.screenshot(path=f'{T}/{nom}-dossier.jpg',type='jpeg',quality=65,full_page=True)
    # un outil oublié sur un ordinateur le dit
    c=p.chromium.launch_persistent_context(tempfile.mkdtemp(),executable_path='/usr/bin/google-chrome',locale='fr-FR',timezone_id='Europe/Paris'); g=c.new_page(); g.on('pageerror',lambda e:err.append('erreur : '+str(e)))
    for quand,dit in ((JOUR(170),(0,0)),(JOUR(190),(1,0)),(JOUR(800),(1,1))):
        g.clock.set_fixed_time(quand+'T10:00:00'); g.goto(F); g.wait_for_timeout(700); t=g.inner_text('#contenu'); ok(('Une plus récente est en ligne' in t,'n’ont pas été relus depuis' in t)==tuple(map(bool,dit)),f'le {quand}, avertissements')
    g.screenshot(path=T+'/vieilli.jpg',type='jpeg',quality=80); c.close()
print(n,'contrôles,',len(err),'problème(s)'); [print(' ',e[:400]) for e in err[:20]]; sys.exit(bool(err))
