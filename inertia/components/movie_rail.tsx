import MovieCard from '~/components/movie_card'
import { type Data } from '@generated/data'
import { Link } from '@adonisjs/inertia/react'
import { type ReactNode } from 'react'

type MovieSummary = Data.Movie.Variants['toSummary']

type MovieRailProps = {
  title: string
  movies: MovieSummary[]
  /** Le rail "Prochainement" n'a pas de catalogue trié par date : pas de lien. */
  showAllLink?: boolean
  /** Permet de remplacer la ligne "année · note" par un autre contenu (ex. date de sortie). */
  renderMeta?: (movie: MovieSummary) => ReactNode
}

export default function MovieRail({
  title,
  movies,
  showAllLink = true,
  renderMeta,
}: MovieRailProps) {
  if (movies.length === 0) {
    return null
  }

  return (
    <section className="rail">
      <div className="rail-header">
        <h2>{title}</h2>
        {showAllLink && <Link route="movies.index">Tout voir ›</Link>}
      </div>

      <ul className="movie-grid">
        {movies.map((movie) => (
          <li key={movie.id}>
            <MovieCard movie={movie} meta={renderMeta?.(movie)} />
          </li>
        ))}
      </ul>
    </section>
  )
}
