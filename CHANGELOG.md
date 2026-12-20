# Historique de Toque Toque

## 1.1.0 · En validation

- Sections repliables avec compteurs par rayon et type de recette. Une recherche révèle toutes les correspondances.
- Liste de courses indépendante pour une recette, avec aperçu par portions, reprise, actualisation et historique.
- Équivalences facultatives en g ou ml propres à chaque ingrédient, accessibles depuis une recette.
- Carte PDF A4 locale avec descriptifs pour les invités, aperçu et polices incorporées.
- Comparaison optionnelle de relevés sourcés, choix assisté sur appareils compatibles, application sélective et annulation du dernier lot. Aucun accès automatique aux prix réels par défaut.
- Sauvegardes JSON en version 2 avec lecture de la V1. Schéma de documents 1 étendu par des champs facultatifs. Les règles Firestore changent. Les index restent identiques. Suivre la [procédure de transition](docs/CLOUD_SHELL.md) pour garder les deux appareils compatibles.

## 1.0.0 · 17 décembre 2026

Première version du carnet personnel en français. Format de sauvegarde et schéma de données en version 1.

- **ING** — Référentiel personnel, rayons, prix et unités normalisées.
- **REC** — Recettes, profils, filtres combinés, estimation et aperçu par portions.
- **MEN** — Menus, portions personnalisées et budget en temps réel.
- **COU** — Listes par rayon, regroupements exacts, contributions, ajouts manuels, historique et actualisation avec aperçu.
- **SYN** — Démo IndexedDB, connexion Google, activation Firestore, PWA hors connexion et coches indépendantes.
- **BAK** — Export JSON, vérification de chaque sauvegarde et remplacement atomique.

Les modalités de mise à jour et les limites sont décrites dans [le fonctionnement](docs/FONCTIONNEMENT.md). La procédure Windows et le retour à une version précédente figurent dans [le guide de déploiement](DEPLOIEMENT.md).
