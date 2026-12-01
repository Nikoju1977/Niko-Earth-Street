# RAUS Earth Street — Studio Niko Design

Version autonome expérimentale 0.1.0, inspirée de RAUS — Réseau Actif d'Utilité Sociale (https://github.com/tpaulico-dotcom/raus) · https://www.lechasseur.art. Ce projet ne modifie pas le dépôt de Thierry et n'est pas une version officielle de RAUS.

## Démarrage
Décompresser. Windows : lancer `start.bat` (Python 3 requis). Mac/Linux : dans le dossier, `python3 -m http.server 8080 --bind 127.0.0.1`, puis ouvrir http://localhost:8080. Ne pas ouvrir index.html en file:// (modules ES). Une connexion Internet est nécessaire pour les données. Option : `npm install` installe Three.js localement ; sinon le CDN jsDelivr fournit la version 0.170.0. Hébergement statique HTTPS possible ; ne pas déployer node_modules. Aucun compte ni clé dans le code. Les services tiers peuvent limiter leurs accès et le CDN peut être bloqué.

## Navigation
- Recherche par ville/adresse (Nominatim, sur soumission seulement) ou latitude, longitude. GPS sur consentement (HTTPS ou localhost).
- Piéton 1,70 m, voiture, survol. ZQSD/WASD/flèches ou commandes tactiles. Glisser pour regarder. Espace/Ctrl pour l'altitude en survol. Le mode voiture est une caméra mobile, pas une simulation de conduite physique.
- Cliquer Charger les rues 3D pour les bâtiments et axes OpenStreetMap ; actualisation de proximité après opt-in, au maximum une fois par minute. Les hauteurs non renseignées sont estimées, les axes routiers sont matérialisés par des lignes, pas des chaussées détaillées. Collisions simples sur empreintes de bâtiments, pas un moteur physique complet. Les requêtes Overpass sont limitées et peuvent échouer. Pas de garantie de couverture des bâtiments.
- Photos réelles ouvre le visualiseur Panoramax au lieu courant, en externe ; couverture variable, pas une navigation photographique continue intégrée.
- Globe : rotation et sélection d'un point, puis retour dans l'explorateur. Grille géographique si imagerie indisponible. Projection Web Mercator, pas les pôles.
- Mode éco : densité de tuiles et concurrence réduites. FPS réellement mesurés dans le navigateur, aucun objectif de FPS garanti.

## Sources et limites
EOxCloudless by EOX IT Services GmbH (modified Copernicus Sentinel data 2016), CC BY 4.0, https://cloudless.eox.at/license-non-commercial. Source mondiale zoom natif 14 (environ 10 m), pas d'IA de super-résolution. IGN BD ORTHO via Géoplateforme (France métropolitaine approximative), https://geoservices.ign.fr/bdortho ; acquisition généralement 20 cm, mais affichage au zoom 18 moins précis. USGS The National Map ImageryOnly, https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer, zoom 16 recadré ; résolution variable, pas de prétention à 20 cm. Relief : Mapzen/AWS Terrarium https://github.com/tilezen/joerd/blob/master/docs/attribution.md. © OpenStreetMap contributors (ODbL), https://www.openstreetmap.org/copyright. Panoramax https://api.panoramax.xyz, licence selon chaque image. Les demandes de tuiles et de géocodage transmettent les coordonnées aux fournisseurs. Pas de garantie de gratuité à toute échelle ni de SLA. Respecter les conditions de chaque fournisseur avant publication à grande échelle. Aucune donnée fictive utilisée pour remplacer des images manquantes : le terrain sans image est de couleur unie, et la source est indiquée.

## Vérification
`npm test` : huit tests géographiques (projections, antiméridien, recadrage, priorité, collisions, altitude et fournisseurs). `npm run check` : syntaxe JavaScript. Le test Playwright `tests/browser.py` tente un parcours du globe et un scénario de panne réseau ; dans l'environnement de développement, Chromium a bloqué l'accès à localhost (ERR_BLOCKED_BY_ADMINISTRATOR) et la résolution DNS externe a échoué. Le rendu Three.js, les FPS, le CORS et les réponses réelles des fournisseurs ne sont donc pas validés. À vérifier sur un navigateur connecté avant mise en production.

## Avant publication
Tester Paris, un village rural français, Miami, Tokyo et Sydney en piéton et survol. Vérifier les tuiles et leur attribution, le relief, les collisions, le changement de quartier et le retour après une perte réseau. Mesurer les FPS et temps d'affichage sur mobile/PC. Ne pas déclarer la version stable sans résultats de ces tests.
