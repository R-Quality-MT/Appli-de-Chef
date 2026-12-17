# Vérifications de la version 1.0.0

Les contrôles ont été exécutés sous Linux avec Node 24.22.3, npm 11.19.1, Java 21 et Chromium. Les tests de données distantes se limitent aux émulateurs locaux. Aucun service Firebase réel n’a été modifié.

| Contrôle | Résultat observé |
| --- | --- |
| `npm ci` depuis une copie propre | Installation réussie depuis le fichier verrouillé |
| `npm run lint` et `npm run typecheck` | Réussite |
| `npm test` | 7 tests réussis, calculs, filtres, erreurs, mises à jour et sauvegarde |
| `npm run test:rules` | 5 tests réussis, propriétaire, refus, champs, isolation et écriture des coches |
| `npm run test:e2e` | 7 tests réussis, captures et contrôles de largeur de 360 à 1 440 px, rechargement hors réseau, mise à jour, annulation et restauration interrompue |
| `npm run test:sync` | 1 scénario réussi avec deux contextes Chromium indépendants, Auth et Firestore émulés, reprise après déconnexion réseau, écriture tardive, révocation, déconnexion, purge et autre compte |
| `npm run dev`, `npm run build:demo` et `npm run preview` | Démarrage, compilation locale et service worker vérifiés |
| `npm run build` | Refus sans paramètres. Compilation réussie avec quatre valeurs fictives syntaxiquement valides dans un dossier de vérification |
| `npm run check:hosting` | Cible fictive concordante acceptée. Dossier absent, démo, projet différent et fichier inattendu refusés |
| `npm audit --omit=dev` | Aucune alerte signalée pour les dépendances de production lors du contrôle |

## Ce qu’il faut encore vérifier sur votre installation

- Utiliser votre configuration publique Web, compiler sur Windows et déployer dans votre projet.
- Vérifier le consentement Google réel, la redirection Android, le domaine réservé et l’activation manuelle. L’émulateur emploie une identité locale temporaire pour les tests.
- Installer sur le PC et le téléphone, vérifier le chargement complet puis tester en mode avion, fermer et rouvrir l’application, synchroniser deux coches et vérifier la mise à jour de la PWA.
- Tester avec votre lecteur d’écran et votre appareil. Les essais Chromium à différentes tailles ne constituent pas une certification d’accessibilité ni une validation matérielle.

Les avertissements de Rollup concernant les commentaires d’optimisation de Zod sont sans effet sur la réussite des compilations. Les messages de permission refusée des tests Firestore proviennent notamment des cas négatifs attendus.
