# RAUS Earth Fusion V20 — branche d'intégration
Sources : [RAUS / RoadWalk](https://github.com/tpaulico-dotcom/raus) (MIT + attribution RAUS / https://www.lechasseur.art), révision bd1b25ad29535f66c4ed0b9edf86f9d47b29dbf4 ; Niko GEO Native V19.

## Compilation
Depuis cette branche, avec Git, Python 3 et Node.js 24 :
```sh
python3 tools/build-roadwalk-fusion.py --output ../RAUS-Fusion --build
```
Le dossier produit contient le frontend React/Three.js et le backend FastAPI originaux, ainsi que Niko GEO dans frontend/public/earth. Les liens transmettent la position ; le cap est transféré vers Niko GEO uniquement. Un seul moteur actif par page. Pas de mélange des maillages ni de photographie de façade ajoutée.

Pour démarrer localement : suivre le README RAUS dans le dossier produit (backend port 8001, frontend Vite). Pour déployer : importer ce dossier dans un dépôt/projet Vercel autorisé, avec le vercel.json original. Ne pas publier sur le projet de Thierry sans son accord.

Les sources externes peuvent être indisponibles, leurs licences et quotas s'appliquent. Vérifier les performances et la navigation réelle sur mobile et PC ; une compilation ne valide pas les flux cartographiques.
