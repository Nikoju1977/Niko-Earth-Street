# NIKO Earth Street — Ultra Reality (prototype natif)
Prototype distinct du frontend web. Godot 4.4.1 (version de référence, non la plus récente), Forward+ pour GPU compatible, Compatibility pour test léger.
[Pilote réel La Meilleraye : construire et jouer la balade du bourg](LA-MEILLERAYE.md)

## Démarrer
Ouvrir project.godot dans Godot et F6/F5 (F5 recommandé). Ou godot --path native/ultra.
Mode léger: godot --path native/ultra --rendering-method gl_compatibility.
ZQSD/WASD/flèches, espace frein, C caméra, N nuit, R reset.
## État
Véritable scène 3D avec corps rigide automobile, quatre roues, collisions, caméra, ombres et effets conditionnels. Les formes de secours sont volontairement simples et ne représentent aucun lieu réel. Import GLB local optionnel: voir assets/README.md. Pas de carte mondiale native, de voiture photoréaliste fournie ni de splats intégrés à ce stade. VehicleBody3D est un banc de test, pas une simulation automobile AAA.
## Validation
godot --headless --path native/ultra --editor --import --quit
godot --headless --path native/ultra --rendering-method gl_compatibility --fixed-fps 60 --quit-after 900 -- --smoke
Le test exige déplacement et absence de chute; vérifier la ligne ULTRA_SMOKE pass=true et le code de sortie. Il ne valide ni rendu ni performances GPU.
## Prochains lots
1. Acquisition IGN et OSM autour du bourg de La Meilleraye-de-Bretagne, origine locale et sources documentées.
2. Terrain3D, textures CC0, modèles GLB et collisions simplifiées.
3. Contrôleur automobile avancé évalué contre le banc VehicleBody3D.
4. Photogrammétrie et Gaussian Splatting avec collisions séparées; découpage en secteurs.
5. Tests sur appareils physiques et budget mémoire/frame time. Maintenir le frontend Web.
