import { DateTime } from 'luxon'
import MovieFollow from '#models/movie_follow'

/**
 * Suivis dont le film est sorti (aujourd'hui ou avant, pour rattraper un
 * passage manqué) et qui n'ont pas encore reçu leur alerte.
 */
export async function findPendingReleaseAlerts(): Promise<MovieFollow[]> {
  const today = DateTime.now().toSQLDate()!

  return MovieFollow.query()
    .whereNull('notifiedAt')
    .whereHas('movie', (query) => query.where('releaseDate', '<=', today))
    .preload('user')
    .preload('movie')
}
