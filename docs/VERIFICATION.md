# Vérifications de la version 1.1.0

Base V1.0.0 du dépôt, commit `8f38f6ef7eb9caa115a7c97a49ed769ee66dca4b`. Environnement Linux, Node 24.22.3, npm 11.19.1, Java 21 et Chromium 156. Essais limités aux exemples fictifs, aux émulateurs et à une compilation isolée. Voir la [grille de validation et ses captures](VALIDATION.md).

| Commande | Résultat |
| --- | --- |
| `npm ci` | Installation depuis le verrou 1.1.0 dans une copie propre |
| `npm run lint` et `npm run typecheck` | ESLint et TypeScript strict réussis |
| `npm test` | 13 tests métier réussis, dont sauvegarde V1, portions, calculs exacts, prix simulés, concurrence et restauration |
| `npm run test:rules` | 9 tests réussis sur Firestore émulé. Propriétaire, isolation, refus, transaction V1, sources, équivalences, lot de prix et dernier descriptif sur 40. |
| `npm run test:e2e` | 14 parcours Chromium réussis, dont les largeurs 360 et 1 440 px, rechargement sans réseau, sections, fiche depuis une recette, PDF et lot local de tarifs |
| `npm run test:sync` | 1 scénario réussi entre deux contextes Chromium indépendants, avec Auth et Firestore émulés. Coches hors ligne d’un menu et d’une recette, écriture tardive sur un ancien instantané, révocation, déconnexion et autre compte. |
| `npm run build:demo` et `npm run preview` | Démo compilée et servie depuis `dist-demo`. Cache PWA utilisé hors ligne. |
| `npm run build` et `npm run check:hosting` | Compilation isolée avec quatre paramètres de test fictifs puis contrôle local de la cible et de l’empreinte des fichiers. Aucun envoi vers Firebase. |

## Contrôles de résultat

- Réveillon pour quatre avec six desserts à **13,70 €**, puis six avec six desserts à **18,30 €**. Liste indépendante pour cinq portions de ballotine, 750 g de volaille. Trois gousses à 5 g et 8 €/kg donnent 0,12 €. Deux cuillères de 12 g à 2 €/kg valent 0,048 € avant arrondi.
- Passage de version testé sur une sauvegarde synthétique au format V1, avec prix manquant, liste active, historique et coche. Lecture, modifications, liste indépendante, export V2 et relecture. L’émulateur vérifie qu’une transaction de l’ancienne application échoue après le verrou de version. Aucun test de migration sur une base réelle.
- Téléchargement du [PDF fictif](apercus/menu-exemple.pdf) hors connexion, contrôle du texte extrait, de l’intégration des deux polices et du rendu de la page A4. Second essai avec 40 recettes, sans date et avec un nom long. Quatre pages inspectées après rendu, 40 intitulés retrouvés. Contrôle de l’ordre, des accents, des apostrophes et de l’absence de budget, de notes et d’étapes.
- Le test de tarifs utilise uniquement des sources et réponses simulées. Il couvre entre autres le kilo, le litre, la pièce, les premiers prix, le zéro, une promotion, un produit erroné, un lien absent, un modèle indisponible, l’arrêt partiel, la reprise, l’écart anormal et une modification concurrente. Aucun prix réel ni modèle embarqué actif confirmé.

## Actualisation de la PWA depuis la V1

En complément, le [test de mise à jour](../tests/upgrade.mjs) sert successivement les deux compilations locales sur la même origine de boucle locale. Il crée en V1 une liste de menu et son historique, un article libre, cinq coches au total et un tarif manquant. Après **Mettre à jour**, le contenu des exports avant et après est identique, hors enveloppe de sauvegarde. Une modification de prix préserve les listes et leurs coches, y compris au rechargement hors réseau.

Pour le rejouer, compilez la démo V1 avec `npm ci` et `npm run build:demo` dans une copie séparée du tag `v1.0.0`. Dans la copie V1.1, exécutez `npm run build:demo` puis `node tests/upgrade.mjs ../ancienne-copie/dist-demo` en adaptant le chemin. Le test exige deux démos locales et le port 4177 libre.

## Portée

Les émulateurs utilisent `demo-toque`. Les refus de permission attendus appartiennent aux tests de sécurité. Firebase CLI 15 accepte Java 21 et annonce Java 25 pour sa future version 16. npm signale des dépendances transitives dépréciées. Vite avertit de commentaires d’optimisation de Zod et du volume du module PDF. Le module est chargé à la demande et mis en cache par la PWA.

L’authentification Google réelle, la mise à jour d’une PWA déjà installée, l’impression et le téléchargement sur un appareil Windows ou Android physique restent à contrôler. Les tests à largeur mobile ne remplacent pas ces vérifications. Aucune fusion, publication, migration ni activation distante ne fait partie de ces essais.
