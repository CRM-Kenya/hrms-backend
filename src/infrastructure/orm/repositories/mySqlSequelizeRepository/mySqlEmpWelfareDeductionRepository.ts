import { Transaction } from 'sequelize'
import {
  MySqlEmpWelfareDeductionRepoPort,
  EmpWelfareDeductionCreateRecord,
} from '@/application/port/mysql/mySqlEmpWelfareDeductionRepoPort'
import { PutApiV1EmpWelfareDeductionsIdBody } from '@/domain/types/models/api.schemas'
import { EmpWelfareDeductions } from '@/infrastructure/orm/sqlize/models/EmpWelfareDeductions'
import dayjs from 'dayjs'
import timezone from 'dayjs/plugin/timezone'
import utc from 'dayjs/plugin/utc'

dayjs.extend(timezone)
dayjs.extend(utc)

const getKenyaNow = () => dayjs().tz('Africa/Nairobi').toDate()

export const MySqlEmpWelfareDeductionRepository: MySqlEmpWelfareDeductionRepoPort<Transaction> =
  {
    create: async (
      input: EmpWelfareDeductionCreateRecord,
      transaction: Transaction,
    ) => {
      await EmpWelfareDeductions.create(
        { ...input, created_at: getKenyaNow() },
        { transaction },
      )
    },
    edit: async (
      id: number,
      input: PutApiV1EmpWelfareDeductionsIdBody,
      transaction: Transaction,
    ) => {
      const deduction = await EmpWelfareDeductions.findOne({ where: { id } })
      if (deduction)
        await EmpWelfareDeductions.update(
          { ...input, updated_at: getKenyaNow() },
          { where: { id }, transaction },
        )
      else
        await EmpWelfareDeductions.create(
          { ...input, created_at: getKenyaNow() } as any,
          { transaction },
        )
    },
    list: async (options: {}) => {
      const deduction = await EmpWelfareDeductions.findAndCountAll(options)
      return deduction
    },
    getSingle: async (id: number, include, transaction: Transaction) => {
      const data = await EmpWelfareDeductions.findByPk(id, {
        include,
        transaction,
      })
      return data!
    },
  }
