import { env } from '@/infrastructure/env/env'
import { logger } from '@/infrastructure/helpers/logger'
import { currentReadOnlyRoute, registerReadOnlyWriteGuard, runReadOnly } from './readOnlyGet'
import { formatError } from '@/infrastructure/helpers/response'
import { AsyncLocalStorage } from 'async_hooks'
import { Sequelize } from 'sequelize-typescript'
import { Transaction } from 'sequelize'
import { registerOrgScopeHooks } from './orgScope'

/**
 * Sequelize connection. Originally, it may be undefined, but it is cast on the assumption that createSequelizeConnection is executed at the beginning of the program
 */
export let sequelize: Sequelize = undefined as unknown as Sequelize

/**
 * Create a sequelize connection. Must be executed only once at server startup.
 * @returns
 */
export const createSequelizeConnection = () => {
  if (sequelize) return

  const dialectOptions = {
    charset: 'utf8mb4',
    ssl: { rejectUnauthorized: false },
    decimalNumbers: true,
  } as Record<string, unknown>

  // As per https://github.com/sequelize/sequelize/issues/11992
  // This can will sequelize to re-connect on any of these errors.
  const retry = {
    max: 5,
    report: (msg: string | object) => {
      logger.silly('Unable to connect to database; retrying.')
      if (msg.toString().includes('Trying unknown #1')) {
        logger.silly(msg)
      } else {
        logger.debug(msg)
      }
    },
    match: [
      /ConnectionError/,
      /SequelizeConnectionError/,
      /SequelizeConnectionRefusedError/,
      /SequelizeHostNotFoundError/,
      /SequelizeHostNotReachableError/,
      /SequelizeInvalidConnectionError/,
      /SequelizeConnectionTimedOutError/,
      /SequelizeConnectionAcquireTimeoutError/,
      /Connection terminated unexpectedly/,
    ],
  }

  sequelize = new Sequelize(env.DB_NAME, env.DB_USER, env.DB_PWD, {
    host: env.DB_HOST,
    port: Number(env.DB_PORT),
    dialect: 'mysql',
    // keep a few connections open: opening a new one to RDS costs about a second from outside its region
    pool: {
      max: 50,
      min: 4,
      idle: 10 * 60 * 1000,
    },
    ssl: true,
    retry,
    logging: (msg) => logger.debug(msg),
    dialectOptions,
    timezone: '+03:00', // Kenya (Africa/Nairobi = UTC+3)
    models: [__dirname + '/models'],
  })

  // Sequelize joins `schema` and table into one quoted name for MySQL (`db.table`). Treat the schema as a real
  // database qualifier (`db`.`table`), so the CRM reference models can read tables of the CRM database.
  ;(sequelize as unknown as { dialect: { supports: { schemas: boolean } } }).dialect.supports.schemas = true

  // an HRMS admin's queries are limited to the organizations assigned to them (see orgScope.ts)
  registerOrgScopeHooks(sequelize)
  registerReadOnlyWriteGuard(sequelize)
}

export const transactionStorage = new AsyncLocalStorage<{
  transaction: Transaction | null
}>()

export const getTransaction = (): Transaction => {
  const transaction = transactionStorage.getStore()?.transaction
  if (transaction === undefined || transaction === null) {
    throw formatError(500, `not in async local storage context`)
  }
  return transaction
}

/**
 * For work that only reads (the access checks before a route). Same shape as wrapInTransaction, but it does not
 * open a transaction of its own: START TRANSACTION and COMMIT are two more round trips to the database, and a
 * single read gains nothing from them. A transaction that is already running is still used, as wrapInTransaction does.
 */
export const readWithoutTransaction = async <X>(
  fn: (transaction: Transaction) => Promise<X>,
): Promise<X> => {
  const transactionStore = transactionStorage.getStore()
  if (transactionStore !== undefined && transactionStore.transaction !== null) {
    return fn(transactionStore.transaction)
  }
  // Sequelize runs a query without a transaction when the option is undefined
  return fn(undefined as unknown as Transaction)
}

export const wrapInTransaction = async <X>(
  fn: (transaction: Transaction) => Promise<X>,
): Promise<X> => {
  const transactionStore = transactionStorage.getStore()
  if (transactionStore === undefined || transactionStore.transaction === null) {
    // A GET route that is known to only read needs no transaction (see readOnlyGet.ts)
    const readOnlyRoute = currentReadOnlyRoute()
    if (readOnlyRoute) return runReadOnly(readOnlyRoute, () => fn(undefined as unknown as Transaction))
    // There is no transaction in async local storage, so we just start a new transaction like we did before.
    return sequelize.transaction(fn)
  }

  // There is a transaction in async local storage, so we take that and continue with it.
  return sequelize.transaction(
    { transaction: transactionStore.transaction },
    fn,
  )
}
