/*
|--------------------------------------------------------------------------
| Scheduler
|--------------------------------------------------------------------------
|
| This file is used to define scheduled jobs. You can schedule jobs to run
| at specific intervals using cron expressions or duration strings.
|
| Example:
|
|   import SendWeeklyReport from '#jobs/send_weekly_report'
|
|   SendWeeklyReport.schedule({ userId: 1 })
|     .cron('0 9 * * MON')
|     .run()
|
*/

import SyncAllMovies from '#jobs/sync_all_movies'
import ImportUpcomingMovies from '#jobs/import_upcoming_movies'
import SendMovieReleaseAlerts from '#jobs/send_movie_release_alerts'

// Chaque nuit à 2h50, heure de Paris : importe les prochaines sorties,
// avant la synchronisation de 3h.
await ImportUpcomingMovies.schedule({}).cron('50 2 * * *').timezone('Europe/Paris')

// Chaque nuit à 3h, heure de Paris : synchronise tout le catalogue depuis TMDB.
await SyncAllMovies.schedule({}).cron('0 3 * * *').timezone('Europe/Paris')

// Chaque matin à 8h, heure de Paris : alerte les utilisateurs dont le film
// suivi est sorti. Après la synchronisation de 3h, pour des dates à jour.
await SendMovieReleaseAlerts.schedule({}).cron('0 8 * * *').timezone('Europe/Paris')