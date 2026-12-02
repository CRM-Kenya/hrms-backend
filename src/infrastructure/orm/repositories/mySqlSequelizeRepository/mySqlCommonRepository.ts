import { wrapInTransaction } from '@/infrastructure/orm/sqlize'
import { Transaction } from 'sequelize'
import { MySqlRepositoryPort } from '@/application/port/mysql/mySqlCommonRepoPort'

export const MySQLCommonRepository: MySqlRepositoryPort<Transaction> = {
  wrapInWorkUnitCtx: wrapInTransaction,
}
