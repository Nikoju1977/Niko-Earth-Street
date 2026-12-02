# Terre vivante — NIKO Earth Street

Module original inspiré du concept de données terrestres publiques (God's Eye View), sans copie de code tiers. Flux USGS GeoJSON M2,5+ des dernières 24 heures : https://earthquake.usgs.gov/earthquakes/feed/v1.0/geojson.php

Dans Réglages du monde > Cartographie et rendu, actualiser les séismes réels, puis choisir un événement pour se déplacer à son épicentre. Le flux ne reçoit ni la géolocalisation utilisateur ni ses identifiants. Il ne s'agit pas d'une image satellite en direct ni d'un système d'alerte. Les valeurs sont révisables. Jusqu'à 30 événements classés par magnitude, chargement manuel, délai limite 12 secondes, 2 Mo maximum. Aucun SDK, clé, abonnement ou nouveau paquet. La disponibilité du flux externe n'est pas garantie. Attribution USGS intégrée.

Test ciblé : node --experimental-strip-types --test photoreal/test-earth-live.mts. Les tests simulent la réponse du service ; une validation navigateur avec le service réel reste nécessaire.
