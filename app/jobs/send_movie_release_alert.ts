import { Job, exponentialBackoff } from '@adonisjs/queue'
import type { JobOptions } from '@adonisjs/queue/types'
import logger from '@adonisjs/core/services/logger'
import { DateTime } from 'luxon'

interface SendMovieReleaseAlertPayload {
  followId: number
}

export default class SendMovieReleaseAlert extends Job<SendMovieReleaseAlertPayload> {
  static options: JobOptions = {
    queue: 'mails',
    maxRetries: 5,
    retry: { backoff: exponentialBackoff() },
  }

  async execute() {
    // Imports différés : voir la note sur #models/user dans AGENTS.md.
    const { default: mail } = await import('@adonisjs/mail/services/main')
    const { default: MovieFollow } = await import('#models/movie_follow')
    const { default: MovieReleaseAlertNotification } = await import(
      '#mails/movie_release_alert_notification'
    )

    const follow = await MovieFollow.query()
      .where('id', this.payload.followId)
      .preload('user')
      .preload('movie')
      .first()

    // Supprimé entre l'enfilage et l'exécution, ou déjà notifié par un
    // passage précédent qui se chevauche avec celui-ci.
    if (!follow || follow.notifiedAt) return

    await mail.send(new MovieReleaseAlertNotification(follow.user, follow.movie))

    follow.notifiedAt = DateTime.now()
    await follow.save()
  }

  async failed(error: Error) {
    logger.error(
      `[send_movie_release_alert] échec définitif pour le suivi ${this.payload.followId}: ${error.message}`,
    )
  }
}
