import { Transaction } from 'sequelize'
import {
  MySqlEmpHfclDeductionRepoPort,
  EmpHfclDeductionCreateRecord,
} from '@/application/port/mysql/mySqlEmpHfclDeductionRepoPort'
import { PutApiV1EmpHfclDeductionsIdBody } from '@/domain/types/models/api.schemas'
import { EmpHfclDeductions } from '@/infrastructure/orm/sqlize/models/EmpHfclDeductions'
import dayjs from 'dayjs'
import timezone from 'dayjs/plugin/timezone'
import utc from 'dayjs/plugin/utc'

dayjs.extend(timezone)
dayjs.extend(utc)

const getKenyaNow = () => dayjs().tz('Africa/Nairobi').toDate()

export const MySqlEmpHfclDeductionRepository: MySqlEmpHfclDeductionRepoPort<Transaction> =
  {
    create: async (
      input: EmpHfclDeductionCreateRecord,
      transaction: Transaction,
    ) => {
      await EmpHfclDeductions.create(
        { ...input, created_at: getKenyaNow() },
        { transaction },
      )
    },
    edit: async (
      id: number,
      input: PutApiV1EmpHfclDeductionsIdBody,
      transaction: Transaction,
    ) => {
      const deduction = await EmpHfclDeductions.findOne({ where: { id } })
      if (deduction)
        await EmpHfclDeductions.update(
          { ...input, updated_at: getKenyaNow() },
          { where: { id }, transaction },
        )
      else
        await EmpHfclDeductions.create(
          { ...input, created_at: getKenyaNow() } as any,
          { transaction },
        )
    },
    list: async (options: {}) => {
      const deduction = await EmpHfclDeductions.findAndCountAll(options)
      return deduction
    },
    getSingle: async (id: number, include, transaction: Transaction) => {
      const data = await EmpHfclDeductions.findByPk(id, {
        include,
        transaction,
      })
      return data!
    },
  }
