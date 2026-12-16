import { Job } from '@adonisjs/queue'
import type { JobOptions } from '@adonisjs/queue/types'
import logger from '@adonisjs/core/services/logger'
import { importUpcomingMovies } from '#services/upcoming_movies_service'

export default class ImportUpcomingMovies extends Job {
  static options: JobOptions = {
    queue: 'tmdb',
    maxRetries: 3,
  }

  async execute() {
    const { added, updated } = await importUpcomingMovies()
    logger.info(`[import_upcoming_movies] ${added} film(s) ajouté(s), ${updated} mis à jour`)
  }

  async failed(error: Error) {
    logger.error(`[import_upcoming_movies] échec définitif: ${error.message}`)
  }
}
