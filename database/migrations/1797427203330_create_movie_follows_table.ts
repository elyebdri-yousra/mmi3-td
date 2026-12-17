import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'movie_follows'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')

      table.integer('user_id').unsigned().notNullable().references('id').inTable('users').onDelete('CASCADE')
      table.integer('movie_id').unsigned().notNullable().references('id').inTable('movies').onDelete('CASCADE')
      table.unique(['user_id', 'movie_id'])

      // Renseigné par le job de notification de l'étape 9 : tant que c'est
      // null, l'alerte de sortie n'a pas encore été envoyée pour ce suivi.
      table.timestamp('notified_at').nullable()

      table.timestamp('created_at')
      table.timestamp('updated_at')
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}