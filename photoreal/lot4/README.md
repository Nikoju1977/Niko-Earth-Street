# RAUS Photoreal – lot 4
Extension du moteur RAUS (lots 1–3 requis). Le bouton « Explorer la zone pilote » ouvre La Meilleraye-de-Bretagne ; dans le HUD, activer « Photos IGN (pilote) ». Les photos sont projetées sur le maillage existant (UV nord→sud, flipY=false), sans changement de coordonnées ou collision. La tuile active z14 est composée de 16 JPEG z16, 1024², avec 2 téléchargements simultanés, 25 s maximum, et 4 textures en mémoire. Les tuiles non visitées restent procédurales. La zone pilote approximative est un rectangle centré sur 47.559508,-1.401836. Pas de prétention à une orthophoto de 20 cm dans ce rendu : environ 1,6 m/pixel à cette latitude. Les ombres des photos peuvent être doublées par le moteur, et les façades/toits restent générés. CORS, couverture, contenu réel et rendu WebGL doivent être vérifiés. Le statut ne certifie pas la fraîcheur ni la couverture réelle de chaque pixel.

## Intégration
Décompresser les archives imbriquées, puis suivre les README des lots 1, 2 et 3 dans cet ordre. Après chaque lot validé, commit local sur une branche dédiée. Depuis le lot 4 :
```
python apply.py /chemin/raus --base-ref SHA_ORIGINAL_RAUS
python apply.py /chemin/raus --base-ref SHA_ORIGINAL_RAUS --apply
cd /chemin/raus/frontend
npm run typecheck
npm run build
```
L'arbre doit être propre. Ne pas publier avant vérification navigateur. Retour arrière : git revert du commit du lot 4. Le script ne pousse rien.

## Vérification
```
tsc ignOrtho.ts --strict --target ES2022 --module commonjs --lib ES2022,DOM --outDir /tmp/raus4test
node test.cjs /tmp/raus4test/ignOrtho.js
```
Tests unitaires simulés, sans requêtes externes. En navigateur vérifier marche/survol, changement de tuile, activation/désactivation, attribution, téléportation, échec réseau, perte WebGL et mémoire sur Android/iPhone. Pas de build complet réalisé ici.

## Données
© IGN – BD ORTHO, Géoplateforme : https://cartes.gouv.fr/aide/fr/guides-utilisateur/utiliser-les-services-de-la-geoplateforme/diffusion/wmts/ ; https://www.data.gouv.fr/dataservices/api-geoplateforme-diffusion-dimages-tuilees-wmts ; vérifier licence et date du jeu de données. Le code conserve les attributions RAUS/Open World des lots précédents. Aucun téléchargement massif, aucune clé supplémentaire.

## Suite pour la reconstruction fidèle
MNT et MNH LiDAR HD IGN (dalles 50 cm lorsque disponibles), conversion locale et recalage vertical ; maillages de toits dérivés du LiDAR classé, projection orthophoto par face ; façades multi-vues Panoramax uniquement si recouvrement, pose et licence compatibles. Pré-calcul hors navigateur (COLMAP/MicMac, maillages ou splats), export tuilé glTF/3D Tiles avec LOD. Ne pas présenter les zones sans données comme photographiques. Ces étapes ne sont pas implémentées dans ce lot.
