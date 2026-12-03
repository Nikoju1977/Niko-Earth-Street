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
