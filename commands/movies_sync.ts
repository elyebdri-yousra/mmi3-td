import { BaseCommand, args, flags } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'
import { isHTTPError } from 'ky'
import Movie from '#models/movie'
import { syncMovie } from '#services/movie_sync_service'
import SyncMovieJob from '#jobs/sync_movie'
import SyncAllMoviesJob from '#jobs/sync_all_movies'

const OVERVIEW_MAX_LENGTH = 60

function truncate(value: unknown): string {
  const text = String(value)
  return text.length > OVERVIEW_MAX_LENGTH ? `${text.slice(0, OVERVIEW_MAX_LENGTH)}…` : text
}

export default class MoviesSync extends BaseCommand {
  static commandName = 'movies:sync'
  static description = 'Met à jour un film (ou tout le catalogue) depuis TMDB'

  static options: CommandOptions = {
    startApp: true,
  }

  @args.string({ description: 'Identifiant local du film à mettre à jour', required: false })
  declare movieId?: string

  @flags.boolean({ description: "Met le job en file au lieu de l'exécuter tout de suite" })
  declare queue: boolean

  @flags.boolean({ description: 'Met à jour tout le catalogue (via la file)' })
  declare all: boolean

  async run() {
    if (this.all) {
      const { jobId } = await SyncAllMoviesJob.dispatch({})
      this.logger.success(`Mise à jour complète mise en file (job ${jobId})`)
      return
    }

    if (!this.movieId) {
      this.logger.error(
        "Indique l'identifiant local d'un film (node ace movies:sync 42), ou utilise --all."
      )
      this.exitCode = 1
      return
    }

    const movieId = Number(this.movieId)
    if (!Number.isInteger(movieId)) {
      this.logger.error(`"${this.movieId}" n'est pas un identifiant de film valide.`)
      this.exitCode = 1
      return
    }

    if (this.queue) {
      const { jobId } = await SyncMovieJob.dispatch({ movieId })
      this.logger.success(`Job de mise à jour mis en file pour le film ${movieId} (job ${jobId})`)
      return
    }

    const movie = await Movie.find(movieId)
    if (!movie) {
      this.logger.error(`Aucun film avec l'identifiant local ${movieId}.`)
      this.exitCode = 1
      return
    }

    try {
      const changes = await syncMovie(movie)

      if (changes.length === 0) {
        this.logger.info(`Le film "${movie.title}" est déjà à jour.`)
        return
      }

      const table = this.ui.table()
      table.head(['Colonne', 'Ancienne valeur', 'Nouvelle valeur'])
      for (const change of changes) {
        table.row([change.column, truncate(change.oldValue), truncate(change.newValue)])
      }
      table.render()
    } catch (error) {
      if (isHTTPError(error) && error.response.status === 404) {
        this.logger.error(
          `Le film "${movie.title}" (tmdbId ${movie.tmdbId}) n'existe plus sur TMDB.`
        )
        this.exitCode = 1
        return
      }

      throw error
    }
  }
}
