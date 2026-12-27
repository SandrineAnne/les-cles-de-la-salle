#!/bin/bash
# Refait tout à partir des données et des sources, puis essaie. Même chose sur un ordinateur et chez GitHub.
# Demande Python 3.12 ou plus, Node 22 ou plus, Google Chrome et « pip install playwright ».
set -euo pipefail
cd "$(dirname "$0")"
python3 robot/loiret.py
python3 assembler.py
python3 robot/modele.py "$(date +%F)"
for f in coeur liaison departement; do node "tests/$f.test.js"; done
python3 tests/france.py
python3 tests/ecrans.py
python3 robot/site.py
