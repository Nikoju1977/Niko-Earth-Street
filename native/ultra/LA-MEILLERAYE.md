# La Meilleraye : balade du bourg
Prototype natif Godot 4.4.1. Le pilote représente une zone de 2 × 2 km
autour de l'arrêt public Place de l'Église ; aucun GPS n'est nécessaire.
Le relief et les empreintes sont issus de données ouvertes, pas d'un scan photo.
Les bâtiments, façades et largeurs de chaussée restent estimés.

## Construire et jouer
Depuis la racine du dépôt :
```sh
python -m pip install -r native/ultra/tools/requirements-global.txt
python native/ultra/tools/build_la_meilleraye.py
godot --path native/ultra --rendering-method gl_compatibility
```
Au premier lancement, ouvrir d'abord `native/ultra/project.godot` dans
l'éditeur pour importer les ressources, puis F5. Sans données générées,
Godot ouvre la zone procédurale de secours, qui n'est pas le pilote réel.

**Balade :** suis le repère turquoise en voiture, arrête-toi et appuie sur **F**.
Rejoins le repère à pied, puis retourne à la voiture et appuie sur **F** pour
terminer. **R** relance la balade. **G** ouvre le garage à l'arrêt,
**N** bascule le jour et la nuit, **C** change la caméra. Conduite :
ZQSD/WASD/flèches, espace pour freiner.
Les repères guident un parcours en jeu ; ce ne sont pas des indications
piétonnes réelles ni des aires de stationnement vérifiées.

Le téléchargement se fait une fois pour un secteur borné, sans clé API.
Les données sont réutilisées depuis `.pilot-cache`. Avec `--offline`, le
générateur refuse toute requête réseau. Un extrait OSM XML complet peut être
fourni avec `--osm-extract`. Les fichiers générés ne sont pas stockés dans Git.

## Vérification
```sh
godot --headless --path native/ultra --rendering-method gl_compatibility --editor --import --quit
godot --headless --path native/ultra --rendering-method gl_compatibility --fixed-fps 60 --script res://test_village_walk.gd
```
Le test commence sur le vrai terrain, roule jusqu'au repère, passe à pied,
atteint l'étape suivante, revient à la voiture et vérifie aussi la relance.
Il ne mesure ni les performances GPU ni la fidélité des façades.

## Sources
* [OpenStreetMap, © les contributeurs, ODbL 1.0](https://www.openstreetmap.org/copyright)
* [Altitudes Tilezen Terrarium : attributions d'origine](https://github.com/tilezen/joerd/blob/master/docs/attribution.md)
* [Centre public : arrêt Place de l'Église, inventaire départemental, annexe 2](https://deliberations.loire-atlantique.fr/Docs/Commissionpermanente/Com-2023-06-22/actes/acte-44882.pdf#page=39)

Les modèles et matériaux CC0 sont facultatifs. Voir [leur préparation](assets/README.md).
