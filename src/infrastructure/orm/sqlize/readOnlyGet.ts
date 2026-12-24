import { AsyncLocalStorage } from 'async_hooks'
import { NextFunction, Request, Response } from 'express'
import { Sequelize } from 'sequelize-typescript'
import { logger } from '@/infrastructure/helpers/logger'
import { READ_ONLY_GET_ROUTES } from './readOnlyGetRoutes'

/*
 * GET routes that only read run their database work without a transaction.
 *
 * Why: every round trip to the database costs time, and START TRANSACTION and COMMIT are two of them. A GET that
 * only reads gains nothing from a transaction, and without one its independent reads can also run side by side.
 *
 * Which routes: only those listed in readOnlyGetRoutes.ts. Each was called against the real database and none of
 * them wrote a row. A route that is not listed (every POST, PUT, DELETE, every new route) keeps its transaction.
 *
 * Safety net: if a listed route does write without a transaction, the guard below logs a warning and the route goes
 * back to using a transaction until the server restarts. Setting HRMS_READ_ONLY_GET=off turns the whole feature off.
 */
const requestStorage = new AsyncLocalStorage<{ req: Request }>()
const readOnlyScope = new AsyncLocalStorage<{ route: string }>()
const demoted = new Set<string>()

/** "/api/v1/hrms/loans/policies/:id": the mounted path plus the route path, without a trailing slash */
export const routeKeyOf = (req: Pick<Request, 'baseUrl' | 'route'>): string | undefined => {
  const path = req.route?.path
  if (typeof path !== 'string') return undefined
  const key = `${req.baseUrl ?? ''}${path}`
  return key.length > 1 ? key.replace(/\/+$/, '') : key
}

/** Keeps the current request visible to wrapInTransaction (the route is only known once Express has matched it) */
export const readOnlyRequestContext = (req: Request, res: Response, next: NextFunction) => {
  res.on('finish', () => {
    const key = routeKeyOf(req)
    if (key) logger.debug(`route ${req.method} ${key} ${res.statusCode}`)
  })
  requestStorage.run({ req }, next)
}

/** the route key when the current request is a listed read-only GET, otherwise undefined */
export const currentReadOnlyRoute = (): string | undefined => {
  if (process.env.HRMS_READ_ONLY_GET === 'off') return undefined
  const req = requestStorage.getStore()?.req
  if (!req || req.method !== 'GET') return undefined
  const key = routeKeyOf(req)
  return key && READ_ONLY_GET_ROUTES.has(key) && !demoted.has(key) ? key : undefined
}

/** runs the work with the read-only scope open, so the write guard can see it */
export const runReadOnly = <X>(route: string, work: () => Promise<X>): Promise<X> => readOnlyScope.run({ route }, work)

export const isDemoted = (route: string) => demoted.has(route)

const WRITE_HOOKS = ['beforeCreate', 'beforeUpdate', 'beforeDestroy', 'beforeBulkCreate', 'beforeBulkUpdate', 'beforeBulkDestroy', 'beforeUpsert'] as const

/** a listed GET that writes without a transaction is a mistake in the list: say so, and stop using the shortcut for it */
export const registerReadOnlyWriteGuard = (sequelize: Sequelize) => {
  for (const hook of WRITE_HOOKS) {
    sequelize.addHook(hook, (...args: unknown[]) => {
      const scope = readOnlyScope.getStore()
      if (!scope) return
      const options = args[args.length - 1] as { transaction?: unknown } | undefined
      if (options?.transaction) return
      demoted.add(scope.route)
      logger.warn(`GET ${scope.route} wrote to the database without a transaction (${hook}); it uses a transaction again from now on. Remove it from readOnlyGetRoutes.ts.`)
    })
  }
}
