# Pilote visuel : bourg de La Meilleraye-de-Bretagne

Ouvrir **Explorer la zone pilote** sur la page d'accueil, puis juger le rendu à hauteur de piéton. Pour comparer deux versions, garder la même caméra, la même heure et le même mode de qualité. L'éclairage du jeu n'a pas été modifié globalement.

Dans la tuile du bourg, à moins de 290 mètres environ de la destination publique :

- Dalles de trottoir et bordures basses en 3D, à proximité des bâtiments. Les tronçons qui risquent de traverser une voie ou d'empiéter sur une empreinte bâtie sont écartés. Un seul objet groupé et un budget fixe par tuile ; aucun ajout au terrain lointain.
- Répétitions des façades résidentielles calées sur chaque pan pour éviter les portes et fenêtres tronquées aux coins ou sous les toits.

Il s'agit d'une **approximation visuelle** calculée depuis des axes et empreintes OpenStreetMap, pas de trottoirs, de marquages ou de façades relevés sur place. Les bordures sont décoratives : pas de changement de collision, de navigation, de terrain ou de données personnelles. Le rendu peut s'interrompre aux limites de la tuile. Les extérieurs hors pilote restent inchangés.

Tests de géométrie : `node --experimental-strip-types --test photoreal/test-mapping.mts`. Pour une comparaison de rendu, choisir un point de la même rue et contrôler les raccords aux intersections, la hauteur du trottoir, et la continuité des fenêtres à un angle. Aucun objectif de parité GTA VI ni de performances sur téléphone réel n'est affirmé.

## Façades en relief, rue de la Forêt

Un secteur plus resserré remplace les façades peintes d'au plus seize bâtiments par de la vraie géométrie : baies évidées, vitres opaques et réfléchissantes en retrait de 23 cm, tableaux, encadrements, appuis et volets. Dimensions et finitions varient selon le bâtiment et son pan. Les portes sont placées sur le pan le plus proche d'une rue ; ce ne sont pas des accès réels. Deux maillages groupés, limite de 27 000 triangles, sans nouvelles textures ni sources réseau obligatoires. L'éclairage du jeu, le plan des bâtiments et les collisions ne changent pas.

Les façades détaillées ont maintenant des gouttières en volume, une descente d'eau côté rue, des soubassements saillants et de petites ferrures. La pierre présente des joints et variations de teinte par bloc ; l'enduit conserve un grain plus subtil. Le traitement ne charge aucune photo supplémentaire et garde les deux maillages groupés. Les détails d'architecture ne sont pas un relevé de terrain ni des éléments de collision.

## Emprises et hauteurs du village

Le secteur central remplace les blocs OSM génériques avec **370 emprises** issues de l'IGN BD TOPO (3 décembre 2026). La hauteur à l'égout renseignée prime sur l'ancienne règle arbitraire de 7 à 10,6 m. Les annexes gardent des murs simples. Les étages et matériaux renseignés guident le rendu ; les cheminées, les détails individuels et le clocher restent interprétés. Un toit en pente reste dans l'emprise lorsqu'elle permet une forme sûre ; sinon on ferme l'emprise par une couverture simple plutôt que de projeter un faîtage au-delà du bâtiment. Les routes et la topographie existantes restent en place. Le pack n'inclut ni chemins privés saisis par l'utilisateur, ni adresses, ni photos de façades.

[Description IGN de la BD TOPO](https://geoservices.ign.fr/bdtopo) · [Plan local d'urbanisme, photos du patrimoine](https://data.geopf.fr/annexes/gpu/documents/DU_44095/a595a79614f716871fe6066fd70388bd/44095_rapport_2_20251215.pdf#page=68) · [Rue principale, photos des deux sens](https://data.geopf.fr/annexes/gpu/documents/DU_44095/a595a79614f716871fe6066fd70388bd/44095_rapport_4_20251215.pdf#page=54).

Régénération hors jeu : [WFS Géoplateforme](https://cartes.gouv.fr/aide/fr/guides-utilisateur/utiliser-les-services-de-la-geoplateforme/diffusion/wfs/), BDTOPO_V3:batiment, SRSNAME CRS:84, BBOX `-1.4060,47.5573,-1.3987,47.5612,CRS:84`, `COUNT=600`, GeoJSON. Puis `python photoreal/pack_village_ign.py reponse-ign.json frontend/src/viewer/villageIgnData.ts`. Attribution : voir la racine.
