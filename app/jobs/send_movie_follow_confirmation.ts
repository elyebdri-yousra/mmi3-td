import { Job, exponentialBackoff } from '@adonisjs/queue'
import type { JobOptions } from '@adonisjs/queue/types'
import logger from '@adonisjs/core/services/logger'

interface SendMovieFollowConfirmationPayload {
  userId: number
  movieId: number
}

export default class SendMovieFollowConfirmation extends Job<SendMovieFollowConfirmationPayload> {
  static options: JobOptions = {
    queue: 'mails',
    maxRetries: 5,
    retry: { backoff: exponentialBackoff() },
  }

  async execute() {
    // Imports différés : @adonisjs/queue charge ce fichier dès le démarrage
    // du serveur pour enregistrer le job, avant la fin du boot de l'app.
    // Importer #models/user au niveau du module à ce moment-là casse la
    // résolution du service hash (il dépend de app.booted()).
    const { default: mail } = await import('@adonisjs/mail/services/main')
    const { default: User } = await import('#models/user')
    const { default: Movie } = await import('#models/movie')
    const { default: MovieFollowConfirmationNotification } = await import(
      '#mails/movie_follow_confirmation_notification'
    )

    const user = await User.find(this.payload.userId)
    const movie = await Movie.find(this.payload.movieId)
    if (!user || !movie) return // supprimé entre l'enfilage et l'exécution

    await mail.send(new MovieFollowConfirmationNotification(user, movie))
  }

  async failed(error: Error) {
    logger.error(
      `[send_movie_follow_confirmation] échec définitif pour l'utilisateur ${this.payload.userId} / le film ${this.payload.movieId}: ${error.message}`,
    )
  }
}
