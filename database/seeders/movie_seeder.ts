import Movie from '#models/movie'
import tmdb, { toMovieAttributes, type TmdbMovie } from '#services/tmdb_service'
import { importUpcomingMovies } from '#services/upcoming_movies_service'
import { BaseSeeder } from '@adonisjs/lucid/seeders'

const PAGES_TO_FETCH = 5

export default class extends BaseSeeder {
  async run() {
    /**
     * Le classement TMDB évolue entre deux appels : un même film peut donc
     * apparaître sur deux pages. On l'indexe par son identifiant TMDB, qui
     * est aussi la clé unique en base.
     */
    const movies = new Map<number, TmdbMovie>()

    for (let page = 1; page <= PAGES_TO_FETCH; page++) {
      for (const movie of await tmdb.popular(page)) {
        movies.set(movie.id, movie)
      }
    }

    const payload = [...movies.values()].map(toMovieAttributes)

    await Movie.updateOrCreateMany('tmdbId', payload)

    // Le seeder n'importe que les films populaires : presque aucun film à
    // venir n'est encore en base. On ajoute donc aussi les prochaines sorties.
    await importUpcomingMovies()
  }
}
