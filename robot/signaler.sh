#!/bin/bash
# Un signalement par sujet : ouvert s'il y a quelque chose à dire, mis à jour s'il l'est déjà, fermé quand la liste est vide.
#   bash robot/signaler.sh "Titre" fichier-de-la-liste.md "Phrase d'introduction"
set -euo pipefail
titre="$1"; liste="$2"; intro="$3"
numero=$(gh issue list --state open --limit 100 --json number,title | python3 -c 'import json,sys; print(next((x["number"] for x in json.load(sys.stdin) if x["title"] == sys.argv[1]), ""))' "$titre")
if [ -s "$liste" ]; then
  { printf '%s\n\n' "$intro"; cat "$liste"; } > "$RUNNER_TEMP/signalement.md"
  if [ -n "$numero" ]; then gh issue edit "$numero" --body-file "$RUNNER_TEMP/signalement.md"; else gh issue create --title "$titre" --body-file "$RUNNER_TEMP/signalement.md"; fi
elif [ -n "$numero" ]; then gh issue close "$numero" --comment "Plus rien à signaler : fermé par le robot."
fi
