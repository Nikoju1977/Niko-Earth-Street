# RAUS × Open World — Lot 1

Ce paquet contient un portage ciblé, pas un deuxième moteur ou une application autonome. RAUS reste le moteur principal et toutes les attributions existantes sont conservées. Aucune clé API ni dépendance npm additionnelle.

## Installation (à effectuer dans une copie propre de RAUS)

1. Décompresser ce dossier **en dehors** du clone RAUS.
2. Dans le clone RAUS, créer une branche dédiée : `git switch -c fusion/open-world-lot1`.
3. Depuis ce dossier de fusion : `python apply.py /chemin/vers/raus` (contrôle SHA Git et ancres exactes, aucune modification).
4. Si le contrôle réussit : `python apply.py /chemin/vers/raus --apply`.
5. Dans RAUS : `git diff` puis `git status --short` (les deux modules et la notice sont nouveaux). Depuis `frontend/`, `npm ci`, `npm run typecheck`, `npm run build`. Lancer le backend et le frontend selon le README de RAUS. Tester à pied et en survol sur La Meilleraye-de-Bretagne, Nantes, Paris, Lisbonne et un site montagneux.
6. Si la validation est positive : `git add frontend/src/viewer OPEN-WORLD-NOTICE.md` puis `git commit -m "Port exact mesh indexing and adaptive graphics from Open World"` et publier la branche avec un compte habilité. Ouvrir une PR, pas de fusion directe de main.

Si le contrôle SHA échoue, ne pas forcer : il faut réexaminer la version actuelle. L'option `--allow-changed-base` est réservée à une revue manuelle des modifications de la base. Pour revenir en arrière avant commit, depuis le clone RAUS (branche de fusion propre au départ), `git restore frontend/src/viewer/Engine.ts frontend/src/viewer/TileManager.ts frontend/src/viewer/buildTypes.ts frontend/src/viewer/tile.worker.ts` et supprimer uniquement les trois fichiers ajoutés. Après commit, utiliser `git revert` sur le commit de fusion.

## Ce qui change

- Exact vertex indexing : dédoublonnage des sommets byte-identiques dans le Web Worker, avant transfert vers le thread principal. Index 16/32 bits, maintien des UV, normales et couleurs, aucun changement des triangles, abandon de l'indexation si elle n'économise aucun octet. Terrain exclu pour préserver les raccords de RAUS. Limite de 500 000 sommets par mesh pour borner les allocations temporaires. Pas de promesse de FPS : le temps de calcul worker supplémentaire doit être mesuré.
- Qualité adaptative : conservation des cinq niveaux RAUS, réduction après deux mesures successives sous 40 FPS, récupération après six mesures à 55 FPS ou plus, remise à zéro durant les transitions et onglets masqués. Aucun changement de physique ou de caméra.
- Licence MIT d'Open World conservée dans OPEN-WORLD-NOTICE.md.

## Vérification réalisée

TypeScript 5.8.3, Node 22.16.0 : compilation stricte des deux modules et tests numériques isolés. `TEST-RESULTS.txt` contient les résultats. Pour les reproduire : `tsc --strict --target ES2020 --module commonjs --outDir test-build compactMesh.ts adaptiveQuality.ts` puis `node test.cjs`.

Non réalisés : application du patch au clone complet, compilation intégrale RAUS, test WebGL, benchmarks FPS réels, test Android/iOS, test des services cartographiques, déploiement. Accès GitHub lecture seule sur tpaulico-dotcom/raus et pas de réseau Git depuis le runtime local. Les SHA de référence proviennent des lectures GitHub du 28 novembre 2026.

## Lots suivants proposés (non inclus)

- Adapter le globe MapLibre et la navigation OSRM à l'interface RAUS.
- Porter la physique automobile 120 Hz et le joueur troisième personne après adaptation des collisions et de la hauteur RAUS.
- Sous-tuiles z16 / streaming, enrichissement Overture et relief distant avec budgets CPU/GPU mesurés.
- Photographies réelles : couche orthophoto IGN en France (selon conditions), sources mondiales adaptées, puis photogrammétrie depuis images autorisées et calibrées. Ne pas présenter les façades générées comme réelles.
