# Cycle de vie du moteur 3D

Le moteur annule désormais sa navigation asynchrone quand il est détruit, libère le watchdog de destination dès que les tuiles sont prêtes, clôt l'animation et ignore les publications de télémétrie après destruction. Le plan de sol et la shadow map sont explicitement libérés. Les références globales de diagnostic et le minuteur de transition sont retirés au démontage de l'Explorer, uniquement si elles correspondent au moteur démonté. Les tests de `photoreal/test-cross-mode.mts` couvrent l'annulation, la résolution, l'échéance et les erreurs des attentes. La QA complète doit encore confirmer l'intégration ; aucun gain de FPS ou RAM mesuré sur appareil physique. Aucun mode ni dépendance supprimé.

## Revue du test navigateur

La première QA de cette branche a échoué sur la visibilité du témoin d'intérieur après fermeture du panneau social (run 46801874202, job world-smoke). Cause non démontrée. La nouvelle révision exige explicitement que les attributs de panneau et de superposition soient vides avant l'entrée ; en cas d'échec, elle collecte l'état moteur/UI et une capture, sans retirer le contrôle de visibilité ni allonger son délai. Le moteur refuse aussi l'entrée dans un moteur détruit, un garage actif, une capture en cours ou un contexte graphique indisponible. Validation navigateur à renouveler.

La seconde QA (46802847841) a confirmé l'entrée intérieure et 792 points synthétiques, puis a échoué sur un clic Ignorer de la page de liaison indépendante. La QA du globe (46802544246) est passée au-delà de la liaison mais a échoué sur le clic de la carte métrologique. La nouvelle révision isole ces deux pages de la charge GPU du monde principal avec le mécanisme de pause existant et remet explicitement chaque page au premier plan. La cause de la temporisation reste à confirmer ; les clics, les assertions et les délais sont conservés. Le rendu reprend en sortie de chaque test.

## Consolidation des optimisations

Cette révision réunit les fichiers des PR 17 (cache géographique) et 19 (projection du globe) avec les changements de cycle de vie de la PR 18. Les blobs indépendants sont réutilisés exactement ; les deux modifications d'Explorer et du workflow sont combinées en préservant les garde-fous et assertions existants. La suite intégrée inclut maintenant les tests USGS et de cache ; les tests du globe restent dans test-motion. La validation combinée est obligatoire avant fusion. Les PR 17 et 19 restent ouvertes tant que leur reprise n'est pas confirmée ; ne pas fusionner séparément les mêmes changements après consolidation.
