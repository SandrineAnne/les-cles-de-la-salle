"""Ce que les essais dans un vrai Grist partagent. Dossier de travail et adresse : voir grist/ESSAIS.md."""
import pathlib,json,os,re,tempfile,urllib.request
from playwright.sync_api import sync_playwright
A=os.environ.get('GRIST_ADRESSE','http://127.0.0.1:8484'); PROPRIETAIRE=os.environ.get('GRIST_PROPRIETAIRE','proprietaire@exemple.fr')
RACINE=pathlib.Path(__file__).resolve().parents[1]; ESSAI=pathlib.Path(os.environ.get('ESSAI',tempfile.gettempdir()+'/cles-essai')); ESSAI.mkdir(exist_ok=True,parents=True)
LOIRET=json.loads((RACINE/'donnees/entete.json').read_text(encoding='utf-8'))['loiret']  # les comptes du mois : aucun n'est écrit en dur dans les essais
def doc(d=None): f=ESSAI/'doc.txt'; return f.write_text(d) if d else f.read_text().split()[0]
def api(q,m,p,b=None):
    r=urllib.request.Request(A+'/api'+p,method=m,data=json.dumps(b).encode() if b is not None else None,headers={**({'x-qui':q} if q else {}),'content-type':'application/json','X-Requested-With':'XMLHttpRequest'})
    try:
        with urllib.request.build_opener(urllib.request.ProxyHandler({})).open(r) as x: return json.loads(x.read() or b'null')
    except urllib.error.HTTPError as e: return {'ERR':e.code,'t':e.read().decode()[:300]}
class Poste:
    def __init__(s,b,qui,d,w=1500,h=950,suffixe='',theme=None):
        s.qui=qui; s.c=b.new_context(viewport={'width':w,'height':h},extra_http_headers={'x-qui':qui} if qui else {},locale='fr-FR',timezone_id='Europe/Paris',color_scheme=theme or 'light',accept_downloads=True); s.c.route('**/api/docs/*/attachments**',lambda r:r.continue_()); s.g=s.c.new_page(); s.L=[]  # l'en-tête d'essai x-qui gêne le dépôt d'un fichier : un vrai Grist n'en a pas
        s.g.on('pageerror',lambda e:s.L.append('PAGE '+str(e)[:300])); s.g.on('console',lambda m:s.L.append(m.text[:400]) if m.type=='error' else None)
        s.g.goto(A+'/doc/'+d+suffixe); s.cadre()
    def cadre(s,ms=20000):
        for _ in range(ms//200):
            for f in s.g.frames[1:]:
                try:
                    if f.evaluate('()=>!!(window.BaseGrist&&window.ClesEssai&&document.querySelector("#contenu>:not(noscript)"))'): s.f=f; s.fermer(); return f
                except Exception: pass
            s.g.wait_for_timeout(200)
        raise Exception(s.qui+' : pas de widget. '+' | '.join(s.L[-5:]))
    def fermer(s):
        for _ in range(3): s.g.keyboard.press('Escape')
    def E(s): return s.f.evaluate('()=>ClesEssai.etat()')
    def B(s): return s.f.evaluate('()=>({etat:BaseGrist.etat,profil:BaseGrist.profil,prop:BaseGrist.proprietaire,essai:BaseGrist.essai,lecture:BaseGrist.lecture,envoi:BaseGrist.envoi,ouvert:BaseGrist.ouvert,ignores:BaseGrist.ignores.length})')
    def pret(s,ms=15000): s.f.wait_for_function('()=>BaseGrist.etat==="pret"&&BaseGrist.envoi==="ok"',timeout=ms)
    def dit(s): return s.f.locator('#annonce').inner_text()
    def photo(s,n): s.g.screenshot(path=str(ESSAI/(n+'.png')))
