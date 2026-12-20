# Déployer Toque Toque

**Pour mettre à jour une V1 existante**, suivez la [procédure Cloud Shell et le retour arrière](docs/CLOUD_SHELL.md). Sa première partie suffit pour tester `develop`. La V1.1 étend les règles aux équivalences, aux descriptifs, à l’origine recette et aux traces de prix. Elle bloque les transactions structurelles V1 après la première écriture V1.1. L’accès propriétaire et les index restent inchangés. Conservez les règles actives avant toute publication et vérifiez les deux clients.

## Première installation sous Windows

Vous gardez la main sur le déploiement. Aucun compte de service, serveur personnel ou service Cloud Functions n’est nécessaire. La cible est Firebase Hosting classique et une base Cloud Firestore en mode natif. Vérifiez les quotas du projet pour votre usage.

## 1. Préparer le projet

1. Dans la console Firebase, choisissez votre projet. Relevez **l’ID du projet**, différent du nom affiché et du numéro. Cette installation suppose le site Hosting par défaut.
2. Dans Authentication, activez le fournisseur **Google**, choisissez l’adresse d’assistance et vérifiez les domaines autorisés. Ajoutez `ID_PROJET.firebaseapp.com` s’il manque. Pour un essai du mode connecté sur le PC en développement, autorisez aussi `localhost` si nécessaire.
3. Créez la base Firestore **(default)** en mode production, dans la région voulue. Utilisez une base dédiée. Le fichier livré refuse les chemins non prévus. Si votre projet contient déjà des règles ou un site, sauvegardez-les et examinez leur remplacement avant d’aller plus loin.
4. Enregistrez une application **Web** dans les paramètres du projet. Dans le dossier extrait, au même niveau que `package.json`, ouvrez PowerShell. Si une stratégie Windows empêche le lancement de `npm.ps1`, utilisez `npm.cmd` et `npx.cmd`.

```powershell
node --version
npm --version
java -version
npm ci
Copy-Item .env.example .env.local
notepad .env.local
```

Utilisez Node 24 LTS à partir de 24.12. La commande de copie sert à la première configuration. Conservez tout fichier local déjà renseigné.

| Dans `.env.local` | Valeur de la configuration Web |
| --- | --- |
| `VITE_FIREBASE_API_KEY` | `apiKey` |
| `VITE_FIREBASE_AUTH_DOMAIN` | `authDomain`, exactement `ID_PROJET.firebaseapp.com` |
| `VITE_FIREBASE_PROJECT_ID` | `projectId` |
| `VITE_FIREBASE_APP_ID` | `appId`, identifiant Web de forme `1:…:web:…` |

Une valeur par ligne après le signe égal. Évitez les espaces, virgules finales ou URL avec protocole. Les quatre valeurs sont publiques et se retrouvent dans le JavaScript. L’autorisation repose sur Auth et les règles Firestore. Ne copiez aucune clé privée, aucun jeton ni aucun fichier d’administration dans le projet. Si vous avez restreint la clé Web, vérifiez les domaines et les API Firebase requises.

## 2. Vérifier la version

```powershell
npx playwright install chromium
npm run lint
npm run typecheck
npm test
npm run test:rules
npm run test:e2e
npm run test:sync
npm run build
```

Les tests navigateur utilisent une démo et des émulateurs indépendants du contenu de `.env.local`. Une compilation réelle demande les quatre valeurs. La commande `npm run build` vérifie leur forme et le domaine, sans authentifier le projet distant. Une réussite ne prouve pas que Google et Firestore sont activés.

## 3. Publier depuis votre PC

Remplacez `ID_PROJET` par la valeur exacte vérifiée dans la liste. La CLI est installée localement. `firebase.json` est fourni, aucun `firebase init` n’est requis.

```powershell
npx firebase login
npx firebase projects:list
npx firebase deploy --only firestore:rules --project ID_PROJET
# Après vérification des règles et du projet
npx firebase deploy --only hosting --project ID_PROJET
```

Le contrôle Hosting compare le projet transmis par la CLI à la configuration et à l’empreinte des fichiers dans `dist/`. Il arrête la publication Hosting si la cible est incorrecte, si le dossier manque ou si une démo est utilisée. Vérifiez vous-même la cible avant de publier les règles, puis contrôlez leur activation avant de publier Hosting. Le dossier `dist-demo/` reste local.

## 4. Activer votre seul compte

1. Ouvrez **https://ID_PROJET.firebaseapp.com** avec le domaine exact de `authDomain`. Choisissez un appareil personnel si vous souhaitez conserver les informations entre deux ouvertures.
2. Connectez-vous avec le compte Google choisi. Lors de la première connexion, **Accès non activé** est prévu. Copiez votre UID Firebase avec le bouton. Cet identifiant est distinct de votre adresse électronique.
3. Dans Firestore, créez manuellement la collection racine `owners` et un document dont l’ID est **exactement cet UID**. Ajoutez le champ `active` de type **booléen** et de valeur **true**. Le chemin doit être `owners/<UID>`. Une chaîne de caractères « true » ne convient pas.
4. Revenez dans l’application et cliquez sur **Réessayer** si nécessaire. Laissez cette seule fiche active. Le client ne peut pas s’autoriser lui-même. Pour révoquer l’accès, placez le booléen à `false`. L’appareil hors réseau prendra connaissance de cette révocation à la reconnexion.

## 5. Installer et vérifier les deux appareils

- **Windows** — Dans Edge ou Chrome, ouvrez le domaine ci-dessus, puis choisissez l’icône d’installation dans la barre d’adresse ou la commande d’installation du site dans le menu.
- **Android** — Dans Chrome, ouvrez le même domaine et le même compte. Cochez **Cet appareil est personnel** avant la connexion. Utilisez le menu ⋮ puis **Ajouter à l’écran d’accueil** ou **Installer l’application**. Rouvrez l’application installée en ligne pour vérifier la session et la liste.

Sur le PC, générez une liste, puis attendez **Synchronisé**. Sur le téléphone connecté, ouvrez cette liste et attendez **Disponible hors connexion**. Activez le mode avion, fermez puis rouvrez la PWA et cochez un article. Reconnectez-vous et contrôlez sa coche sur le PC. Cochez ensuite deux articles différents sur les appareils. Vérifiez leur convergence. Répétez sur le téléphone après une mise à jour ou une suppression des données du site. Évitez la navigation privée. Un navigateur peut évincer du stockage local en cas de manque d’espace.

## 6. Migrer, sauvegarder et revenir en arrière

Uniquement pour transférer un carnet choisi vers une installation vierge, dans la démo à son adresse d’origine, utilisez **Réglages → Exporter le carnet**. Dans le site Firebase connecté, ouvrez **Réglages → Importer un JSON**. Vérifiez les volumes. Cette action remplace le carnet courant dans sa totalité. S’il contient des données, téléchargez d’abord sa sauvegarde et vérifiez le fichier sur disque. Le transfert ne se fait jamais automatiquement.

Avant chaque mise à jour, attendez la fin des écritures, conservez une sauvegarde JSON et la version précédente des sources et des règles. Après des écritures V1.1, le site V1 peut devenir incompatible. Consultez le [plan de retour arrière](docs/CLOUD_SHELL.md) avant toute restauration Hosting. Vérifiez la compatibilité des règles et du format des données avant de les restaurer séparément. Un retour Hosting ne restaure aucune donnée Firestore. N’importez le JSON antérieur qu’après avoir sauvegardé l’état actuel.

## Diagnostic

| Symptôme | Vérification |
| --- | --- |
| `Configuration Firebase absente…` | Vérifiez le nom du fichier, les quatre champs, l’ID, le domaine et les variables déjà définies dans Windows. Relancez le build. |
| Fenêtre de connexion bloquée | Autorisez la fenêtre ou cliquez sur **Connexion par redirection**. Sur Android le flux de redirection est proposé par défaut. |
| Boucle Google ou domaine non autorisé | Vérifiez le fournisseur, le domaine autorisé et l’usage de `firebaseapp.com` sur les deux appareils. Le chemin réservé `/__/auth/handler` doit rester géré par Firebase. |
| Accès non activé | Vérifiez le compte, l’UID, la base par défaut, le type booléen et la publication des règles. |
| Les appareils ne se retrouvent pas | Comparez le domaine, le mode affiché, l’UID dans Réglages et le projet Web. Une démo ne se synchronise jamais. |
| Édition suspendue ou données en attente | Rétablissez le réseau et attendez la confirmation du serveur. En cas de refus, vérifiez les règles puis réessayez la coche. |
| Cache incomplet | Ouvrez la liste en ligne dans la PWA installée sur un appareil personnel avec stockage autorisé. Vérifiez l’espace libre et la fin de l’installation du service worker. |
| Cache verrouillé à la sortie | Fermez les autres onglets. Après vérification des écritures, effacez les données du site sur l’appareil si le message persiste. |
| Port occupé pendant les tests | Fermez le serveur de prévisualisation concerné puis relancez une suite à la fois. |
