# Sélection 3D gratuite — Niko Earth Street

Décision du 1er décembre 2026 : ne retenir que les briques utiles au jeu existant, sans fork intégral, abonnement obligatoire ni clé payante. Ceci est une sélection technique, pas une intégration validée.

## Priorités
- [Spark](https://github.com/sparkjsdev/spark), MIT : candidat pour le rendu Gaussian Splatting dans Three.js/WebGL2. Vérifier la compatibilité avec la version de Three.js déjà installée, les budgets mémoire, le chargement progressif et le repli sans splats sur mobile avant adoption.
- [SuperSplat](https://github.com/playcanvas/supersplat), MIT : outil externe pour nettoyer, simplifier et compresser les splats, sans ajouter un deuxième moteur de jeu.
- [COLMAP](https://github.com/colmap/colmap), BSD : photogrammétrie multivue externe pour améliorer les reconstructions de scènes réelles. Préférer les observations multiples aux faces inventées par une IA. Le logiciel est libre, le calcul peut nécessiter du matériel supplémentaire.
- [IDOL](https://github.com/speridlabs/idol-sdk) : option expérimentale externe pour transformer une image d'objet en splat PLY. Ne pas embarquer les poids dans le jeu. Les dépendances DINOv3 et FLUX.2-dev VAE nécessitent un accès et une vérification de leurs conditions de licence; aucun service GPU gratuit permanent n'est garanti. Les faces non photographiées sont des estimations.

## À écarter du runtime
- [Hy-Nomas](https://github.com/Tencent-Hunyuan/Hy-Nomas) : génère de la vidéo interactive plutôt qu'une géométrie jouable persistante; calcul lourd. Pas de dépendance de production.
- Ne pas remplacer Three.js, la cartographie, la physique, le géoréférencement, les modules de reconstruction existants ou la gestion adaptative de la qualité. Pas de moteur supplémentaire sans bénéfice mesurable.

## Critères d'intégration
1. Import d'actifs locaux optimisés avec provenance et licences, échelle et ancrage géographique explicites.
2. Géométrie simplifiée séparée pour les collisions; les splats ne constituent pas une géométrie physique.
3. Chargement par secteur/distance, plafond mémoire, libération des ressources et repli vers le rendu actuel. Ne pas envoyer de photos personnelles à un service externe sans consentement.
4. Maintenir Android/iOS, navigateur et GitHub Pages; tout calcul lourd reste hors du navigateur de jeu, facultatif et sans abonnement obligatoire.
5. Vérifier compilation, tests de régression, rendu réel, FPS et mémoire sur appareils cibles avant publication. Ne pas annoncer un résultat photoréaliste ou une précision de mesure non vérifiés.
6. Respecter les licences et attributions du moteur actuel ainsi que des données, modèles et dépendances ajoutés.
