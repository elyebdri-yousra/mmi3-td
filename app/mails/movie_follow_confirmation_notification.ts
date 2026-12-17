import { BaseMail } from '@adonisjs/mail'
import User from '#models/user'
import Movie from '#models/movie'

export default class MovieFollowConfirmationNotification extends BaseMail {
  constructor(
    private user: User,
    private movie: Movie,
  ) {
    super()
  }

  prepare() {
    const releaseDate = this.movie.releaseDate?.setLocale('fr').toFormat('d MMMM yyyy')

    this.message.subject(`On te prévient pour « ${this.movie.title} »`)
    this.message.to(this.user.email).html(`
      <p>Salut ${this.user.firstName ?? this.user.email},</p>
      <p>
        Tu suis désormais <strong>${this.movie.title}</strong> sur le Ciné-club.
        On t'enverra un email le jour de sa sortie${releaseDate ? ` (prévue le ${releaseDate})` : ''}.
      </p>
    `)
  }
}
