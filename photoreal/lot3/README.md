# RAUS World Edition — lot 3 / esthétique open world

Direction originale : bleu pétrole, sable, corail, turquoise, HUD discret, contraste, écrans tactiles. Aucun logo, texture ou code GTA. Trois profils de scène (Naturel, Cinéma, Riviera) modifient exposition ACES, lumière directe/ambiante et couleurs du ciel; pas de filtre DOM. Relief de façade par une bump map partagée, sans nouveaux sommets. Les modes météo, marche et survol de RAUS restent en place. Ce rendu est procédural et ne constitue pas de la photogrammétrie.

## Open World réellement adapté
`js/navigate.js` : calcul OSRM via FOSSGIS et repli OSRM public, intégré à `Engine.addTrack`. Sélectionner « Tracer un trajet », rechercher une destination, choisir un résultat. Le trajet est routier, indicatif, avec distance et durée retournées par OSRM. Le tracé est échantillonné à 3001 points maximum pour limiter le coût des reconstructions. Il ne s'agit pas de guidage vocal, de suivi de progression ou d'un véhicule jouable. Les requêtes partent directement vers les fournisseurs publics (coordonnées de départ et destination), soumis à leurs limites, sans garantie de disponibilité. Les portions de relief non chargées peuvent être approximatives. Le portage du solveur automobile et des véhicules, du trafic, du globe, de l'enrichissement Overture et de FarView reste à effectuer. Le lot 1 apporte déjà l'indexation des sommets et la qualité adaptative inspirées d'Open World.

## Installation sur une branche dédiée
Décompresser les archives hors du dépôt. Depuis un clone de RAUS correspondant à la base inspectée, relever `git rev-parse HEAD` (nommé BASE ci-dessous), puis créer une branche. Installer les lots 1 et 2 avec leurs scripts et commiter chaque lot après vérification. Exécuter le lot 3 après ces commits depuis le dépôt propre :

```sh
python /chemin/lot3/apply.py . --base-ref BASE
python /chemin/lot3/apply.py . --base-ref BASE --apply
cd frontend
npm ci
npm run typecheck
npm run build
npm run lint
```

Remplacer BASE par le SHA original, pas le SHA du dernier lot. Le script vérifie les blobs Git de la base, la présence des lots précédents et toutes ses ancres avant écriture. Aucun push. Vérifier git diff, créer un commit et ouvrir une PR après validation. Si nécessaire abandonner la branche ou revert le commit; ne pas écraser main.

## Validation
Tests isolés : `tsc worldRoute.ts worldLook.ts --strict --target ES2022 --module commonjs --outDir /tmp/raus3-test` puis `node test.cjs /tmp/raus3-test`. Le test utilise des réponses HTTP simulées, pas les services réels. Syntaxe Python vérifiée. Le build complet, le dry-run sur un clone complet, les performances GPU et l'affichage mobile n'ont pas été vérifiés ici. Le dépôt de Thierry est en lecture seule et le réseau du conteneur ne permet pas de le cloner. Aucun déploiement n'a été exécuté.

QA requise : mobile portrait/paysage, PC, changement de profil en météo réelle et nuit, changement de mode, recherche, trajet/annulation/erreur OSRM, conservation de l'attribution, retour au HUD, façades et ombres à La Meilleraye-de-Bretagne, Nantes, Tokyo; comparaison des FPS à matériel identique. Vérifier que les nouveaux contrôles ne masquent ni la recherche, ni la mini-carte, ni les commandes tactiles. Confirmer le budget GPU de la bump map et la lisibilité de l'itinéraire.
