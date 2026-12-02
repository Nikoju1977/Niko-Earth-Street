# Cycle de vie du moteur 3D

Le moteur annule désormais sa navigation asynchrone quand il est détruit, libère le watchdog de destination dès que les tuiles sont prêtes, clôt l'animation et ignore les publications de télémétrie après destruction. Le plan de sol et la shadow map sont explicitement libérés. Les références globales de diagnostic et le minuteur de transition sont retirés au démontage de l'Explorer, uniquement si elles correspondent au moteur démonté. Les tests de `photoreal/test-cross-mode.mts` couvrent l'annulation, la résolution, l'échéance et les erreurs des attentes. La QA complète doit encore confirmer l'intégration ; aucun gain de FPS ou RAM mesuré sur appareil physique. Aucun mode ni dépendance supprimé.

## Revue du test navigateur

La première QA de cette branche a échoué sur la visibilité du témoin d'intérieur après fermeture du panneau social (run 46801874202, job world-smoke). Cause non démontrée. La nouvelle révision exige explicitement que les attributs de panneau et de superposition soient vides avant l'entrée ; en cas d'échec, elle collecte l'état moteur/UI et une capture, sans retirer le contrôle de visibilité ni allonger son délai. Le moteur refuse aussi l'entrée dans un moteur détruit, un garage actif, une capture en cours ou un contexte graphique indisponible. Validation navigateur à renouveler.
