import { Job } from '@adonisjs/queue'
import type { JobOptions } from '@adonisjs/queue/types'
import logger from '@adonisjs/core/services/logger'
import Movie from '#models/movie'
import SyncMovie from '#jobs/sync_movie'

export default class SyncAllMovies extends Job {
  static options: JobOptions = {
    queue: 'tmdb',
  }

  async execute() {
    const movies = await Movie.query().select('id')

    if (movies.length === 0) {
      return
    }

    // Un job SyncMovie par film : un échec sur l'un d'eux ne bloque pas les autres.
    const { jobIds } = await SyncMovie.dispatchMany(movies.map((movie) => ({ movieId: movie.id })))
      .toQueue('tmdb')
      .run()

    logger.info(`[sync_all_movies] ${jobIds.length} job(s) SyncMovie mis en file`)
  }

  async failed(error: Error) {
    logger.error(`[sync_all_movies] échec définitif: ${error.message}`)
  }
}
