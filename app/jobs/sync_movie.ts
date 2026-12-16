import { Job, exponentialBackoff } from '@adonisjs/queue'
import type { JobOptions } from '@adonisjs/queue/types'
import { isHTTPError } from 'ky'
import logger from '@adonisjs/core/services/logger'
import Movie from '#models/movie'
import { syncMovie } from '#services/movie_sync_service'

interface SyncMoviePayload {
  /** Identifiant local (colonne `id`) du film à mettre à jour. */
  movieId: number
}

export default class SyncMovie extends Job<SyncMoviePayload> {
  static options: JobOptions = {
    queue: 'tmdb',
    maxRetries: 5,
    retry: {
      backoff: exponentialBackoff(),
    },
  }

  async execute() {
    const movie = await Movie.find(this.payload.movieId)

    if (!movie) {
      // Le film a été supprimé entre l'enfilage et l'exécution du job : rien à faire.
      return
    }

    try {
      await syncMovie(movie)
    } catch (error) {
      if (isHTTPError(error) && error.response.status === 404) {
        // Le film n'existe plus chez TMDB : inutile de réessayer.
        logger.warn(`[sync_movie] film ${movie.tmdbId} introuvable sur TMDB (404), abandon`)
        return
      }

      // Erreur réseau, 5xx, limite de débit… : on relance l'erreur pour que
      // la file retente ce job précis, avec un délai croissant.
      throw error
    }
  }

  async failed(error: Error) {
    logger.error(
      `[sync_movie] échec définitif pour le film local ${this.payload.movieId}: ${error.message}`
    )
  }
}
