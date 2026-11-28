# RAUS Photoreal V6 — pipeline de photogrammétrie de rue

Lot 6 à appliquer après les lots 1–5. Aucun relevé réel inclus, aucun rendu réel revendiqué. Conserve les licences et mentions de RAUS/Open World des lots précédents. L'acquisition Panoramax respecte les licences explicites reconnues par le script ; vérifier les attributions, conditions de réutilisation et obligations de partage à l'identique avant toute redistribution. Les licences héritées de collections non résolues sont écartées par prudence. Les métadonnées et les sources sont conservées dans `inventory.json`. Ne pas publier des données personnelles non floutées ; ne pas chercher à inverser le floutage.

## Pipeline local

```sh
python -m pip install -r lot6/requirements.txt
python lot6/street.py acquire pilot --limit 60
python lot6/street.py acquire pilot --limit 60 --download
python lot6/street.py prepare pilot
python lot6/street.py reconstruct pilot
# sur un dossier de travail neuf avec les mêmes images, si GPU compatible et COLMAP MVS :
python lot6/street.py reconstruct pilot-gpu --gpu --dense
```

La zone par défaut englobe La Meilleraye-de-Bretagne, modifiable via `--bbox ouest sud est nord`. Le premier appel inventorie seulement. Les panoramas equirectangulaires explicitement identifiés sont convertis en quatre vues rectilinéaires de FOV 90°. Les images ambiguës au ratio 2:1 et panoramas tronqués sont écartés. Le yaw est relatif à l'image, pas au nord. COLMAP utilise une estimation indépendante des poses ; les vues issues d'un même panorama n'ajoutent pas de parallaxe entre elles. Une couverture multi-vues suffisante, des dates cohérentes et plusieurs positions de capture sont indispensables. Le script détecte les anciens et nouveaux noms de paramètres GPU, sélectionne la reconstruction avec le plus de vues et refuse les faibles taux d'enregistrement. Le mode dense utilise la recette MVS compatible CUDA. Une machine de 4 Go de RAM peut être insuffisante : limiter le lot, faire le calcul sur une machine adaptée, pas dans Vercel.

Le résultat dense est `dense/mesh.ply`, éventuellement avec couleurs de sommets selon la version. Pour un vrai atlas photographique, utiliser le texturage de COLMAP (`colmap mesh_texturer -h` selon la version) ou un outil de texturage multi-vues compatible, vérifier visuellement les UV, puis exporter en OBJ avec MTL et images ou GLB. Ce lot ne réalise pas l'atlas automatiquement. Le fichier PLY seul ne constitue pas un modèle photoréaliste texturé. Pas de Gaussian Splatting entraîné dans ce lot.

## Calage et import

Relever au minimum quatre points homologues non colinéaires sur le modèle et des références LiDAR/topographiques ; réserver trois autres points indépendants, répartis spatialement, pour contrôler le calage. Créer un JSON avec `fit_src`, `fit_dst`, `check_src`, `check_dst` (tableaux de triplets), `lat`, `lon`, `datum`, `source` (attributions complètes et dates). Les coordonnées de destination sont en mètres dans le repère RAUS à l'ancre : X est, Y altitude absolue dans le datum vérifié, Z sud. Convertir les coordonnées géographiques selon le repère Mercator local RAUS. Pas de correction automatique du référentiel altimétrique. `source` et `datum` sont déclaratifs ; le test d'erreur ne prouve pas l'authenticité des données. Par défaut seuil max 1 m, ajustable jusqu'à 2 m. Le contrôle métrique n'est pas une mesure de la précision de tous les sommets.

```sh
python lot6/street.py export modele-texture.glb controle.json /chemin/raus/frontend/public/street
python lot6/apply.py /chemin/raus --base-ref BASE
python lot6/apply.py /chemin/raus --base-ref BASE --apply
cd /chemin/raus/frontend
npm ci
npm run typecheck
npm run build
```

BASE est le commit RAUS d'origine (avant lot 1). Commiter chaque lot avant le suivant. L'application du patch est contrôlée par ancres et SHA historiques ; dry-run par défaut. L'export produit `street.glb` et `street.json` avec l'erreur mesurée et le SHA256. Un modèle à la fois, plafond 40 MiB, max 250k triangles sur mobile selon manifeste, annulation et libération du GPU, repli sur RAUS. Le bouton « Aperçu façades 3D » affiche une superposition pour comparaison. Il ne masque pas les géométries procédurales : des recouvrements sont possibles, et les collisions ne sont pas recalculées. Le remplacement par bâtiment demande segmentation géométrique et tests de collision supplémentaires. Ne pas utiliser cet aperçu comme preuve de précision de la navigation.

## Tests et sources

`python -m unittest -v test_street.py` : données synthétiques, projection, licence, similarité métrique et refus d'erreur, cas colinéaire. Syntaxe TypeScript contrôlée séparément ; aucune compilation intégrale ni test WebGL. L'API live n'était pas accessible dans l'environnement de cette session et COLMAP n'y était pas installé. Aucun téléchargement réel ni reconstruction réelle réalisé.

- https://docs.panoramax.fr/backend/api/api/
- https://colmap.github.io/cli.html
- https://cartes.gouv.fr/telechargement/IGNF_MNS-LIDAR-HD
