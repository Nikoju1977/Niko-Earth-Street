# Branche d'intégration RAUS — Reality V19

Cette branche publique de Studio Niko contient la V19 déployée et un intégrateur pour le dépôt original de Thierry, **tpaulico-dotcom/raus**. Elle n'est pas un fork GitHub officiel et ne modifie pas son dépôt distant. L'intégrateur crée une vraie branche locale `integration/niko-reality-v19` sur son checkout RAUS à la révision testée `bd1b25ad29535f66c4ed0b9edf86f9d47b29dbf4`.

## Installation (Thierry)
Depuis un dossier de travail, Python 3 et Git installés :
```bash
git clone https://github.com/Nikoju1977/RAUS-Earth-Street.git --branch integration/raus-v19 niko-reality
git clone https://github.com/tpaulico-dotcom/raus.git raus
git -C raus checkout bd1b25ad29535f66c4ed0b9edf86f9d47b29dbf4
python3 niko-reality/tools/integrate_raus.py --raus raus
python3 niko-reality/tools/integrate_raus.py --raus raus --apply
cd raus/frontend
npm ci
npm run build
```
Le script refuse les arbres modifiés, les révisions différentes et les collisions de fichiers. Il ne fait aucun push, ne change pas le backend et conserve le moteur Three.js original. Après contrôle, Thierry peut committer et pousser la branche vers son propre dépôt. Sous Windows, utiliser `py` à la place de `python3` si nécessaire.

## Fonctionnement
Bouton « Reality V19 · Studio Niko » dans l'Explorer RAUS, actif lorsque les coordonnées HUD sont disponibles. Il ouvre le moteur natif embarqué dans les ressources publiques Vite dans un nouvel onglet et transmet latitude, longitude, cap et mode initial. Retour via l'onglet RAUS original. Aucun iframe ni deux moteurs dans le même canvas; les deux onglets peuvent consommer de la mémoire si le navigateur ne les suspend pas. Les photographies dépendent des fournisseurs. Pas de synchronisation continue ou de fusion des maillages.

Version autonome de référence : https://nikoju1977.github.io/RAUS-Earth-Street/

Attribution : Basé sur RAUS — Réseau Actif d'Utilité Sociale — https://www.lechasseur.art. Les mentions et la licence MIT du code original restent intactes. Les conditions des sources tierces restent applicables. Pas de nouvelle licence générale attribuée au code Studio Niko.

CI : le workflow de cette branche récupère la révision RAUS exacte, vérifie le dry-run, installe les fichiers, compile le frontend et vérifie les ressources générées. La validation sur appareil et le déploiement du dépôt original restent à faire.

## Branche RAUS prête à récupérer
Le workflow publie aussi, après compilation réussie, une branche `raus/ready-v19` dans le dépôt Studio Niko, contenant l'historique RAUS et le commit d'intégration. Le push est non forcé. Thierry peut récupérer cette branche comme remote externe et inspecter le commit; aucun push n'est effectué dans son dépôt. Tant que le workflow n'a pas terminé, cette branche n'est pas garantie présente.
