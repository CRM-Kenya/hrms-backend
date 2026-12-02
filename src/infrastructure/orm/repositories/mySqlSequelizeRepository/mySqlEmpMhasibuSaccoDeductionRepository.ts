import { Transaction } from 'sequelize'
import {
  MySqlEmpMhasibuSaccoDeductionRepoPort,
  EmpMhasibuSaccoDeductionCreateRecord,
} from '@/application/port/mysql/mySqlEmpMhasibuSaccoDeductionRepoPort'
import { PutApiV1EmpMhasibuSaccoDeductionsIdBody } from '@/domain/types/models/api.schemas'
import { EmpMhasibuSaccoDeductions } from '@/infrastructure/orm/sqlize/models/EmpMhasibuSaccoDeductions'
import dayjs from 'dayjs'
import timezone from 'dayjs/plugin/timezone'
import utc from 'dayjs/plugin/utc'

dayjs.extend(timezone)
dayjs.extend(utc)

const getKenyaNow = () => dayjs().tz('Africa/Nairobi').toDate()

export const MySqlEmpMhasibuSaccoDeductionRepository: MySqlEmpMhasibuSaccoDeductionRepoPort<Transaction> =
  {
    create: async (
      input: EmpMhasibuSaccoDeductionCreateRecord,
      transaction: Transaction,
    ) => {
      await EmpMhasibuSaccoDeductions.create(
        { ...input, created_at: getKenyaNow() },
        { transaction },
      )
    },
    edit: async (
      id: number,
      input: PutApiV1EmpMhasibuSaccoDeductionsIdBody,
      transaction: Transaction,
    ) => {
      const deduction = await EmpMhasibuSaccoDeductions.findOne({
        where: { id },
      })
      if (deduction)
        await EmpMhasibuSaccoDeductions.update(
          { ...input, updated_at: getKenyaNow() },
          { where: { id }, transaction },
        )
      else
        await EmpMhasibuSaccoDeductions.create(
          { ...input, created_at: getKenyaNow() } as any,
          { transaction },
        )
    },
    list: async (options: {}) => {
      const deduction =
        await EmpMhasibuSaccoDeductions.findAndCountAll(options)
      return deduction
    },
    getSingle: async (id: number, include, transaction: Transaction) => {
      const data = await EmpMhasibuSaccoDeductions.findByPk(id, {
        include,
        transaction,
      })
      return data!
    },
  }
