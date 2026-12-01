# NIKO Reality — photo vers modèle 3D

Le mode Création 3D importe des GLB locaux. Le calcul IA est volontairement séparé du navigateur et du serveur Vercel : pas de clé API, pas de service distant obligatoire, aucune photo envoyée par Earth Street.

## TripoSR

Installer TripoSR et ses dépendances selon [la documentation officielle](https://github.com/VAST-AI-Research/TripoSR). Les poids du modèle et du détourage peuvent être téléchargés à la première utilisation. Le modèle a besoin d'une machine adaptée ; le CPU est possible selon l'installation mais peut être lent ou manquer de RAM. Le téléphone sert à prendre la photo et jouer, pas à calculer le modèle.

Depuis le dépôt Niko Earth Street, utiliser le Python de l'environnement TripoSR :

```bash
python reality/photo_to_glb.py --triposr /chemin/TripoSR --image objet.png --output objet.glb --python /chemin/venv/bin/python --device cuda:0
```

Sous Windows, remplacer les chemins par les chemins réels (entre guillemets si nécessaire), par exemple le Python de l'environnement TripoSR se trouve souvent dans `venv\Scripts\python.exe`. Choisir `--device cpu` uniquement si la machine dispose des ressources nécessaires.

Le script lance le véritable CLI TripoSR sans shell, produit un GLB avec couleurs de sommets (pas de textures PBR), réduit la résolution si le fichier dépasse le budget et refuse les sorties incompatibles. Aucun écrasement de fichier existant. Une photo unique ne permet pas de mesurer les faces cachées : elles sont estimées, pas relevées.

## Dans le jeu

1. Explorer un lieu, attendre le terrain.
2. Ouvrir Création 3D, sélectionner le GLB.
3. Choisir taille et orientation, cliquer Placer dans le monde.
4. Retirer le modèle pour libérer la mémoire.

Limites : 16 Mio, 100 000 triangles, 150 maillages, textures intégrées de 2048 px maximum, sans compression Draco/Meshopt/KTX2. Import visuel, non persistant, sans collision. Blender peut simplifier et exporter un GLB autonome. TRELLIS.2, Nerfstudio et ShaderAgent ne sont pas exécutés par ce script.

## Tests

`python -m unittest discover -s reality -p test_photo_to_glb.py` : validation, arguments, et exécution d'un faux moteur local produisant un GLB de test. L'inférence réelle nécessite une installation et une machine compatibles ; le test ne prétend pas valider le modèle IA.
