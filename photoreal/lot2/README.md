# RAUS World Edition — lots 1 + 2

Lot 2 : cinq fichiers de RAUS modifiés par un installateur contrôlant leurs SHA Git. Aucun service supplémentaire, aucune clé API. La géométrie, le GPS et les licences restent en place. Le mode cinéma masque les panneaux et les labels, conserve les commandes tactiles, l'attribution et un bouton de retour. La carte et les commandes sont repositionnées selon la taille de l'écran. Les façades restent procédurales, avec une texture partagée 512×512 (ancienne : 256×256) et de nouveaux détails dessinés; pas de photogrammétrie. Les touches tactiles gèrent capture, annulation et perte de focus.

## Intégration par le mainteneur

Depuis un clone propre de RAUS à la révision inspectée (main, arbre bd1b25ad29535f66c4ed0b9edf86f9d47b29dbf4), créer une branche dédiée. Décompresser cette archive HORS du dépôt. Puis, depuis le dépôt :

```sh
git switch -c feature/world-edition
python /chemin/lot2/apply.py .
python /chemin/lot2/apply.py . --apply
cd frontend
npm ci
npm run typecheck
npm run build
npm run lint
```

Valider les tests ci-dessous. Commiter le lot 2 seulement après validation, puis décompresser l'archive du lot 1 incluse et utiliser son propre installateur (`apply.py .` puis `apply.py . --apply` depuis le dépôt propre). Les lots modifient des fichiers distincts et peuvent aussi être installés dans l'ordre inverse, avec commit entre les deux. Ne jamais forcer un SHA différent. Ne pas publier sur main avant revue et validation.

## QA à réaliser sur la branche

- PC : recherche et retour au HUD, marche et survol, position GPS, mini-carte, météo, panneaux d'aide, attribution toujours visible.
- Android et iPhone : portrait 360×800, paysage 800×360, recherche clavier ouvert, commandes multitouch, changement de mode, interruption par mise en arrière-plan, sortie du mode cinéma. Contrôler absence de chevauchement critique.
- Scène La Meilleraye-de-Bretagne : captures comparatives à hauteur de piéton, vérifier UV, ombres, textures, collisions, chargement de tuiles et performances pendant 60 s. Comparer les FPS et temps d'affichage à la version originale. Aucun résultat de performance n'est revendiqué pour le lot 2.
- Autres zones : Nantes, Tokyo, zone montagneuse, afin de vérifier les retours du cache et les déplacements.
- Revue : examiner `git diff`, puis ouvrir une PR. Conserver la version actuelle en production tant que les tests n'ont pas passé.

## Validation réalisée dans cet environnement

Syntaxe Python de l'installateur, transpilation syntaxique TSX du nouveau TouchPad; archive vérifiée. Le build intégral, le rendu WebGL, le comportement tactile réel et le déploiement ne sont pas validés. Le dépôt de Thierry est accessible en lecture seule. Le workflow web-quality d'AutoCoder-Studio-Niko a été consulté mais ses agents et workflows n'ont pas été exécutés pour ce projet.
