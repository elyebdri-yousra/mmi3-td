/* eslint-disable prettier/prettier */
import type { AdonisEndpoint } from '@tuyau/core/types'
import type { Registry } from './schema.d.ts'
import type { ApiDefinition } from './tree.d.ts'

export type { Route, Path } from './schema.d.ts'

const placeholder: any = {}

const routes = {
  'home': {
    methods: ["GET","HEAD"],
    pattern: '/',
    tokens: [[0,"/"]],
    types: placeholder as Registry['home']['types'],
  },
  'movies.index': {
    methods: ["GET","HEAD"],
    pattern: '/movies',
    tokens: [[0,"movies"]],
    types: placeholder as Registry['movies.index']['types'],
  },
  'movies.show': {
    methods: ["GET","HEAD"],
    pattern: '/movies/:id',
    tokens: [[0,"movies"],[1,"id"]],
    types: placeholder as Registry['movies.show']['types'],
  },
  'movies.reviews.index': {
    methods: ["GET","HEAD"],
    pattern: '/movies/:movie_id/reviews',
    tokens: [[0,"movies"],[1,"movie_id"],[0,"reviews"]],
    types: placeholder as Registry['movies.reviews.index']['types'],
  },
  'movies.reviews.store': {
    methods: ["POST"],
    pattern: '/movies/:movie_id/reviews',
    tokens: [[0,"movies"],[1,"movie_id"],[0,"reviews"]],
    types: placeholder as Registry['movies.reviews.store']['types'],
  },
  'new_account.create': {
    methods: ["GET","HEAD"],
    pattern: '/signup',
    tokens: [[0,"signup"]],
    types: placeholder as Registry['new_account.create']['types'],
  },
  'new_account.store': {
    methods: ["POST"],
    pattern: '/signup',
    tokens: [[0,"signup"]],
    types: placeholder as Registry['new_account.store']['types'],
  },
  'session.create': {
    methods: ["GET","HEAD"],
    pattern: '/login',
    tokens: [[0,"login"]],
    types: placeholder as Registry['session.create']['types'],
  },
  'session.store': {
    methods: ["POST"],
    pattern: '/login',
    tokens: [[0,"login"]],
    types: placeholder as Registry['session.store']['types'],
  },
  'session.destroy': {
    methods: ["POST"],
    pattern: '/logout',
    tokens: [[0,"logout"]],
    types: placeholder as Registry['session.destroy']['types'],
  },
  'movies.follow': {
    methods: ["POST"],
    pattern: '/movies/:id/follow',
    tokens: [[0,"movies"],[1,"id"],[0,"follow"]],
    types: placeholder as Registry['movies.follow']['types'],
  },
  'movies.unfollow': {
    methods: ["DELETE"],
    pattern: '/movies/:id/follow',
    tokens: [[0,"movies"],[1,"id"],[0,"follow"]],
    types: placeholder as Registry['movies.unfollow']['types'],
  },
} as const satisfies Record<string, AdonisEndpoint>

export { routes }

export const registry = {
  routes,
  $tree: {} as ApiDefinition,
}

declare module '@tuyau/core/types' {
  export interface UserRegistry {
    routes: typeof routes
    $tree: ApiDefinition
  }
}
