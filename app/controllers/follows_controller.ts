import Movie from '#models/movie'
import MovieFollow from '#models/movie_follow'
import SendMovieFollowConfirmation from '#jobs/send_movie_follow_confirmation'
import type { HttpContext } from '@adonisjs/core/http'

export default class FollowsController {
  async store({ auth, params, response, session }: HttpContext) {
    const user = auth.getUserOrFail()
    const movie = await Movie.findOrFail(params.id)

    if (!movie.isUpcoming) {
      session.flash('error', "Ce film est déjà sorti, impossible de s'y abonner.")
      return response.redirect().back()
    }

    try {
      await MovieFollow.create({ userId: user.id, movieId: movie.id })
      await SendMovieFollowConfirmation.dispatch({ userId: user.id, movieId: movie.id })
    } catch (error) {
      // Contrainte unique (user_id, movie_id) : déjà suivi, on ignore silencieusement.
      if (!isUniqueConstraintViolation(error)) throw error
    }

    return response.redirect().back()
  }

  async destroy({ auth, params, response }: HttpContext) {
    const user = auth.getUserOrFail()

    await MovieFollow.query().where('userId', user.id).where('movieId', params.id).delete()

    return response.redirect().back()
  }
}

function isUniqueConstraintViolation(error: unknown): boolean {
  return (
    error instanceof Error &&
    'code' in error &&
    typeof error.code === 'string' &&
    error.code.startsWith('SQLITE_CONSTRAINT')
  )
}
