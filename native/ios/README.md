# NIKO Reality — compagnon iOS expérimental

Le code Swift utilise ARKit/RealityKit (SDK Apple, non open source) pour acquérir les ARMeshAnchor sur iPhone/iPad LiDAR compatible. L'interface affiche la caméra et le maillage de compréhension de scène natif pendant le scan. Le maillage PLY binaire Y-up en mètres est transféré à l'interface web via WKWebView, uniquement après consentement dans l'interface web puis confirmation native et autorisation caméra. Le bouton « Visiter le scan natif » ouvre le maillage importé.

**Prérequis de test :** la branche reality-engine-source doit être publiée sur l'URL de jeu autorisée après validation et approbation. La version publique actuelle ne contient pas nécessairement le pont. Ne pas publier cette branche avant validation. Ce compagnon n'est pas encore distribué sur App Store et ne fonctionne pas sur Android.

## Compiler sur Mac

- Installer Xcode et XcodeGen (brew install xcodegen).
- Dans native/ios, lancer xcodegen generate.
- Ouvrir NikoReality.xcodeproj, sélectionner son équipe de signature et un appareil LiDAR.
- Exécuter. La compilation simulateur ne prouve pas l'acquisition LiDAR.
- Sur la page de jeu, ouvrir Scanner, consentir au relevé privé et choisir Scanner directement avec le LiDAR.

## Contrat et limites

- Pas de texture RGB, de GPS ni de photoréalisme, ni de moteur RTAB-Map incorporé.
- Pas de serveur de reconstruction ni de clé API. La page du jeu reste chargée depuis GitHub Pages et son JavaScript reçoit le maillage en mémoire ; ne scanner que des lieux autorisés. Le site peut utiliser ses services cartographiques existants. La capture n'envoie pas de photo brute.
- Le navigateur impose au maillage simple 60 000 sommets, 120 000 triangles, 8 Mio et une zone maximale 30 × 30 × 6 m après normalisation. Au-delà, refaire une zone plus petite. Pas de décimation ni de fusion globale garanties.
- Le maillage ARKit est une approximation : erreurs sur verre, miroirs, objets en mouvement et suivi limité. La visite est disponible après import, pas un streaming du maillage dans le jeu.
- Android : continuer RTAB-Map externe ou WebXR selon compatibilité. Ni ARCore natif ni SuperSplat intégré à ce lot.

## Tests réels à effectuer avant production

1. Compilation Xcode iOS sans signature (CI), puis signature locale sur un iPhone compatible.
2. Refus caméra, annulation, appareil incompatible ; aucun maillage importé.
3. Scanner une pièce autorisée, vérifier le nombre de faces, retour au jeu et visite.
4. Contrôler à la règle deux dimensions, vérifier le sol, l'orientation et l'absence de faces invalides.
5. Scanner une grande zone, vérifier le refus explicite plutôt qu'un crash.
6. Fermer puis rouvrir le scan ; vérifier la réinitialisation de la session et des données.
7. Mesurer FPS et mémoire sur matériel réel ; aucune performance ni précision garantie à ce stade.
