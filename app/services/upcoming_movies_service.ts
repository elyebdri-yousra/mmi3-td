import { DateTime } from 'luxon'
import Movie from '#models/movie'
import tmdb, { toMovieAttributes, type TmdbMovie } from '#services/tmdb_service'

const PAGES_TO_FETCH = 5

export interface ImportUpcomingResult {
  added: number
  updated: number
}

/**
 * Importe les prochaines sorties en salle en France depuis TMDB.
 * Ne garde que les films dont la sortie est aujourd'hui ou plus tard,
 * et ne crée jamais de doublon (upsert sur `tmdbId`).
 *
 * Utilisée à la fois par le seeder, le job planifié et la commande `movies:upcoming`.
 */
export async function importUpcomingMovies(): Promise<ImportUpcomingResult> {
  const today = DateTime.now().toISODate()
  const movies = new Map<number, TmdbMovie>()

  for (let page = 1; page <= PAGES_TO_FETCH; page++) {
    for (const movie of await tmdb.upcoming(page)) {
      if (movie.release_date && movie.release_date >= today) {
        movies.set(movie.id, movie)
      }
    }
  }

  const tmdbIds = [...movies.keys()]
  const existing = await Movie.query().whereIn('tmdbId', tmdbIds).select('tmdbId')
  const existingIds = new Set(existing.map((movie) => movie.tmdbId))

  const payload = [...movies.values()].map(toMovieAttributes)
  await Movie.updateOrCreateMany('tmdbId', payload)

  return {
    added: tmdbIds.length - existingIds.size,
    updated: existingIds.size,
  }
}
