# RAUS Photoreal V5 — Relevés 3D

Lot 5 à appliquer après les lots 1–4 (archive V4 incluse). Conserve les licences RAUS et Open World. Aucun accès à des photos ou relevés non autorisés. Ce lot n'inclut **aucun relevé réel** de La Meilleraye-de-Bretagne.

## Intégration
Sur une branche dédiée, conserver le SHA du commit RAUS original (`BASE`). Appliquer les lots précédents selon leurs README et faire un commit après chaque lot. Puis :

```sh
python lot5/apply.py /chemin/raus --base-ref BASE
python lot5/apply.py /chemin/raus --base-ref BASE --apply
cd /chemin/raus/frontend
npm ci
npm run typecheck
npm run build
```

Les ancres et SHA historiques sont contrôlés, dry-run par défaut. Aucun push automatique. Utiliser Node compatible avec le package RAUS. Tests de navigateur réels nécessaires avant fusion.

## Générer une vraie dalle
Récupérer les dalles MNS et orthophotos RGB géoréférencées sur les portails officiels. Les assembler en mosaïques GeoTIFF si nécessaire (la dalle RAUS z14 est plus large qu'une dalle IGN 1 km, avec marge de rééchantillonnage). S'assurer du référentiel altimétrique, de la licence, de la date, de la couverture et de la conversion vers le référentiel vertical utilisé par le relief RAUS : **aucune correction verticale automatique**. Le paramètre `--datum` documente la vérification humaine, il ne réalise pas une conversion.

- https://cartes.gouv.fr/telechargement/IGNF_MNS-LIDAR-HD
- https://cartes.gouv.fr/telechargement/IGNF_MNT-LIDAR-HD
- https://cartes.gouv.fr/ (orthophotos)

```sh
python -m pip install -r lot5/requirements.txt
python lot5/survey.py --dsm MNS-mosaique.tif --ortho ORTHO-RGB-mosaique.tif --lat 47.559508 --lon -1.401836 --out /chemin/raus/frontend/public/survey --source "IGN, MNS LiDAR HD et BD ORTHO, dates et licence" --datum "référentiel vertical réellement vérifié"
```

Le générateur découpe la tuile Mercator z14, rééchantillonne une grille de surface, exporte GLB (axes X est, Y haut, Z sud) et manifeste. Les altitudes sont conservées. Pas de remplissage artificiel des cellules nodata. Les pixels RGB sont projetés par UV. Grille 257² / texture 2048² par défaut; options `--grid 513 --texture 4096` (bureau/qualité), `--grid 129 --texture 1024` (mobile). Le MNS d'origine peut avoir un pas de 50 cm, mais le GLB est rééchantillonné : la résolution réelle affichée est largeur de dalle / (grid-1). La précision ne peut pas être supérieure aux sources. La couverture locale et les droits des images restent à vérifier.

## Mode relevé
Activer « Relevé 3D » dans le HUD. Le chargeur lit les manifestes et GLB servis localement. Un seul modèle résident, annulable, limite 40 MiB, repli sur RAUS en cas d'erreur. Le groupe de géométrie procédurale de la dalle courante est masqué seulement après chargement du modèle complet ; il redevient visible lors du retrait. Le reste du monde demeure procédural. Les collisions et hauteurs de marche sont celles de RAUS : mode de visualisation, pas de navigation fiable sur le MNS. La vue MNS est une surface 2.5D ; elle ne restitue pas de véritables façades verticales, surplombs ni dessous de ponts. Des photos multi-vues calibrées et une reconstruction séparée seront nécessaires pour le photoréalisme à pied. Aucun GLB de test n'est publié comme relevé réel.

## Vérification
`python -m unittest -v test_survey.py` crée deux rasters de test, vérifie les coordonnées, altitudes, normales et texture après export puis le refus des données manquantes. Tester en réel : alignement sur points de contrôle, absence de saut vertical, passages aux limites de dalles, bascule rapide du mode, retour au terrain procédural, orientation de la texture, GPU et mémoire sur Android/iPhone, et comparatif des collisions. Ne pas publier avant validation.
