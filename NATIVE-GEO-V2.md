# NIKO GEO NATIVE V2 — expérimental
Ouvrir native.html via le serveur HTTP du projet. Moteur WebGL 2 natif et version de référence Three.js conservée.
- Préchargement prédictif à trois secondes, huit tuiles supplémentaires maximum ; pas de HD anticipée hors zone active.
- Cache partagé borné à 16 images (8 en mode éco), délai de 30 secondes après échec d'une source.
- Toitures planes triangulées pour empreintes simples, y compris concaves. Hauteurs estimées si absentes. Pas de multipolygones ni de trous.
- Chaussées OSM optionnelles, largeurs renseignées ou estimées ; désactivées par défaut pour préserver les photographies réelles. Relief interpolé aux extrémités, jonctions simplifiées, ponts et tunnels exclus. Actualisation OSM sur opt-in, au maximum toutes les 60 secondes en déplacement.
- Tests numériques de planification, toitures et routes ajoutés à la CI.
Limites : couverture HD variable, CORS et rendu GPU réel non validés, préchargement local limité (pas de quadtree global), WebGPU et Web Workers non intégrés, pas de benchmark comparatif. Le mode photo ouvre Panoramax en externe. Aucune garantie de FPS ni de gratuité à toute échelle.
