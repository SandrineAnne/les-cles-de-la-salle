"""Une commune par département, outre-mer compris : on la choisit, on ouvre l'outil, on réserve, on fabrique les documents."""
import sys,json,collections,subprocess,pathlib
from playwright.sync_api import sync_playwright
RAC=pathlib.Path(__file__).parent.parent; F='file://'+str(RAC/'dist/Les-cles-de-la-salle.html')
LISTE=r'''const z=require('zlib'),fs=require('fs');global.window=undefined;const R0=require('RACINE/src/reference.js');
const R=R0.lire(z.inflateRawSync(fs.readFileSync('RACINE/donnees/communes.bin')).toString()),m={};R.lignes.forEach((l,i)=>{const d=R0.depDe(l[0]);(m[d]=m[d]||[]).push(i)});
console.log(JSON.stringify(Object.keys(m).sort().map(d=>[d,m[d][Math.floor(m[d].length/2)],m[d].find(i=>!R0.salles(R.lignes[i]).length)??null])));'''.replace('RACINE',str(RAC))
n=0; err=[]
def ok(c,t):
    global n; n+=1
    if not c: err.append(t)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/google-chrome'); g=b.new_page(viewport={'width':1280,'height':900}); g.clock.install(time='2026-12-27T10:00:00+01:00'); g.on('pageerror',lambda e:err.append('erreur : '+str(e))); g.on('request',lambda r:err.append('appel réseau '+r.url) if r.url.startswith('http') else None)
    g.goto(F); g.wait_for_timeout(400); g.evaluate("localStorage.setItem('cles-salle-pem-vu','1');localStorage.setItem('cles-salle-pem-version','9')"); g.reload(); g.wait_for_timeout(900)
    g.click('[data-a=commencer]'); g.fill('#cherche-c','orl'); g.wait_for_timeout(300)
    L=json.loads(subprocess.run(['node','-e',LISTE],capture_output=True,text=True,check=True).stdout)
    ok(len(L)==101,f'{len(L)} départements'); vus=collections.Counter()
    for dep,i,vide in L:
        for k in {i,vide}-{None}:
            g.evaluate("i=>{if(!document.getElementById('fenetre').open){const b=document.createElement('button');b.dataset.a='commune';b.dataset.i=i;b.id='essai';document.getElementById('nav').after(b);b.click();b.remove()}else{const b=document.createElement('button');b.dataset.a='commune';b.dataset.i=i;document.getElementById('fenetre').append(b);b.click()}}",k); t=g.inner_text('#fenetre'); ok('undefined' not in t and 'null' not in t,f'{dep} fiche'); part=dep in('57','67','68') or dep.startswith('97'); ok(('faire relire avant de s’en servir' in t)==part,f'{dep} avertissement {part}')
            g.fill('#autres-s','Salle des fêtes d’essai'); g.click('[data-a=demarrer]'); g.wait_for_timeout(60)
            r=g.evaluate("""()=>{const e=ClesEssai.etat(),s=e.salles[e.salles.length-1];return {nom:e.commune.nom,dep:e.commune.dep,tel:e.commune.tel,trib:e.commune.tribunal,vac:e.vacances.length,salles:e.salles.length,ad:e.commune.adresse}}""")
            ok(r['dep']==dep,f'{dep} dep {r}'); ok(r['trib'],f'{dep} tribunal'); ok(r['vac']>=1 or dep in('2A','2B') or dep.startswith('97'),  # là, le ministère publie tard : l'outil avertit
                f"{dep} vacances {r['vac']}"); ok(r['salles']>=1,f'{dep} salles'); vus['mairie' if r['tel'] and r['ad'] else 'sans tel ou adresse']+=1
            d=g.evaluate("""()=>{const e=JSON.parse(JSON.stringify(ClesEssai.etat())),s=e.salles[e.salles.length-1];Object.assign(s,{capacite:120,erpCat:'4',caution:500,tarifs:{hab:{heure:null,demi:null,soiree:null,jour:150,we:250},ext:{heure:null,demi:null,soiree:null,jour:300,we:450}}});
              const x=JSON.parse(JSON.stringify(Exemple.creer('2026-12-27').dossiers.find(q=>q.statut==='confirme'&&!q.regulier)));x.salle=s.id;x.buvette=true;e.dossiers=[x];const D=Documents.documents(e,x);return D.map(q=>[q.id,JSON.stringify(q.blocs)])}""")
            ok(len(d)>=3,f'{dep} documents {len(d)}')
            for a,z in d: ok('undefined' not in z and 'NaN' not in z and 'null' not in z,f'{dep} {a}')
            c=' '.join(z for _,z in d); ok(r['nom'] in c.replace('\\u00a0',' '),f"{dep} nom de la commune {r['nom']}"); ok(('22 mars 2023' in c)==(dep=='45'),f'{dep} arrêté du Loiret ailleurs')
    b.close()
print(n,'contrôles,',len(err),'problème(s)',dict(vus)); [print(' ',e[:300]) for e in err[:20]]; sys.exit(bool(err))
