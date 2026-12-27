"""Met un modèle neuf dans le Grist d'essai."""
import pathlib,subprocess,sys; sys.path[:0]=[str(pathlib.Path(__file__).resolve().parents[1]/x) for x in ('grist','tests')]
from fabriquer_modele import *
def importer(qui=O,fichier=str(R/'dist/Les-cles-de-la-salle-modele.grist'),nom='Essai'):
    w=[x for x in api(qui,'GET','/orgs/current/workspaces')][0]['id']; o=subprocess.run(['curl','-s','--noproxy','*','-H','x-qui: '+qui,'-H','X-Requested-With: XMLHttpRequest','-F','upload=@'+fichier,'-F',f'workspaceId={w}','-F','documentName='+nom,A+'/api/docs'],capture_output=True,text=True).stdout; r=json.loads(o); return r if isinstance(r,str) else r.get('id') or r
if __name__=='__main__': d=importer(); doc(d); print(d)
