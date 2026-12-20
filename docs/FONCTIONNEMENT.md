# Comment fonctionne Toque Toque

## ING · Ingrédients et prix

Les rayons suivent l’ordre des courses. Un rayon absent ou non reconnu donne **Autres**. Chaque section trie les noms en français. Déplier, replier ou filtrer ne modifie aucune fiche. Une recherche non vide montre les résultats même dans une section repliée. Effacer la recherche rétablit les choix d’ouverture tant que vous restez sur la page. Les recettes emploient ce même comportement après application des filtres, avec le tri choisi dans chaque catégorie. Le sélecteur du menu conserve une liste simple et l’ordre des plats reste libre.

Chaque produit possède un identifiant stable. Le nom affiché conserve ses accents. La comparaison ignore casse, espaces en trop et accents. Deux préparations différentes, par exemple crème liquide et crème épaisse, restent séparées. Une référence archivée se restaure dans **Ingrédients → Archives**. Une recette, même archivée, empêche la suppression de ses ingrédients. Créer un ingrédient depuis une recette l’enregistre immédiatement dans le référentiel.

Le prix est une estimation personnelle pour une quantité de référence strictement positive. Le prix zéro est valide. On multiplie le prix par le besoin exprimé dans la même unité de base, divisé par la référence. Les calculs utilisent des fractions exactes. Seul l’affichage arrondit les prix au centime, demi-centime vers le haut. Les valeurs décimales acceptent la virgule ou le point, jusqu’à neuf chiffres avant le séparateur et six après.

Les masses sont converties en g, les volumes en ml. Le kg ou le litre s’affiche à partir de 1 000 unités de base. Les pièces, sachets, boîtes, bottes, gousses, tranches, cuillères, pincées et « selon goût » se regroupent uniquement à unité identique. Un prix incompatible, absent ou sans quantité mesurable rend l’estimation partielle. L’application montre les postes connus et signale les autres. Les courses expriment le besoin de la recette et ne cherchent pas à optimiser des achats de paquets entiers.

**Équivalences de cuisine** — Dans une fiche produit ou depuis la ligne de la recette, renseignez le poids ou le volume d’une unité. Une seule équivalence positive par unité et par produit. Une cuillère à café et une cuillère à soupe sont distinctes. Les prix directement compatibles ont priorité. À défaut, le calcul peut convertir le besoin ou sa référence vers le même poids ou volume explicite. Aucune conversion g/ml implicite. « Selon goût » reste non chiffré. Une équivalence peut réviser le coût sans fusionner les lignes de courses ni modifier une liste déjà créée.

**Relevés de prix** — Le [guide des sources et limites](PRIX.md) détaille les liens manuels, la comparaison facultative et l’annulation du dernier lot. Les alertes de variation et les zéros exigent un accord individuel.

## REC · Recettes

Chaque recette comporte une base entière de 1 à 9 999 portions, une catégorie, un profil et 1 à 60 lignes. Les temps sont facultatifs, en minutes entières de 0 à 9 999. Le texte comporte au plus 40 étapes de 1 500 caractères et 3 000 caractères de notes. Les profils sont déclaratifs. Viande et Poisson se cumulent. Végé et Non précisé sont exclusifs.

L’aperçu adapte les ingrédients sans modifier la base. Les filtres appliquent tous les critères et acceptent l’un quelconque des profils cochés. Le plafond inclusif porte sur le coût exact par personne avant arrondi. Il écarte les coûts incomplets par défaut. L’option **Tarifs incomplets uniquement** permet de les retrouver et applique alors le plafond au sous-total connu.

Les archives restent consultables et les menus existants continuent de les utiliser. Dupliquer crée une fiche indépendante. Supprimer définitivement une recette nécessite de l’enlever d’abord des menus, même archivés. Les instantanés historiques restent autonomes.

## MEN · Menus

Un menu peut être vide et contient jusqu’à 40 recettes distinctes. Les portions suivent les convives tant que le nombre de la ligne n’est pas saisi manuellement. Même une valeur personnalisée égale aux convives reste personnalisée. Le bouton **Revenir au nombre de convives** rétablit le lien.

Chaque ligne part de la recette source. Le besoin est égal à la quantité initiale multipliée par les portions choisies, puis divisée par les portions de base. Le coût par convive utilise le nombre de convives du menu. Les coches ne changent aucun montant. Si le chiffrage est partiel, la marge éventuelle reste provisoire et un dépassement connu est signalé.

Le menu tient compte des modifications de recettes et de prix. Une copie reprend les portions et possède son propre identifiant. La suppression détache les listes en mettant leur référence de menu à null et conserve leurs noms.

**Carte des invités** — L’éditeur propose un descriptif facultatif de 180 caractères par plat, propre à ce menu. Le nom, la date si présente, la description générale et ces textes sont publics sur la carte. Vérifiez le contenu de vos anciens descriptifs avant de partager un PDF. Les notes de recette restent privées. La carte regroupe Apéritif et Boisson, puis affiche Entrées, Plats, Accompagnements, Fromages, Desserts et Autres, en respectant l’ordre de chaque groupe.

Le bouton apparaît sur les menus non vides. L’aperçu permet de revenir ou de télécharger le PDF. La mise en page est calculée localement, avec du texte sélectionnable et les polices DM Sans et Fraunces intégrées. Les fichiers TTF sont issus des variantes latines Fontsource à la graisse 500, licences dans `public/`. Les caractères absents des polices donnent lieu à un avertissement. Le module PDF s’exécute à la demande. Les ressources et le module sont inclus dans le cache PWA dès son installation, les PDF créés restent hors de ce cache.

## COU · Courses

Une recette ou un menu non vide peut produire une seule liste active par identifiant et par type de source. **Générer ma liste de courses** reprend les portions de l’aperçu de la recette. Vous pouvez ajuster, annuler, reprendre la liste existante ou créer une nouvelle version. Une liste de recette conserve `recipeSource.id` et `recipeSource.portions`, avec `menuId` nul. Les listes de menus V1 conservent `menuId` et n’ont pas de champ `recipeSource`. Un identifiant de source nul indique une liste détachée, consultable sans sa fiche. Aucun menu artificiel n’est créé.

Chaque génération crée un instantané durable. Sa clé de regroupement associe l’identifiant du produit à la famille normalisée ou à l’unité spécifique. Chaque source conserve le nom et l’identifiant de la recette, sa quantité normalisée et son coût connu. Les valeurs fractionnaires sont enregistrées sous forme de chaînes rationnelles exactes. L’affichage donne jusqu’à trois décimales utiles et signale les besoins positifs inférieurs à 0,001. Les pièces à acheter sont arrondies à l’entier supérieur une fois le cumul terminé.

L’empreinte déterministe porte sur le nom de la source, les recettes, les portions, les quantités, les noms, les rayons, les tarifs et les équivalences nécessaires au calcul. Une note libre n’exige aucune régénération. Lors d’une mise à jour, les lignes nouvelles commencent décochées. Une hausse rouvre la ligne et signale la quantité à vérifier. Les quantités stables ou réduites conservent leurs coches. Les ajouts manuels, indépendants du budget, sont recopiés. L’ancienne version passe dans l’historique. **Archiver et recommencer** permet au contraire un nouveau départ.

Chaque version reçoit de nouveaux identifiants de documents. Une coche écrit seulement le booléen cible de la ligne concernée. Les clients peuvent modifier des lignes différentes. En cas de concurrence sur la même ligne, la dernière écriture acceptée par le serveur l’emporte. Une coche tardive vise l’ancienne ligne, jamais la nouvelle. Si cette version a été supprimée définitivement, l’écriture est rejetée. Attendez la reconnexion de tous les appareils avant de supprimer des archives.

## SYN · Accès, stockage et synchronisation

| Chemin ou stockage | Rôle |
| --- | --- |
| IndexedDB `toque-toque-demo` | Démo locale, magasin `records` et transactions atomiques |
| `owners/{uid}` | Autorisation définie manuellement dans la console, lecture individuelle par l’utilisateur |
| `users/{uid}/records/state` | Révision du carnet et nombre de documents attendus |
| `users/{uid}/records/{id}` | Une fiche typée `ingredient`, `recipe`, `menu`, `list` ou `item` par document |

La collection unique facilite un instantané cohérent du petit carnet. Les articles sont des documents indépendants liés par `listId`. La suppression d’une liste enlève aussi ses lignes dans la même transaction. Aucun index composite n’est requis. Les fiches portent un numéro de schéma, un identifiant, une révision et des dates en millisecondes. Les coches modifient seulement `checked` et ne font pas avancer la révision structurelle.

Le client écoute sa fiche d’autorisation, puis son carnet si le propriétaire est actif. Les règles contrôlent côté serveur l’UID, l’activation, les chemins, les champs autorisés, les types, les bornes et la protection des quantités calculées. Les tableaux imbriqués ont des limites de taille et certains contrôles de structure dans les règles. La validation exhaustive de chaque entrée et l’intégrité des références sont assurées dans l’application. Une personne autorisée disposant d’un client modifié pourrait corrompre son propre carnet. Le carnet est réservé au propriétaire.

La synchronisation charge tout le carnet, historique inclus, sur chaque appareil autorisé. Elle privilégie la cohérence du cache pour ce volume personnel. Les abonnements sont arrêtés à la sortie du compte. Les écritures structurelles en ligne comparent la révision dans une transaction qui vérifie aussi les coches concernées. En cas de divergence, rouvrez la fiche ou enregistrez une copie lorsque cette option est proposée. Les changements non enregistrés restent dans le formulaire tant que vous ne quittez pas la page.

- **Synchronisé** indique un instantané serveur sans écriture locale en attente.
- **Hors connexion** signale un appareil hors réseau ou des données provenant du cache.
- **Modifications en attente** indique que le serveur n’a pas encore confirmé les écritures. L’édition structurelle attend la synchronisation.
- **Échec de synchronisation** invite à vérifier l’accès et réessayer la coche refusée ou garder la valeur enregistrée.

Sur un appareil personnel, la session Auth et la persistance Firestore IndexedDB sont activées. Le contrôle de disponibilité vérifie les ressources du service worker, l’existence du stockage persistant, la fiche d’accès en cache, la révision, le nombre de documents et la présence de chaque ligne et de sa coche. Si le navigateur ne permet pas de vérifier le stockage, l’interface reste prudente. Sur un appareil partagé, la session de l’onglet et le cache mémoire ne garantissent pas la réouverture hors ligne.

Le service worker conserve uniquement les fichiers locaux compilés. Les chemins réservés `/__/`, les requêtes vers Auth et les réponses Firestore restent en dehors de ce cache. Une nouvelle version attend l’action de l’utilisateur ou la fermeture des fenêtres. Terminez les saisies et synchronisez les coches avant de la charger. À la déconnexion, attendez les écritures ou annulez la sortie. Les autres onglets sont prévenus et l’application tente de purger le cache Firestore. Le stockage du navigateur sur un appareil personnel doit être protégé par le verrouillage de l’appareil.

## BAK · Sauvegarde

Une sauvegarde JSON UTF-8 comprend `format`, `version`, `date` ISO et `data`. Elle contient les cinq familles de données, les archives et toutes les coches. Aucun UID du compte, jeton, autorisation ou chemin Firestore n’est exporté. Un fichier reste lisible par toute personne qui le possède.

Les objets sont contrôlés par schémas stricts. L’export produit la version 2. La restauration accepte les versions 1 et 2 et vérifie notamment les bornes, doublons, liens vivants, quantités et sommes des sources avant écriture. Les références historiques peuvent concerner une recette supprimée. Les chemins sont reconstruits sous le compte courant. Les identifiants des listes et articles sont renouvelés à la restauration pour isoler les anciennes écritures hors ligne. Les recettes et ingrédients gardent leurs identifiants. Le remplacement s’effectue dans une seule transaction. Une interruption avant validation laisse le carnet précédent intact.

**Limites du carnet** — 420 fiches et lignes au total, 1,8 Mo de données, fichier d’import jusqu’à 2 Mo, 490 écritures ou suppressions structurelles au maximum dans une transaction, plus la révision. Un gros remplacement peut donc être refusé même si chaque carnet respecte sa limite individuelle. Les noms sont limités à 120 caractères. Sauvegardez puis supprimez les historiques dont vous n’avez plus besoin pour libérer de la place.

## Passage depuis la version 1.0.0

Aucun script de migration. La lecture préserve les anciens identifiants. Les champs `equivalences`, `lastPrice`, `dishes[].description` et `recipeSource` sont facultatifs. Leur absence signifie respectivement aucune conversion, aucun lot à annuler, aucun descriptif et une origine menu, éventuellement détachée. Ouvrir ou relire une fiche ne lance aucune écriture.

La première transaction structurelle de la V1.1 ajoute `writer: 11` à `state`. Les règles refusent ensuite toute transaction de l’ancienne application qui voudrait le retirer ou supprimer ce document. Cette protection repose sur le fait que chaque transaction structurelle V1 réécrit `state`. Les coches indépendantes, y compris les écritures hors ligne en attente, restent permises sur leur ligne d’origine. Elles ne peuvent pas réécrire un produit ou une recette. Les règles ne changent pas les comptes autorisés.

La V1 valide strictement les objets et peut afficher une erreur dès que de nouveaux champs sont enregistrés. Terminez et synchronisez les deux sessions, exportez, fermez les clients V1, puis vérifiez la V1.1 sur les deux appareils avant toute modification. N’effacez jamais les caches pendant une synchronisation en attente. L’ancien lecteur ne sait pas importer un export V2. Voir la [procédure Cloud Shell](CLOUD_SHELL.md) avant tout retour arrière.

## Maintenance

1. Exportez le carnet et conservez l’ancienne version du projet.
2. Relisez le journal des modifications et vérifiez le schéma.
3. Relancez `npm ci` puis les suites du README et `npm run build`.
4. Suivez le guide de déploiement. Sur chaque appareil, ouvrez le site en ligne et acceptez **Mettre à jour** une fois les données enregistrées. Vérifiez la disponibilité hors ligne avant de partir.

Cette version ne propose ni partage de compte, ni planification de cuisine, ni scanner, ni garantie sur les allergènes.
