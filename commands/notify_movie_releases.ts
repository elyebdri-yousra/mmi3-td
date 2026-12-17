import { BaseCommand, flags } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'
import { findPendingReleaseAlerts } from '#services/movie_release_alerts_service'
import SendMovieReleaseAlerts from '#jobs/send_movie_release_alerts'

export default class NotifyMovieReleases extends BaseCommand {
  static commandName = 'notify:movie-releases'
  static description = "Envoie les alertes de sortie du jour, sans attendre la planification de 8h"
  static options: CommandOptions = { startApp: true }

  @flags.boolean({ description: "Liste les alertes à envoyer sans rien envoyer" })
  declare dryRun: boolean

  async run() {
    const pending = await findPendingReleaseAlerts()

    if (pending.length === 0) {
      this.logger.info('Aucune alerte à envoyer.')
      return
    }

    if (this.dryRun) {
      const table = this.ui.table()
      table.head(['Film', 'Email'])
      for (const follow of pending) {
        table.row([follow.movie.title, follow.user.email])
      }
      table.render()
      return
    }

    // Même job que la planification de 8h : mêmes tentatives, même
    // protection contre les doublons (voir SendMovieReleaseAlert.execute()).
    const { jobId } = await SendMovieReleaseAlerts.dispatch({})
    this.logger.success(`${pending.length} alerte(s) à envoyer, mise(s) en file (job ${jobId})`)
  }
}
