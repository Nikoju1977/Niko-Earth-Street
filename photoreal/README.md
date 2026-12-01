# RAUS Photoreal V6 — intégration

Base RAUS : `bd1b25ad29535f66c4ed0b9edf86f9d47b29dbf4`.

Les 39 fichiers des six lots sont archivés ici, avec les mêmes empreintes Git que le pack original. Les sources actives dans `frontend/src` incluent maintenant les six lots : 65 remplacements contrôlés, les CSS et modules supplémentaires. Une correction d'intégration dans la copie active de StreetLayer.ts remplace la propriété de paramètre constructeur par une déclaration explicite, pour respecter `erasableSyntaxOnly` de RAUS. Les archives de lot restent intactes. Ne pas réappliquer les scripts sur cette branche.

Tests isolés documentés dans chaque lot. Compilation intégrale, WebGL, services distants et appareils mobiles non validés à ce stade. Aucun relevé réel ni GLB réel de La Meilleraye n'est livré. La photogrammétrie reste un aperçu, les collisions restent celles de RAUS. Ne pas déployer en production avant validation.

Attribution : RAUS — Réseau Actif d'Utilité Sociale — https://www.lechasseur.art ; Open World — Muhammad Hassnain, MIT.
