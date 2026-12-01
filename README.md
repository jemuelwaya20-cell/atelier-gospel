# Atelier Gospel

Application web (PWA) pour apprendre le piano gospel : leçons de voicings, accords de passage, mouvements et ornements, riffs et runs, progressions, plan de travail et quiz. En français, notation américaine (C4 = do central), clavier 88 touches. Fonctionne hors ligne et s’installe sur Android.

**Ouvrir l’app :** https://jemuelwaya20-cell.github.io/atelier-gospel/

**L’installer sur la tablette :** ouvrir le lien dans Chrome, menu ⋮, puis « Ajouter à l’écran d’accueil » (ou « Installer l’application »).

Les données personnelles (notions acquises, favoris, notes, quiz) restent sur l’appareil. Réglages → Exporter pour faire une sauvegarde.

## Contenu

- 7 rubriques (Leçons, Accords de passage, Mouvements et ornements, Riffs et runs, Progressions, Au culte, Rythme et accompagnement), toutes les fiches écrites en C et transposables dans les 12 tonalités.
- Chaque fiche : exemple audio (lent, tempo du chant, vitesse pro), clavier animé, partition simplifiée, dosage, où et comment la placer, doigté, pourquoi ça marche.
- Aucune parole de chant n’est reproduite : uniquement des grilles et des exemples écrits pour l’app.

## Mettre à jour

1. Modifier le contenu dans `tools/c_*.py`.
2. Lancer `python3 tools/build.py --version X.Y.Z` : vérifie chaque accord (notes ↔ nom), génère `data/content.js` et `sw.js`.
3. Pousser sur `main`. GitHub Pages met le site à jour ; l’app affiche « Nouvelle version disponible ».

## Crédits

- Son de piano : [Salamander Grand Piano](https://archive.org/details/SalamanderGrandPianoV3) par Alexander Holm, licence [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Échantillons MP3 issus de [Tone.js audio](https://github.com/Tonejs/audio), dans `audio/salamander/`.
- Partition : [abcjs](https://github.com/paulrosen/abcjs), licence MIT (`vendor/abcjs-LICENSE.md`).
- Polices : Figtree et Bricolage Grotesque, SIL Open Font License 1.1 (`fonts/OFL-*.txt`).
