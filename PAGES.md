# Publication GitHub Pages via GitHub Actions

Le dépôt public contient un workflow `.github/workflows/pages.yml` : tests unitaires, tests du lecteur Gaussian et du moteur dans Chromium avec le vrai préfixe du site, création d'un artefact statique limité aux ressources publiques, déploiement uniquement sur main et vérification HTTP après publication.

## Activation initiale obligatoire
1. Ouvrir https://github.com/Nikoju1977/RAUS-Earth-Street/settings/pages
2. Dans Build and deployment → Source, choisir GitHub Actions.
3. Dans Actions → Deploy RAUS to GitHub Pages, relancer le workflow (Run workflow, branche main) ou relancer les jobs en échec.
4. Vérifier le résultat du job deploy et l'adresse retournée.

Adresse attendue après activation : https://nikoju1977.github.io/RAUS-Earth-Street/ (non garantie tant que le déploiement n'est pas confirmé).

Aucun PAT, secret Vercel, clé API ou abonnement ajouté. Les vérifications navigateur utilisent une scène synthétique et bloquent ou simulent les requêtes externes; disponibilité des fournisseurs et validation sur smartphone sont séparées. GitHub Pages ne réalise pas l'entraînement CUDA.
