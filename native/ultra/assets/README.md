# Assets externes
Ne pas committer de modèles sans licence vérifiée.
- car.glb : carrosserie visuelle, unités mètres, +Z avant, origine châssis, roues séparées du modèle.
- survey.glb : scène locale métrique, origine locale, Y haut; marqueur Node3D VehicleSpawn, position au-dessus d'une route.
- Les collisions de la scène importée sont générées depuis les maillages. Pour une grande scène, fournir ultérieurement des proxies simplifiés, découpés en secteurs.
- Accompagner chaque source d'une licence, auteur, URL, coordonnées, système géodésique et résolution. Pas de scènes Google/Apple propriétaires.

## Importer un MNT mesuré (première version)
Exporter un MNT IGN en grille ASCII ESRI avec GDAL, en Lambert-93 EPSG:2154 (mètres), maximum 512 x 512 points, sans NoData. Conserver la résolution réelle et l'URL de la donnée. Le script ne télécharge aucune donnée.
Depuis native/ultra :
```sh
python3 tools/dem_to_glb.py /chemin/mnt.asc assets/survey.glb --crs EPSG:2154 --source-url "URL officielle du jeu de données" --license "Etalab-2.0"
```
Le GLB contient le relief triangulé, les normales, les UV et le marqueur de départ ; survey.source.json conserve origine, résolution, empreinte SHA256 et provenance déclarée. Réimporter dans Godot. Le départ est automatique au quart de la grille, pas garanti sur une route réelle. Aucun bâtiment ni chaussée n'est généré par ce convertisseur. Les tests utilisent une grille synthétique, pas une mesure IGN.

## Routes et bâtiments géographiques (lot 3)
Fournir une FeatureCollection en coordonnées projetées EPSG:2154 (format JSON de géométrie, pas du GeoJSON RFC7946 en longitude/latitude). Utiliser GDAL/ogr2ogr pour reprojeter une extraction OSM locale, et renommer/normaliser ses champs: highway, width (m), bridge, tunnel, building, height (m), building:levels. Les lignes et polygones doivent être complètement dans le MNT.
Ajouter au script : --features carte.json --feature-source "URL de l'extraction" --feature-license ODbL-1.0.
Les routes sont des bandes 3D drapées sur le relief, les maisons des volumes à toiture plate. Hauteurs et largeurs absentes sont estimées, comptabilisées dans le manifeste; les ponts/tunnels, trous et géométries non prises en charge sont ignorés et comptés. Pas de raccord de carrefour, ni toit réel, ni façade photographique à ce stade. Le départ reste celui du MNT. Conserver l'attribution OSM et appliquer les obligations ODbL aux données dérivées.

## Secteurs mondiaux (lot 4)
Depuis native/ultra/tools, installer les dépendances du générateur: python -m pip install -r requirements-global.txt.
Exemple: python global_sector.py ../assets --lat 25.76 --lon -80.19
Le générateur emploie une projection locale métrique WGS84 azimutale équidistante, des tuiles d'altitude Terrarium AWS/Mapzen et des voies/empreintes OSM via Overpass. Il produit un GLB de 600m de côté par défaut et conserve les sources et empreintes SHA256. Réimporter dans Godot.
Couverture théorique: latitudes -84.9 à 84.9 degrés, avec traitement de l'antiméridien. Les pôles, les données manquantes, l'océan et l'indisponibilité des services ne sont pas assimilés à une zone routière. Les bâtiments multipolygones, ponts et tunnels ne sont pas pris en charge. Altitude et détail variables selon les sources. Ce n'est pas encore un streaming mondial continu ni une reconstruction photographique. Le départ automatique peut être hors route.
Ne télécharger qu'un secteur à la fois; respecter les quotas et attributions. Pour un usage soutenu, utiliser des extraits OSM et tuiles auto-hébergées. IGN reste une option locale haute définition. Le workflow manuel d'acquisition devient sélectionnable une fois présent sur la branche par défaut; aucune récupération réseau réelle n'est prouvée par les fixtures CI.

## Packs contigus (lot 5)
python tools/world_pack.py assets/world --lat 35.68 --lon 139.76 (depuis native/ultra)
Le pack borné de neuf secteurs emploie la même projection et le même référentiel vertical. Le chargeur natif charge le secteur central puis ses voisins depuis les ressources GLB importées, et libère les secteurs éloignés. Le freinage logiciel limite le franchissement vers un secteur absent sans garantir l'arrêt physique. Les tests de bord utilisent des altitudes synthétiques. Le réseau routier conserve des lacunes aux frontières (bandes rognées), les bâtiments traversant une frontière sont omis, les normales peuvent différer aux jonctions. Pas de téléchargement à la volée, d'extension de pack automatique, ni de couverture planétaire simultanée. Ne pas redistribuer sans respecter les licences des données.

## Matériaux photographiques CC0 (lot 6)
Depuis native/ultra/tools, installer requirements-global.txt puis exécuter python prepare_pbr.py. Réutilise le catalogue Poly Haven du projet web: asphalt_02, plastered_wall, grass_path_2. Les trois cartes par matériau (couleur, normale OpenGL, rugosité) sont vérifiées par empreinte et dimensions. Le moteur applique ces ressources aux maillages Terrain, Roads et BuildingWalls, en projection triplanaire métrique. Sans fichiers, conserve le matériau de base. Les toits ne sont pas couverts par ce lot. La CI valide séparément des textures synthétiques et l'acquisition réelle; aucune comparaison visuelle AAA n'est démontrée. Consulter le manifeste pour distinguer les fichiers de test des vrais matériaux. 

## Modèles détaillés CC0 (lot 7)
Exécuter python tools/prepare_models.py depuis native/ultra. Source versionnée: https://tevy.dev/models/muscle-car (LOD0), https://tevy.dev/models/plane-tree et https://tevy.dev/models/scots-pine (LOD2). Le manifeste enregistre les URL, licences, triangles, extensions glTF et empreintes des fichiers acquis. Le moteur aligne la carrosserie sur les axes des roues, masque les roues statiques et conserve les roues physiques du prototype. Le modèle est un fastback générique, pas une reproduction licenciée de Mustang. Les arbres sont instanciés dans le terrain de test procédural seulement; pas encore d'implantation géographique ou de forêt réelle. L'import et le test de conduite avec les fichiers réels sont des contrôles CI distincts. Aucune preuve de qualité visuelle AAA ou d'adaptation à tous les GPU.

### Compatibilité des modèles Godot 4.4.1
Après acquisition, depuis native/ultra/tools, installer les dépendances Node indiquées dans le job cc0-models puis exécuter node normalize_models.mjs. Le convertisseur décode Meshopt et déquantifie les attributs avant import, vérifie les triangles, noms des roues et empreintes. Il préserve les textures KTX2; leur affichage reste à vérifier. Les dépendances directes sont épinglées mais les transitives ne sont pas encore verrouillées. Le workflow rejette explicitement les erreurs d'import.

## Arbres géolocalisés (lot 8)
Les secteurs demandent aussi les noeuds OSM natural=tree. Le fichier vegetation.json contient les identifiants, coordonnées locales sur le maillage, hauteur et indicateurs d'estimation. Le chargeur des packs instancie les modèles CC0 correspondants, en les dimensionnant selon la hauteur et en respectant l'ownership des frontières. Maximum 128 arbres par secteur, pas de plantation aléatoire sur les routes. Les espèces ne sont pas identifiées: le type de feuillage sélectionne un modèle générique de platane ou de pin, et la hauteur absente vaut 10 m. Les arbres non cartographiés et forêts polygonales ne sont pas générés. Les arbres sont visuels uniquement, sans collision individuelle. CI combine de vraies ressources GLB et des positions synthétiques. Le téléchargement OSM en direct et le rendu GPU restent à qualifier.

## Toitures volumétriques (lot 9)
Les empreintes rectangulaires avec roof:shape=gabled produisent quatre triangles de toiture et deux pignons. La hauteur totale renseignée reste respectée, roof:height fixe la pente si présente; sinon une hauteur estimée est comptabilisée. roof:orientation along/across est pris en charge. Les empreintes non rectangulaires ou formes non gérées conservent une toiture plate et un compteur de limitations. Aucune façade photographique ni ouverture réelle n'est reconstruite. Ne pas confondre attributs OSM déclaratifs et mesures certifiées.

## Détails de façade (lot 10)
Les bâtiments résidentiels, bureaux et quelques types commerciaux génèrent des panneaux 3D de fenêtres, encadrements et portes estimés selon la longueur des murs et le nombre d'étages. La géométrie est décalée de quelques centimètres pour éviter le z-fighting, sans perforer les murs ni prétendre connaître les ouvertures réelles. Matériaux différenciés pour vitrage et menuiserie; pas de façade photographique. Les panneaux sont exclus des collisions et le budget est limité à 512 fenêtres par bâtiment et 12000 par secteur. Un compteur indique le caractère estimé des ouvertures. Les types non pris en charge conservent leurs volumes. Les tests existants de toitures et de conduite restent actifs.

## Photogrammétrie : scène et collisions distinctes (lot 11)
Reconstituer les photos autorisées avec COLMAP (https://github.com/colmap/colmap), texturer/éditer dans Blender, exporter un GLB autonome statique, puis un second GLB décimé de collision dans le même repère. Recaler échelle et orientation sur des points de contrôle avant export. Le format est local métrique, +X est, +Y haut, +Z sud. Depuis native/ultra :
```sh
python tools/scan_bundle.py /path/visual.glb /path/proxy.glb assets/scan --source "source des photographies et reconstruction" --license "licence vérifiée" --spawn 10 2 20
godot --path . -- --scan
```
Le script vérifie les budgets (1M triangles visuels, 100k collisions, 100MiB par GLB), empreintes et absence de dépendances externes. Le moteur vérifie les empreintes des fichiers bruts et crée les collisions du proxy invisible, pas du visuel. Mode destiné au projet source importé dans l'éditeur; pour export binaire, inclure explicitement les GLB bruts et JSON ou adapter la vérification. La CI utilise une paire de terrains synthétiques, pas une scène reconstruite à partir de photos. Aucun entraînement Gaussian Splatting, rendu splat ni acquisition automatique de photos n'est livré. La reconstruction, le recalage et la décimation restent des étapes externes.

## Gaussian Splatting optionnel (lot 12)
GDGS MIT, révision c22024b33a24e06d8629c654825fabd0485b2dba. Depuis native/ultra, exécuter python tools/install_gdgs.py (installe l'addon localement, conserve sa licence, active le plugin). Préparer d'abord le pack scan et son proxy de collision. Préparer ensuite un PLY standard entraîné, via python tools/splat_bundle.py capture.ply assets/splat --position 0 0 0 --rotation 0 0 180 --scale 1 --source "source vérifiée" --license "licence vérifiée". Le recentrage effectué par GDGS et sa correction d'orientation imposent un recalage manuel sur le proxy. Ne pas supposer que ces valeurs d'exemple alignent une capture réelle. Réimporter dans Godot et lancer godot --path . -- --splat. Le mode refuse l'absence de ressource et masque le maillage visuel seulement après son chargement; les collisions restent indépendantes. Limite de 250000 Gaussiennes, 80 Mio PLY, pas une garantie de mémoire GPU. Forward+ utilise le compositor, Compatibility le raster du plugin. CI dédiée avec 100 Gaussiennes synthétiques: ne valide pas une capture réelle, le rendu visuel ni la performance. Aucun entraînement de capture intégré.

### Validation Gaussian
Correctif: le fixture PLY utilise le nombre exact de champs et deux tests vérifient son intégrité. L'installateur conserve la licence MIT et applique un patch local documenté qui limite GDGS aux PLY afin de ne pas intercepter les GLB classiques. La CI demande un PNG de la vue du moteur en mode raster logiciel. Une capture non vide ne prouve pas à elle seule la qualité du rendu des gaussiennes.

### Validation raster isolée (lot 13)
L'option --raster-only de l'installateur exclut uniquement les deux dossiers de shaders Compute GLSL de l'import Godot Compatibility, dans la copie locale de CI. L'installation standard les conserve pour Forward+. Ne pas réutiliser ce checkout raster-only pour tester Compute. Un nouveau test graphique fixe compare deux PNG, gaussiennes visibles puis masquées, et exige au moins 100 pixels significativement différents et l'activation du backend Raster. Il ne valide ni une vraie capture photographique, ni le débit GPU, ni le mode Forward+.

## Capture photographique externe (lot 14)
Source sélectionnée: Wakufactory, sakura(trimmed), capture iPad Pro/Scaniverse, CC0 déclarée sur https://www.wakufactory.jp/wxr/splats/sample.html. Le workflow télécharge un seul PLY avec limite de 160 Mio, conserve SHA256 source et réduit à 100000 points par échantillonnage uniforme d'indices si nécessaire. Cette réduction peut dégrader la qualité; pas de réentraînement. Les captures non conformes sont rejetées. Test raster A/B isolé à caméra cadrée sur l'AABB, PNG et manifeste en artefacts. Aucune position GPS, collision de cette capture, reconstruction urbaine ou mesure de FPS n'est démontrée. Pas de redistribution du PLY par ce workflow.

### Nettoyage des captures réelles
Le téléchargement réel a atteint la validation PLY mais contenait des valeurs non finies. Le nouveau filtre retire les attributs inutilisés (dont les normales), rejette les lignes dont les paramètres Gaussian utiles sont non finis, dont les log-échelles sortent de [-30,30], ou dont la rotation est dégénérée. Il conserve le nombre rejeté dans sampled_invalid et garde la validation stricte du PLY de sortie. Le test synthétique vérifie une normale NaN ignorée et une position NaN rejetée. Aucun rendu réel n'est affirmé avant la CI.

## Secteur réel et départ automobile (lot 15)
Le générateur mondial tente un départ sur une route effectivement générée: segment de 35 m ou plus, largeur >=3 m, pente moyenne <=15 %, position à 5 m du début et cap du segment. Si aucun candidat, conserve le départ terrain; la CI réelle refuse ce fallback. Le test réseau porte sur un secteur public 600 m autour de 47.56,-1.40, un seul téléchargement OSM et quelques tuiles d'altitude, sans substitut synthétique. Il vérifie provenance, routes et avance physique de plus de 5 m dans le cap initial, pas le maintien exact sur la chaussée. Les routes et bâtiments restent approximés; pas de capture photographique géoréférencée associée. Le workflow n'est déclenché automatiquement que par modification de son propre fichier, afin de limiter les requêtes publiques.

### Acquisition OSM résiliente
Le premier test réel a échoué HTTP 502 au POST Overpass principal. Le nouveau client utilise GET avec requête encodée, au maximum deux instances documentées, FOSSGIS et Private.coffee, et un cache par empreinte de requête de 24h. Les réponses incomplètes sont rejetées; aucune bascule sur 429/403. Le manifeste conserve l'instance effectivement utilisée et l'indication de cache. Ne pas utiliser ces serveurs publics pour une collecte mondiale massive: employer les extraits régionaux ou un service auto-hébergé. Les tests simulent les erreurs de transport; la CI réelle reste nécessaire.

## Données cartographiques locales (lot 16)
Préparer un extrait régional OSM PBF (par exemple Geofabrik), puis découper localement avec osmium-tool:
```sh
osmium extract -b -1.41,47.55,-1.39,47.57 -s complete_ways regional.osm.pbf -o local.osm
python tools/global_sector.py assets --lat 47.56 --lon -1.40 --osm-extract local.osm --osm-source "Geofabrik / OSM, URL et date de l'extrait" --cache /chemin/cache
```
Le parseur XML borné accepte les voies complètes et arbres individuels, refuse les références manquantes, conserve l'empreinte du fichier source. Après mise en cache des tuiles d'altitude, ajouter --offline pour interdire toute récupération réseau du secteur. Les coordonnées de l'extrait doivent couvrir le secteur demandé; le programme ne certifie pas l'exhaustivité cartographique ni la provenance déclarée. Les relations multipolygones ne sont pas reconstruites. Aucun téléchargement massif automatique. La CI teste le parseur sur un extrait synthétique et l'interdiction de réseau en cas de tuile manquante; elle ne prouve pas encore la conduite issue d'un PBF réel.

## Fusion métrique terrain + Gaussian (lot 17)
Mode --registered: superpose une capture Gaussian au secteur unique survey.glb, conserve terrain, routes et collisions du secteur. Le recalage est une similitude horizontale (rotation Y, échelle uniforme, translation XYZ); la capture doit déjà être redressée. Mesurer au moins 3 points non colinéaires après recentrage et correction Z180 de GDGS, et leurs correspondances en mètres locaux du terrain. JSON: [{"capture_xyz":[x,y,z],"survey_xyz":[x,y,z]}, ...]. Depuis native/ultra:
```sh
python tools/geo_splat_registration.py assets/survey.glb assets/splat controls.json assets/registration.json
godot --path . -- --registered
```
Le calcul rejette des résidus excessifs (RMSE 0.5 m par défaut, max 1 m), lie par SHA256 le secteur, capture et métadonnées; interdit la fusion d'un terrain réel avec une capture synthétique et inversement. Les correspondances sont déclarées, pas des mesures certifiées; le résidu d'ajustement n'est pas une précision géodésique indépendante. Le test CI utilise deux sources synthétiques, vérifie le transform, la conduite et une capture PNG. Pas de preuve de fusion de deux sources réelles, pas de remplacement des bâtiments sous le splat, pas de streaming des captures, pas de collisions spécifiques aux splats.

## Qualité photo adaptative (lot 18)
En mode --registered, F6 sélectionne Eco / Balanced / Ultra. La distance est mesurée depuis la caméra jusqu'à la boîte englobante mondiale de la capture. Seuils de réapparition/disparition (m): 45/65, 100/140, 200/260. Hystérésis temporelle: baisse d'un niveau après 3 secondes sous 24 FPS; remontée après 8 secondes au-dessus de 45 FPS, plafonnée au profil choisi. Le terrain géométrique et les collisions ne sont jamais masqués par cette politique. Le HUD expose le profil, le niveau et une estimation FPS. Les tests de conduite existants gardent la capture visible afin de rester reproductibles. Test spécifique des seuils, du retour de qualité et de la distance. Cette première version masque le rendu éloigné; elle ne décharge pas les données GPU, ne réduit pas le nombre de gaussiennes proches et ne garantit aucun débit sur un matériel donné.

## Streaming photographique local (lot 19)
Mode --photo-stream, avec un unique survey.glb et assets/photo_tiles/index.json (version:1, synthetic bool, survey_sha256, tiles: [{id:"nom",radius_m:3}]). Chaque dossier photo_tiles/nom contient capture.ply, splat.json et registration.json créés par geo_splat_registration.py pour le même secteur. Rayon déclaré 0..100 m, 128 entrées maximum, identifiants bornés. Le moteur sélectionne les plus proches à chaque demi-seconde, décharge les nœuds hors budget avant de charger une capture par tick; le chargement est synchrone et peut occasionner une pause. Budget Eco 60k/1 capture, Balanced 150k/2, Ultra 250k/4. Les ressources Gaussian sont chargées sans cache Godot global, mais la libération exacte VRAM dépend du backend et n'est pas mesurée. Les collisions géographiques restent actives. Test de cycle 1→1→2→0 captures synthétiques, destruction des nœuds et comptage. Pas de téléchargement, ni génération automatique des points de contrôle, ni streaming entre secteurs géographiques dans ce lot.

## Streaming asynchrone (lot 20)
Le streamer local lance au maximum un Thread de lecture, validation SHA256 et décodage de la ressource Gaussian sans cache global. Le montage des nœuds et l'initialisation graphique restent sur le thread principal. La réservation pending_points est conservée jusqu'à la fin du travail; un résultat devenu hors portée est ignoré et ne monte pas de scène. À la destruction, le worker est joint. Le test vérifie l'abandon d'un chargement obsolète, les transitions 1→1→2→0, la destruction des nœuds et la fermeture pendant un chargement. Les textures et buffers GPU peuvent encore provoquer une pause lors du montage, et la fermeture peut attendre la fin d'une lecture. Ce n'est pas une garantie de fluidité ni une mesure de VRAM; les captures restent préinstallées dans un seul secteur.
