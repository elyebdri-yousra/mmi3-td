# Ciné-club — TP synchronisation TMDB & alertes
 
<!--
  Squelette du README attendu par le sujet (section "Rendu").
  Chaque section est à remplir au fil des séances, par moi, avec mes mots.
  Les commentaires HTML sont juste des aide-mémoire : à supprimer une fois la section remplie.
-->
 
## 1. Lancer le projet
 
Il faut **trois process** en parallèle, dans trois terminaux :
 
```bash
# 1. Le serveur HTTP (hot reload)
npm run dev
 
# 2. Le worker de la file (traite les files `default`, `tmdb` et `mails`)
# `default` est indispensable : les jobs planifiés (.schedule()) y atterrissent
# toujours, quelle que soit la queue déclarée sur le job (limitation de @adonisjs/queue).
node ace queue:work --queue=default,tmdb,mails
```
 
Avant la première fois, copier `.env.example` vers `.env`, renseigner `TMDB_API_KEY` / `TMDB_READ_ACCESS_TOKEN`, puis :
 
```bash
npm install
node ace migration:run
node ace db:seed
```
 
---
 
## 2. Ma démarche, étape par étape
 
<!-- Pour chaque étape : ce que j'ai compris du besoin / comment je l'ai résolu (fichiers créés ou modifiés, rôle de chacun) / ce que l'IA a proposé, gardé, refusé ou corrigé, et pourquoi / comment j'ai vérifié que ça marche -->
 
### Étape 0 — Fork et installation
 
Fork de `batosai/mmi3-td` vers mon compte GitHub (`elyebdri-yousra/mmi3-td`, public), `.env` rempli avec mes clés TMDB, migrations + seeder lancés.
 
### Étape 1 — Installer la file
 
installation d'`@adonisjs/queue` avec le driver `database` (les jobs et les planifications sont stockés dans SQLite, tables `queue_jobs` / `queue_schedules`). Ces deux tables sont exclues de la génération automatique de `database/schema.ts` (option `schemaGeneration.excludeTables` de Lucid) : ce ne sont pas des modèles métier.
 
### Étape 2 — Mettre à jour un film depuis TMDB
 
**Ce que j'ai compris**
 
Je veux mettre à jour un seul film sans relancer tout le seeder. J'écris en base seulement si ça a changé et je renvoie l'ancienne et la nouvelle valeur pour voir ce qui a bougé. La conversion TMDB → Movie est à un seul endroit, comme ça je corrige une seule fois.
 
**Comment j'ai fait**
 
- `tmdb_service.ts` : ajout de `details()` (récupère un film) et `toMovieAttributes()` (la conversion).
- `movie_seeder.ts` : utilise maintenant `toMovieAttributes()`.
- `movie_sync_service.ts` (nouveau) : `syncMovie()` compare avec `$dirty`/`$original`, sauvegarde si besoin et renvoie les colonnes modifiées.
 
**L'IA**
 
J'ai écrit `details()` en plusieurs essais, l'IA m'a corrigé le paramètre, l'URL et la forme de la réponse. Par manque de temps, elle a écrit le reste.
 
**Comment j'ai vérifié**
 
- `npx tsc --noEmit` : aucune erreur.
- `node ace repl` : j'ai mis un faux titre et une note à 0 en base, `syncMovie` a tout détecté et corrigé.
- `npm run dev` : l'accueil et la fiche du film marchent toujours.
 
### Étape 3 — Les jobs de synchronisation
 
l'ia m'a proposé la structure (2 jobs, file tmdb, backoff, gestion des 3 cas d'erreur), que j'ai validé, l'ia a écrit le code et on l'a testé ensemble. 
 
### Étape 4 — Planifier la synchronisation
 
`start/scheduler.ts` planifie `SyncAllMovies` tous les jours à 3h (`Europe/Paris`), avec un identifiant stable (`SyncAllMovies`, le nom de la classe) : redémarrer le serveur ne duplique pas la planification, `node ace queue:scheduler:list` le confirme.
 
### Étape 5 — La commande `movies:sync`
 
commande `movies:sync` (`<id>`, `--queue`, `--all`), avec gestion explicite des erreurs (identifiant inconnu, film absent de TMDB, aucun argument) et un code de sortie non nul dans ces cas.
 
### Étape 6 — Importer les prochaines sorties
 
`app/services/upcoming_movies_service.ts` lit l'endpoint TMDB *upcoming* (région France), jusqu'à 5 pages, ne garde que les films sortant aujourd'hui ou plus tard, et upsert par `tmdbId` (pas de doublon si on relance l'import). Planifié à 2h, donc avant la synchronisation de 3h. Le seeder appelle ce même service.
 
### Étape 7 — La section « Prochainement au cinéma »
 
rail « Prochainement au cinéma » sur l'accueil (6 films, triés par date de sortie, date en toutes lettres via `releaseDateLabel`, pas de lien « Tout voir »). La bannière « À l'affiche » exclut désormais les films pas encore sortis.
 
### Étape 8 — Suivre un film à venir
 
Table `movie_follows` (contrainte unique `user_id`+`movie_id`, cascades de suppression, colonne `notified_at`). La règle « film pas encore sorti » est centralisée sur `Movie.isUpcoming` (un getter) : le contrôleur de suivi et le bouton de la fiche film s'y réfèrent tous les deux. Seul le rail de la page d'accueil a sa propre requête dans `home_controller.ts`, parce qu'un getter ne peut pas servir de filtre SQL. `FollowsController.store` refuse si le film n'est plus à venir, même en contournant le bouton : message d'erreur flash et redirection vers la page précédente. La confirmation est envoyée par un job dédié (`SendMovieFollowConfirmation`, file `mails`) qui appelle `mail.send()`. Je n'utilise pas `mail.sendLater()`, parce qu'il passe par la file interne d'`@adonisjs/mail` et pas par `@adonisjs/queue`.
 
### Étape 9 — Envoyer les alertes le jour de la sortie
 
Chaque jour à 8h, après la synchro des films de 3h, le planificateur lance `SendMovieReleaseAlerts`, qui sélectionne les suivis dont `release_date <= aujourd'hui` et `notified_at IS NULL`, puis met en file un job `SendMovieReleaseAlert` par email. Grâce au `<=`, si le worker est arrêté le jour J, le suivi est rattrapé au passage suivant. Chaque job relit `notified_at` juste avant l'envoi pour éviter un doublon et ne l'écrit qu'une fois l'email envoyé, donc un échec ne marque jamais un suivi comme notifié à tort. Tout est déclenché par le planificateur et exécuté par le worker, hors de toute requête HTTP, donc aucun utilisateur n'attend l'envoi des emails.
 
### Étape 10 — La commande `notify:movie-releases`

Sans option, la commande dispatche exactement le même job (`SendMovieReleaseAlerts`) que la planification : mêmes tentatives, même protection contre les doublons (`SendMovieReleaseAlert` relit `notified_at` juste avant d'envoyer). `--dry-run` réutilise la même requête (`findPendingReleaseAlerts()`, dans `movie_release_alerts_service.ts`) pour lister (film → email) sans rien mettre en file.
 
Vérification faite : deux utilisateurs suivant le même film, date de sortie passée à aujourd'hui en base, commande lancée deux fois de suite avec le worker démarré → aucune erreur dans les logs du worker et `notified_at` rempli pour les deux suivis. Je n'ai pas pu compter les emails dans MailDev, son API web renvoyait « Not found ».
 
---
 
## 3. Mon agent IA

### Rôle de mon `AGENTS.md`

Mon `AGENTS.md` contient les règles du projet : conventions d'import, structure jobs/services, contraintes de file, etc. L'agent le relit à chaque session, ce qui m'évite de tout lui réexpliquer et garde un code cohérent d'une étape à l'autre.

J'y ai aussi ajouté une section « pièges déjà rencontrés ». Elle documente les vrais bugs du projet avec leur cause pour que l'agent ne les reproduise pas.

### Règles ajoutées en cours de route

| Problème rencontré | Règle ajoutée |
| --- | --- |
| La migration générée par `@adonisjs/queue` utilise `connectionName: 'primary'` alors que la connexion du projet s'appelle `sqlite`. | Vérifier le nom de la connexion avant de lancer la migration. |
| Cette même migration utilise `this.db.connection().getWriteClient()`, incompatible avec la version de Lucid du projet. | Utiliser `this.db.getWriteClient()`. |
| `.schedule()` ignore le `static options.queue` du job et l'envoie toujours sur `default`. | Le worker doit toujours écouter `default` en plus des files dédiées. |
| Une commande `ace` qui utilise un modèle Lucid plante si l'application n'est pas démarrée. | Ajouter `static options = { startApp: true }` à la commande. |
| Importer `#models/user` en haut d'un fichier de job casse le login pour tout le processus (`hash` reste `undefined`). | Importer le modèle dynamiquement dans `execute()`. |

Le dernier bug est celui qui m'a le plus marquée. Je l'ai découvert à l'étape 8 en ajoutant le job de confirmation de suivi : le login ne marchait plus alors que je n'avais pas touché à l'authentification.

### Mes skills

Je n'ai pas créé de skill. Le projet est assez petit pour que `AGENTS.md` suffise et je n'avais pas de tâche assez répétitive pour en justifier une. Mes règles s'appliquent à tout le projet, donc il était plus logique de les garder dans un fichier relu à chaque session.

Sur un projet plus gros, j'en créerais sûrement une pour la création d'un job (fichier, file dédiée, import dynamique des modèles, test) car c'est l'étape où j'ai rencontré le plus de pièges.

### Mes conversations avec l'IA

Les échanges où j'ai refusé ou corrigé une proposition sont détaillés dans [docs/ia/etapes-8-a-10-corrections.md](docs/ia/etapes-8-a-10-corrections.md) (étapes 8 à 10).

---
 
## 4. Mes réponses aux questions « À savoir expliquer »
 
### Étape 1
**Quels process tournent quand l'application fonctionne ? Qui enregistre une planification, qui l'exécute ?**
 
> Trois process indépendants tournent quand l'application fonctionne, le serveur HTTP (répond aux requêtes, et au démarrage réenregistre les planifications via `start/scheduler.ts`, un upsert par le nom du job donc jamais de doublon), le worker (`node ace queue:work`, qui interroge en boucle les tables `queue_jobs`/`queue_schedules` et exécute les jobs dus), et MailDev (capture les emails SMTP en local). Le serveur HTTP enregistre « quoi et quand » ; seul le worker exécute.
 
**Pourquoi utiliser une file plutôt qu'une boucle dans une commande lancée par un `cron` système ?**
 
> la file gère les tentatives, le délai croissant et la priorité sans code à écrire soi-même, et un job par film isole les pannes (un film en échec ne bloque pas les autres)  un for dans une commande cron devrait réinventer tout ça à la main
 
### Étape 3
**Pourquoi un job par film plutôt qu'un seul qui boucle**
 
> est déja repondu à l'étape 1, c'est le même principe un film qui échoue (ici le 404) n'a pas empêché les 98 autres de se synchroniser.
 
### Étape 9
 
**Pourquoi la contrainte « ne jamais ralentir la requête HTTP » est-elle respectée par construction pour l'alerte du jour J ?**
 
> Parce qu'aucune requête HTTP n'intervient dans l'alerte du jour J. C'est le planificateur qui déclenche `SendMovieReleaseAlerts` chaque jour à 8h, et non l'action d'un utilisateur. Ce job sélectionne les suivis à notifier puis met en file un job `SendMovieReleaseAlert` par email, exécuté par le worker, dans un processus séparé du serveur web. Même si le SMTP est lent, en panne ou s'il y a des centaines d'emails à envoyer, aucun utilisateur n'attend : il n'y a tout simplement pas de requête à ralentir.
 
---
 
## 5. Schéma : parcours d'une alerte de sortie

```
[Navigateur]
   l'utilisateur clique sur « M'avertir à la sortie »
        │  POST /movies/:id/follow
        ▼
[FollowsController.store]  (processus : serveur HTTP)
   vérifie movie.isUpcoming (refuse sinon)
   crée la ligne movie_follows
   dispatch SendMovieFollowConfirmation ──► file "mails"
        │
        ▼
   réponse HTTP renvoyée tout de suite (le mail n'est pas attendu)

   ┄┄┄┄┄┄┄┄┄┄ plus tard, processus : worker ┄┄┄┄┄┄┄┄┄┄

[node ace queue:work --queue=default,tmdb,mails]
   prend SendMovieFollowConfirmation dans "mails"
   mail.send() ──► email de confirmation (MailDev)

   ┄┄┄┄┄┄┄┄┄┄ à partir du jour de la sortie ┄┄┄┄┄┄┄┄┄┄

[start/scheduler.ts : tous les jours à 8h, Europe/Paris]
        │  .schedule() ──► file "default"
        │  (ou lancement manuel : node ace notify:movie-releases)
        ▼
[SendMovieReleaseAlerts]  (processus : worker)
   cherche les suivis dont le film est sorti aujourd'hui ou avant
   (release_date <= aujourd'hui) et dont notified_at est vide
   un seul dispatchMany() : un SendMovieReleaseAlert par suivi
        │  file "mails"
        ▼
[SendMovieReleaseAlert]  (processus : worker)
   relit notified_at en base
        ├── déjà rempli ──► s'arrête, aucun email envoyé
        └── vide ──► mail.send() : email de sortie (MailDev)
                     puis notified_at = maintenant
```

La protection anti-doublon vient de `notified_at` et non de la file : même si la commande est lancée deux fois, le job relit la valeur en base avant d'envoyer et s'arrête si l'alerte est déjà partie.

---

## 6. Ce qui m'a posé problème

À l'étape 8, après avoir ajouté le job de confirmation de suivi, le login ne fonctionnait plus alors que le job n'a aucun rapport direct avec l'authentification.

La cause : j'importais `#models/user` en haut du fichier de job. Cet import chargeait le modèle trop tôt et `hash` restait `undefined` pour tout le processus. La vérification du mot de passe ne pouvait donc plus marcher.

La correction : importer le modèle dynamiquement dans `execute()`, pour qu'il ne soit chargé qu'à l'exécution du job.

```ts
async execute() {
  const { default: User } = await import('#models/user')
  // ...
}
```

Ce bug était difficile à trouver car l'erreur apparaissait au login, loin du fichier qui la provoquait. J'ai ajouté la règle dans `AGENTS.md` pour ne pas la reproduire dans les autres jobs.

---

## 7. Ce que je n'ai pas compris ou pas terminé

* Les deux erreurs de `npm run typecheck` dans `app/controllers/reviews_controller.ts` et `providers/api_provider.ts` existaient avant le TP (signalées dans l'énoncé). Je ne les ai pas corrigées et je n'ai pas creusé le typage du paginateur Lucid pour `api_provider.ts`.
* Je n'ai pas mis en place de tableau de bord (Adonis Queue Dashboard) pour visualiser la file. Je me suis contentée d'inspecter `queue_jobs` et `queue_schedules` directement en SQLite et de lire les logs du worker pendant les tests.
* Je n'ai pas écrit de test automatisé (Japa) pour la synchronisation ou les alertes. J'ai vérifié manuellement : modification de dates en base, double lancement des commandes, MailDev.

---
 
## 8. Les serveurs MCP
 
<!-- Seulement si "Pour aller plus loin" est traité -->
 