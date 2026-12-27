#!/usr/bin/env python3
"""Range dans site/ ce que GitHub met en ligne : l'outil, ses deux téléchargements, le fichier des données et la date de fraîcheur."""
import shutil, zipfile
from commun import *
D, S, V = R / 'dist', R / 'site', (R / 'VERSION').read_text().strip(); ADRESSE = 'https://sandrineanne.github.io/les-cles-de-la-salle/'; K = lire_json(R / 'donnees/entete.json')
shutil.rmtree(S, ignore_errors=True); S.mkdir(); outil = (D / 'Les-cles-de-la-salle.html').read_text(encoding='utf-8')
partage = ''.join(f'<meta property="og:{k}" content="{v}">\n' for k, v in {'type': 'website', 'locale': 'fr_FR', 'url': ADRESSE, 'title': 'Les clés de la salle', 'description': 'Réserver, louer et suivre les salles communales. Outil libre et gratuit, pour toutes les communes.', 'image': ADRESSE + 'apercu.jpg'}.items()) + '<meta name="twitter:card" content="summary_large_image">\n'
(S / 'index.html').write_text(outil.replace('</title>\n', '</title>\n<meta name="description" content="Réserver, louer et suivre les salles communales. Outil libre et gratuit, pour toutes les communes.">\n' + partage, 1), encoding='utf-8')
with zipfile.ZipFile(S / 'Les-cles-de-la-salle.zip', 'w', zipfile.ZIP_DEFLATED) as z:
    z.write(D / 'Les-cles-de-la-salle.html', 'Les-cles-de-la-salle.html'); z.writestr('LISEZ-MOI.txt', f'Les clés de la salle, version {V}\r\n\r\n1. Sortir le fichier Les-cles-de-la-salle.html de ce dossier compressé, par exemple dans Documents.\r\n2. Double-cliquer dessus : il s’ouvre dans le navigateur, même sans internet.\r\n3. Les dossiers restent sur cet ordinateur. Faire une copie chaque semaine : « Copie et réglages », puis « Enregistrer une copie ».\r\n\r\nChanger de version : faire une copie, ouvrir la nouvelle version, puis « Ouvrir une copie ».\r\n\r\n{ADRESSE}\r\n'.encode('utf-8-sig'))
for a, b in (('dist/Les-cles-de-la-salle-modele.grist', 'Les-cles-de-la-salle-modele.grist'), ('dist/widget-grist.html', 'widget-grist.html'), ('donnees/communes.bin', 'donnees-publiques.bin'), ('images/apercu.jpg', 'apercu.jpg')): shutil.copy(R / a, S / b)
ecrire_json(S / 'etat.json', {'outil': 'Les clés de la salle', 'version': V, 'donnees_du': K['lu'], 'prix_insee': K['insee']['mois'], 'loiret': K['loiret'], 'sources': [{'nom': s[0], 'producteur': s[1], 'licence': s[2], 'du': s[3], 'lien': s[5]} for s in K['sources']]}, indent=1)
print('site', V, ', '.join(f'{f.name} {f.stat().st_size // 1024} Ko' for f in sorted(S.iterdir())))
