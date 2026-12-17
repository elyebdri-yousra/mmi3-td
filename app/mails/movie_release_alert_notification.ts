import { BaseMail } from '@adonisjs/mail'
import User from '#models/user'
import Movie from '#models/movie'

export default class MovieReleaseAlertNotification extends BaseMail {
  constructor(
    private user: User,
    private movie: Movie,
  ) {
    super()
  }

  prepare() {
    this.message.subject(`« ${this.movie.title} » sort aujourd'hui !`)
    this.message.to(this.user.email).html(`
      <p>Salut ${this.user.firstName ?? this.user.email},</p>
      <p>
        <strong>${this.movie.title}</strong>, que tu suis sur le Ciné-club, sort aujourd'hui en salle !
      </p>
    `)
  }
}
