#!/usr/bin/env python3
"""La hausse des prix sur un an, ensemble et énergie, pour le repère affiché à côté des tarifs. Source : Insee, Banque de données macroéconomiques. Écrit donnees/insee.json."""
import calendar, re, subprocess
from commun import *
SERIES = {'ensemble': '011814632', 'energie': '011813866'}  # indice des prix à la consommation, base 2025, glissement annuel, ensemble des ménages, France
MOIS = 'janvier février mars avril mai juin juillet août septembre octobre novembre décembre'.split()
def principal():
    t = subprocess.run(['curl', '-sSfL', '--retry', '3', '--retry-delay', '10', '--retry-all-errors', '-m', '60', f'https://bdm.insee.fr/series/sdmx/data/SERIES_BDM/{"+".join(SERIES.values())}?lastNObservations=3'], capture_output=True, check=True, text=True).stdout; V = {}
    for tete, corps in re.findall(r'<Series ([^>]*)>(.*?)</Series>', t, re.S):
        n = re.search(r'IDBANK="(\d+)"', tete)[1]; titre = re.search(r'TITLE_FR="([^"]*)"', tete)[1]
        if 'Glissement annuel - Ensemble des ménages - France - ' not in titre: arret('la série Insee ' + n + ' a changé : ' + titre)
        V[n] = {re.search(r'TIME_PERIOD="([^"]+)"', o)[1]: float(re.search(r'OBS_VALUE="([^"]+)"', o)[1]) for o in re.findall(r'<Obs ([^>]*)', corps) if 'NaN' not in o}
    commun = sorted(set.intersection(*(set(V.get(n, ())) for n in SERIES.values())))
    if not commun: arret('aucun mois commun aux deux séries de l’Insee')
    m = commun[-1]; x = {k: V[n][m] for k, n in SERIES.items()}
    if not all(-15 < v < 80 for v in x.values()): arret(f'hausse des prix invraisemblable : {x}')
    ecrire_json(R / 'donnees/insee.json', {'mois': f'{MOIS[int(m[5:]) - 1]} {m[:4]}', **x, 'au': f'{m}-{calendar.monthrange(int(m[:4]), int(m[5:]))[1]}', 'lien': 'https://www.insee.fr/fr/statistiques/serie/' + SERIES['ensemble']}); print('Insee', m, x)
if __name__ == '__main__': principal()
