import { Job } from '@adonisjs/queue'
import type { JobOptions } from '@adonisjs/queue/types'
import logger from '@adonisjs/core/services/logger'
import { DateTime } from 'luxon'

export default class SendMovieReleaseAlerts extends Job {
  static options: JobOptions = { queue: 'mails' }

  async execute() {
    // Imports différés : voir la note sur #models/user dans AGENTS.md.
    const { default: MovieFollow } = await import('#models/movie_follow')
    const { default: SendMovieReleaseAlert } = await import('#jobs/send_movie_release_alert')

    const today = DateTime.now().toSQLDate()!

    // "<=" et non "=" : si un passage a été manqué (worker arrêté), les
    // alertes en retard partent au passage suivant au lieu d'être perdues.
    const follows = await MovieFollow.query()
      .whereNull('notifiedAt')
      .whereHas('movie', (query) => query.where('releaseDate', '<=', today))
      .select('id')

    if (follows.length === 0) return

    const { jobIds } = await SendMovieReleaseAlert.dispatchMany(
      follows.map((follow) => ({ followId: follow.id })),
    )
      .toQueue('mails')
      .run()

    logger.info(`[send_movie_release_alerts] ${jobIds.length} alerte(s) mise(s) en file`)
  }

  async failed(error: Error) {
    logger.error(`[send_movie_release_alerts] échec définitif: ${error.message}`)
  }
}
