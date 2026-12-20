# Tarifs et sources

## Ce que vous pouvez utiliser

Dans **Ingrédients → Actualiser les prix par IA**, chaque bouton d’enseigne ouvre volontairement une recherche Google restreinte à ce domaine. Seul un clic transmet à Google le libellé et la zone éventuellement saisie. Vérifiez le magasin et la fiche avant de choisir **Saisir le prix**. L’application ne récupère aucun résultat de ces liens.

Le réglage **Autoriser les relevés et l’IA locale sur cet appareil** est désactivé par défaut. Il reste dans ce navigateur et n’est pas synchronisé. Une fois activé, chargez un fichier JSON de relevés vérifiés que vous avez le droit d’utiliser. Tous les ingrédients actifs, y compris les prix inconnus, sont présélectionnés. Choisissez éventuellement un code postal ou un magasin puis lancez l’analyse en ligne. L’ouverture de la fenêtre ne déclenche aucune requête.

Il n’y a **aucun fournisseur commercial configuré** dans la livraison. Ni une recherche automatique en magasin ni un modèle d’IA actif n’ont été validés en conditions réelles. Le rapprochement déterministe et la conversion fonctionnent avec ou sans IA. Les relevés fictifs et les réponses simulées restent dans les tests.

## Contrat pour un fournisseur autorisé

Un exploitant peut fournir un petit catalogue national public avec CORS, utilisable légalement, ou un export local équivalent. Pour une compilation de production uniquement, `VITE_PRICE_FEED_URL` peut contenir l’adresse **publique** d’un fichier JSON HTTPS, sans paramètres, identifiants, port particulier, jeton ou fragment. La valeur est lisible par tout visiteur. Si une authentification est requise, ne configurez pas cette adresse. Ne placez aucune clé fournisseur dans Vite, dans le navigateur ou dans Git. La démo et l’émulateur ignorent cette option.

Un clic entraîne au plus une lecture réseau du catalogue, sans redirection, cookie, référent, identifiant du compte, position GPS ni corps de requête. Le fournisseur reçoit les métadonnées réseau usuelles. Délai de 12 secondes, plafond de 2 Mo ou 5 000 relevés, aucune boucle de réessai. Un quota épuisé ou une interruption laisse les fiches intactes. L’analyse se fait sur l’appareil, par groupes de cinq et une référence à la fois. **Arrêter** conserve les résultats en mémoire dans la fenêtre. **Reprendre** continue la sélection. **Annuler** ferme sans enregistrer. Le cache PWA ne contient aucun relevé réseau.

Le fichier est un tableau JSON. Chaque objet comporte exactement les champs suivants. Voir le [schéma](../src/domain/model.ts) et les [cas de test isolés](../tests/unit.test.ts).

| Champ | Sens et format |
| --- | --- |
| `ingredient`, `product` | Libellé de référence identique à la fiche et intitulé commercial hors conditionnement. Correspondance stricte après normalisation et retrait de quelques noms de distributeurs. Préciser gamme, état, bio, matière grasse dans le libellé si nécessaire. |
| `retailer` | Intermarché, Carrefour, E.Leclerc, Auchan ou Coopérative U. |
| `qty`, `unit`, `amount`, `currency` | Quantité et prix strictement positifs, chaînes décimales. Unité parmi g, kg, ml, cl, l et pièce. Devise EUR. |
| `location`, `store` | `national` ou `non localisé` avec magasin vide, ou `local` avec magasin et code postal vérifiables. Un relevé local doit correspondre à la zone saisie. |
| `source`, `date` | Page HTTPS directe du produit sur le domaine de l’enseigne, sans paramètres, et date réelle de consultation au format AAAA-MM-JJ. Aujourd’hui ou les six jours précédents en UTC. |
| `kind`, `verified` | `standard`, `économique` ou `distributeur`. Le booléen `true` atteste que le fournisseur a vérifié la source accessible, la disponibilité, les caractéristiques et le prix ordinaire hors promotion, fidélité, lot ou gamme premium. |

Cette attestation engage le fournisseur. Les contrôles de format et de cohérence ne prouvent pas qu’une page affiche encore ce prix. **Ouvrez les sources et décochez tout tarif non vérifiable avant de confirmer.** L’application ne lit pas les pages marchandes. Les relevés hors délai, incompatibles, contradictoires ou non vérifiés sont écartés. Priorité au couple Intermarché et Carrefour, puis aux autres enseignes acceptées. À priorité égale, le magasin demandé précède le national, puis le non localisé. Les gammes distributeur et économique passent avant la gamme standard.

Lorsque plusieurs références de même priorité et de même date restent, un modèle compatible déjà disponible via la [Prompt API du navigateur](https://developer.chrome.com/docs/ai/prompt-api) peut choisir un indice parmi huit intitulés au maximum. Aucun téléchargement de modèle. Aucune valeur commerciale ne sort du modèle. En cas d’ambiguïté, d’absence de modèle, d’indice invalide ou d’échec, le prix est conservé. Le matériel, la version, les langues et les politiques du navigateur limitent cette possibilité, en particulier sur mobile.

## Enregistrement et annulation

Les quantités sont converties par le code avec des fractions. La référence existante reste inchangée. À défaut, l’application propose 1 kg, 1 l ou 1 pièce. Le tarif proposé est arrondi au centime, ou à six décimales sous un centime. Un arrondi à zéro est refusé. Un prix initial nul ou une variation absolue supérieure à 30 % exige une sélection individuelle.

La comparaison est relue avant l’enregistrement. Une fiche supprimée, archivée, modifiée ou périmée est ignorée. Si une autre écriture structurelle intervient pendant la transaction, le lot est refusé. Le bilan ne compte que les modifications confirmées. La dernière opération conserve les valeurs précédentes, le relevé et la révision sur les fiches concernées, y compris dans les sauvegardes. **Annuler le dernier lot** restaure uniquement les fiches encore intactes. Un nouveau lot remplace la trace précédente. Les instantanés de courses ne sont jamais recalculés sans confirmation.

## Pourquoi Gemini et Google Search restent déconnectés

- La [France est couverte](https://ai.google.dev/gemini-api/docs/available-regions). Les [conditions Gemini API](https://ai.google.dev/gemini-api/terms) consultées, en vigueur le 23 mars 2026, réservent les applications destinées aux utilisateurs de l’EEE aux services payants et encadrent l’usage professionnel. Le tarif gratuit éventuel d’un modèle ne résout pas cette restriction.
- La [recherche Google avec Gemini](https://ai.google.dev/gemini-api/docs/google-search) impose l’affichage des suggestions retournées et des sources associées. Les conditions restreignent l’extraction, le stockage et la réutilisation automatisée des résultats. L’indexation de tarifs et de liens à partir de ces réponses ne convient pas à ce carnet.
- La [tarification Firebase AI Logic](https://firebase.google.com/docs/ai-logic/pricing), les [modèles et quotas](https://ai.google.dev/gemini-api/docs/pricing) et [App Check](https://firebase.google.com/docs/ai-logic/app-check) doivent être vérifiés avant tout autre projet d’intégration. App Check protège l’accès au proxy, sans autoriser la collecte de prix. Aucun quota privé du projet n’a été inspecté. Aucune API activée, aucun changement de forfait, aucune facturation engagée par cette version.
- Aucune API d’enseigne ou source ouverte n’a pu être validée pour ce besoin. Une nouvelle source doit autoriser la lecture, la conservation et le rapprochement des offres. Vérifier ses coûts, sa limite de trafic et sa protection contre les abus avant configuration. Le fournisseur doit limiter les requêtes côté serveur. Les contrôles du navigateur seuls ne constituent pas une protection de son service.
