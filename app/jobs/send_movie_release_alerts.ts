import { Job } from '@adonisjs/queue'
import type { JobOptions } from '@adonisjs/queue/types'
import logger from '@adonisjs/core/services/logger'

export default class SendMovieReleaseAlerts extends Job {
  static options: JobOptions = { queue: 'mails' }

  async execute() {
    // Imports différés : voir la note sur #models/user dans AGENTS.md.
    const { findPendingReleaseAlerts } = await import('#services/movie_release_alerts_service')
    const { default: SendMovieReleaseAlert } = await import('#jobs/send_movie_release_alert')

    const follows = await findPendingReleaseAlerts()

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
