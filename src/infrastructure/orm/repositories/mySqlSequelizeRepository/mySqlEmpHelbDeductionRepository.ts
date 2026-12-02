import { Transaction } from 'sequelize'
import {
  MySqlEmpHelbDeductionRepoPort,
  EmpHelbDeductionCreateRecord,
} from '@/application/port/mysql/mySqlEmpHelbDeductionRepoPort'
import { PutApiV1EmpHelbDeductionsIdBody } from '@/domain/types/models/api.schemas'
import { EmpHelbDeductions } from '@/infrastructure/orm/sqlize/models/EmpHelbDeductions'
import dayjs from 'dayjs'
import timezone from 'dayjs/plugin/timezone'
import utc from 'dayjs/plugin/utc'

dayjs.extend(timezone)
dayjs.extend(utc)

const getKenyaNow = () => dayjs().tz('Africa/Nairobi').toDate()

export const MySqlEmpHelbDeductionRepository: MySqlEmpHelbDeductionRepoPort<Transaction> =
  {
    create: async (
      input: EmpHelbDeductionCreateRecord,
      transaction: Transaction,
    ) => {
      await EmpHelbDeductions.create(
        { ...input, created_at: getKenyaNow() },
        { transaction },
      )
    },
    edit: async (
      id: number,
      input: PutApiV1EmpHelbDeductionsIdBody,
      transaction: Transaction,
    ) => {
      const deduction = await EmpHelbDeductions.findOne({ where: { id } })
      if (deduction)
        await EmpHelbDeductions.update(
          { ...input, updated_at: getKenyaNow() },
          { where: { id }, transaction },
        )
      else
        await EmpHelbDeductions.create(
          { ...input, created_at: getKenyaNow() } as any,
          { transaction },
        )
    },
    list: async (options: {}) => {
      const deduction = await EmpHelbDeductions.findAndCountAll(options)
      return deduction
    },
    getSingle: async (id: number, include, transaction: Transaction) => {
      const data = await EmpHelbDeductions.findByPk(id, {
        include,
        transaction,
      })
      return data!
    },
  }
