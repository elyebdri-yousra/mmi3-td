# Conversation avec l'IA : étapes 8 à 10 (suivi + alertes de sortie)

Session Claude continue, du design de l'étape 8 (« Suivre un film à venir ») à la relecture finale du README pour l'étape 10 (`notify:movie-releases`). Ce fichier ne reprend pas tous les échanges : il garde les moments où mes explications ont été confrontées au code réel et ce que j'en ai retenu.

## 1. Comment on a travaillé

Au départ, l'IA proposait et je codais. À l'étape 3, par manque de temps, j'ai changé ce fonctionnement :

> « tu me fais des proposition mais c toi qui code »

À partir de là, l'IA a écrit le code. Elle me présentait d'abord les choix de design (structure des jobs, noms de fichiers, etc.) et je gardais la décision finale. J'ai aussi rédigé mes propres réponses aux questions « à savoir expliquer », puis je les ai fait vérifier par rapport au code.

## 2. La protection contre les doublons

**Mon idée de départ :** utiliser `.dedup({ id: 'release-alert:<id du suivi>' })` pour ne pas envoyer deux fois la même alerte.

**Ce que la vérification a montré :** cette méthode n'existe pas dans `@boringnode/queue`. L'IA l'a confirmé en lisant la classe `JobDispatcher` dans `node_modules`. J'ai refait l'erreur à l'étape 1 et dans le schéma de l'étape 10 avant de la corriger.

**Ce que j'ai compris :** la protection ne vient pas de la file mais du job. `SendMovieReleaseAlert` relit `notified_at` juste avant d'envoyer l'email et s'arrête s'il est déjà rempli. Lancer la commande deux fois ne renvoie donc pas l'alerte.

## 3. L'envoi de l'email de confirmation

**Mon idée de départ :** la confirmation de suivi partait avec `mail.sendLater()`, la file interne de `@adonisjs/mail`.

**Ce que la vérification a montré :** elle passe par un job dédié (`app/jobs/send_movie_follow_confirmation.ts`) qui appelle `mail.send()` dans son `execute()`.

**Ce que j'ai compris :** les deux solutions envoient l'email en arrière-plan, mais `sendLater()` contournerait la contrainte du TP : tout l'arrière-plan doit passer par `@adonisjs/queue`.

## 4. La règle « film pas encore sorti »

**Mon idée de départ :** la règle était partagée entre `Movie.isUpcoming` et une méthode `Movie.upcomingQuery()`.

**Ce que la vérification a montré :** seul `isUpcoming` existe. Il sert au contrôleur de suivi et au bouton de la fiche film. Le rail « Prochainement » a sa propre requête.

**Ce que j'ai compris :** un getter s'applique à un film déjà chargé, il ne peut pas servir de filtre dans une requête Lucid. J'ai donc précisé dans le README que la règle existe à deux endroits.

## 5. Le bug du login

Ma première version de « Ce qui m'a posé problème » décrivait un bug de sérialisation JSON dans l'envoi des mails. Elle ne correspondait pas au code du projet, je l'ai donc remplacée par le vrai bug de l'étape 8.

Importer `#models/user` en haut d'un fichier de job empêchait le service `hash` de se charger correctement dans tout le processus, ce qui cassait le login. La solution est d'importer le modèle dynamiquement dans `execute()`. La règle est documentée dans `AGENTS.md`.

## 6. Ce que j'en retiens

Plusieurs de mes explications étaient plausibles mais ne correspondaient pas exactement au projet. Les confronter au code m'a obligée à revoir le rôle de chaque fichier au lieu de me fier à mon souvenir de la conversation.

Je retiens surtout qu'une explication doit se vérifier dans le code, qu'elle vienne de moi ou de l'IA.