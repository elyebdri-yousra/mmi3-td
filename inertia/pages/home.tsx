import MovieRail from '~/components/movie_rail'
import { type Data } from '@generated/data'
import { type InertiaProps } from '~/types'
import { Link } from '@adonisjs/inertia/react'

type MovieSummary = Data.Movie.Variants['toSummary']

type PageProps = InertiaProps<{
  featured: Data.Movie | null
  popular: MovieSummary[]
  newest: MovieSummary[]
  topRated: MovieSummary[]
  upcoming: MovieSummary[]
}>

/** Formate une date ISO ("2026-12-09") en "Sortie le 9 décembre 2026". */
function formatReleaseDate(releaseDate: string | null): string {
  if (!releaseDate) {
    return 'Date de sortie à confirmer'
  }

  const date = new Date(`${releaseDate}T00:00:00`)
  return `Sortie le ${date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}`
}

export default function Home({ featured, popular, newest, topRated, upcoming }: PageProps) {
  return (
    <>
      {featured && (
        <section className="featured">
          {featured.backdropUrl && (
            <img className="featured-backdrop" src={featured.backdropUrl} alt="" />
          )}

          <div className="featured-content">
            <span className="eyebrow">À l&apos;affiche</span>
            <h1>{featured.title}</h1>
            <p className="featured-meta">
              {featured.releaseYear ?? '—'} · {featured.voteAverage.toFixed(1)}/10
            </p>
            {featured.overview && <p className="featured-overview">{featured.overview}</p>}
            <Link className="button" route="movies.show" routeParams={{ id: featured.id }}>
              Découvrir le film
            </Link>
          </div>
        </section>
      )}

      <MovieRail title="Populaires en ce moment" movies={popular} />
      <MovieRail title="Dernières sorties" movies={newest} />
      <MovieRail title="Les mieux notés" movies={topRated} />
      <MovieRail
        title="Prochainement au cinéma"
        movies={upcoming}
        showAllLink={false}
        renderMeta={(movie) => formatReleaseDate(movie.releaseDate)}
      />
    </>
  )
}
