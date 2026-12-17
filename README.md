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
 
<!-- Rôle de mon AGENTS.md et règles ajoutées en cours de route (avec le problème qui les a provoquées) -->
<!-- Mes skills : ce qu'elles font et pourquoi ; ou pourquoi je n'en ai pas créé -->
 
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
 
## 5. Schéma — parcours d'une alerte de sortie
 
<!-- Du clic sur « M'avertir à la sortie » jusqu'à l'email reçu : process, files, jobs -->
 
---
 
## 6. Ce qui m'a posé problème
 
---
 
## 7. Ce que je n'ai pas compris ou pas terminé
 
---
 
## 8. Les serveurs MCP
 
<!-- Seulement si "Pour aller plus loin" est traité -->
 