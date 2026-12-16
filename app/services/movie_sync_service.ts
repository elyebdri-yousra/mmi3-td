import Movie from '#models/movie'
import tmdb, { toMovieAttributes } from '#services/tmdb_service'

export interface MovieChange {
  column: string
  oldValue: unknown
  newValue: unknown
}

/**
 * Met à jour un film local à partir de son détail TMDB.
 * N'écrit en base que si au moins une colonne a changé, et renvoie
 * la liste des colonnes modifiées avec leur ancienne et nouvelle valeur.
 */
export async function syncMovie(movie: Movie): Promise<MovieChange[]> {
  const details = await tmdb.details(movie.tmdbId)

  movie.merge(toMovieAttributes(details))

  const changes: MovieChange[] = Object.keys(movie.$dirty).map((column) => ({
    column,
    oldValue: movie.$original[column],
    newValue: movie.$dirty[column],
  }))

  if (changes.length > 0) {
    await movie.save()
  }

  return changes
}
