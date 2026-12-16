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

// Chaque nuit à 3h, heure de Paris : synchronise tout le catalogue depuis TMDB.
await SyncAllMovies.schedule({}).cron('0 3 * * *').timezone('Europe/Paris')