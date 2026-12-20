# Essayer develop dans Google Cloud Shell

**Pour la revue, arrêtez-vous à la fin de la première partie.** Cette démo utilise un carnet local distinct par navigateur. Elle ne demande aucun accès à la base de production.

## 1. Tester sans installer de logiciel sur Windows

Ouvrez [Cloud Shell](https://shell.cloud.google.com/) avec votre compte habituel. Exécutez les blocs dans l’ordre et arrêtez-vous à la première erreur. Si le dossier manque, récupérez une copie avec `git clone https://github.com/R-Quality-MT/Appli-de-Chef.git ~/Appli-de-Chef`. Il est inutile de créer une configuration pour tester.

```bash
cd ~/Appli-de-Chef
pwd
git remote get-url origin
git status --short --branch
if test -f .env.local
then
  echo "Configuration présente"
  git check-ignore .env.local
else
  echo "Configuration absente, démo possible"
fi
nvm use 24
node --version
```

Vérifiez que le dépôt est `R-Quality-MT/Appli-de-Chef`, que seuls les renseignements de branche sont affichés par Git et que `.env.local`, s’il existe, est ignoré. Si la copie contient des modifications, conservez-les et travaillez dans une autre copie propre. Ne forcez aucune mise à jour. Si nécessaire, utilisez `nvm install 24` puis `nvm use 24`. Version minimale 24.12.

```bash
git fetch origin
if git show-ref --verify --quiet refs/heads/develop
then
  git switch develop
else
  git switch --track origin/develop
fi
git pull --ff-only origin develop
git status --short --branch
git rev-parse HEAD origin/develop
```

Comparez les deux empreintes et le dernier commit de la demande de fusion. Les trois doivent coïncider. Conservez cette empreinte complète pour la suite.

```bash
npm ci
npm run build:demo
export __VITE_ADDITIONAL_SERVER_ALLOWED_HOSTS="$(cloudshell get-web-preview-url --port 8080 | cut -d/ -f3)"
npm run preview -- --host 0.0.0.0 --port 8080 --strictPort
```

Dans **Aperçu sur le Web**, choisissez le port **8080**. En cas de refus du nom d’hôte, copiez le nom exact entre `https://` et le premier `/` de l’onglet d’aperçu. Arrêtez Vite avec **Ctrl+C**, donnez uniquement ce nom à `export __VITE_ADDITIONAL_SERVER_ALLOWED_HOSTS="nom-exact"` puis relancez la dernière commande.

Vérifiez **Démo sur cet appareil, sans synchronisation** et **Réglages → Version 1.1.0**. Chargez les exemples et parcourez la [grille de validation](VALIDATION.md). Si une ancienne démo est ouverte, terminez vos saisies puis utilisez **Mettre à jour** ou fermez tous ses onglets et rouvrez-la. Évitez les exports personnels sur cette origine. **Ctrl+C** arrête le serveur. Aucune fusion ou commande Firebase n’est nécessaire pour ce test.

## 2. Seulement après accord sur les essais

1. Sur les deux appareils en ligne, terminez les saisies et attendez **Synchronisé**. Vérifiez les dernières coches sur l’autre appareil. Exportez le carnet JSON depuis **Réglages** et conservez-le en lieu sûr. Fermez les deux applications pendant la publication.
2. Dans la console Firebase, conservez une copie des règles réellement publiées, notez la version Hosting active et vérifiez que le retour arrière est proposé. Gardez aussi le fichier local de configuration à l’abri du dépôt. La base Git de la V1 est `8f38f6ef7eb9caa115a7c97a49ed769ee66dca4b`. Comparez les règles actives à ce fichier avant de les remplacer. En cas de différence, examinez les adaptations locales et refaites les tests.
3. Vérifiez que la demande de fusion affiche encore le commit testé. Sortez du brouillon et fusionnez **manuellement** sur GitHub si vous validez cette version. Une branche modifiée depuis vos essais nécessite une nouvelle revue.

```bash
cd ~/Appli-de-Chef
nvm use 24
git status --short --branch
read -r -p "Commit develop validé (40 caractères) " VALIDE
git cat-file -t "$VALIDE"
git fetch origin
git switch main
git pull --ff-only origin main
git rev-parse HEAD origin/main
git diff --exit-code "$VALIDE" HEAD --
git diff 8f38f6ef7eb9caa115a7c97a49ed769ee66dca4b HEAD -- firestore.rules firestore.indexes.json firebase.json
```

Si la branche locale `main` n’existe pas et n’a pas été créée par `git switch main`, utilisez `git switch --track origin/main`. Les deux identifiants de `main` doivent être identiques. Un commit de fusion peut avoir une empreinte différente de `develop`. Le premier `git diff` doit sortir sans afficher de différence, ce qui vérifie le contenu exact approuvé. Le second montre les changements de règles attendus.

## 3. Compiler et publier dans le projet existant

Gardez le fichier `.env.local` d’origine sans afficher son contenu. Vérifiez que la CLI est connectée au bon compte. Utilisez `npx firebase login --no-localhost` uniquement si nécessaire. Confirmez le projet existant dans la console et dans la liste avant toute commande d’écriture. Le bloc lit l’identifiant public directement dans le fichier, sans exécuter ce fichier comme un script.

```bash
test -f .env.local && git check-ignore .env.local
npm ci
npm run build
PROJECT_ID="$(node -p "require('node:util').parseEnv(require('node:fs').readFileSync('.env.local','utf8')).VITE_FIREBASE_PROJECT_ID || ''")"
test -n "$PROJECT_ID" && GCLOUD_PROJECT="$PROJECT_ID" npm run check:hosting
npx firebase projects:list
```

**Arrêtez-vous si le contrôle échoue ou si la cible affichée diffère du projet attendu.** La V1.1 ajoute des champs facultatifs et protège la révision du carnet contre les transactions des anciennes applications. Les droits `owners` et les chemins restent identiques. Les règles acceptent une transaction V1 avant le premier enregistrement structurel V1.1 et continuent à accepter une coche isolée. Testez ces cas sur émulateur avec `npm run test:rules` (Java 21). Les index et `firebase.json` sont inchangés. Ne lancez jamais `firebase init` sur ce projet.

Pour ce différentiel, publiez d’abord **les règles seules**, après comparaison de la copie des règles actives.

```bash
npx firebase deploy --only firestore:rules --project "${PROJECT_ID:?Projet absent}"
```

Vérifiez la réussite et la lecture d’une ancienne fiche avec le compte autorisé. En cas de refus, interrompez la publication. Il n’y a aucun nouvel index à attendre ici. Lors d’une évolution ultérieure des index, examinez les suppressions proposées, publiez uniquement les index nécessaires et attendez l’état **Activé** avant de mettre en ligne le site. Pour une évolution du seul site, passez directement au bloc suivant.

```bash
npx firebase deploy --only hosting --project "${PROJECT_ID:?Projet absent}"
```

## 4. Contrôles et retour arrière

Rouvrez PC et Android en ligne, attendez le renouvellement du cache et contrôlez **Version 1.1.0** des deux côtés avant de modifier le carnet. Inspectez les fiches V1 et les archives, le compte autorisé et le refus d’un accès non autorisé. Essayez une liste depuis une recette et un téléchargement PDF. Après **Disponible hors connexion**, testez une coche en mode avion, rouvrez la PWA puis reconnectez le téléphone et contrôlez la coche sur le PC. Vérifiez aussi l’autre sens.

- **Site** — La console Hosting permet de rétablir une version précédente depuis l’historique des versions. Avant toute écriture V1.1, le retour au site précédent reste possible. Actualisez les deux clients.
- **Compatibilité** — Après une écriture structurelle V1.1, la V1 peut refuser les nouveaux champs et ses transactions sont bloquées. Dans ce cas, suspendez les modifications et préférez un correctif compatible V1.1. Le retour Hosting seul ne suffit plus.
- **Règles** — Conservez le verrou et les nouvelles validations tant que les données les exigent. Ne rétablissez les anciennes règles sauvegardées qu’après validation de leur compatibilité sur copie. Ne supprimez pas le verrou à la main.
- **Données** — Aucune migration à lancer. Sauvegardez toujours l’état le plus récent avant une intervention. Comparez les exports hors production, récupérez les nouveautés et contrôlez le résultat sur une copie. Tout import remplace le carnet entier et renouvelle les identifiants des listes et articles. Une restauration aveugle supprimerait les ajouts faits entre-temps.
