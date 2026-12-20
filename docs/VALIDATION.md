# Valider la version 1.1.0

Ouvrez la démo, choisissez **Charger les exemples** puis vérifiez la version dans **Réglages**. Sur un téléphone, les ingrédients et les réglages se trouvent sous **Plus**. Chaque navigateur possède son propre carnet de démonstration. La [procédure Cloud Shell](CLOUD_SHELL.md) permet de refaire cet essai depuis le dépôt.

| À valider | Manipulation | Résultat attendu |
| --- | --- | --- |
| [Rayons](apercus/rayons.png) | Dans Ingrédients, tout replier, chercher « creme », puis effacer. Changer le rayon du citron. | La crème apparaît avec son prix puis se replie. Le citron change de section sans doublon. |
| [Types de recettes](apercus/types.png) | Chercher « crème », activer Végé et fixer le budget par personne à 1 €. Puis demander les tarifs incomplets. | La crème aux noisettes coûte 0,75 € par personne. Les poires au prix incomplet sont d’abord écartées puis visibles dans Desserts. |
| [Courses par recette](apercus/recette.png) | Ouvrir la ballotine, préparer 5 portions, générer et cocher la volaille. Reprendre puis passer à 6. | [750 g pour 5](apercus/liste-recette.png), puis 900 g à vérifier. La base reste à 2. Le menu de Noël et sa liste restent indépendants. |
| [Équivalences](apercus/equivalences.png) | Créer de l’ail à 8 €/kg. Dans une recette, saisir 3 gousses et compléter la fiche à 5 g par gousse. | 15 g et 0,12 € dans l’éditeur. Les courses gardent les gousses. |
| [Carte des invités](apercus/carte.png) | Dans le réveillon, compléter le descriptif d’un plat, enregistrer puis ouvrir le PDF. | Vérifier les accents et l’ordre des plats, télécharger et sélectionner du texte. Aucun budget ni détail technique. [PDF fictif](apercus/menu-exemple.pdf). |
| [Prix](apercus/prix.png) | Ouvrir **Actualiser les prix par IA**. Consulter les options, refermer. | Aucun fournisseur actif, liens de recherche et saisie manuelle disponibles. Aucun changement de prix. La comparaison nécessite des [relevés autorisés](PRIX.md). |

**Contrôle du budget** — Le réveillon vaut 13,70 € pour quatre convives. Modifiez le nombre de convives à six en gardant les six desserts personnalisés. Le coût passe à 18,30 €. Revenez à quatre à la fin de l’essai.

**Fin du test** — Conservez le commit essayé et signalez les éventuels écarts avec le navigateur, la largeur d’écran et les étapes suivies. La fusion reste manuelle. La démo ne valide ni le compte Google réel ni la synchronisation entre appareils.
