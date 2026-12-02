import { Transaction } from 'sequelize'
import {
  MySqlEmpCsrDeductionRepoPort,
  EmpCsrDeductionCreateRecord,
} from '@/application/port/mysql/mySqlEmpCsrDeductionRepoPort'
import { PutApiV1EmpCsrDeductionsIdBody } from '@/domain/types/models/api.schemas'
import { EmpCsrDeductions } from '@/infrastructure/orm/sqlize/models/EmpCsrDeductions'
import dayjs from 'dayjs'
import timezone from 'dayjs/plugin/timezone'
import utc from 'dayjs/plugin/utc'

dayjs.extend(timezone)
dayjs.extend(utc)

const getKenyaNow = () => dayjs().tz('Africa/Nairobi').toDate()

export const MySqlEmpCsrDeductionRepository: MySqlEmpCsrDeductionRepoPort<Transaction> =
  {
    create: async (
      input: EmpCsrDeductionCreateRecord,
      transaction: Transaction,
    ) => {
      await EmpCsrDeductions.create(
        { ...input, created_at: getKenyaNow() },
        { transaction },
      )
    },
    edit: async (
      id: number,
      input: PutApiV1EmpCsrDeductionsIdBody,
      transaction: Transaction,
    ) => {
      const deduction = await EmpCsrDeductions.findOne({ where: { id } })
      if (deduction)
        await EmpCsrDeductions.update(
          { ...input, updated_at: getKenyaNow() },
          { where: { id }, transaction },
        )
      else
        await EmpCsrDeductions.create(
          { ...input, created_at: getKenyaNow() } as any,
          { transaction },
        )
    },
    list: async (options: {}) => {
      const deduction = await EmpCsrDeductions.findAndCountAll(options)
      return deduction
    },
    getSingle: async (id: number, include, transaction: Transaction) => {
      const data = await EmpCsrDeductions.findByPk(id, {
        include,
        transaction,
      })
      return data!
    },
  }
