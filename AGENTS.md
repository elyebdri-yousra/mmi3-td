# AGENTS.md

Instructions pour l'agent IA sur ce projet (TP ciné-club AdonisJS). À lire en entier à chaque session.

## Le projet

- Stack : AdonisJS 7 (ESM), Lucid (ORM) sur SQLite (`better-sqlite3`), Inertia + React pour le front, `@adonisjs/queue` (driver `database`) pour les jobs, TMDB comme source de données externe.
- Imports : utiliser les alias du `package.json` (`#models/*`, `#services/*`, `#jobs/*`, `#controllers/*`…), jamais de chemin relatif du type `../../app/...`.
- Modèles : `database/schema.ts` est **généré automatiquement** par `node ace migration:run`, ne jamais l'éditer à la main. Les classes de modèle (`app/models/*.ts`) étendent les classes de `schema.ts` et n'ajoutent que des getters/méthodes.
- `app/services/` : logique métier réutilisable (ex. `tmdb_service.ts` = client TMDB + conversion TMDB→modèle, `movie_sync_service.ts` = détection de changement via `$dirty`/`$original`).
- `app/jobs/` : un job par unité de travail indépendante (ex. `SyncMovie` = un film, `SyncAllMovies` = met en file un `SyncMovie` par film). Ne jamais faire une boucle `for` sur tout un catalogue dans un seul job.

## Contraintes du TP

- Tout traitement en arrière-plan passe par `@adonisjs/queue` (jobs + planification dans `start/scheduler.ts`). **Interdits** : `cron` système, `node-cron`, `setInterval`, tout traitement lancé pendant une requête HTTP.
- Files nommées : `tmdb` pour tout ce qui appelle l'API TMDB, `mails` pour l'envoi d'email. Jamais sur `default` sauf exception documentée ci-dessous.
- Fuseau horaire des planifications : toujours `Europe/Paris` (`.timezone('Europe/Paris')`), jamais UTC implicite.
- `@adonisjs/queue` est marqué **experimental** dans sa doc : vérifier son comportement réel plutôt que de se fier uniquement à la doc (voir "Pièges" ci-dessous).

## Pièges déjà rencontrés (et pourquoi la règle existe)

- **`.schedule()` ignore `static options.queue` du job.** Contrairement à `.dispatch()`/`.dispatchMany()`, un job planifié avec `.schedule(...)` atterrit toujours sur la queue `default`, même si le job déclare `queue: 'tmdb'` (vérifié dans le code source de `@boringnode/queue`, pas juste dans la doc). → Le worker doit donc **toujours** écouter `default` en plus des files dédiées : `node ace queue:work --queue=default,tmdb,mails`.
- **Le générateur de `@adonisjs/queue` suppose un mauvais nom de connexion.** `node ace add @adonisjs/queue` génère `config/queue.ts` avec `connectionName: 'primary'`, qui n'existe pas dans ce projet (la connexion Lucid s'appelle `sqlite`, voir `config/database.ts`). → Toujours vérifier le nom réel de la connexion avant de lancer la migration des tables de la file.
- **La migration générée pour les tables de la file est incompatible avec cette version de Lucid.** Elle utilise `this.db.connection().getWriteClient()`, qui n'existe pas sur cette version de `@adonisjs/lucid` : dans une migration, `this.db` est déjà le client de requête, la bonne syntaxe est `this.db.getWriteClient()` (sans `.connection()`).
- **Une commande `ace` qui touche la base de données plante sans `startApp: true`.** Par défaut une commande ne démarre pas tous les providers de l'app (dont Lucid) : `Movie.find()` échoue avec `Cannot read properties of undefined (reading 'query')`. → Ajouter `static options: CommandOptions = { startApp: true }` sur toute commande qui utilise un modèle Lucid.
- **Importer `#models/user` en haut d'un fichier de job casse la connexion (erreur `Cannot read properties of undefined (reading 'use')` au login).** `@adonisjs/queue` importe tous les fichiers de `app/jobs/**/*.ts` pendant le `boot()` de son propre provider, donc avant que `app.booted()` ne se déclenche. Or `User` appelle `withAuthFinder(hash)` avec le service `@adonisjs/core/services/hash`, qui ne se résout qu'après `app.booted()` : si `user.ts` est importé (même indirectement, via une relation Lucid sur un autre modèle) à ce moment-là, `hash` reste `undefined` pour tout le reste du processus. → Dans un job qui a besoin de `User` (ou de tout modèle qui l'importe), faire l'import en dynamique (`await import(...)`) à l'intérieur de `execute()`, jamais en haut du fichier. Repéré en ajoutant le job d'email de confirmation de suivi (étape 8) : le bug apparaissait seulement au login, jamais dans les tests via `node ace repl` qui n'importent jamais les jobs eux-mêmes.

## Conventions

- Commentaires de code : en français, uniquement quand une raison non évidente le justifie (pas de commentaire qui répète ce que dit déjà le nom de la variable/fonction).
- Un seul endroit pour chaque conversion de données (ex. TMDB → attributs de modèle dans `toMovieAttributes()`), jamais dupliqué entre seeder et services.

## Collaboration avec l'utilisateur

- **Ne jamais exécuter `git commit` ou `git push`** : c'est toujours l'utilisateur qui commit et push lui-même.
- **Ne jamais écrire le contenu de `README.md` à sa place** : le sujet du TP exige explicitement que ce fichier soit rédigé par l'étudiant, avec ses mots — l'IA peut aider à le structurer ou relire, pas rédiger le contenu.
- Avant de lancer `npm install`, modifier `config/`, ou changer la version de Node, demander confirmation si ce n'est pas explicitement demandé.

## Commandes utiles

```bash
npm install                                    # installer les dépendances
node ace migration:run                         # jouer les migrations
node ace db:seed                                # importer les films/utilisateurs depuis TMDB
npm run dev                                      # serveur HTTP (hot reload)
node ace queue:work --queue=default,tmdb,mails  # worker de la file
npx tsc --noEmit                                 # vérifier les types
npm run lint                                     # ESLint
npm test                                         # tests (node ace test)
```
