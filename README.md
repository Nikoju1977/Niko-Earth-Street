# RAUS Earth Street — NIKO Reality Engine V19
Studio Niko Design · version candidate expérimentale, indépendante de RAUS de Thierry (https://github.com/tpaulico-dotcom/raus) · https://www.lechasseur.art.

## Démarrage
Télécharger le ZIP de la branche main, décompresser, puis lancer `start.bat` sous Windows (Python 3 requis) ou `python3 -m http.server 8080 --bind 127.0.0.1` depuis le dossier sous macOS/Linux. Ouvrir http://localhost:8080. Ne pas ouvrir index.html en file://. Connexion requise pour données et bibliothèques externes. HTTPS pour le GPS distant; consentement requis. Aucun abonnement ni clé API ajouté; pas de garantie de gratuité à grande échelle.

## Modes
- Géo native : WebGL 2 par défaut, WebGPU sur demande et repli WebGL en cas d'échec. Piéton, voiture (caméra, pas simulation de conduite), survol. Joystick tactile, clavier ZQSD/WASD/flèches, glisser pour regarder. Éco/Auto/HD forcée. Mesure FPS 5 s.
- Imagerie aérienne EOX, IGN, USGS, SWISSIMAGE, PDOK, PNOA selon disponibilité. Relief Terrarium, routes et bâtiments OpenFreeMap/OSM. Volumes et hauteurs manquantes estimés; pas de photo terrestre partout.
- Immersion auto : Panoramax puis photomaillage disponible puis natif. Google Street View s'ouvre dans le visualiseur officiel externe. Lyon et Lille au catalogue; Lille intermittent/503; 3DBAG bâtiments non photographiques, CORS non confirmé. Scènes Gaussian locales (.splat/.ply simple) et exports SuperSplat. Voir NATIVE-GEO-V18.md.
- Capture 3D : fiche locale, script Nerfstudio/COLMAP/FFmpeg externe. CUDA et installation nécessaires; pas d'entraînement dans navigateur. Aucun alignement métrique des scènes dans le terrain. Trois scènes max / 128 Mio de stockage local volontaire, supprimables.
- Eau, végétation, façades et lumière optionnelles : simulations, pas des observations actuelles.

## Confidentialité et droits
Les fournisseurs de données reçoivent les tuiles/coordonnées nécessaires à la navigation. GPS uniquement sur demande. Les fichiers vidéo/scènes restent locaux sauf action externe de l'utilisateur. Attributions visibles dans les interfaces; EOX Copernicus, IGN, swisstopo, PDOK, PNOA, USGS, Mapzen/AWS, OSM ODbL, OpenFreeMap, Panoramax (licence par photo), bibliothèques tierces selon leurs licences. Vérifier conditions et capacité de chaque fournisseur avant déploiement à grande échelle. Code indépendant du dépôt de Thierry; ne pas présenter comme version officielle de RAUS.

## Validation et limites
`npm test` : tests unitaires. CI Native geo checks, Browser reliability, Gaussian local scene vérifient le code et les pixels de contrôle sur Chromium logiciel. Tests réseau séparés : Live vector source smoke, Live national imagery, Live reality sources; les sources facultatives indisponibles restent signalées. Aucun benchmark sur smartphone physique ni validation universelle. La V18 a passé les trois CI internes. V19 : voir les résultats du commit exact. Le workflow GitHub Pages est configuré sur main; activation initiale dans Settings → Pages → GitHub Actions obligatoire. Voir PAGES.md. Vercel peut rester à une ancienne version. Ne pas annoncer une version stable en production tant que le déploiement et les tests sur appareils réels ne sont pas prouvés.
