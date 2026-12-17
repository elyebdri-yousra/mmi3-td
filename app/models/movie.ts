import env from '#start/env'
import { MovieSchema } from '#database/schema'
import { DateTime } from 'luxon'

export default class Movie extends MovieSchema {
  get posterUrl(): string | null {
    return this.posterPath ? `${env.get('TMDB_IMAGE_BASE_URL')}/w500${this.posterPath}` : null
  }

  get backdropUrl(): string | null {
    return this.backdropPath ? `${env.get('TMDB_IMAGE_BASE_URL')}/w1280${this.backdropPath}` : null
  }

  get releaseYear(): number | null {
    return this.releaseDate ? this.releaseDate.year : null
  }

  /**
   * Seul endroit où est écrite la règle « le film n'est pas encore sorti » :
   * le contrôleur (pour refuser un suivi) et l'affichage (pour le bouton)
   * s'appuient tous les deux dessus.
   */
  get isUpcoming(): boolean {
    return this.releaseDate ? this.releaseDate >= DateTime.now().startOf('day') : false
  }
}
