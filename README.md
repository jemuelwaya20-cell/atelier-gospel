# Atelier Gospel

Application web (PWA) pour apprendre le piano gospel : leçons de voicings, accords de passage, mouvements et ornements, riffs et runs, progressions, jeu au culte, rythme, mode Chant, setlist et mode Scène, plan de travail et quiz. En français, notation américaine (C4 = do central), clavier 88 touches. Fonctionne hors ligne et s’installe sur Android.

**Ouvrir l’app :** https://jemuelwaya20-cell.github.io/atelier-gospel/

**L’installer sur la tablette :** ouvrir le lien dans Chrome, menu ⋮, puis « Ajouter à l’écran d’accueil » (ou « Installer l’application »).

Les données personnelles (notions acquises, favoris, notes, quiz, chants, setlist) restent sur l’appareil. Réglages → Exporter pour faire une sauvegarde (un rappel apparaît chaque mois).

## Contenu

- 7 rubriques (Leçons, Accords de passage, Mouvements et ornements, Riffs et runs, Progressions, Au culte, Rythme et accompagnement), toutes les fiches écrites en C et transposables dans les 12 tonalités.
- Chaque fiche : exemple audio (lent, tempo du chant, vitesse pro), clavier animé, partition simplifiée, dosage, où et comment la placer, doigté, pourquoi ça marche.
- Aucune parole de chant n’est reproduite : uniquement des grilles et des exemples écrits pour l’app.

## Fonctions

- **Mode Chant** : saisie de la grille d’un chant (avec ou sans paroles) par sections, transposition, chiffres Nashville, et suggestions de gospelisation en 4 niveaux (mélodie et basse ; accords et renversements ; passages et fill-ins ; voicings et turnarounds), chacune avec son moment, son dosage, le rappel « vérifier sous la mélodie » et le lien vers sa fiche. Les grilles et paroles saisies restent sur l’appareil.
- **Setlist du dimanche** et **mode Scène** : grand affichage, tonalité, intro et fin prévues, notes, chant suivant et transition.
- **Pad de prière** (nappe synthétisée, fondu d’une tonalité à l’autre) et **boucles rythmiques** (12/8, 6/8, croches droites, mid-tempo), programmés sur l’horloge audio.
- **Plan de travail** en six blocs (échauffement en chiffres Nashville, notion du jour, zone difficile, application au chant du dimanche, auto-évaluation, quiz flash) et répétition espacée des fiches dans de nouvelles tonalités.
- **Quiz**, dont la reconnaissance de progressions à l’oreille. Pas de micro : aucune détection de notes ni enregistrement.

## Mettre à jour

1. Modifier le contenu dans `tools/c_*.py`.
2. Lancer `python3 tools/build.py --version X.Y.Z` : vérifie chaque accord (notes ↔ nom), génère `data/content.js` et `sw.js`.
3. Pousser sur `main`. GitHub Pages met le site à jour ; l’app affiche « Nouvelle version disponible ».

## Crédits

- Son de piano : [Salamander Grand Piano](https://archive.org/details/SalamanderGrandPianoV3) par Alexander Holm, licence [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Échantillons MP3 issus de [Tone.js audio](https://github.com/Tonejs/audio), dans `audio/salamander/`.
- Partition : [abcjs](https://github.com/paulrosen/abcjs), licence MIT (`vendor/abcjs-LICENSE.md`).
- Polices : Figtree et Bricolage Grotesque, SIL Open Font License 1.1 (`fonts/OFL-*.txt`).
