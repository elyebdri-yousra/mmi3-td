import { BaseCommand, flags } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'
import { importUpcomingMovies } from '#services/upcoming_movies_service'
import ImportUpcomingMoviesJob from '#jobs/import_upcoming_movies'

export default class MoviesUpcoming extends BaseCommand {
  static commandName = 'movies:upcoming'
  static description = 'Importe les prochaines sorties en salle en France depuis TMDB'

  static options: CommandOptions = {
    startApp: true,
  }

  @flags.boolean({ description: "Met le job en file au lieu de l'exécuter tout de suite" })
  declare queue: boolean

  async run() {
    if (this.queue) {
      const { jobId } = await ImportUpcomingMoviesJob.dispatch({})
      this.logger.success(`Import des prochaines sorties mis en file (job ${jobId})`)
      return
    }

    const { added, updated } = await importUpcomingMovies()
    this.logger.success(`${added} film(s) ajouté(s), ${updated} mis à jour`)
  }
}
