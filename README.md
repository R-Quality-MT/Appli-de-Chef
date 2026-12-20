# Toque Toque

Préparez vos menus sur PC, ajustez le budget à vos convives et retrouvez vos courses sur Android, même sans réseau dans le magasin.

## Essayer la version 1.1.0

**[Tester develop avec Cloud Shell](docs/CLOUD_SHELL.md)** · [Grille et captures](docs/VALIDATION.md) · [Menu PDF fictif](docs/apercus/menu-exemple.pdf)

La démo permet de parcourir les ingrédients par rayon et les recettes par type, de préparer une liste pour une seule recette et de chiffrer ses unités de cuisine. Les menus proposent un aperçu A4 pour les invités. L’[aide aux prix](docs/PRIX.md) fonctionne avec des relevés autorisés. Aucun fournisseur de prix n’est connecté par défaut.

**[Télécharger develop (ZIP)](https://github.com/R-Quality-MT/Appli-de-Chef/archive/refs/heads/develop.zip)** · [Sources V1.0.0](https://github.com/R-Quality-MT/Appli-de-Chef/archive/refs/tags/v1.0.0.zip) · [Déploiement Firebase](DEPLOIEMENT.md) · [Fonctionnement](docs/FONCTIONNEMENT.md) · [Rapport de tests](docs/VERIFICATION.md)

![Accueil de Toque Toque avec accès aux menus, aux recettes et aux courses](docs/apercus/accueil.png)

<details>
<summary>Voir le budget d’un menu et sa liste de courses sur mobile</summary>

<p>
  <img src="docs/apercus/menu.png" width="70%" alt="Budget du réveillon pour quatre convives" />
  <img src="docs/apercus/courses.png" width="26%" alt="Courses du réveillon classées par rayon sur téléphone" />
</p>

</details>

## Démarrer sous Windows

Installez **Node.js 24 LTS** (24.12 ou version 24 plus récente) avec npm. Extrayez le ZIP et ouvrez PowerShell dans le dossier contenant `package.json`.

Pour récupérer le projet avec Git, vous pouvez aussi utiliser ces commandes.

```powershell
git clone --branch develop https://github.com/R-Quality-MT/Appli-de-Chef.git
Set-Location Appli-de-Chef
```

### Essayer la démo locale

Laissez les paramètres Firebase vides pour le premier essai. La démo fonctionne sans compte.

```powershell
npm ci
npm run dev
```

Ouvrez l’adresse locale affichée par Vite, généralement [http://localhost:5173](http://localhost:5173). Cliquez sur **Charger les exemples**, puis sur **Réveillon de Noël** et **Générer ma liste**. Les exemples sont fictifs et modifiables. Utilisez **Réglages** pour les exporter ou réinitialiser la démo.

### Tester réellement le mode hors connexion

```powershell
npm run build:demo
npm run preview
```

Ouvrez [http://localhost:4173](http://localhost:4173). Chargez les exemples à cette adresse. Le stockage est distinct pour chaque origine, y compris le port. Le serveur de développement à chaud n’installe aucun service worker. **Disponible hors connexion** doit apparaître dans la liste avant de couper le réseau. N’ouvrez pas le fichier HTML en double-cliquant dessus.

La démo conserve les données dans ce navigateur. Pour utiliser le même carnet sur Windows et Android, suivez [DEPLOIEMENT.md](DEPLOIEMENT.md). La configuration Web complète sélectionne explicitement Firebase en développement. Une configuration partielle interrompt le démarrage. La compilation de démonstration reste isolée.

## Vérification rapide

1. Dans le menu de Noël, vérifiez les 4 convives, les 6 portions personnalisées de crème et le budget de 15 €. Le total doit être de **13,70 €**, soit **3,43 €** par personne.
2. Dans la liste, vérifiez 600 g de volaille, 250 g de noisettes et 300 ml de crème. Dépliez le détail des noisettes pour retrouver les deux contributions. Cochez les noisettes et la crème. Ajoutez un article libre.
3. Modifiez le menu à 6 convives. Le montant devient **18,30 €**. Dans les courses, ouvrez l’aperçu puis annulez. La liste initiale doit être intacte.
4. Confirmez la mise à jour. Les 300 g de noisettes sont à vérifier. Les 300 ml de crème restent cochés et l’article libre est conservé. La version antérieure apparaît dans l’historique.

## Commandes

| Commande | Résultat |
| --- | --- |
| `npm run lint` | Contrôle ESLint |
| `npm run typecheck` | TypeScript strict |
| `npm test` | Tests métier et sauvegardes, une passe |
| `npm run test:rules` | Règles Firestore sur le seul projet éphémère `demo-toque` |
| `npm run test:e2e` | Compile la démo puis lance Chromium sur le port 4173 |
| `npm run test:sync` | Compile un mode isolé et lance deux clients sur les émulateurs Auth et Firestore |
| `npm run build:demo` | PWA locale dans `dist-demo/` |
| `npm run preview` | Sert uniquement `dist-demo/` |
| `npm run build` | Produit `dist/` avec la configuration Firebase vérifiée |

Installez Chromium avec `npx playwright install chromium`. Les tests utilisent Chromium système sur Linux s’il est disponible. Les émulateurs nécessitent un JDK 21 ou compatible, avec la commande `java` dans le PATH. La CLI Firebase 15 verrouillée accepte Java 21 et annonce que la future version 16 exigera Java 25. Le premier lancement télécharge l’émulateur. Libérez les ports 4173, 4175, 8180 et 9199 avant les suites concernées. Exécutez les suites l’une après l’autre.

## Organisation du dépôt

| Dossier ou fichier | Contenu |
| --- | --- |
| [src/pages](src/pages) | Recettes, ingrédients, menus, courses et réglages |
| [src/components](src/components) | Composants d’interface partagés |
| [src/domain](src/domain) | Modèle de données, validation, portions, prix et listes |
| [src/storage](src/storage) | IndexedDB, connexion Google et synchronisation Firestore |
| [src/demo](src/demo) | Recettes et menu fictifs à charger sur demande |
| [public](public) | Manifeste, icônes, illustrations et licences |
| [scripts](scripts) | Service worker et contrôle de la compilation avant publication |
| [tests](tests) | Tests métier, sécurité et parcours Chromium |
| [docs](docs) | Règles de fonctionnement, résultats des tests et captures d’écran |

Le point d’entrée est [src/main.tsx](src/main.tsx). Les fichiers [firebase.json](firebase.json), [firestore.rules](firestore.rules) et [firestore.indexes.json](firestore.indexes.json) restent à la racine pour la CLI Firebase.

## Déployer sa propre instance

Suivez [le guide Windows](DEPLOIEMENT.md) pour configurer Firebase, activer votre compte et installer la PWA. La configuration locale se crée à partir de [.env.example](.env.example). Conservez `.env.local`, vos exports et toute clé privée hors du dépôt. La publication sur GitHub ne déploie pas l’application sur Firebase.

Consultez le [journal des versions](CHANGELOG.md) et les [limites du carnet](docs/FONCTIONNEMENT.md) avant une mise à jour.
